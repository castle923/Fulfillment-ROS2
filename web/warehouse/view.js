import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {buildRacks} from './racks.js'
import {buildInfeed} from './infeed.js'
import {buildCranes} from './equipment.js'
import {hall} from './hall.js'
import {workcells} from './fulfillment.js'
import {buildDocks} from './docks.js'
import {buildSortation} from './sortation.js'
import {buildMobile} from './mobile.js'
import {LOW,HIGH,position,laneZ} from './layout.mjs'

const v=(...args)=>new T.Vector3(...args)
const ease=t=>t*t*(3-2*t)
export function warehouse(canvas, callbacks) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'})
  const scene = new T.Scene(), plant = new T.Group()
  const camera = new T.PerspectiveCamera(36,1,.24,1500)
  const control = new OrbitControls(camera, canvas)
  control.enableDamping=true
  control.dampingFactor=.13
  control.zoomToCursor=true
  control.maxPolarAngle=Math.PI*.495
  control.maxDistance=950
  control.minDistance=1.65
  control.panSpeed=.83
  control.rotateSpeed=.64
  control.zoomSpeed=1.17
  const front = new T.Plane(v(0,0,-1),HIGH), back = new T.Plane(v(0,0,1),-LOW)
  scene.background = new T.Color(0x111c26)
  scene.fog = new T.FogExp2(0x263e59,.00053)
  scene.add(plant,new T.HemisphereLight(0xecf6ff,0x97a6bf,1.79))
  const key=new T.DirectionalLight(0xfff3df,2.30),rim=new T.DirectionalLight(0x9dd1ff,1.16)
  key.position.set(-106,165,62)
  rim.position.set(28,30,-16)
  key.target.position.set(-47,0,0)
  scene.add(key,rim,key.target)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-157,right:157,bottom:-154,top:154,near:1,far:360})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(4096,4096)
  key.shadow.normalBias=.095
  key.shadow.bias=-.00016
  key.shadow.radius=2
  key.shadow.autoUpdate=false
  key.shadow.needsUpdate=true
  const ground=new T.Mesh(new T.PlaneGeometry(1850,1850),new T.ShaderMaterial({
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;void main(){
      vec2 d=abs(fract(p/6.0-.5)-.5)/max(fwidth(p/6.),vec2(.001));
      float grid=1.-smoothstep(.1,1.,min(d.x,d.y));
      float k=1.-smoothstep(68.,330.,length(p));
      vec3 c=vec3(.046,.072,.10)+vec3(.04,.06,.08)*k+grid*k*.036;
      gl_FragColor=vec4(c,1.);}`
  }))
  ground.rotation.x=-Math.PI/2
  ground.position.set(-44,-3.27,0)
  scene.add(ground)
  const complex=new T.Group()
  scene.add(complex)
  const building=hall(complex)
  workcells(complex)
  buildDocks(complex,T)
  const sorter=buildSortation(complex,T)
  const mobiles=buildMobile(complex,T)
  complex.traverse(obj=>{
    if(obj.isInstancedMesh && obj.material?.isMeshLambertMaterial && !obj.material.transparent &&
       obj.instanceMatrix.usage!==T.DynamicDrawUsage) obj.castShadow=obj.receiveShadow=true
  })
  const racks=buildRacks(plant), cranes=buildCranes(plant), infeed=buildInfeed(plant,T)
  renderer.localClippingEnabled=true
  plant.traverse(obj=>{
    if(obj.material)for(const mat of [obj.material].flat())mat.clippingPlanes=[front,back]
  })
  const cut = (low,high)=>{front.constant=high;back.constant=-low;racks.cut(low,high)}
  const visible = z => z <= front.constant && z >= -back.constant
  let flight=null, follow=null, lastState=null, dirty=true, lastRender=0, currentHome=true, topDown=false
  let walking=false, oldTime=0, drag=null, yaw=0, pitch=0
  const keys=new Set()
  const walkDirection=()=>v(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
  function endWalk(){
    if(!walking)return
    walking=false;keys.clear();drag=null
    control.enabled=true
    camera.fov=36;camera.updateProjectionMatrix()
    callbacks.walk?.(false)
  }
  function enterWalk(){
    interrupt()
    control.enabled=false;walking=true
    yaw=.025;pitch=.028;camera.fov=71;camera.updateProjectionMatrix()
    camera.position.set(-51.08,2.04,22)
    callbacks.walk?.(true)
    dirty=true
  }
  window.addEventListener('keydown',e=>{
    if(!walking || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey)return
    if(['KeyW','KeyS','KeyD','KeyA','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft'].includes(e.code)){
      keys.add(e.code);e.preventDefault()
    }
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>keys.clear())
  canvas.addEventListener('pointermove',e=>{
    if(!walking||!drag)return
    yaw+=(e.clientX-drag[0])*.0036
    pitch=T.MathUtils.clamp(pitch-(e.clientY-drag[1])*.0036,-1.32,1.32)
    drag=[e.clientX,e.clientY]
    dirty=true
  })
  function walkFrame(dt){
    const dir=walkDirection()
    const step=dt*(keys.has('ShiftLeft')?11:5.5)
    const down=(a,b)=>Number(keys.has(a)||keys.has(b))
    const f=down('KeyW','ArrowUp')-down('KeyS','ArrowDown'),r=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
    const p=camera.position
    p.x=T.MathUtils.clamp(p.x+step*(Math.sin(yaw)*f+Math.cos(yaw)*r),-114,54)
    p.z=T.MathUtils.clamp(p.z+step*(-Math.cos(yaw)*f+Math.sin(yaw)*r),-106,106)
    control.target.copy(p).addScaledVector(dir,5)
    camera.lookAt(control.target)
    if(f||r)dirty=true
  }
  const pointer=new T.Vector2(),ray=new T.Raycaster()
  function pick(e) {
    const r=canvas.getBoundingClientRect()
    pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)
    ray.setFromCamera(pointer,camera)
    const objects=lastState?[...mobiles.meshes.filter(m=>m.visible),cranes.solid,cranes.beacon,racks.cartons]:[racks.cartons]
    const hit=ray.intersectObjects(objects,false).find(h=>mobiles.meshes.includes(h.object)||visible(h.point.z))
    if(!hit)return callbacks.clear()
    if(mobiles.meshes.includes(hit.object))return callbacks.mobile(mobiles.identify(hit))
    if(hit.object===racks.cartons)callbacks.item(racks.items[hit.instanceId])
    else callbacks.crane(cranes.identify(hit))
  }
  let start=null
  canvas.addEventListener('pointerdown',e=>{
    start=e.isPrimary && e.button===0 ? [e.clientX,e.clientY] : null
    if(walking){drag=start;canvas.setPointerCapture(e.pointerId)}
  })
  canvas.addEventListener('pointerup',e=>{
    if(start && e.isPrimary && Math.hypot(e.clientX-start[0],e.clientY-start[1])<5) pick(e)
    start=drag=null
  })
  canvas.addEventListener('pointercancel',()=>{start=drag=null})
  function interrupt() {
    flight=follow=null
    currentHome=false
    callbacks.interrupt()
  }
  control.addEventListener('start',interrupt)
  control.addEventListener('change',()=>dirty=true)
  function move(target,offset,duration=1050,track=null) {
    endWalk()
    currentHome=false
    follow=track
    const dest=target.clone().add(offset)
    flight={from:camera.position.clone(),to:dest,origin:control.target.clone(),target,start:performance.now(),duration}
    if(duration===0) {
      camera.position.copy(dest)
      control.target.copy(target)
      flight=null
      control.update()
    }
    dirty=true
  }
  function home(ms, angle='orbit'){
    const aspect=camera.aspect
    topDown=angle==='top'
    if(topDown)move(v(-46,0,0),v(-.1,Math.min(940,Math.max(370,371/aspect)),0),ms)
    else {
      const radius=Math.min(940,Math.max(348,467/aspect))
      move(v(-62,0,-2),v(-1,.88,.42).setLength(radius),ms)
    }
    currentHome=true
  }
  function area(id,ms=1120) {
    const poses={
      in:[[-113,2,-55],[-59,44,32]],
      pick:[[-5,1,-75],[-48,54,40]],
      store:[[-7,8,-5],[-88,75,48]],
      sort:[[-74,3,16],[-37,47,75]],
      pack:[[-6,2,74],[-53,46,37]],
      out:[[-116,1,57],[-56,35,30]]
    }
    const [p,d]=poses[id]
    move(v(...p),v(...d).multiplyScalar(Math.min(2,Math.max(1,1.2/camera.aspect))),ms)
  }
  function mobileView(id,ms=1120){
    const [x,z]=lastState.amrs[id-1]
    move(v(x,.78,z),v(-5.8,7.3,6.9),ms,{unit:id,x,z})
  }
  function craneView(id, ms=1150) {
    const c=lastState?.cranes[id-1]
    const x=c?.x??-30.5, lift=c?.lift??1
    const mobile=canvas.clientWidth<550
    const face=-(c?.side??-1)
    const target=v(x+(mobile?0:1)*face,mobile?lift-1:Math.max(4.2,lift),laneZ(id))
    move(target,v(-2.4,mobile?6:3.4,face*(mobile?21:19)),ms,{id,x,lift,mobile})
  }
  function rackView(id, ms=1200) {
    move(v(-8,9.4,laneZ(id)),v(-31,16,47),ms)
  }
  function itemView(item, ms=1100) {
    const loc=position(item,lastState?.cranes[item.id-1])
    const sign=-item.side
    const mobile=canvas.clientWidth<550
    move(v(loc.x,loc.y+item.height*.52+(mobile?-.63:.16),loc.z),v(-.44*sign,.85,sign*(mobile?7.45:6.6)),ms,
      item.dynamic ? {id:item.id,x:loc.x,lift:loc.y,item} : null)
  }
  function resize() {
    const w=canvas.clientWidth, h=canvas.clientHeight
    if(!w || !h)return
    camera.aspect=w/h
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65))
    renderer.setSize(w,h,false)
    camera.updateProjectionMatrix()
    if(currentHome)home(0,topDown?'top':'orbit')
    dirty=true
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  const projected=v()
  function project(x,y,z,section=false) {
    if(section&&!visible(z))return null
    projected.set(x,y,z).project(camera)
    if(projected.z>1 || projected.z<0 || Math.abs(projected.y)>.98 || Math.abs(projected.x)>.98)return null
    return [(projected.x+1)*canvas.clientWidth/2,(1-projected.y)*canvas.clientHeight/2]
  }
  function frame(now) {
    const active=callbacks.step(now)
    if(follow?.unit && lastState?.amrs){
      const [x,z]=lastState.amrs[follow.unit-1],dx=x-follow.x,dz=z-follow.z
      follow.x=x;follow.z=z
      for(const dest of (flight?[flight.to,flight.target]:[camera.position,control.target])){
        dest.x+=dx;dest.z+=dz
      }
    }else if(follow && lastState) {
      const c=lastState.cranes[follow.id-1]
      const loc=follow.item?position(follow.item,c):{x:c.x,y:c.lift}
      const dx=loc.x-follow.x,dy=follow.mobile||follow.item?loc.y-follow.lift:Math.max(4.2,loc.y)-Math.max(4.2,follow.lift)
      follow.x=loc.x;follow.lift=loc.y
      if (flight) {
        flight.target.x+=dx; flight.to.x+=dx; flight.target.y+=dy; flight.to.y+=dy
      } else {
        control.target.x+=dx; camera.position.x+=dx; control.target.y+=dy; camera.position.y+=dy
      }
    }
    if(flight){
      const t=Math.max(0,Math.min(1,(now-flight.start)/flight.duration))
      camera.position.lerpVectors(flight.from,flight.to,ease(t))
      control.target.lerpVectors(flight.origin,flight.target,ease(t))
      if(t>=1)flight=null
    }
    if(walking)walkFrame(Math.min((now-oldTime)/1000,.09))
    else control.update()
    oldTime=now
    if(!(dirty || active || flight) || now-lastRender<14)return
    if(lastState){
      cranes.update(lastState.cranes)
      racks.update(lastState.cranes)
      infeed.update(lastState.time)
      sorter.update(lastState.time)
      mobiles.update(lastState.amrs)
    }
    const near=walking?.085:Math.max(.065,camera.position.distanceTo(control.target)*.013)
    if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
    building.show(camera)
    renderer.render(scene,camera)
    callbacks.after(project,camera,renderer.info.render)
    lastRender=now
    dirty=false
  }
  if(!callbacks.manual)renderer.setAnimationLoop(frame)
  return {
    renderPose(eye,look,ms) {
      move(v(...look),v(...eye).sub(v(...look)),0)
      lastRender=-Infinity
      frame(ms)
    },
    home,craneView,rackView,itemView,area,mobileView,enterWalk,
    walkKey(code,pressed){
      if(!walking)return
      if(pressed===false)return keys.delete(code)
      keys.add(code)
      if(pressed===null){walkFrame(.12);keys.delete(code)}
    },
    zoom(factor){interrupt();camera.position.sub(control.target).multiplyScalar(factor).add(control.target);control.update()},
    cut(low,high){cut(low,high);dirty=true},
    select(item){racks.selection(item);dirty=true},
    release(){follow=null}, freeze(){follow=flight=null},repaint(){dirty=true},
    state(s){lastState=s;dirty=true},
    items:racks.items
  }
}
