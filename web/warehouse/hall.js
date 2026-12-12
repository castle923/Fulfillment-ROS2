import * as T from 'three'

export const routes=[[-49.5,49,-102,-48],[-49.5,49,48,102],[-94,-54,-103,103],[-49.5,44,-44,46]]
export const paint={ink:0x1b2938,graphite:0x35465a,steel:0x73869b,silver:0xbac9d6,ivory:0xe7ecf3,blue:0x1675be,navy:0x224062,cyan:0x10b6be,yellow:0xffb928,orange:0xf0821d}
export function parts(parent) {
  const queue=[],lights=[], helper=new T.Object3D(), color=new T.Color()
  function create(list,solid) {
    if(!list.length)return
    const material=solid?new T.MeshLambertMaterial():new T.MeshBasicMaterial()
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,list.length)
    list.forEach(([c,x,y,z,w,h,d,ry=0,rz=0,rx=0],i)=>{
      helper.position.set(x,y,z)
      helper.scale.set(w,h,d)
      helper.rotation.set(rx,ry,rz,'YXZ')
      helper.updateMatrix()
      mesh.setMatrixAt(i,helper.matrix)
      mesh.setColorAt(i,color.set(c))
    })
    mesh.castShadow=mesh.receiveShadow=solid
    parent.add(mesh)
  }
  return {box:(...a)=>queue.push(a),light:(...a)=>lights.push(a),finish(){create(queue,true);create(lights,false)}}
}
function fromCanvas(canvas){
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=8
  return texture
}
export function sign(parent,x,y,z,w,h,yaw,caption,accent='#18dac5',sub='') {
  const c=document.createElement('canvas')
  c.width=1024;c.height=Math.round(h/w*1024)
  const g=c.getContext('2d')
  g.fillStyle='#13263a';g.fillRect(0,0,c.width,c.height)
  g.fillStyle=accent;g.fillRect(0,0,26,c.height)
  g.fillStyle='#f3f7ff';g.textAlign='center';g.textBaseline='middle'
  g.font='bold '+Math.min(sub?c.height*.42:c.height*.61,140)+'px Arial'
  g.fillText(caption,522,c.height*(sub?.39:.54),902)
  if(sub){g.font='bold '+c.height*.19+'px Arial';g.fillStyle=accent;g.fillText(sub,522,c.height*.773,850)}
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:fromCanvas(c)}))
  mesh.rotation.y=yaw;mesh.position.set(x,y,z);parent.add(mesh)
}

