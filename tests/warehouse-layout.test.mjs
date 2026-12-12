import test from 'node:test'
import assert from 'node:assert/strict'
import {inventory, showcase, laneZ, position, sliceFor, LANES, BAYS, LEVELS, sampleBetween} from '../web/warehouse/layout.mjs'

test('only consecutive ROS poses are interpolated and faults stop immediately',()=>{
  const a={seq:4,time:.2,cranes:[{x:2,lift:3,fork:0}]}
  const b={seq:5,time:.25,cranes:[{x:2.2,lift:3.1,fork:0}]}
  assert.equal(sampleBetween(a,b,.5).cranes[0].x,2.1)
  assert.equal(sampleBetween(a,b,2),b)
  assert.equal(sampleBetween(a,{...b,seq:9},.2).time,.25)
  b.cranes[0].fault=true
  assert.equal(sampleBetween(a,b,.3).cranes[0].x,2.2)
  b.paused=true
  assert.equal(sampleBetween(a,b,.2),b)
})

test('AMR interpolation crosses the yaw discontinuity without spinning or drifting on pause',()=>{
  const a={seq:15,time:1,cranes:[],amrs:[[4,2,Math.PI-.1]]}
  const b={seq:16,time:1.05,cranes:[],amrs:[[6,4,-Math.PI+.1]]}
  const [x,z,angle]=sampleBetween(a,b,.5).amrs[0]
  assert.deepEqual([x,z],[5,3])
  assert.ok(Math.abs(angle-Math.PI)<1e-9)
  assert.equal(sampleBetween(a,{...b,paused:true},.25).amrs,b.amrs)
  assert.equal(sampleBetween(a,{...b,seq:18},.4).amrs,b.amrs)
})

test('every inventory item, receiving point and showcase address is unique', () => {
  const items=inventory()
  assert.equal(items.length,7209)
  assert.equal(new Set(items.map(it=>it.code)).size,items.length)
  assert.equal(new Set(items.map(it=>[it.x,it.y,it.z].join())).size,items.length)
  for(const it of items) {
    assert.ok(it.bay>=1 && it.bay<=BAYS && it.level>=1 && it.level<=LEVELS)
    assert.ok(it.height+.145<1.9)
    const [low,high]=sliceFor(it.id,it.side)
    assert.ok(it.z-.57>low && it.z+.57<high)
    const other=laneZ(it.id)-it.side*1.75
    assert.ok(other<low || other>high)
  }
  const {id,bay,level,side,dynamic}=items.find(it=>it.code===showcase)
  assert.deepEqual([id,bay,level,side,dynamic],[10,1,3,-1,false])
})
test('one ROS-controlled pallet per crane travels between rack, carriage and dock',()=>{
  const active=inventory().filter(it=>it.dynamic)
  assert.equal(active.length,LANES)
  for (const [i,item] of active.entries()){
    assert.equal(item.id,i+1)
    const c={x:-18,z:laneZ(item.id),lift:6.17,fork:0,loaded:true,stored:false}
    assert.deepEqual(position(item,c),{x:c.x,y:c.lift,z:c.z})
    Object.assign(c,{x:item.x,lift:item.y,fork:item.side*1.75})
    assert.deepEqual(position(item,c),{x:item.x,y:item.y,z:item.z})
    Object.assign(c,{loaded:false,stored:true})
    assert.equal(position(item,c),item)
    c.stored=false
    assert.deepEqual(position(item,c),{x:-30.5,y:.95,z:c.z-1.75})
  }
})
