import * as T from 'three'
import {LANES} from './layout.mjs'

export function buildCranes(parent) {
  // Group the mast, lifting carriage and telescoping fork separately. Only
  // their relative translations change, so all 14 share a single solid batch.
  const pieces=[]
  function add(axis,x,y,z,w,h,d,color,red=false) {
    pieces.push({axis,x,y,z,w,h,d,color,red})
  }
  const graphite=0x202938, blue=0x208fff, white=0xdce8f3, edge=0x788397, orange=0xffa52c
  add(0,0,.29,0,2.11,.24,.71,graphite)
  add(0,0,.49,0,2.06,.19,.75,blue,true)
  add(0,0,.62,0,1.98,.07,.62,white)
  add(0,-.91,11.73,0,.245,22.22,.6,blue,true)
  add(0,-1.047,11.73,0,.036,22.22,.62,white,true)
  add(0,-.88,11.73,.315,.168,22.22,.028,white,true)
  add(0,-.88,11.73,-.315,.168,22.22,.028,white,true)
  add(0,-.76,11.77,0,.035,22.2,.51,graphite)
  add(0,-1.137,11.51,.14,.043,21.6,.04,edge)
  add(0,-.78,22.74,0,1.18,.3,.73,blue,true)
  add(0,-.9,22.97,0,.32,.22,.4,orange,true)
  add(0,-1.145,1.48,0,.2,1.5,.61,white)
  for(let i=0;i<5;i++) add(0,-1.25,1.22+.059*i,0,.018,.022,.45,graphite)
  for(const s of [-1,1]){
    add(0,s*.85,.24,0,.35,.29,.73,edge)
    add(0,s*1.064,.38,0,.11,.16,.53,orange)
    add(0,-.781,11.69,s*.287,.062,22.05,.048,edge)
    add(0,-.63,11.65,s*.35,.019,22.12,.019,graphite)
    add(1,-.776,.38,s*.38,.31,1.33,.092,graphite)
    add(1,-.782,.36,s*.442,.24,.81,.045,orange)
    add(1,.12,-.235,s*.45,1.63,.125,.09,orange)
    add(1,.12,-.17,s*.35,1.48,.08,.11,edge)
    add(2,.02+s*.385,-.048,0,.162,.096,1.13,white)
    add(2,.02+s*.385,-.111,0,.21,.05,1.02,graphite)
  }
  add(1,.09,-.234,0,1.69,.1,.92,graphite)
  add(1,-.785,.93,0,.35,.22,.92,blue,true)
  const solid=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length*LANES)
  const beacon=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3*LANES)
  const shadow=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0x070b12,transparent:true,opacity:.56}),LANES)
  parent.add(solid,beacon,shadow)
  const flags=[]
  for (const mesh of [solid,beacon,shadow]){
    mesh.frustumCulled=false
    mesh.visible=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.boundingSphere=new T.Sphere(new T.Vector3(),80)
  }
  const mat=new T.Matrix4(),color=new T.Color()
  function update(cranes){
    let changed=false
    cranes.forEach((c,i)=>{
      const recolor=flags[i]!==c.fault
      changed ||= recolor
      flags[i]=c.fault
      pieces.forEach((p,j)=>{
        const k=pieces.length*i+j
        solid.setMatrixAt(k,mat.makeScale(p.w,p.h,p.d).setPosition(c.x+p.x,p.y+(p.axis?c.lift:0),c.z+p.z+(p.axis===2?c.fork:0)))
        if(recolor)solid.setColorAt(k,color.setHex(p.red && c.fault ? 0xff2e39 : p.color))
      })
      shadow.setMatrixAt(i,mat.makeScale(2.8,.01,1.41).setPosition(c.x,.015,c.z))
      beacon.setMatrixAt(i*3,mat.makeScale(.12,22.12,.028).setPosition(c.x-.94,11.7,c.z+.34))
      beacon.setMatrixAt(i*3+1,mat.makeScale(.16,22.1,.03).setPosition(c.x-.94,11.7,c.z-.34))
      beacon.setMatrixAt(i*3+2,mat.makeScale(.024,.17,.42).setPosition(c.x-1.253,1.93,c.z))
      if (recolor) for(let j=0;j<3;j++) beacon.setColorAt(3*i+j,color.setHex(c.fault ? 0xff313f : j===2 ? 0x38ffc4:0x3891ee))
    })
    for(const mesh of [solid,beacon,shadow]){
      mesh.visible=true
      mesh.instanceMatrix.needsUpdate=true
      if(changed && mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
  return {update,solid,beacon, identify:hit=>1+Math.floor(hit.instanceId/(hit.object===beacon?3:pieces.length))}
}