// Factory coordinates are drawn in metres, with the V direction running down +Z.
function concrete() {
  const c=document.createElement('canvas')
  c.width=3440;c.height=4320
  const g=c.getContext('2d')
  g.scale(20,20);g.translate(116,108)
  function rect(x,z,w,d,color){g.fillStyle=color;g.fillRect(x,z,w,d)}
  function line(x,z,X,Z,color,width=.085){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,z);g.lineTo(X,Z);g.stroke()
  }
  function border(x,z,w,d,color,l=.11){
    g.strokeStyle=color;g.lineWidth=l;g.strokeRect(x,z,w,d)
  }
  rect(-116,-108,172,216,'#8999a7')
  rect(-95,-104,42,208,'#98a7b1')
  rect(-47,-100,94,50,'#7e94a5')
  rect(-47,50,94,50,'#9eabb5')
  rect(-48,-42,91,86,'#647787')
  for(let i=-120;i<56;i+=6)line(i,-108,i,108,'#33496358',.037)
  for(let i=-108;i<108;i+=6)line(-116,i,56,i,'#33496358',.037)
  function shade(x,z,w,d){
    g.save()
    g.shadowColor='#0f233bba';g.shadowBlur=42
    rect(x,z,w,d,'#30465971')
    g.restore()
  }
  shade(-28.1,-40,64.2,70)
  for(let i=0;i<14;i++){
    const z=-37.5+5*i
    shade(-47.6,z-2.46,18.2,1.46)
    for(const s of [-1,1]){
      const y=z+s*1.75
      for(let x=-28;x<36;x+=2){
        border(x,y-.64,2,1.28,'#b4d5eb42',.045)
        line(x,y-.64,x+2,y+.64,'#b4d5eb33',.04)
      }
    }
  }
  for(const [x,X,z,Z] of routes){
    const route=(width,color)=>{
      g.beginPath();g.roundRect(x,z,X-x,Z-z,3)
      g.lineWidth=width;g.strokeStyle=color;g.stroke()
    }
    route(1.97,'#e0ad3e');route(1.76,'#293f51')
    g.setLineDash([1.8,1.1]);route(.115,'#85e2e9');g.setLineDash([])
    const arrow=(a,b,rotation)=>{
      g.save();g.translate(a,b);g.rotate(rotation)
      line(-.4,-.39,.22,0,'#6ae6ed',.2)
      line(-.4,.39,.22,0,'#6ae6ed',.2)
      g.restore()
    }
    for(let k=x+7;k<X-4;k+=10){arrow(k,z,0);arrow(k,Z,Math.PI)}
    for(let k=z+7;k<Z-4;k+=10){arrow(X,k,Math.PI*.5);arrow(x,k,-Math.PI*.5)}
  }
  for(const z of [-46,43.7]){
    rect(-48,z-1,89,1.6,'#648574')
    for(const side of [-1,1])line(-48,z-.2+side*.74,41,z-.2+side*.74,'#ecf4de',.13)
  }
  for(const z of [-86,-43,0,43,86]){
    for(let i=-1;i<=1;i+=.5)line(-96,z+i,-92,z+i,'#e5e9ee',.19)
  }
  for(let k=0;k<3;k++){
    const z=54.6+15.7*k
    rect(-46,z-2,58,10,'#4d6e82')
    border(-46,z-2,58,10,'#f0be50',.12)
    for(let i=0;i<5;i++)line(-45,z-1.9+i*.65,-43,z-1.9+i*.65,'#f4c252',.21)
    shade(-39,z,48,4.7)
  }
  for(const z of [-92,-78,-64]){
    for(let k=0;k<4;k++){
      const x=-42+17*k
      border(x,z-4.9,14,9.8,'#efd085',.106);shade(x+.5,z-4.3,13,8.6)
    }
  }
  for(const x of [52.3,-51.9]){
    rect(x,-105,1.7,210,'#2d525e')
    for(const dx of [0,1.7])line(x+dx,-105,x+dx,105,'#c7dbda',.085)
  }
  return fromCanvas(c)
}

