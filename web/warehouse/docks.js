// Section through the west loading apron. The dock is at y=0, the yard 1.18 m below.
const yard = -1.18, face = -116
const black = 0x161e2a, rubber = 0x202327, grey = 0x798896, silver = 0xc4cfd8
const yellow = 0xffbd25, white = 0xeff2ed, blue = 0x1864b8, teal = 0x008d99
const orange = 0xe96728, navy = 0x1d3654, glass = 0x173148
const sides = [-1, 1]
const parked = [1, 3, 4, 7, 9, 10, 12, 14, 16, 17, 20, 21, 23]

export function buildDocks(parent, T) {
  const group = new T.Group()
  group.name = '01–12 Receiving · 13–24 Shipping'
  parent.add(group)
  const cube = new T.BoxGeometry()
  const floor = new T.PlaneGeometry().rotateX(-Math.PI / 2)
  const satin = new T.MeshLambertMaterial()
  const enamel = new T.MeshStandardMaterial({roughness:.34, metalness:.14})
  const aluminium = new T.MeshStandardMaterial({roughness:.45, metalness:.23})
  const unlit = new T.MeshBasicMaterial({toneMapped:false})
  const batches = []
  function instances(name, geometry = cube, material = satin) {
    const rows = []
    batches.push({name, geometry, material, rows})
    return (color, x, y, z, w=1, h=1, d=1, rx=0, ry=0, rz=0) =>
      rows.push([color, x, y, z, w, h, d, rx, ry, rz])
  }
  const box = instances('Dock structures and fittings')
  const steel = instances('Pressed steel', cube, aluminium)
  const paint = instances('Enamel', cube, enamel)
  const lamp = instances('LED indicators', cube, unlit)
  const line = instances('Apron paint', floor, new T.MeshLambertMaterial({
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }))
  const shade = instances('Contact shadows', floor, shadowMaterial(T))
  const wheel = instances('Tyres and hubs', wheelGeometry(T), new T.MeshLambertMaterial({vertexColors:true}))
  const tank = instances('Fuel tanks', new T.CylinderGeometry(.5,.5,1,12).rotateZ(Math.PI/2), aluminium)
  const steering = instances('Trolley wheels', new T.CylinderGeometry(.5,.5,1,8).rotateX(Math.PI/2))
  // Cross sections of the tractor in local metres [height, front, back, half width].
  const sleeper = instances('Tractor shells', shell(T, [
    [.65,1.06,-1.2,1.18], [1.97,1.08,-1.2,1.24],
    [2.93,.89,-1.2,1.21], [3.16,.75,-1.18,1.19]
  ]), enamel)
  const fairing = instances('Roof fairings', shell(T, [
    [3.14,.74,-1.17,1.18], [3.4,.52,-1.17,1.15],
    [3.8,-.04,-1.14,1.12], [3.94,-.59,-1.12,1.09]
  ]), enamel)
  const hood = instances('Sloping bonnets', shell(T, [
    [.77,2.59,.96,.89], [1.46,2.56,.96,.88], [1.92,1.04,.96,.98]
  ]), enamel)
  const signs = []

  function tractorTrailer(z, index) {
    // Positive local U points out from the building. The trailer is 13.60 × 2.55 m.
    const x = u => face - u
    const local = emit => (c,u,v,w,a,b,d,rx,ry,rz) => emit(c,x(u),yard+v,z+w,a,b,d,rx,ry,rz)
    const part = local(box), trim = local(steel), coat = local(paint), light = local(lamp)
    const cab = [teal, white, orange, navy, blue, silver, teal, white, navy, orange, teal, white, blue][index]
    const trailer = [white,navy,silver,teal,white,silver,navy,teal,white,silver,navy,white,teal][index]
    const stripe = trailer === navy ? teal : trailer === teal ? white : cab === white ? blue : cab
    const long = index % 3 !== 1, pivot = long ? 15.68 : 15.5, end = pivot + (long ? 2.62 : 1.12)
    shade(0x030814, x(end/2-.28), yard+.025, z-.35, end+3.1, 1, 4.5)
    shade(0x050a12, x(end/2), yard+.026, z, end+.1, 1, 2.76)
    part(black, 7.27, 1.08, 0, 13.55,.24,1.14)
    part(black, 13.8,.71,0,5.42,.42,1.55)
    // Open cargo bay behind the dock seal. The final two metres expose the freight.
    coat(trailer,8.29,2.61,0,11.56,2.78,2.515)
    part(0x303a47,2.505,2.61,0,.03,2.72,2.42)
    part(grey,1.49,1.238,0,2.03,.045,2.42)
    for(const s of sides) {
      coat(trailer,1.49,2.61,s*1.219,2.03,2.78,.077)
      light(0xe3ecf3,1.51,3.95,s*.807,1.76,.034,.05)
      if(s<0 && index%3===0) continue
      const v=s*.58, n=3+((index+s+4)%3)
      part(0xb08753,1.72,1.337,v,1.21,.155,1.025)
      for(let j=0;j<n;j++) for(const k of sides)
        part(index%4===1?0x758999:0xc1945f,1.72,1.586+j*.353,v+k*.249,1.166,.341,.486)
      for(const k of sides) part(0x26303a,1.72,1.414+n*.1765,v+k*.327,1.18,n*.353,.022)
      part(white,1.13,1.59+(n-1)*.353,v+.13,.023,.183,.256)
    }
    trim(silver,7.28,1.18,0,13.6,.15,2.55)
    trim(0xd2dbe3,7.28,4,0,13.6,.091,2.55)
    part(white,7.28,4.05,0,13.47,.021,2.41)
    for(let j=0;j<15;j++) trim(silver,1+j*.89,4.069,0,.039,.021,2.45)
    coat(stripe,12.13,4.079,0,.62,.022,2.41)
    coat(stripe,12.71,4.079,0,.196,.022,2.41)
    for(const s of sides) {
      for(let j=0;j<52;j++) part(trailer,.66+j*.259,2.59,s*1.263,.048,2.69,.024)
      for(const u of [.53,14.03]) trim(silver,u,2.59,s*1.261,.093,2.79,.042)
      coat(stripe,7.28,1.59,s*1.28,13.45,.29,.014)
      coat(stripe,7.28,1.86,s*1.28,13.45,.058,.014)
      for(const u of [1.05,1.57,2.09]) coat(stripe,u+.65,2.81,s*1.28,.28,1.65,.014,0,0,.48)
      for(let j=0;j<12;j++) part(j%2 ? white : 0xc73527,.92+j*1.14,1.18,s*1.28,.9,.071,.015)
      for(const u of [1.2,5.7,9.7,13.59]) light(0xffa02c,u,1.29,s*1.283,.18,.055,.02)
      trim(grey,9.94,.69,s*.93,.13,.86,.135)
      part(rubber,9.94,.264,s*.93,.31,.095,.25)
      for(const h of [.51,.81]) trim(silver,8.01,h,s*1.15,5.7,.144,.075)
      for(const u of [5.38,8,10.66]) trim(grey,u,.8,s*1.11,.054,.62,.062)
      for(const u of [1.32,11.16]) part(rubber,u,.52,s*1.01,.065,.8,.46)
      for(const u of [2.02,3.26,4.5,11.9,13.22,pivot+(long?1.64:.03)]) {
        wheel(0xffffff,x(u),yard+.522,z+s*(u>=pivot?1.067:1.025),1,1,1,s<0?Math.PI:0)
        shade(0x03070d,x(u),yard+.027,z+s*1.02,.87,1,.61)
      }
      if(long) {
        coat(cab,pivot+1.63,1.18,s*1.02,1.91,.268,.48)
        part(rubber,pivot+1.63,1.041,s*1.018,1.21,.045,.45)
        coat(cab,pivot+2.38,.891,s*1.013,.45,.36,.46)
      } else {
        coat(cab,pivot,.623,s*1.19,2.33,1.14,.069)
        part(black,pivot,.56,s*1.231,1.32,1.088,.028)
      }
      tank(silver,x(14.14),yard+.576,z+s*.964,.72,.51,.51)
      for(const u of [13.9,14.37]) tank(black,x(u),yard+.576,z+s*.964,.046,.524,.524)
      // Door seams, glazing, mirrors and steps.
      part(black,pivot+.296,2.445,s*1.216,1.24,.928,.063)
      coat(glass,pivot+.296,2.452,s*1.254,1.116,.786,.028)
      trim(silver,pivot+.29,1.932,s*1.244,1.233,.027,.029)
      part(black,pivot-.31,1.58,s*1.235,.023,1.92,.028)
      part(black,pivot-.101,1.757,s*1.246,.24,.074,.033)
      part(black,pivot+.765,2.33,s*1.348,.073,.066,.42)
      part(black,pivot+.819,2.46,s*1.517,.161,.473,.162)
      coat(cab,pivot+.886,2.48,s*1.519,.072,.391,.169)
      if(long) for(const h of [.398,.618]) trim(silver,pivot+.26,h,s*1.104,1.28,.073,.308)
      for(const h of [1.27,1.39,1.51]) part(black,pivot-.84,h,s*1.244,.379,.036,.025)
      light(0xf5ffff,end+.041,.898,s*.968,.067,.159,.4)
      light(0xffaa35,end+.046,.891,s*1.205,.063,.166,.076)
      light(white,end+.037,.49,s*.982,.058,.085,.227)
      trim(silver,pivot-.845,3.53,s*.981,.078,.698,.106)
    }
    sleeper(cab,x(pivot),yard,z)
    fairing(cab,x(pivot),yard,z)
    if(long) hood(cab,x(pivot),yard,z)
    part(black,pivot+.986,2.459,0,.088,1.046,2.29,0,0,-.195)
    coat(glass,pivot+1.039,2.466,0,.036,.897,2.155,0,0,-.195)
    part(black,pivot+1.062,2.46,0,.025,.917,.035,0,0,-.195)
    part(black,pivot+.976,2.987,0,.39,.072,2.385)
    for(const s of sides) part(black,pivot+1.162,2.105,s*.54,.048,.032,.684,s*.138)
    for(let j=-2;j<=2;j++) light(0xffad37,pivot+1.146,3.04,j*.457,.074,.056,.143)
    coat(cab,end-.145,.638,0,.343,.617,2.45)
    const grilleH = long ? .843 : 1.29
    trim(silver,end+.024,.655+grilleH/2,0,.096,grilleH,1.432)
    part(black,end+.069,.655+grilleH/2,0,.036,grilleH-.093,1.327)
    for(let j=1;j<7;j++) trim(silver,end+.093,.66+j*grilleH/7,0,.032,.029,1.326)
    part(black,end+.04,.361,0,.084,.097,2.36)
    part(white,end+.057,.521,0,.041,.116,.451)
  }

  // Single-level staging, leaving a centre lane clear for each door.
  function skid(x,z,style) {
    shade(0x19283b,x,.022,z,1.79,1,1.52)
    for(const i of [-1,0,1]) box(0x9e743f,x,.061,z+.43*i,1.22,.122,.117)
    box(0xd2a468,x,.144,z,1.245,.047,1.038)
    if(style===0) {
      for(let j=0;j<4;j++){
        for(const i of [-1,0,1]) box(0xb38452,x,.227+.14*j,z+.42*i,1.18,.092,.121)
        box(0xd4a36d,x,.29+.14*j,z,1.24,.039,1.041)
      }
    } else if(style===1) {
      // Galvanised returnable crate, with a contrasting liner and corner posts.
      box(0x41617a,x,.673,z,1.143,1.002,.944)
      for(const s of sides) for(const k of sides) steel(silver,x+.583*s,.706,z+.485*k,.052,1.08,.052)
      for(const h of [.202,.703,1.211]) steel(silver,x,h,z,1.213,.046,1.016)
      for(const s of sides) for(let j=-2;j<3;j++) steel(grey,x+j*.213,.69,z+s*.487,.025,1.033,.031)
      box(white,x,.932,z+.505,.47,.242,.019)
    } else if(style===2) {
      for(let j=0;j<3;j++) for(const s of sides) {
        box(blue,x+.291*s,.344+.37*j,z,.548,.346,.883)
        box(navy,x+.291*s,.498+.37*j,z,.569,.068,.913)
        box(white,x+.291*s,.377+.37*j,z+.45,.264,.098,.022)
      }
    } else {
      const h = style===3 ? 1.32 : .924
      box(style===3?0xc6945f:0xe4e7e6,x,.168+h/2,z,1.162,h,.95)
      for(const s of sides) box(0x365269,x+.326*s,.169+h/2,z,.031,h+.01,.969)
      box(white,x-.067,.158+h*.78,z+.488,.318,.185,.019)
      box(black,x-.082,.151+h*.78,z+.499,.214,.055,.007)
    }
  }

  function jack(x,z) {
    shade(0x243247,x,.021,z,2.17,1,1.074)
    for(const s of sides) {
      box(yellow,x-.142,.129,z+.233*s,1.273,.094,.135)
      steering(black,x-.713,.069,z+.233*s,.125,.125,.101)
      steering(black,x+.662,.114,z+.11*s,.228,.228,.11)
      box(black,x+.836,1.137,z+s*.182,.046,.238,.04)
    }
    box(yellow,x+.489,.232,z,.287,.292,.621)
    box(black,x+.674,.349,z,.144,.398,.19)
    box(black,x+.751,.796,z,.053,.642,.053,0,0,-.235)
    for(const h of [1.03,1.242]) box(black,x+.836,h,z,.05,.046,.389)
  }

  function handTruck(x,z) {
    shade(0x243247,x,.021,z,.96,1,.93)
    for(const s of sides) {
      steering(black,x-.13,.146,z+s*.238,.292,.292,.084)
      box(orange,x,.738,z+s*.17,.047,1.358,.047,0,0,.107)
      box(rubber,x-.148,1.382,z+s*.17,.21,.048,.049)
    }
    for(const h of [.331,.708,1.061]) box(orange,x+.08-h*.107,h,z,.043,.041,.372)
    steel(silver,x+.22,.045,z,.45,.049,.468)
  }

  for(let id=1;id<=24;id++) {
    const z=(id-12.5)*8.5, inbound=id<=12, accent=inbound?blue:teal
    const index = parked.indexOf(id), open = index >= 0
    if(open) tractorTrailer(z,index)
    signs.push({id,z,inbound})
    box(0x848f9b,face-.047,-.592,z,.24,1.176,8.494)
    box(0xb7c3cb,face,4.53,z,.37,2.11,8.495)
    box(accent,face,5.427,z,.475,.332,8.5)
    steel(grey,face,5.644,z,.618,.105,8.5)
    // Recessed sectional door and transfer plate, rubber shelter and wheel guides.
    if(!open) {
      box(black,face,1.745,z,.185,3.49,3.4)
      for(let j=0;j<7;j++) box(0xd7dee6,face,.251+j*.498,z,.21,.469,3.31)
      for(let j=-1;j<=1;j++) {
        box(black,face,1.746,z+j*.871,.249,.278,.689)
        paint(glass,face,1.746,z+j*.871,.258,.22,.625)
      }
    } else {
      for(const s of sides) box(black,face-.31,1.583,z+s*1.45,.36,3.17,.419)
      box(black,face-.31,3.011,z,.36,.33,2.56)
      box(grey,face,3.3,z,.29,.359,3.234)
    }
    box(black,face-.327,3.396,z,.87,.46,4.24)
    box(accent,face-.782,3.524,z,.063,.156,4.252)
    box(black,face+1.144,.014,z,2.56,.033,2.303)
    steel(grey,face+1.125,.036,z,2.412,.031,2.111)
    steel(silver,face-.191,.047,z,.602,.025,2.112)
    if(open) steel(silver,face-.37,.063,z,.33,.022,2.114)
    for(const s of sides) {
      box(0xd0dae3,face,1.85,z+s*2.964,.37,3.7,2.57)
      for(let i=0;i<7;i++) box(0xb9c5cf,face-.192,2.5,z+s*(2.04+i*.33),.047,5.03,.081)
      steel(grey,face,2.659,z+s*4.19,.487,5.318,.105)
      box(rubber,face-.371,1.564,z+s*1.879,.779,3.166,.448)
      box(white,face-.768,1.51,z+s*1.867,.029,1.536,.074)
      box(black,face-.297,-.179,z+s*1.37,.44,.531,.411)
      box(yellow,face-.542,-.207,z+s*1.37,.054,.488,.159)
      steel(silver,face+.227,1.782,z+s*1.684,.095,3.56,.128)
      // High-visibility dock guards and bollards on both sides of the wall.
      for(const u of [1.08,3.74]) {
        box(black,face+u,.072,z+s*1.85,.299,.144,.275)
        box(yellow,face+u,.637,z+s*1.85,.125,1.209,.122)
      }
      for(const h of [.58,1.17]) box(yellow,face+2.411,h,z+s*1.85,2.731,.099,.099)
      box(yellow,face-.884,yard+.748,z+s*2.401,.202,1.496,.211)
      for(const h of [1.052,1.33]) box(black,face-.884,yard+h,z+s*2.401,.21,.126,.218)
      box(yellow,face-3.67,yard+.138,z+s*1.671,3.512,.213,.145)
      line(white,face-10.89,yard+.016,z+s*1.882,20.843,1,.127)
      line(yellow,face-2.456,yard+.016,z+s*2.609,4.521,1,.105)
      for(let j=0;j<7;j++) line(yellow,face-.603-j*.629,yard+.017,z+s*3.116,.146,1,1.163,0,s*.51)
      // Interior marshalling lanes.
      const centre=z+s*2.377
      for(const k of sides) line(white,-104.941,.013,centre+.879*k,10.442,1,.093)
      for(let j=0;j<6;j++) line(white,-110.114+j*2.085,.014,centre,.076,1,1.782)
      line(accent,-99.93,.016,centre,.372,1,1.676)
      if((id+s)%4!==0) {
        const count=1+(id*7+(s<0?2:0))%4
        for(let j=0;j<count;j++) skid(-109.07+2.084*j,centre, (id+(s<0?3:1)+(j===3?1:0))%5)
      }
      line(accent,-104.5,.016,z+s*.914,11.41,1,.074)
    }
    box(black,face-.332,2.131,z+2.56,.309,.961,.437)
    for(const s of sides) lamp((s===1)===open ? (open?0x38ffad:0xff9725) : 0x38404d,
      face-.505,2.13+s*.218,z+2.56,.062,.297,.275)
    box(navy,face,4.533,z,.634,1.42,3.844)
    lamp(0xffefca,face-.376,5.098,z,.356,.067,3.378)
    box(accent,face+.526,1.37,z-2.92,.38,.955,.679)
    box(black,face+.721,1.548,z-2.92,.055,.368,.526)
    lamp(0x8beaf7,face+.751,1.543,z-2.92,.015,.261,.453)
    shade(0x1c2735,face+1.073,.024,z,5.313,1,8.496)
    shade(0x10192a,face-1.39,yard+.024,z,4.5,1,8.494)
    line(white,face-21.28,yard+.017,z,.116,1,3.889)
    line(yellow,face-24.973,yard+.017,z,.105,1,8.467)
    for(let j=0;j<4;j++) line(white,face-8.3-3.8*j,yard+.017,z,1.5,1,.076)
    line(yellow,-97.42,.014,z,.143,1,8.47)
    line(white,-98.718,.014,z,.089,1,5.778)
    const step=inbound?1:-1
    line(white,-104.321,.015,z,2.248,1,.183)
    for(const s of sides) line(white,-104.321+step*.718,.016,z+s*.301,1.097,1,.183,0,s*step*.638)
    if(id%3!==1) jack(-111.292,z+2.975*(id%2?1:-1))
    if(id%4===1) handTruck(-113.89,z-2.87)
  }
  for(const s of sides) {
    box(0x848f9b,face-.047,-.592,s*103.5,.24,1.176,3)
    box(0xb7c3cb,face,2.751,s*103.5,.37,5.5,3)
    box(s===1?teal:blue,face,5.427,s*103.5,.475,.332,3)
    steel(grey,face,5.644,s*103.5,.618,.105,3)
    steel(navy,face,2.66,s*104.731,.412,5.32,.243)
  }
  const matrix=new T.Matrix4(), tint=new T.Color(), angles=new T.Euler(), scale=new T.Vector3()
  for(const {name,geometry,material,rows} of batches) {
    const mesh = new T.InstancedMesh(geometry,material,rows.length)
    mesh.name = name
    if(material.isMeshStandardMaterial) mesh.castShadow=mesh.receiveShadow=true
    rows.forEach(([color,x,y,z,w,h,d,rx,ry,rz],i) => {
      matrix.makeRotationFromEuler(angles.set(rx,ry,rz))
      matrix.scale(scale.set(w,h,d)).setPosition(x,y,z)
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,tint.setHex(color))
    })
    group.add(mesh)
  }
  group.add(wayfinding(T,signs))
  return group
}

