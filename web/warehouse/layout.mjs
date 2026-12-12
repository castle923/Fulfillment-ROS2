export const LANES = 14, BAYS = 32, LEVELS = 11
export const LOW = -62.8, HIGH = 66
export const number = n => String(n).padStart(2, '0')
export const laneZ = id => (id - 8.5) * 5
export const shelfX = bay => -29 + 2 * bay
export const shelfY = level => .95 + 2 * (level - 1)
export const showcase = 'STK-03393'
export const zone = (id, side) => laneZ(id) + side * 1.75
export function destination(id) {
  return {bay: 5 + (id * 11 + 9) % 28, level: 2 + (id * 7 + 4) % 10, side:id % 2 ? 1 : -1}
}
export const products = [
  ['스파게티 5호', 'SPAGHETTI', '500 g × 24', '#264c99', 12],
  ['아라비카 원두', 'ARABICA', '1 kg × 8', '#6d452e', 8],
  ['올리브 오일', 'OLIVE OIL', '750 ml × 12', '#476545', 9],
  ['토마토 소스', 'TOMATO', '400 g × 24', '#b34839', 9.6],
  ['푸실리', 'FUSILLI', '500 g × 16', '#166570', 8],
  ['오트밀', 'OATS', '800 g × 10', '#ae761c', 8],
]

function hash(n) {
  n = Math.imul(n ^ n >>> 16, 0x7feb352d)
  n = Math.imul(n ^ n >>> 15, 0x846ca68b)
  return (n ^ n >>> 16) >>> 0
}

export function inventory() {
  const result = []
  let index = 0
  for (let id = 1; id <= LANES; id++) {
    const dst = destination(id)
    for (const side of [-1,1]) for (let bay = 1; bay <= BAYS; bay++) for (let level = 1; level <= LEVELS; level++) {
      const seed = hash(++index)
      const dynamic = dst.bay === bay && dst.level === level && dst.side === side
      const sample = id === 10 && side === -1 && bay === 1 && level === 3
      // Reserve a fixed address for the close-up in the guided sequence.
      if (!dynamic && !sample && (seed % 100 < 27 || (id === 10 && side === -1 && bay === 1 && level === 2))) continue
      const sku = (index + 3393 - (9 * 2 * BAYS * LEVELS + 3) + 10000) % 10000
      const product = sample ? 0 : (seed >>> 10) % products.length
      const height = dynamic ? 1.16 : sample ? 1.35 : [.86, 1.16, 1.34, 1.52, 1.48][(seed >>> 5) % 5]
      const cartons = 6 * Math.round(height / .4)
      result.push({
        id, bay, level, side, dynamic, seed, height, cartons, product,
        code:'STK-' + String(sku).padStart(5, '0'),
        x:shelfX(bay), y:shelfY(level), z:zone(id,side),
        weight:Math.round(products[product][4] * cartons + 24)
      })
    }
  }
  return result
}

export function position(item, crane) {
  if (!item.dynamic || !crane || crane.stored) return item
  if (crane.loaded) return {x:crane.x, y:crane.lift, z:crane.z + crane.fork}
  return {x:-30.5, y:.95, z:crane.z - 1.75}
}

export function sliceFor(id, side = -1) {
  const z = laneZ(id)
  return side < 0 ? [LOW,z + .92] : [z - .92,HIGH]
}

// Interpolate only between measured ROS poses. Never extrapolate a lost stream.
export function sampleBetween(previous, current, fraction) {
  if (!previous || current.paused || previous.paused || current.seq !== previous.seq + 1 ||
      current.time < previous.time || fraction >= 1) return current
  const t=Math.max(0,fraction)
  const mix=(a,b)=>a+(b-a)*t
  const amrs=current.amrs?.map(([x,z,yaw],i)=>{
    const prev=previous.amrs?.[i]
    if(!prev)return [x,z,yaw]
    const delta=yaw-prev[2]
    return [mix(prev[0],x),mix(prev[1],z),prev[2]+t*Math.atan2(Math.sin(delta),Math.cos(delta))]
  })
  return {...current, amrs, time:mix(previous.time,current.time), cranes:current.cranes.map((b,i)=>{
    const a=previous.cranes[i]
    if (a.fault || b.fault || a.loaded!==b.loaded || a.stored!==b.stored) return b
    return {...b,x:mix(a.x,b.x),lift:mix(a.lift,b.lift),fork:mix(a.fork,b.fork)}
  })}
}