export function hall(scene) {
  const {ink,graphite,steel,ivory,blue,navy,cyan,yellow,silver}=paint
  const {box,light,finish}=parts(scene)
  const slab=new T.Mesh(new T.PlaneGeometry(172,216),new T.MeshLambertMaterial({map:concrete()}))
  slab.rotation.x=-Math.PI*.5;slab.position.set(-30,0,0);slab.receiveShadow=true
  scene.add(slab)
  box(0x3a4b5b,-30,-.607,0,172,1.18,216)
  box(0x222f41,-45,-2.22,0,209,1.97,220)
  box(0x435264,-132.6,-1.216,0,33.2,.072,216)
  for(const z of [-108,108]) {
    box(silver,-30,-.15,z,172,.28,.22)
    box(0x273c53,-30,-.74,z,172,.76,.21)
    light(0x34c8d1,-30,-1.22,z,172,.09,.27)
  }
  for(const z of [-1,1])for(let i=-140;i<=40;i+=8)box(0x53657b,i,-1.19,z*109,.13,.08,1.65)
  box(silver,-148,-1.153,0,.16,.06,213)
  for(let z=-105;z<106;z+=4) box(0xe9e9da,-143,-1.155,z,.13,.055,2.2)
  const walls=[]
  // Three-sided sectional shell. Hide a near elevation when the viewer moves behind it.
  for(const [x,z,angle,length,count,axis] of [[55.75,0,-Math.PI*.5,216,18,'x'],[-30,-107.75,0,172,14,'z'],[-30,107.75,Math.PI,172,14,'near']]){
    const wall=new T.Group()
    wall.position.set(x,0,z);wall.rotation.y=angle
    scene.add(wall);walls.push({wall,axis})
    const w=parts(wall), L=length/count
    const h=axis==='x'?25:18
    w.box(0x92a4b6,0,h/2,-.18,length,h,.38)
    w.box(navy,0,2,.09,length,4,.23)
    w.box(blue,0,4.3,.12,length,.57,.33)
    w.box(silver,0,h-.21,.1,length,.5,1.15)
    w.box(graphite,0,h-3,.27,length,.32,.65)
    for(let i=0;i<count;i++){
      const a=-length/2+i*L,b=a+L*.5
      for(let k=0;k<6;k++)w.box(0x7c8c9e,a+k*L/6,h*.5,.032,.06,h,.09)
      for(const y of [h-6,h-4.45]){
        w.box(graphite,b,y,.13,L-.52,1.54,.13)
        for(let j=0;j<4;j++)w.light(j%3===2?0x9bc8e6:0xbce5fa,a+(j+.5)*L/4,y,.216,L*.25-.24,1.32,.06)
      }
      w.box(graphite,a,h/2,.37,.45,h,.68)
      w.box(silver,a,h/2,.71,.54,h,.09)
      w.box(yellow,a,1,.44,.73,2,1.12)
      for(const y of [.4,1.5])w.box(ink,a,y,.44,.75,.2,1.14)
      w.light(0xe4ffff,b,h-2.3,.74,L*.62,.19,.17)
      if(i%3===1){
        w.box(ink,b,1.72,.2,2.4,3.45,.42)
        w.box(0x617787,b,1.64,.43,2.12,3.28,.16)
        w.box(ink,b,1.54,.57,.035,3.08,.12)
        w.light(0x37ffae,b,3.94,.47,1.13,.32,.13)
      }
      if(i%4===0)w.box(0xc64530,b,h/2,.55,.17,h,.17)
    }
    for(let j=0;j<2;j++) w.box(j?0xc4432c:steel,0,h-1.05-.51*j,.7,length,.205,.205)
    for(let i=0;i<3;i++) {
      const caption=axis==='x'?['PICK  /  A','HIGH-BAY  /  B','PACK  /  C'][i]:['DOCKS','SORTATION','FC   01'][i]
      sign(wall,(i-1)*length*.30,h-9.55,.94,14,3.12,0,caption)
    }
    w.finish()
  }
  // Trussed service galleries, continuous linear lights and structure along the side aisles.
  for(let i=0;i<=12;i++){
    const z=-102+i*17
    box(steel,52,12.6,z,.5,25.2,.55)
    box(yellow,52,1,z,.82,2,.89)
    box(graphite,49,23.72,z,12,.34,.38)
    box(graphite,49,25.3,z,12,.28,.29)
    for(let j=0;j<6;j++)box(steel,44+j*2,24.5,z,2.57,.14,.14,0,(j%2?1:-1)*.66)
  }
  for(const x of [43.1,51.2]){
    box(graphite,x,25.1,0,.36,.44,206)
    for(let z=-94;z<102;z+=17)light(0xe0faff,x,23.7,z,.31,.2,11.4)
  }
  for(const z of [-105,105]){
    box(ink,-30,.38,z,171,.43,.26)
    box(yellow,-30,.83,z,171,.11,.16)
    for(let x=-114;x<55;x+=3)box(yellow,x,.48,z,.11,.96,.12)
  }
  finish()
  // Drop the ceiling above the cutaway. At eye level the installation is enclosed.
  const roof=new T.Group();scene.add(roof)
  const r=parts(roof)
  r.box(0x76899e,-30,29,0,172,.47,216)
  for(let z=-104;z<108;z+=13){
    for(const h of [26.4,28.62])r.box(graphite,-30,h,z,172,.36,.42)
    for(let x=-113,j=0;x<54;x+=5,j++)r.box(steel,x,27.5,z,5.55,.15,.16,0,(j%2?1:-1)*.411)
    r.box(0xa8423d,-30,25.83,z+.52,172,.16,.16)
    for(let x=-105;x<54;x+=12)r.light(0xf1feff,x,25.62,z,.42,.2,8.2)
  }
  for(const x of [-113,-97,-52.42,52]){
    for(let z=-102;z<103;z+=25.5){
      r.box(steel,x,13.4,z,.49,26.8,.53)
      r.box(yellow,x,.94,z,.8,1.88,.83)
    }
  }
  for(const z of [-107.9,107.9])r.box(steel,-30,23.4,z,172,10.65,.3)
  r.box(steel,-115.85,17.22,0,.37,23.2,216)
  r.finish()
  roof.visible=false
  return {show(camera){
    roof.visible=camera.position.y<22.5 && camera.position.x>-115 && camera.position.x<55 && Math.abs(camera.position.z)<107
    for(const {axis,wall} of walls)wall.visible=axis==='x'?camera.position.x<55:axis==='z'?camera.position.z>-107:camera.position.z<107
  }}
}
