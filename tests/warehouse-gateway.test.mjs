import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter, once} from 'node:events'
import {PassThrough} from 'node:stream'
import {get} from 'node:http'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import {createWarehouseServer} from '../warehouse-server.mjs'

const snapshot = {
  seq:1, time:0.05, paused:false, speed:1,
  amrs:Array.from({length:24},(_,i)=>[i,-48,0]),
  cranes:Array.from({length:14}, (_, i) => ({
    id:i+1, x:i, z:(i-7.5)*5, lift:0.95, fork:0, vx:1, vy:0,
    loaded:false, phase:'pickup', fault:i === 9, stored:false, bay:1, level:1, side:1, cycles:0
  }))
}

// Run real HTTP and stream parsing without starting a ROS process or using the project port.
async function harness(t) {
  const launches = new EventEmitter()
  function launch() {
    const process = Object.assign(new EventEmitter(), {
      stdin:new PassThrough(), stdout:new PassThrough(), commands:[]
    })
    process.stdin.on('data', chunk => process.commands.push(JSON.parse(chunk)))
    process.stdin.on('end', () => {
      process.stdout.end()
      process.emit('close', 0)
    })
    process.frame = (values = {}) => process.stdout.write(JSON.stringify({...snapshot, ...values}) + '\n')
    launches.emit('start', process)
    return process
  }
  const {server, stop} = createWarehouseServer(launch)
  t.after(stop)
  const started = once(launches, 'start')
  server.listen(0, '127.0.0.1')
  const [child] = await started
  const host = 'http://127.0.0.1:' + server.address().port
  const post = (data, options = {}) => fetch(host + '/api/command', {
    method:'POST',
    headers:{'Content-Type':'application/json', Origin:host, ...options},
    body:typeof data === 'string' ? data : JSON.stringify(data)
  }).then(response => response.status)
  const health = () => fetch(host + '/api/health').then(response => response.json())
  return {child, launches, host, post, health}
}

test('gateway restricts static files and requires local host', async t => {
  const {host, health} = await harness(t)
  assert.deepEqual(await health(), {name:'warehouse-ros2', connected:false})
  const js = await fetch(host + '/vendor/icons.js')
  assert.equal(js.status, 200)
  assert.match(js.headers.get('content-type'), /javascript/)
  assert.equal(js.headers.get('cache-control'), 'no-store')
  assert.match(js.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  for (const path of ['/app.js', '/vendor/../app.js', '/vendor/%2e%2e%2fapp.js', '/warehouse-server.mjs', '/api/current']) {
    assert.equal((await fetch(host + path)).status, 404)
  }
  const [reply] = await once(get(host + '/api/health', {headers:{host:'other.local'}}), 'response')
  reply.resume()
  assert.equal(reply.statusCode, 403)
})

test('stop is scoped to the local warehouse CLI and closes the simulation input', async t => {
  const {child, host}=await harness(t)
  const headers={'X-Warehouse-Client':'stop-cli'}
  const post=h=>fetch(host+'/api/stop',{method:'POST',headers:h})
  assert.equal((await post({...headers,Origin:host})).status,403)
  assert.equal((await post({})).status,403)
  assert.equal((await post(headers)).status,200)
  assert.equal(child.stdin.writable,false)
})

test('gateway forwards only validated same-origin commands to a connected process', async t => {
  const {post, child, health} = await harness(t)
  const command = {op:'reset', id:10}
  assert.equal(await post(command), 503)
  child.stdout.write('ROS startup log\n{broken\n')
  child.frame({cranes:Array(14).fill(snapshot.cranes[0])})
  child.frame({cranes:snapshot.cranes.map(c => ({...c, phase:'bad'}))})
  child.frame({amrs:Array(24).fill([1,null,3])})
  child.frame({amrs:Array(23).fill([1,2,3])})
  assert.equal((await health()).connected, false)
  child.frame()
  assert.equal((await health()).connected, true)
  assert.equal(await post(command, {Origin:'https://example.com'}), 403)
  assert.equal(await post(command, {'Content-Type':'text/plain'}), 415)
  assert.equal(await post('x'.repeat(1025)), 413)
  for (const body of ['{', null, {}, {op:'shutdown'}, {op:'pause', value:1},
    {op:'reset', id:0}, {op:'fault', id:15}, {op:'reset', id:'10'}, {op:'speed', value:1.1},
    {op:'demo', id:2}, {...command, extra:true}]) assert.equal(await post(body), 400)
  const allowed = [command, {op:'fault', id:14}, {op:'pause', value:false}, {op:'demo', id:10},
    ...[0.5, 1, 2].map(value => ({op:'speed', value}))]
  for (const body of allowed) assert.equal(await post(body), 200)
  assert.deepEqual(child.commands, allowed)
})

test('gateway rejects commands when the ROS process is up but no longer emitting', async t => {
  const {child, health, post} = await harness(t)
  child.frame()
  await wait(2050)
  assert.equal((await health()).connected, false)
  assert.equal(await post({op:'reset', id:10}), 503)
  assert.deepEqual(child.commands, [])
  child.frame({seq:2})
  assert.equal((await health()).connected, true)
})

test('launcher reuses the existing gateway with no second ROS instance', async t => {
  const {host, health} = await harness(t)
  const entry = fileURLToPath(new URL('../warehouse-server.mjs', import.meta.url))
  const {stdout} = await promisify(execFile)(process.execPath, [entry], {
    windowsHide:true, timeout:5000, env:{...process.env, WAREHOUSE_PORT:new URL(host).port}
  })
  assert.ok(stdout.includes(host + '/'))
  assert.equal((await health()).name, 'warehouse-ros2')
})

test('SSE carries raw ROS states and recovers on the same stream after a bridge exit', {timeout:6000}, async t => {
  const {host, child, launches, health} = await harness(t)
  child.frame()
  const stream = await fetch(host + '/api/stream')
  assert.match(stream.headers.get('content-type'), /text\/event-stream/)
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader()
  t.after(() => reader.cancel().catch(() => {}))
  let pending = ''
  async function readFrame() {
    while (!pending.includes('data: ') || !pending.endsWith('\n\n')) {
      const {value, done} = await reader.read()
      assert.equal(done, false)
      pending += value
    }
    const frame = JSON.parse(pending.split('data: ')[1])
    pending = ''
    return frame
  }
  assert.deepEqual(await readFrame(), snapshot)
  child.frame({seq:2, paused:true})
  assert.deepEqual(await readFrame(), {...snapshot, seq:2, paused:true})
  const restarted = once(launches, 'start')
  child.stdin.end()
  assert.equal((await health()).connected, false)
  const [next] = await restarted
  next.frame()
  assert.deepEqual(await readFrame(), snapshot)
  assert.equal((await health()).connected, true)
})
