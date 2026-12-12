export const carrying = id => id % 2 === 0

// Bake each rigid assembly once. Only one matrix per robot and assembly needs
// to cross the GPU boundary when a ROS pose changes.
function parts(T) {
  const positions = [], normals = [], colors = [], indices = []
  const tint = new T.Color()
  function append(geometry, color, x, y, z) {
    const offset = positions.length / 3
    const {position,normal} = geometry.attributes
    tint.setHex(color)
    for (let i=0; i<position.count; i++) {
      positions.push(position.getX(i)+x, position.getY(i)+y, position.getZ(i)+z)
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      colors.push(tint.r, tint.g, tint.b)
    }
    const idx = geometry.index
    for (let i=0; i<(idx ? idx.count : position.count); i++) indices.push(offset+(idx ? idx.getX(i) : i))
    geometry.dispose()
  }
  function box(color,x,y,z,w,h,d,yaw=0) {
    append(new T.BoxGeometry(w,h,d).rotateY(yaw),color,x,y,z)
  }
  function disc(color,x,y,z,r,h,tilt=0) {
    append(new T.CylinderGeometry(r,r,h,16).rotateX(tilt),color,x,y,z)
  }
  function housing(color,y,w,h,d,r) {
    const shape = new T.Shape()
    const a = w/2-r, b = d/2-r
    shape.moveTo(-a,-d/2)
    shape.lineTo(a,-d/2); shape.quadraticCurveTo(w/2,-d/2,w/2,-b)
    shape.lineTo(w/2,b); shape.quadraticCurveTo(w/2,d/2,a,d/2)
    shape.lineTo(-a,d/2); shape.quadraticCurveTo(-w/2,d/2,-w/2,b)
    shape.lineTo(-w/2,-b); shape.quadraticCurveTo(-w/2,-d/2,-a,-d/2)
    const body = new T.ExtrudeGeometry(shape,{
      depth:h,curveSegments:4,bevelSegments:1,bevelThickness:.007,bevelSize:.006
    })
    append(body.rotateX(-Math.PI/2), color, 0, y-h/2, 0)
  }
  function finish(){
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(indices)
    geo.computeBoundingSphere()
    return geo
  }
  return {box,disc,housing,finish}
}

const tire=0x0d1521, graphite=0x233145, steel=0x667c92, ivory=0xe9f1f5
const orange=0xff7419, amber=0xffad15, yellow=0xffcc33, mint=0x43fff1
const sides=[-1,1]

function chassis(T,lights) {
  const {box,disc,housing,finish} = parts(T)
  // +X is the nose. The wheel rims remain recessed inside the bumper envelope.
  housing(yellow,.105,1.42,.092,1.115,.15)
  housing(tire,.181,1.486,.062,1.185,.175)
  housing(orange,.279,1.454,.124,1.153,.162)
  housing(amber,.355,1.38,.021,1.08,.14)
  for(const s of sides) {
    const z=s*.565
    for(const x of [-.42,.42]){
      box(graphite,x,.094,z,.249,.092,.033)
      disc(tire,x,.09,s*.546,.089,.084,Math.PI/2)
      disc(steel,x,.09,s*.588,.052,.01,Math.PI/2)
      disc(graphite,x,.09,s*.594,.025,.008,Math.PI/2)
      box(amber,x,.148,s*.585,.282,.025,.024)
    }
    // Side proximity sensors, vents and corner running lights.
    box(graphite,0,.27,s*.584,.252,.063,.014)
    disc(tire,0,.27,s*.592,.028,.01,Math.PI/2)
    for(let j=0;j<4;j++)box(graphite,-.29+j*.032,.278,s*.585,.015,.049,.012)
    lights.box(mint,.428,.277,s*.587,.176,.028,.009)
    box(tire,.732,.271,s*.364,.022,.087,.219)
    lights.box(mint,.746,.276,s*.364,.008,.048,.179)
    box(tire,-.732,.273,s*.35,.022,.074,.187)
    lights.box(0xff453a,-.746,.275,s*.35,.008,.035,.144)
    box(orange,-.612,.374,s*.315,.084,.025,.144)
  }
  // Recessed 2D scanner and the floating lift table with wear pads.
  box(graphite,.732,.28,0,.023,.11,.347)
  box(tire,.745,.273,0,.009,.082,.303)
  lights.box(0x23bccb,.75,.263,0,.002,.011,.21)
  disc(graphite,0,.375,0,.473,.031)
  disc(steel,0,.396,0,.439,.017)
  disc(tire,0,.412,0,.375,.018)
  for(let j=0;j<8;j++){
    const angle=j*Math.PI/4
    disc(ivory,Math.cos(angle)*.411,.406,Math.sin(angle)*.411,.012,.005)
  }
  for(const s of sides)box(ivory,.037,.422,s*.063,.17,.004,.039,s*.77)
  box(ivory,-.085,.422,0,.164,.004,.037)
  return finish()
}