function shell(T, levels) {
  const vertices=[], triangles=[]
  for(const [y,front,back,w] of levels) {
    const a=-front, b=-back, r=Math.min(.154,(b-a)*.29)
    vertices.push(a+r,y,w, b-r,y,w, b,y,w-r, b,y,-w+r,
      b-r,y,-w, a+r,y,-w, a,y,-w+r, a,y,w-r)
  }
  const last=8*(levels.length-1)
  for(let base=0;base<last;base+=8) for(let j=0;j<8;j++) {
    const a=base+j,b=base+(j+1)%8
    triangles.push(a,b,a+8, b,b+8,a+8)
  }
  for(let j=1;j<=6;j++) triangles.push(0,j+1,j,last,last+j,last+j+1)
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  mesh.setIndex(triangles)
  const result=mesh.toNonIndexed()
  result.computeVertexNormals()
  return result
}

// Revolve the sidewall, inset rim and hub together, with a single draw call for every axle.
function wheelGeometry(T) {
  const profile=[[0,-.183],[.477,-.183],[.522,-.146],[.522,.145],[.472,.184],
    [.319,.188],[.303,.193],[.261,.151],[.154,.149],[.139,.199],[0,.199]]
  const colors=[black,rubber,0x171b22,rubber,0x21242a,silver,0x8994a0,0x404851,grey,silver]
  const vertices=[], rgb=[], color=new T.Color()
  const point=(j,a) => {
    const [r,z]=profile[j]
    vertices.push(r*Math.cos(a),r*Math.sin(a),z)
    rgb.push(color.r,color.g,color.b)
  }
  for(let j=0;j<profile.length-1;j++) {
    color.setHex(colors[j])
    for(let i=0;i<14;i++) {
      const a=i*Math.PI/7, b=(i+1)*Math.PI/7
      if(j>0) {point(j,a); point(j,b); point(j+1,a)}
      if(j<profile.length-2) {point(j,b); point(j+1,b); point(j+1,a)}
    }
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  mesh.computeVertexNormals()
  return mesh
}

function shadowMaterial(T) {
  const rgba=new Uint8Array(64*64*4).fill(255)
  for(let y=0;y<64;y++) for(let x=0;x<64;x++) {
    const t=Math.pow(Math.abs(x-31.5)/31.5,5)+Math.pow(Math.abs(y-31.5)/31.5,5)
    rgba[(x+y*64)*4+3]=Math.round(129*(1-T.MathUtils.smoothstep(t,0,1)))
  }
  const texture=new T.DataTexture(rgba,64,64)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.needsUpdate=true
  return new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
}

// One local type atlas for exterior signs, interior signs and the painted apron numbers.
function wayfinding(T, signs) {
  const board=document.createElement('canvas')
  board.width=2048
  board.height=1536
  const ctx=board.getContext('2d')
  const positions=[],uv=[],index=[]
  for(const {id,z,inbound} of signs) {
    const x0=((id-1)%4)*512,y0=Math.floor((id-1)/4)*256
    ctx.fillStyle=inbound?'#115aaa':'#007f87'
    ctx.fillRect(x0,y0,512,256)
    ctx.fillStyle='#102536'
    ctx.fillRect(x0+8,y0+8,496,240)
    ctx.fillStyle='#fafcff'
    ctx.textAlign='center'
    ctx.font='bold 181px Arial, sans-serif'
    ctx.fillText(String(id).padStart(2,'0'),x0+134,y0+191)
    ctx.fillStyle=inbound?'#7fbafa':'#61ede4'
    ctx.font='bold 53px Arial, sans-serif'
    ctx.fillText(inbound?'INBOUND':'OUTBOUND',x0+376,y0+136,221)
    ctx.fillRect(x0+267,y0+162,218,9)
    const u=x0/board.width, v=1-y0/board.height
    function quad(points) {
      const n=positions.length/3
      positions.push(...points)
      uv.push(u,v-1/6,u+.25,v-1/6,u+.25,v,u,v)
      index.push(n,n+1,n+2,n,n+2,n+3)
    }
    for(const s of sides) {
      const x=face+s*.322, a=z+s*1.896, b=z-s*1.896
      quad([x,3.874,a, x,3.874,b, x,5.024,b, x,5.024,a])
    }
    const y=yard+.021
    quad([-140.3,y,z-1.83, -140.3,y,z+1.83, -138.78,y,z+1.83, -138.78,y,z-1.83])
  }
  const map=new T.CanvasTexture(board)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(index)
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map,toneMapped:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  mesh.name='Dock signs and lane numbers'
  return mesh
}
