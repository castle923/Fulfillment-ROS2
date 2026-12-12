import * as T from 'three'
import {BAYS, LEVELS, LANES, laneZ, shelfY, inventory, position} from './layout.mjs'

// Baked print, tape, bindings, contact shading and seams keep even the long
// faces of the thousands of cartons to one draw call each for the whole site.
function cartonTexture(top) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  let seed = 949
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const rect = (color,x,y,w,h) => {ctx.fillStyle = color; ctx.fillRect(x,y,w,h)}
  rect('#382417',0,0,512,512)
  const rows = top ? 2 : 3
  for (let i=0;i<2;i++) for(let j=0;j<rows;j++) {
    ctx.save()
    ctx.translate(i*256, j*512/rows)
    const h = 512/rows
    const light = ctx.createLinearGradient(0,0,0,h)
    light.addColorStop(0,'#f6dcaf')
    light.addColorStop(.05,'#ecc592')
    light.addColorStop(.85,random() > .5 ? '#e1b379' : '#dcae78')
    light.addColorStop(1,'#ae8054')
    rect(light,1,1,254,h-2)
    for(let a=0; a<2000; a++) rect(random()>.5?'#73331013':'#fff9b514',random()*252+1,random()*h,random()*5,.7)
    if(top) {
      rect('#ab763e',126,1,3,h-2)
      rect('#ffe1a14a',112,1,32,h-2)
    } else {
      rect('#fff0c48c',114,1,27,27)
      rect('#f4d89766',114,h-20,27,19)
      rect('#57351d',18,h-16,27,2)
      for(const u of [25,38]){
        rect('#57351d',u-1,h-35,2,17)
        ctx.fill(new Path2D('M'+(u-4)+' '+(h-30)+'l4 -9 4 9z'))
      }
      if ((i===1 && j===1) || (i===0 && j===2)) {
        rect('#fff7e7',163,19,74,50)
        rect('#342a21',170,24,40,4)
        rect('#453421',170,31,56,1)
        for (let b=170; b<229; b+=1+random()*4) rect('#322c26',b,37,random()*2+1,20)
        ctx.fillStyle='#161819';ctx.font='6px monospace';ctx.fillText('LOT  74102  2B',170,65)
      }
    }
    ctx.restore()
  }
  for(const x of [91,414]) {
    rect('#493523',x,0,6,512)
    rect('#927253',x+1,0,1,512)
  }
  if(!top) {
    const shadow=ctx.createLinearGradient(0,0,0,512)
    shadow.addColorStop(0,'#3b1d0910');shadow.addColorStop(.8,'#1d130b08');shadow.addColorStop(1,'#180c0344')
    rect(shadow,0,0,512,512)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

const cube = new T.BoxGeometry()
const matrix = new T.Matrix4()
const tint = new T.Color()
function paint(mesh, i, x, y, z, w, h, d, color) {
  matrix.makeScale(w,h,d).setPosition(x,y,z)
  mesh.setMatrixAt(i,matrix)
  if(color !== undefined) mesh.setColorAt(i,tint.set(color))
}
function batch(parent, geo, mat, n) {
  const mesh = new T.InstancedMesh(geo, mat, n)
  parent.add(mesh)
  mesh.frustumCulled=false
  return mesh
}

export function buildRacks(parent) {
  const metal = new T.MeshLambertMaterial()
  // Local shelter darkens recessed rows and the return faces under a shelf.
  // The opened side becomes brighter as the viewer removes neighbouring racks.
  const cutLow={value:-63},cutHigh={value:66}
  const shadeRack=shader=>{
    shader.uniforms.cutLow=cutLow
    shader.uniforms.cutHigh=cutHigh
    shader.vertexShader='uniform float cutLow,cutHigh;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vec3 p = instanceMatrix[3].xyz;
      float edge = min(min(p.z-max(cutLow,-40.),min(30.,cutHigh)-p.z),min(p.x+28.,36.-p.x));
      float exposure = 1.-smoothstep(.4,5.,edge);
      float top = max(0.,normal.y);
      float shade = mix(.32,.98,exposure) * (1.-.57*top);
      shade *= mix(1.,.66,smoothstep(36.,110.,distance(cameraPosition,p)));
      vColor.rgb *= mix(shade,1.,step(1.1,vColor.b));
    `)
  }
  metal.onBeforeCompile=shadeRack
  const beams = [], lines = [], lineColors=[]
  const box=(...args)=>beams.push(args)
  const line=(a,b,c,d,e,f,hex)=>{
    lines.push(a,b,c,d,e,f)
    tint.set(hex)
    lineColors.push(tint.r,tint.g,tint.b,tint.r,tint.g,tint.b)
  }
  const top = shelfY(LEVELS)+1.98
  for(let id=1;id<=LANES;id++) {
    const center=laneZ(id)
    for (const side of [-1,1]) {
      const z=center+side*1.75
      for(let i=0;i<=BAYS;i++){
        const x=-28+i*2
        for(const edge of [-.635,.635]) {
          box(x,top/2,z+edge,.074,top,.074,i === 0 ? 0x8e9aaf:0x465573)
          box(x,.15,z+edge,.14,.30,.14,0x252d39)
        }
        for(let h=0;h<=LEVELS;h++){
          const y=shelfY(h+1)-.095
          box(x,y,z,.058,.076,1.34,0x708398)
          if(h === LEVELS)continue
          const s=h%2?1:-1
          line(x,y,z-.627*s,x,y+2,z+.627*s,0x5c6e82)
          if(i===0 || i===BAYS || i%8===0) line(x,y,z+.627*s,x,y+2,z-.627*s,0x5a6476)
        }
      }
      for(let l=1;l<=LEVELS+1;l++){
        const y=shelfY(l)-.056
        for(const edge of [-.632,.632]) {
          box(4,y,z+edge,64.1,.105,.08,0x22539f)
          line(-28,y+.037,z+edge*1.067,36,y+.037,z+edge*1.067,0x5988ce)
        }
        for(const dz of [-.39,.39]) box(4,y-.015,z+dz,64,.085,.088,0x4e6584)
      }
      for(let x=-28;x<=36;x+=8){
        box(x,top,center+side*.87,.12,.15,1.74,0x39445c)
        if(x<36) line(x,top,z-.58,x+8,top,z+.58,0x4d5e76)
      }
    }
    box(2.55,.045,center,68,.09,.36,0x333f50)
    box(2.55,.12,center,68,.08,.113,0xc0cbd6)
    box(2.55,top+.12,center,68,.19,.115,0x43546b)
    for(const x of [-31.4,35.6]) box(x,.25,center,.32,.34,.3,0xffab31)
  }
  const steel = batch(parent,cube,metal,beams.length)
  beams.forEach((args,i)=>paint(steel,i,...args))
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  geom.setAttribute('color',new T.Float32BufferAttribute(lineColors,3))
  parent.add(new T.LineSegments(geom,new T.LineBasicMaterial({vertexColors:true, transparent:true,opacity:.37})))

  const items = inventory().sort((a,b)=>Number(b.dynamic)-Number(a.dynamic))
  const dynamic = items.filter(i=>i.dynamic)
  const sides = new T.MeshLambertMaterial({map:cartonTexture(false)})
  const lid = new T.MeshLambertMaterial({map:cartonTexture(true)})
  sides.onBeforeCompile=lid.onBeforeCompile=shadeRack
  const cartons=batch(parent,cube,[sides,sides,lid,sides,sides,sides],items.length)
  const boards=batch(parent,cube,metal,items.length*4)
  function move(i, loc) {
    const {x,y,z}=loc, item=items[i]
    paint(cartons,i,x,y+.145+item.height*.5,z,1.51,item.height,1.05)
    paint(boards,4*i,x,y+.116,z,1.62,.058,1.14,0xc29c71)
    for(let j=-1;j<=1;j++) paint(boards,4*i+j+2,x+j*.69,y+.044,z,.145,.088,1.13,0x9d7049)
  }
  items.forEach((item,i)=>{
    move(i,item)
    const shade = (.66+.31*((item.seed>>>18)%100)/100) * (.79+.2*item.level/LEVELS)
    cartons.setColorAt(i,tint.setHex([0xfffdf5,0xfff7f2,0xf2f0ef,0xffefdc][item.seed%4]).multiplyScalar(shade))
  })
  cartons.instanceMatrix.setUsage(T.DynamicDrawUsage)
  boards.instanceMatrix.setUsage(T.DynamicDrawUsage)
  // The moving pallets always reside in the leading 14 instances.
  cartons.boundingSphere=new T.Sphere(new T.Vector3(),75)
  let selected=-1
  const original=new T.Color()
  const byCode=new Map(items.map((item,i)=>[item.code,i]))
  const outline=new T.LineSegments(new T.EdgesGeometry(cube),new T.LineBasicMaterial({color:0x80d2ff}))
  outline.visible=false
  parent.add(outline)
  function selection(item) {
    if(selected>=0) cartons.setColorAt(selected,original)
    selected=item ? byCode.get(item.code) : -1
    outline.visible=!!item
    if(item){
      cartons.getColorAt(selected,original)
      cartons.setColorAt(selected,new T.Color(.06,.32,3.9))
      outline.scale.set(1.54,item.height+.02,1.08)
      updateOutline(item,item)
    }
    if(cartons.instanceColor)cartons.instanceColor.needsUpdate=true
  }
  function updateOutline(item,loc) {
    outline.position.set(loc.x,loc.y+.145+item.height*.5,loc.z)
  }
  function update(cranes) {
    dynamic.forEach((item,i)=>{
      const loc=position(item,cranes[item.id-1])
      move(i,loc)
      if(selected===i) updateOutline(item,loc)
    })
    for(const [mesh,stride] of [[cartons,1],[boards,4]]){
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,16*stride*dynamic.length)
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  return {cartons, items, dynamic, selection, update,cut(low,high){cutLow.value=low;cutHigh.value=high}}
}
