// Metres, +Y up. The main track is a pair of closed racetracks around the
// inspection mezzanine. Branches are on the same 8.5 m pitch as the docks.
const cx = -74, straight = 90, deck = 4.7, outer = 6, inner = 4.4
const perimeter = r => 4 * straight + 2 * Math.PI * r
const sides = [-1, 1]
const blue = 0x176cb2, navy = 0x1a3854, cyan = 0x37b7c9, amber = 0xf5b823
const dark = 0x1c2631, rubber = 0x33404b, steel = 0x8798a7, zinc = 0xc2cdd4
const landings = [-65,-22,22,65]
const pi = Math.PI, half = pi / 2
const sin = Math.sin, cos = Math.cos
const two = i => String(i).padStart(2, '0')

// Tangent angle is measured from +X toward +Z. The left straight travels north.
function track(r, p) {
  if (p < straight * 2) return [cx - r, p - straight, half]
  p -= straight * 2
  if (p < pi * r) return [cx - r * cos(p / r), straight + r * sin(p / r), half - p / r]
  p -= pi * r
  if (p < straight * 2) return [cx + r, straight - p, -half]
  p = (p - straight * 2) / r
  return [cx + r * cos(p), -straight - r * sin(p), -half - p]
}

export function buildSortation(parent, T) {
  const solids = [], lamps = [], shadows = [], loads = [], groups = []
  const steelwork = new T.MeshLambertMaterial()
  const cube = new T.BoxGeometry(), matrix = new T.Matrix4(), tint = new T.Color()
  const group = new T.Group()
  group.name = 'Parcel sortation'
  parent.add(group)
  const box = (...args) => solids.push(args)
  const shade = (x,z,w,d,a=0) => shadows.push([0x040a13,x,.024,z,w,1,d,a])
  // A local X axis in the belt direction keeps the same transforms for
  // horizontal, banking and inclined sections, including the load labels.
  function orient(m,x,y,z,w,h,d,a=0,p=0) {
    const u = cos(a), v = sin(a), c = cos(p), s = sin(p)
    return m.set(u*c*w,-u*s*h,-v*d,x, s*w,c*h,0,y, v*c*w,-v*s*h,u*d,z, 0,0,0,1)
  }
  function batch(name, parts, geometry=cube, material=steelwork) {
    const mesh = new T.InstancedMesh(geometry, material, parts.length)
    mesh.name = name
    parts.forEach(([color,...rest],i)=>{
      mesh.setMatrixAt(i,orient(matrix,...rest))
      mesh.setColorAt(i,tint.setHex(color))
    })
    group.add(mesh)
    return mesh
  }
  function beam(color, a, b, h, d=h) {
    const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2]
    box(color,a[0]+x/2,a[1]+y/2,a[2]+z/2,Math.hypot(x,y,z),h,d,
        Math.atan2(z,x),Math.atan2(y,Math.hypot(x,z)))
  }
  function leg(x,z,h,width=.145) {
    box(steel,x,h/2,z,width,h,width)
    box(navy,x,.12,z,width*2.1,.235,width*2.1)
    box(dark,x,.04,z,width*2.8,.08,width*2.8)
    box(amber,x,.48,z,width+.009,.26,width+.009)
    shade(x,z,1.2,1.2)
  }

  // Continuous swept profiles. From above, the curved blue edges and the
  // straight belt sections have exactly the same gauge.
  const stripPos=[], stripColor=[], stripIndex=[]
  function strip(color,r,width,y,h) {
    tint.setHex(color)
    const first=stripPos.length/3, n=24
    for(const side of sides) for(let i=0;i<=n;i++) {
      const angle=pi*i/n, dx=side*cos(angle), dz=-side*sin(angle)
      for(const [dr,dy] of [[-1,0],[1,0],[1,-h],[-1,-h]]) {
        const radius=r+dr*width/2
        stripPos.push(cx+dx*radius,y+dy,-side*straight+dz*radius)
      }
    }
    const count=2*(n+1)
    for(let i=0;i<count;i++) for(let j=0;j<4;j++) {
      const a=first+i*4, b=first+((i+1)%count)*4, k=(j+1)%4
      // Each face has its own vertices to preserve crisp sheet-metal edges.
      for(const p of [a+j,a+k,b+k,b+j]) {
        stripColor.push(tint.r,tint.g,tint.b)
        stripIndex.push(p)
      }
    }
  }
  function finishProfiles() {
    const geometry=new T.BufferGeometry(), xyz=[], indices=[]
    for(const p of stripIndex) xyz.push(stripPos[3*p],stripPos[3*p+1],stripPos[3*p+2])
    for(let i=0;i<stripIndex.length;i+=4) indices.push(i,i+1,i+2,i,i+2,i+3)
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(stripColor,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    mesh.name='Twin sorter · swept decks'
    group.add(mesh)
  }
  for(const radius of [inner,outer]) {
    strip(navy,radius,1.58,deck-.17,.37)
    strip(rubber,radius,1.42,deck,.17)
    for(const s of sides) {
      strip(blue,radius+s*.744,.093,deck+.005,.295)
      strip(s<0?cyan:zinc,radius+s*.744,.077,deck+.021,.018)
    }
    const n=Math.round(perimeter(radius)/1.25)
    for(let i=0;i<n;i++) {
      const [x,z,a]=track(radius,perimeter(radius)*i/n)
      box(dark,x,deck+.004,z,.042,.008,1.38,a)
      box(steel,x+.035*cos(a),deck+.004,z+.035*sin(a),.019,.009,1.38,a)
    }
  }
  strip(steel,2.91,1.36,4.07,.18)
  strip(navy,2.28,.09,4,.22)
  for(const s of sides) {
    const x=cx+s*2.28
    let start=-straight
    for(const z of [...landings,straight+1]) {
      const end=z-1, steps=Math.ceil((end-start)/2.25)
      for(let i=0;i<=steps;i++) {
        const p=start+(end-start)*i/steps
        box(amber,x,4.59,p,.058,1.07,.066)
        box(navy,x,4.135,p,.16,.13,.108)
      }
      for(const h of [4.51,5.09])box(amber,x,h,(start+end)/2,.064,.068,end-start)
      start=z+1
    }
    for(let i=0;i<16;i++) {
      const a=pi*i/16, b=pi*(i+1)/16
      const x0=cx+2.28*cos(a), z0=s*(straight+2.28*sin(a))
      if(i%4===0)box(amber,x0,4.59,z0,.066,1.07,.066)
      for(const h of [4.51,5.09])beam(amber,[x0,h,z0],[cx+2.28*cos(b),h,s*(straight+2.28*sin(b))],.066)
    }
  }
  finishProfiles()

  // Catwalks, access stairs, grated bridges and the A-frames beneath the sorter.
  for(const s of sides) {
    const x=cx+s*5.2
    shade(x,0,6.5,186)
    for(let i=-21;i<=21;i++) {
      const z=i*4.25
      for(const dx of [-1.35,1.35]) leg(x+dx,z,4.02,.195)
      box(navy,x-s*.75,3.985,z,5.055,.26,.192)
      box(blue,x,4.145,z,3.32,.114,.25)
      for(const dx of [-1,1]) beam(steel,[x+dx*1.35,2.24,z],[x+dx*.17,3.89,z],.12)
      if(i%2===0 && i<21) beam(steel,[x+s*1.35,.33,z],[x+s*1.35,3.84,z+4.25],.082)
      for(let j=0;j<4;j++) box(0x506574,x-s*2.29,4.078,z+j*1.0625,1.2,.017,.064)
    }
    for(const direction of sides) {
      shade(cx+s*3,direction*93,8.5,8.4)
      for(const r of [3,6]) leg(cx+s*r*.5,direction*(90+r*.866),4.07,.19)
    }
  }
  for(const z of landings) {
    const direction=Math.sign(z)
    box(steel,cx,3.981,z,4.57,.18,2.1)
    for(let j=0;j<23;j++) {
      const offset=direction*(1.15+j*.291), h=4.07*(23-j)/24
      box(navy,cx,h-.055,z+offset,1.72,.11,.31)
      box(amber,cx,h,z+offset+direction*.132,1.66,.016,.035)
      if(j%4===0)for(const s of sides)box(amber,cx+s*.85,h+.49,z+offset,.055,1.02,.055)
    }
    for(const s of sides) {
      const x=cx+s*.85
      beam(amber,[x,5.02,z+direction*.96],[x,1,z+direction*7.81],.065)
      beam(steel,[x,3.92,z+direction*.96],[x,.11,z+direction*7.81],.16,.08)
      leg(cx+s*1.86,z,3.9)
      for(const h of [4.51,5.09]) {
        box(amber,cx+s*1.565,h,z+direction,1.43,.065,.065)
        box(amber,cx+s*1.14,h,z-direction,2.28,.065,.065)
      }
    }
    shade(cx,z+direction*4,3.3,9.1)
  }

  // All station placards share one atlas, including the bridge identifiers.
  const atlas=document.createElement('canvas')
  atlas.width=atlas.height=1024
  const pen=atlas.getContext('2d'), coords=[], uvs=[], faces=[]
  function placard(text,x,y,z,w,h,front,accent) {
    const slot=coords.length/12, col=slot%4, row=Math.floor(slot/4)
    pen.save()
    pen.translate(col*256,row*64)
    pen.fillStyle='#102539'
    pen.fillRect(0,0,256,64)
    pen.fillStyle=accent
    pen.fillRect(0,0,10,64)
    pen.fillRect(14,55,228,3)
    pen.fillStyle='#f3fbff'
    pen.textAlign='center'
    pen.font='bold 37px Arial, sans-serif'
    pen.fillText(text,132,43,215)
    pen.restore()
    const ux=front===0?w/2:0, uz=front===0?0:-front*w/2
    coords.push(x-ux,y-h/2,z-uz,x+ux,y-h/2,z+uz,x+ux,y+h/2,z+uz,x-ux,y+h/2,z-uz)
    const u=col*.25,v=1-row/16
    uvs.push(u,v-1/16,u+.25,v-1/16,u+.25,v,u,v)
    const i=slot*4
    faces.push(i,i+1,i+2,i,i+2,i+3)
  }
  // Optical bridges have diagonal top trusses, scan windows and separate
  // through-beam heads over each of the four lines.
  const bridges=[-85,-51,-17,0,17,51,85]
  bridges.forEach((z,i)=>{
    for(const s of sides) {
      const x=cx+s*7.37
      leg(x,z,7.72,.277)
      box(blue,x,5.72,z,.355,3.77,.39)
      box(amber,x,6.41,z,.365,.105,.405)
      box(navy,x,7.275,z,.551,.92,.69)
      lamps.push([0x52f8da,x,7.958,z,.136,.363,.136])
      for(const r of [inner,outer]) {
        box(steel,cx+s*r,6.75,z,.25,.48,.25)
        box(navy,cx+s*r,6.427,z,.72,.258,.54)
        lamps.push([0x7ae9f9,cx+s*r,6.28,z,.656,.055,.34])
      }
    }
    for(const y of [6.94,7.76])box(blue,cx,y,z,15.1,.165,.458)
    for(let j=0;j<16;j++) {
      const x=cx-7.36+.92*j
      beam(zinc,[x,j%2?7.72:7,z],[x+.92,j%2?7:7.72,z],.109,.14)
    }
    box(navy,cx,7.35,z+.232,4.25,1.16,.109)
    placard('SORT   /   '+two(i+1),cx,7.35,z+.293,4.16,1.09,0,'#43ecc6')
    box(navy,cx-7.566,7.31,z,.102,.886,3.14)
    placard('SCAN   '+two(i+1),cx-7.622,7.31,z,3.04,.823,-1,'#4ab6ff')
  })

  // Transfer arms start flush with the sorter. The narrow upper ends follow
  // the incoming belt, then the flow straightens before the terminal scanner.
  const rise=deck-1.06, start=6.86, run=5.74, skew=3.25
  const diagonal=Math.hypot(run,skew), ramp=Math.hypot(diagonal,rise)
  const station=start+run, terminal=16.29, length=terminal-station
  const spurZ = i => 4.25+8.5*i
  for(const side of sides) for(const end of sides) for(let i=0;i<11;i++) {
    const z=end*spurZ(i), z0=z-end*skew, inbound=side===end
    const a=Math.atan2(end*skew,side*run), p=-Math.atan2(rise,diagonal)
    const foot=cx+side*station, head=cx+side*start, exit=cx+side*terminal
    const x=(foot+head)/2, mid=(z0+z)/2, desk=(foot+exit)/2
    const edge=inbound?blue:0x128c99
    shade(x,mid,7.9,2.65,a)
    shade(desk,z,4.8,2.73)
    box(navy,x,2.704,mid,ramp+.18,.275,1.39,a,p)
    box(rubber,x,2.836,mid,ramp+.178,.073,1.266,a,p)
    box(steel,head-side*.251,deck-.06,z0,.882,.115,1.27)
    box(navy,desk, .837,z,length,.255,1.526)
    box(dark,desk, .976,z,length,.074,1.465)
    for(let k=0;k<24;k++)box(k%4?zinc:steel,foot+side*length*(k+.5)/24,1.031,z,.118,.064,1.372)
    for(let k=1;k<=14;k++) {
      const t=k/15
      box(k%3?0x596b77:0xb9c8ca,head+side*run*t,deck-rise*t+.01,z0+end*skew*t,.043,.023,1.194,a,p)
    }
    for(const s of sides) {
      const dx=-s*.675*sin(a), dz=s*.675*cos(a)
      box(edge,x+dx,2.912,mid+dz,ramp+.16,.319,.098,a,p)
      box(zinc,x+dx,3.09,mid+dz,ramp+.142,.042,.097,a,p)
      box(edge,desk,.983,z+s*.731,length,.265,.089)
      for(const offset of [.3,length-.25])leg(foot+side*offset,z+s*.665,.772,.104)
      leg(x+dx,mid+dz,2.585,.098)
      box(steel,exit-side*.72,1.66,z+s*.797,.158,1.91,.147)
      box(amber,exit-side*.72,1.61,z+s*.797,.174,.239,.153)
    }
    box(navy,exit-side*.702,2.511,z,1.504,.362,1.789)
    box(edge,exit-side*.691,2.691,z,1.566,.095,1.88)
    box(0x101b27,exit-side*.116,1.701,z,.061,1.326,1.511)
    lamps.push([inbound?0x6cc7ff:0x56f4c8,exit-side*1.473,2.492,z,.045,.137,1.598])
    const id=end<0?12-i:13+i
    placard((inbound?'IN   ':'OUT ')+two(id),exit+side*.056,2.512,z,1.723,.405,side,inbound?'#58aaff':'#45dcc6')
    for(const s of sides)box(0xe9bc4e,desk,.022,z+s*1.31,4.25,.021,.083)
    for(let k=0;k<6;k++)box(0xe9bc4e,exit+side*.313,.022,z-.996+k*.398,.459,.021,.151,.62)
  }

  const map=new T.CanvasTexture(atlas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const labels=new T.BufferGeometry()
  labels.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  labels.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  labels.setIndex(faces)
  group.add(new T.Mesh(labels,new T.MeshBasicMaterial({map,toneMapped:false})))
  batch('Mezzanine · fixtures',solids)
  batch('Scanner windows',lamps,cube,new T.MeshBasicMaterial({toneMapped:false}))
  const data=new Uint8Array(32*32*4).fill(255)
  for(let i=0;i<1024;i++) {
    const edge=Math.max(Math.abs(i%32-15.5),Math.abs((i>>5)-15.5))
    data[i*4+3]=Math.round(153*T.MathUtils.smoothstep(15.5-edge,0,12))
  }
  const ao=new T.DataTexture(data,32,32)
  ao.magFilter=ao.minFilter=T.LinearFilter
  ao.needsUpdate=true
  batch('Sortation · contact shadows',shadows,new T.PlaneGeometry().rotateX(-half),
    new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false}))

  // Each parcel occupies a slot on the master clock, including its transfer
  // onto a spur. Advancing, pausing or replaying a ROS snapshot is deterministic.
  const colors=[0xe2ab73,0xdaa365,0xb67c48,0xcd9056,0xf0c992]
  const tubs=[0x1c90c9,0xff9e28,0x29a898,0x416cdc,0xe46649]
  for(const radius of [outer,inner]) {
    const count=radius===outer?132:114
    for(let i=0;i<count;i++) {
      const begin=loads.length, seed=i*13+(radius===outer?1:11)
      const tote=seed%4===0, w=tote ? .849 : .535+.092*(seed%6), d=tote ? .682 : .429+.071*(seed%5)
      const h=tote ? .522 : .299+.084*(seed%5), color=(tote?tubs:colors)[seed%5]
      loads.push([color,0,h/2,0,w,h,d])
      if(tote) {
        loads.push([navy,0,h-.056,0,w+.058,.082,d+.056],[color,0,h+.008,0,w+.044,.049,d+.04])
        for(const s of sides) loads.push([dark,0,h-.164,s*d/2,w*.32,.057,.009])
      } else {
        loads.push([0xe9bd88,0,h+.003,0,w+.001,.011,.093])
        for(const s of sides) loads.push([0xe9bd88,s*w/2,h-.057,0,.008,.115,.093])
      }
      loads.push([0xfffaea,.094,h+.036*tote+.012,.122,.208,.012,.126])
      loads.push([dark,.12,h+.036*tote+.02,.118,.032,.006,.095])
      groups.push({begin,end:loads.length,radius,phase:i*perimeter(radius)/count,arm:radius===outer&&i%2?(i*7)%11:-1})
    }
  }
  const parcels=batch('Sorted parcels and totes',loads)
  parcels.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parcels.frustumCulled=false
  function placement(slot,x,y,z,a,p=0) {
    const u=cos(a), v=sin(a), c=cos(p), s=sin(p)
    for(let i=slot.begin;i<slot.end;i++) {
      const [,dx,dy,dz,w,h,d]=loads[i]
      const along=dx*c-dy*s
      matrix.set(u*c*w,-u*s*h,-v*d,x+u*along-v*dz,
        s*w,c*h,0,y+dx*s+dy*c, v*c*w,-v*s*h,u*d,z+v*along+u*dz, 0,0,0,1)
      parcels.setMatrixAt(i,matrix)
    }
  }
  const rampYaw=Math.atan2(run,skew), rampPitch=Math.atan2(rise,diagonal)
  const hidden=new T.Matrix4().makeScale(0,0,0).setPosition(cx,3,0)
  function transfer(slot,p) {
    const cycle=perimeter(outer)/2
    const distance=(p+pi*outer/2)%cycle-cycle/2
    const side=p+pi*outer/2<cycle || p+pi*outer/2>=cycle*2 ? -1:1
    const z=-side*distance
    const end=z<0?-1:1
    const t=Math.abs(z)-(spurZ(slot.arm)-skew)
    const excess=t-(start-outer)
    const direction=side===end?-1:1
    const enter=T.MathUtils.smoothstep(t,-.26,start-outer)
    const leave=T.MathUtils.smoothstep(excess,ramp-.4,ramp+.37)
    const angle=-side*half+direction*(rampYaw*enter+(half-rampYaw)*leave)
    const slope=-direction*rampPitch*T.MathUtils.smoothstep(excess,-.33,.33)*(1-leave)
    if(t<=0)placement(slot,cx+side*outer,deck+.01,z,angle)
    else if(excess<0)placement(slot,cx+side*(outer+t),deck+.01,end*(spurZ(slot.arm)-skew),angle,slope)
    else if(excess<ramp) {
      const f=excess/ramp
      placement(slot,cx+side*(start+run*f),deck+.013-rise*f,end*(spurZ(slot.arm)-skew*(1-f)),angle,slope)
    } else if(excess<ramp+length-.64) {
      placement(slot,cx+side*(station+excess-ramp),1.065,end*spurZ(slot.arm),angle,slope)
    } else {
      for(let i=slot.begin;i<slot.end;i++)parcels.setMatrixAt(i,hidden)
    }
  }
  let previous
  function update(time) {
    if(!Number.isFinite(time)||time===previous)return
    previous=time
    for(const slot of groups) {
      const p=T.MathUtils.euclideanModulo(slot.phase+time*(slot.radius===outer?1.83:-2.12),perimeter(slot.radius))
      if(slot.arm>=0)transfer(slot,p)
      else {
        const [x,z,a]=track(slot.radius,p)
        placement(slot,x,deck+.01,z,a)
      }
    }
    parcels.instanceMatrix.needsUpdate=true
  }
  update(0)
  return {update}
}

