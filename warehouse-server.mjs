import {spawn} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {extname, join} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const address = '127.0.0.1'
const name = 'warehouse-ros2'
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.woff2':'font/woff2', '.svg':'image/svg+xml', '.jpg':'image/jpeg',
  '.png':'image/png', '.webp':'image/webp', '.json':'application/json', '.txt':'text/plain; charset=utf-8'
}

function spawnROS() {
  const domain = Number(process.env.WAREHOUSE_ROS_DOMAIN_ID || 87)
  if (!Number.isInteger(domain) || domain < 0 || domain > 232) throw Error('Invalid WAREHOUSE_ROS_DOMAIN_ID')
  const command = 'source /opt/ros/jazzy/setup.bash && ' +
    'export ROS_AUTOMATIC_DISCOVERY_RANGE=LOCALHOST ROS_DOMAIN_ID=' + domain +
    ' && exec python3 -u -B warehouse_ros/run.py'
  const windows = process.platform === 'win32'
  const args = windows ? ['-d', 'Ubuntu-24.04', '--', 'bash', '-lc', command] : ['-lc', command]
  // WSL translates cwd itself, including Unicode and spaces. No user path enters the command.
  return spawn(windows ? 'wsl.exe' : 'bash', args, {
    cwd:root, windowsHide:true, stdio:['pipe', 'pipe', 'inherit']
  })
}

function validCommand(body) {
  if (!body || typeof body !== 'object' || Object.keys(body).length !== 2) return false
  switch (body.op) {
    case 'demo': return body.id === 10
    case 'reset':
    case 'fault': return Number.isInteger(body.id) && body.id >= 1 && body.id <= 14
    case 'pause': return typeof body.value === 'boolean'
    case 'speed': return [0.5, 1, 2].includes(body.value)
    default: return false
  }
}

const phases = ['to_rack', 'store', 'retrieve', 'to_dock', 'unload', 'pickup']
function validSnapshot(data) {
  return data && Number.isSafeInteger(data.seq) && data.seq >= 0 && Number.isFinite(data.time) &&
    Array.isArray(data.amrs) && data.amrs.length===24 &&
    data.amrs.every(pose=>Array.isArray(pose) && pose.length===3 && pose.every(Number.isFinite)) &&
    typeof data.paused === 'boolean' && [0.5, 1, 2].includes(data.speed) &&
    Array.isArray(data.cranes) && data.cranes.length === 14 &&
    data.cranes.every((c, i) => c && c.id === i+1 &&
      [c.x, c.z, c.lift, c.fork, c.vx, c.vy].every(Number.isFinite) &&
      [c.loaded, c.fault, c.stored].every(value => typeof value === 'boolean') &&
      Number.isInteger(c.bay) && c.bay >= 1 && c.bay <= 32 &&
      Number.isInteger(c.level) && c.level >= 1 && c.level <= 11 &&
      [1, -1].includes(c.side) && phases.includes(c.phase) &&
      Number.isSafeInteger(c.cycles) && c.cycles >= 0) &&
    new Set(data.cranes.map(c => c.id)).size === 14
}

function fleetBridge(launch, onFrame) {
  let child, latest, lastSeen, retry, watchdog, killTimer
  let stopped = false, delay = 500
  function connected() {
    return !!latest && performance.now() - lastSeen < 2000 && !!child?.stdin.writable
  }
  function disconnect() {
    clearInterval(watchdog)
    latest = null
    if (!child || killTimer) return
    // EOF requests clean rclpy shutdown. Terminate only our child if it gets stuck.
    child.stdin.end()
    killTimer = setTimeout(() => child?.kill('SIGKILL'), 2500)
  }
  function start() {
    child = launch()
    lastSeen = performance.now()
    child.on('error', error => console.error('ROS 2 시작 실패', error.message))
    child.stdin.on('error', disconnect)
    const lines = createInterface({input:child.stdout})
    lines.on('error', disconnect)
    lines.on('line', line => {
      if (stopped || killTimer || !line.startsWith('{') || line.length > 65536) return
      try {
        if (!validSnapshot(JSON.parse(line))) return
      } catch { return }
      latest = line
      lastSeen = performance.now()
      delay = 500
      onFrame(line)
    })
    watchdog = setInterval(() => {
      if (performance.now() - lastSeen > (latest ? 10000 : 30000)) disconnect()
    }, 1000)
    child.once('close', () => {
      clearInterval(watchdog)
      clearTimeout(killTimer)
      child = latest = killTimer = null
      if (stopped) return
      console.error('ROS 2 연결이 종료됐습니다. ' + delay / 1000 + '초 후 재시도합니다.')
      retry = setTimeout(start, delay)
      delay = Math.min(delay * 2, 10000)
    })
  }
  return {
    start, connected,
    current: () => connected() ? latest : null,
    send(body) {
      if (!connected() || child.stdin.writableNeedDrain) return false
      child.stdin.write(JSON.stringify(body) + '\n')
      return true
    },
    stop() {
      stopped = true
      clearTimeout(retry)
      disconnect()
    }
  }
}