function pickShelf(T) {
  const {box,finish} = parts(T)
  const binColors = [0x1982bb,0xefaa17,0x1fabb4,0x266894,0xffbf2d,0x5787a6]
  box(graphite,0,.458,0,1.315,.071,1.067)
  for(const sx of sides) for(const sz of sides) {
    box(steel,sx*.638,1.203,sz*.518,.05,1.486,.045)
    box(ivory,sx*.664,1.203,sz*.518,.012,1.486,.045)
    box(yellow,sx*.638,.517,sz*.518,.068,.124,.066)
  }
  for(let i=0;i<3;i++) {
    const y=.5+i*.469
    box(steel,0,y,0,1.293,.035,1.039)
    for(const s of sides) {
      box(ivory,0,y,s*.528,1.238,.043,.022)
      for(const side of sides) {
        const x=side*.303, z=s*.245
        const color=binColors[(i*2+(side>0?1:0)+(s>0?0:3))%6]
        box(color,x,y+.192,z,.542,.348,.452)
        box(color,x,y+.365,z,.571,.039,.476)
        box(graphite,x,y+.29,s*.474,.175,.046,.012)
        box(ivory,x-.117,y+.146,s*.474,.174,.088,.011)
        box(steel,x-.117,y+.147,s*.481,.115,.029,.005)
        box(tire,side*.576,y+.292,z,.009,.046,.156)
      }
    }
  }
  box(graphite,0,1.934,0,1.35,.063,1.098)
  box(amber,0,1.973,0,1.349,.019,1.097)
  box(steel,0,1.986,0,1.165,.009,.926)
  for(const s of sides)box(amber,s*.428,1.994,0,.075,.012,.929)
  return finish()
}

function contactShadow(T) {
  const size=64, data=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const dx=Math.max(0,Math.abs((i+.5)/size-.5)*2-.54)
    const dz=Math.max(0,Math.abs((j+.5)/size-.5)*2-.48)
    const a=Math.max(0,1-Math.hypot(dx,dz)*2.18)
    data.set([4,9,16,Math.round(180*a*a)],(j*size+i)*4)
  }
  const map=new T.DataTexture(data,size,size)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
}

export function buildMobile(parent,T) {
  const paint = new T.MeshLambertMaterial({vertexColors:true})
  function batch(name,geo,material,count=24) {
    const mesh = new T.InstancedMesh(geo,material,count)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = material === paint
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.visible=false
    mesh.count=0
    parent.add(mesh)
    return mesh
  }
  const lights=parts(T)
  const body=batch('AMR chassis',chassis(T,lights),paint)
  const shelf=batch('AMR pick shelves',pickShelf(T),paint,12)
  const lamps=batch('AMR running lights',lights.finish(),new T.MeshBasicMaterial({vertexColors:true}))
  const shade=batch('AMR contact shadows',new T.PlaneGeometry(2.1,1.78)
    .rotateX(-Math.PI/2).translate(0,.017,0),contactShadow(T))
  const meshes=[body,shelf,lamps]
  const batches=[...meshes,shade]
  const pose=new T.Matrix4()
  function update(amrs) {
    if (!Array.isArray(amrs) || amrs.length!==24) return
    for(const p of amrs) if(!Array.isArray(p) || p.length!==3 || !p.every(Number.isFinite))return
    for(let i=0;i<amrs.length;i++) {
      const [x,z,yaw]=amrs[i]
      pose.makeRotationY(yaw).setPosition(x,0,z)
      body.setMatrixAt(i,pose)
      lamps.setMatrixAt(i,pose)
      shade.setMatrixAt(i,pose)
      if(carrying(i+1))shelf.setMatrixAt((i-1)/2,pose)
    }
    for(const mesh of batches){
      mesh.count=mesh.instanceMatrix.count
      mesh.instanceMatrix.needsUpdate=true
      mesh.boundingSphere=null
      mesh.visible=true
    }
  }
  function identify(hit) {
    return (hit.instanceId+1)*(hit.object===shelf?2:1)
  }
  return {update,meshes,identify}
}
