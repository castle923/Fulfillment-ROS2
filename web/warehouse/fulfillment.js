import {paint,parts,sign} from './hall.js'
const {ink,graphite,steel,silver,ivory,navy,cyan,blue,yellow,orange}=paint

export function workcells(parent) {
  const {box,light,finish}=parts(parent)
  const bins=[blue,0x31acd5,0xf3b122,0x1c81ce,0x1366ae,0x268cb0,0xc88344,0xffc24e]
  function rail(x,y,z,w,d){
    const count=Math.ceil(Math.max(w,d)/2.35)
    for(const h of [.52,1.08])box(yellow,x,y+h,z,w||.07,.077,d||.07)
    for(let i=0;i<=count;i++)box(yellow,x+w*(i/count-.5),y+.54,z+d*(i/count-.5),.075,1.14,.075)
  }
  function tote(x,y,z,n){
    const c=bins[n%bins.length]
    box(c,x,y+.21,z,.69,.42,.58)
    box(c,x,y+.405,z,.724,.056,.612)
    box(0x202d40,x,y+.438,z,.585,.009,.48)
    box(ivory,x-.349,y+.237,z,.02,.15,.25)
  }
  function workbench(x,y,z,style){
    // Pick-to-light station with paired screens, box erector, bench, bin shelf and task light.
    box(graphite,x,y+.1,z,2.05,.18,2.9)
    for(const dz of [-1.34,1.34]){
      box(ink,x+.74,y+1.238,z+dz,.11,2.48,.115)
      box(blue,x-.55,y+.55,z+dz,.11,1.1,.11)
    }
    box(blue,x,y+.83,z,1.32,.44,2.78)
    box(ivory,x,y+1.07,z,1.76,.11,2.91)
    box(steel,x,y+2.52,z,1.75,.093,2.91)
    box(style,x-.75,y+2.42,z,.23,.22,2.87)
    light(0xcafaff,x-.89,y+2.44,z,.036,.095,2.42)
    box(ink,x+.42,y+1.695,z-.72,.17,.75,1.09)
    light(0x1e7099,x+.318,y+1.695,z-.72,.035,.62,.96)
    for(let i=0;i<4;i++)light(0x94ebff,x+.291,y+1.88-.12*i,z-.77,.014,.039,.42+i*.054)
    box(ink,x-.393,y+1.148,z-.72,.31,.046,.72)
    tote(x-.084,y+1.12,z+.33,2)
    box(silver,x+.097,y+1.47,z+1.02,.62,.68,.54)
    box(ink,x-.232,y+1.634,z+1.02,.05,.192,.46)
    box(ink,x+.66,y+2.82,z+1.04,.071,.62,.071)
    light(0x26f7b9,x+.66,y+3.17,z+1.04,.14,.18,.14)
  }
  // Twelve banks of low, mobile pick shelving with alternating aisle breaks.
  for(let row=0;row<3;row++){
    const z=-92+row*14
    for(let col=0;col<4;col++){
      const x=-42+col*17
      for(let i=0;i<8;i++){
        const px=x+1.58+i*1.57
        for(let j=0;j<5;j++){
          const pz=z+(j-2)*1.72
          if((row*53+col*7+i*3+j*11)%13===0)continue
          const variant=(i*7+j*11+row+col*2)%8
          box(navy,px,1.48,pz,1.24,2.49,1.28)
          box(variant%4===2?cyan:yellow,px,2.79,pz,1.42,.115,1.46)
          box(ink,px,2.856,pz,.46,.036,.46)
          for(const a of [-1,1]){
            box(orange,px-.64,1.51,pz+a*.67,.085,2.72,.095)
            box(yellow,px+.64,1.51,pz+a*.67,.085,2.72,.095)
          }
          for(let k=0;k<4;k++){
            box([0xedb649,0xe1a143,0xe68a1c,0xd7953b,0xad762e,0x2882c5][(variant+k)%6],px,.547+k*.611,pz,1.343,.486,1.336)
            box(graphite,px-.68,.593+k*.612,pz,.026,.067,.28)
          }
        }
      }
      rail(x+6.95,0,z+5,14,0)
    }
  }
  // Pick workcells along the convergence belt.
  for(let i=0;i<9;i++){
    const z=-97+i*4.91
    workbench(30.3,0,z,yellow)
    workbench(39.65,0,z,cyan)
    for(let k=0;k<2;k++)tote(34.04+k*1.83,1,z,3*i+k)
    for(const x of [33.49,34.62,35.35,36.41])box(steel,x,.48,z,.1,.96,.15)
  }
  for(const x of [34.04,35.87]){
    box(ink,x,.85,-76,1.22,.3,45)
    for(const dx of [-.62,.62])box(blue,x+dx,.99,-76,.117,.18,45)
    for(let i=0;i<56;i++)box(silver,x,1.013,-98+i*.799,1.13,.055,.11)
  }
  // Equipment mezzanine in the dispatch wing. Open railings, cross ties and two staircases.
  for(const x of [17,27,37,44])for(let i=0;i<6;i++){
    const z=53+i*8.8
    box(steel,x,3.15,z,.42,6.3,.45)
    box(yellow,x,1.1,z,.53,2.2,.59)
    box(ink,x,.14,z,.83,.28,.85)
    box(graphite,x,5.94,z,5.2,.25,.24)
    if(x===17 && i<5)for(const s of [-1,1])box(steel,x,3.1,z+4.4,.165,.17,10.4,0,0,s*.54)
  }
  box(navy,30.5,6.3,75,29.1,.58,45.6)
  box(0x9caebe,30.5,6.622,75,29.15,.122,45.7)
  rail(16.1,6.68,75,0,45.45);rail(44.9,6.68,75,0,45.45)
  for(const z of [52.37,97.64])rail(30.5,6.68,z,28.73,0)
  for(let i=0;i<2;i++){
    const z=55.5+i*36
    for(let j=0;j<31;j++)box(j%2?steel:silver,6.64+j*.311,(j+.5)*.215,z,.337,.18,2.3)
    for(const s of [-1,1]){
      for(let j=0;j<31;j+=3)box(yellow,6.64+j*.311,(j+.5)*.215+.56,z+s*1.136,.06,1.13,.071)
      box(yellow,11.3,4.48,z+s*1.136,11.63,.08,.08,0,.605)
    }
    box(navy,33.8,9.27,z+(i?-4.2:4.2),18,5.32,12.85)
    box(0x548499,33.8,9.57,z+(i?-4.2:4.2),18.11,2.96,12.98)
    for(let k=0;k<8;k++)box(ink,24.71,9.53,z+(i?-4.2:4.2)-6.11+k*1.74,.18,3.11,.125)
    for(let k=0;k<11;k++)box(ink,25.09+1.75*k,9.53,z+(i?-4.2:4.2),.092,3.12,13.04)
    box(0xe1e7ee,33.8,12,z+(i?-4.2:4.2),18.89,.4,13.53)
    for(let k=0;k<3;k++){
      const hx=29.7+k*4.3,hz=z+(i?-4.2:4.2)
      box(steel,hx,12.77,hz,2.9,1.14,4.45)
      for(let l=0;l<10;l++)box(ink,hx,13.37,hz-1.77+l*.39,2.56,.08,.145)
    }
  }
  for(let i=0;i<4;i++)workbench(23.5,6.69,68.8+i*4.12,cyan)
  sign(parent,15.89,5.75,75,15,2.04,-Math.PI/2,'CONTROL  ROOM')
  // Three lines of packing equipment with enclosed sealers, print heads and exit belts.
  for(let i=0;i<3;i++){
    const z=54.6+15.7*i
    for(const sz of [-1,1]){
      const b=z+2.74+sz*1.48
      box(graphite,-14.5,1.27,b,53,.44,1.56)
      for(const s of [-1,1])box(blue,-14.5,1.56,b+s*.765,53,.26,.13)
      for(let k=0;k<30;k++){
        const x=-40.5+1.74*k
        for(const s of [-1,1])box(steel,x,.61,b+.69*s,.091,1.22,.13)
        if(k%3!==2)tote(x,1.49,b,k+i)
        box(silver,x,1.517,b, .13,.051,1.4)
      }
      for(let j=0;j<5;j++){
        const x=-36+9*j
        box(silver,x,2.21,b,3.15,1.68,2.37)
        box(ink,x,2.17,b,3.19,1.2,2.39)
        box(ivory,x,3.26,b,3.63,.53,2.45)
        box(i===1?blue:cyan,x,3.58,b,3.31,.14,2.22)
        for(const s of [-1,1]){
          box(blue,x+s*1.485,1.76,b, .16,3.46,2.54)
          light(0x6de9f7,x,2.32,b+s*1.206,2.7,.16,.077)
        }
      }
    }
    for(let k=0;k<10;k++)workbench(-39.1+k*4.78,0,z+6.98,cyan)
    rail(-17,0,z-1.35,49,0)
    for(const x of [-42,10]){
      for(const offset of [-.57,6.03])box(navy,x,2.85,z+offset,.36,5.7,.32)
      box(navy,x,5.74,z+2.73,.58,.72,6.96)
      light(0x9ffbff,x,5.325,z+2.73,.58,.1,6.55)
    }
    sign(parent,-42.31,5.6,z+2.73,6.23,1.52,-Math.PI/2,'PACK   0'+(i+1),'#ffc14d')
  }
  finish()
}