export function createWarehouseServer(launch = spawnROS) {
  const streams = new Set()
  const bridge = fleetBridge(launch, line => {
    for (const stream of streams) {
      // Slow/background clients skip frames, never queue a backlog of stale positions.
      if (!stream.writableNeedDrain) stream.write('data: ' + line + '\n\n')
    }
  })
  const server = createServer(async (req, res) => {
    const reply = (status, data) => {
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'})
      res.end(JSON.stringify(data))
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'")
    const host = address + ':' + req.socket.localPort
    if (req.headers.host !== host) return reply(403, {error:'로컬 주소로 접속하세요.'})
    const path = req.url.split('?')[0]
    try {
      if (req.method === 'GET') {
        if (path === '/api/health') return reply(200, {name, connected:bridge.connected()})
        if (path === '/api/stream') {
          res.writeHead(200, {'Content-Type':'text/event-stream; charset=utf-8'})
          res.write('retry: 1000\n\n')
          const latest = bridge.current()
          if (latest) res.write('data: ' + latest + '\n\n')
          streams.add(res)
          res.on('close', () => streams.delete(res))
          return
        }
        const file = path === '/' || path === '/warehouse/' ? 'warehouse/index.html' : path.slice(1)
        const type = types[extname(file)]
        if (!type || !/^(warehouse|vendor)\/[a-zA-Z0-9_./-]+$/.test(file) || file.includes('..'))
          return reply(404, {error:'요청한 파일이 없습니다.'})
        const bytes = await readFile(join(root, 'web', file))
        res.writeHead(200, {'Content-Type':type})
        res.end(bytes)
        return
      }
      if (req.method === 'POST' && path === '/api/stop') {
        // Only the local CLI may stop this gateway, never a request from a page.
        if (req.headers.origin || req.headers['sec-fetch-site'] || req.headers['x-warehouse-client'] !== 'stop-cli')
          return reply(403, {})
        res.once('finish', stop)
        return reply(200, {ok:true})
      }
      if (req.method !== 'POST' || path !== '/api/command') return reply(404, {})
      if (req.headers.origin !== 'http://' + host) return reply(403, {error:'같은 주소에서만 명령을 보낼 수 있습니다.'})
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
        return reply(415, {error:'JSON 형식이 필요합니다.'})
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 1024) return reply(413, {error:'명령이 너무 깁니다.'})
        chunks.push(chunk)
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (!validCommand(body)) return reply(400, {error:'명령 또는 입력값을 확인하세요.'})
      if (!bridge.send(body)) return reply(503, {error:'ROS 2 연결을 확인하세요.'})
      // This acknowledges forwarding only. The next ROS snapshot confirms the state.
      return reply(200, {ok:true})
    } catch (error) {
      if (res.destroyed) return
      if (error instanceof SyntaxError) return reply(400, {error:'JSON 형식을 확인하세요.'})
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return reply(404, {})
      return reply(500, {error:'요청을 처리하지 못했습니다.'})
    }
  })
  server.once('listening', bridge.start)
  function stop() {
    if (!server.listening) return
    bridge.stop()
    for (const stream of streams) stream.end()
    server.close()
    server.closeAllConnections()
  }
  return {server, stop}
}

async function main() {
  const port = Number(process.env.WAREHOUSE_PORT || 47832)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid WAREHOUSE_PORT')
  const url = 'http://' + address + ':' + port + '/'
  if (process.argv.includes('--stop')) {
    const options = {signal:AbortSignal.timeout(2500), redirect:'error'}
    const identity = await fetch(url+'api/health',options).then(r=>r.json()).catch(()=>null)
    if (identity?.name !== name) {
      console.log('실행 중인 자동화 창고 서버가 없습니다.')
      return
    }
    const result = await fetch(url+'api/stop',{...options,method:'POST',headers:{'X-Warehouse-Client':'stop-cli'}})
    if (!result.ok) throw Error('자동화 창고 서버를 종료할 수 없습니다.')
    console.log('자동화 창고와 ROS 2 시뮬레이터를 종료합니다.')
    return
  }
  const {server, stop} = createWarehouseServer()
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(port, address, resolve)
    })
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, stop)
    console.log('이 창을 닫으면 창고 시뮬레이터가 종료됩니다.')
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error
    const health = await fetch(url + 'api/health', {signal:AbortSignal.timeout(1500), redirect:'error'})
      .then(res => res.json()).catch(() => null)
    if (health?.name !== name) throw Error('포트 ' + port + '에서 다른 프로그램이 실행 중입니다.')
  }
  console.log('Warehouse · ROS 2  ' + url)
  if (process.argv.includes('--open')) {
    const browser = process.platform === 'win32'
      ? spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {windowsHide:true, stdio:'ignore'})
      : spawn('xdg-open', [url], {stdio:'ignore'})
    browser.on('error', () => console.log('브라우저에서 ' + url + ' 를 여세요.'))
    browser.unref()
  }
}

if (import.meta.main ?? (process.argv[1] === fileURLToPath(import.meta.url))) await main()
