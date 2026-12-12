import {number,LANES,BAYS,LEVELS} from './layout.mjs'
import {$,text,icon,mobileName,phase} from './details.js'

const colors=['#4ae6be','#9aaabe','#ff7175']
const totalSlots=2*LANES*BAYS*LEVELS

export const zones=[
  ['in','입고 도크',-116,5,-62,'#93beff'],
  ['pick','피킹',-11,4,-77,'#ffc462'],
  ['store','자동창고',11,23,-12,'#62ebce'],
  ['sort','자동 분류',-73,8,-18,'#70d7ff'],
  ['pack','포장',-5,4,73,'#c5afff'],
  ['out','출고 도크',-116,5,58,'#6bead9']
]
export function dashboard({selectCrane,selectMobile,area,clear,getState,count}){
  const markers=zones.map(([id,label,x,y,z,color])=>{
    const button=document.createElement('button')
    button.className='marker'
    button.innerHTML='<i></i>'+label
    button.style.setProperty('--key',color)
    button.onclick=()=>area(id)
    $('#markers').append(button)
    return {button,x,y,z}
  })
  function drawMarkers(project,camera){
    const seen=[]
    for(const {button,x,y,z} of markers){
      const p=project(x,y,z)
      const near=camera.position.distanceTo({x,y,z})<62
      button.hidden=near||!p||p[1]<112||p[0]<50||p[0]>$('#site').clientWidth-50||
        seen.some(([a,b])=>Math.abs(a-p[0])<96&&Math.abs(b-p[1])<48)
      if(button.hidden)continue
      seen.push(p)
      button.style.left=p[0]+'px'
      button.style.top=p[1]+'px'
    }
  }
  let mode='summary',filter='cranes',listKey='',chartKey='',lastRing=''
  function change(next=mode) {
    mode=next
    $('#pages').scrollTop=0
    document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode))
    for(const s of ['summary','fleet'])$('#'+s).hidden=!$('aside').hidden||s!==mode
    $('#modes').hidden=!$('aside').hidden
    refresh()
  }
  const compact=matchMedia('(max-width:880px)')
  compact.addEventListener('change',()=>{
    document.body.classList.remove('panelOff')
    document.body.classList.toggle('panelOpen',compact.matches&&(!$('aside').hidden||mode==='fleet'))
  })
  function reveal(){
    if(compact.matches)document.body.classList.add('panelOpen')
    else document.body.classList.remove('panelOff')
  }
  function showList(which){
    filter=which
    clear()
    change('fleet')
    reveal()
  }
  function list(s,online){
    const {cranes,amrs}=s
    for(const el of document.querySelectorAll('[data-show]'))el.classList.toggle('on',el.dataset.show===filter)
    const signature=filter+(filter==='faults'?cranes.map(c=>Number(c.fault)).join(''):'')
    const root=$('#unitList')
    if(listKey!==signature){
      root.replaceChildren()
      listKey=signature
      for(let i=0;i<(filter==='amrs'?amrs.length:cranes.length);i++){
        if(filter==='faults'&&!cranes[i].fault)continue
        const b=document.createElement('button')
        const unit=filter==='amrs'
        b.innerHTML=icon(unit?'bot':'crane')+'<b>'+(unit?mobileName(i+1):'크레인 '+number(i+1))+'</b><span></span>'+icon('chevron-right')
        b.onclick=()=>unit?selectMobile(i+1):selectCrane(i+1)
        b.dataset.index=i
        root.append(b)
      }
      if(!root.childElementCount)root.innerHTML='<p class="empty">현재 발생한 경보가 없습니다.</p>'
    }
    for(const b of root.querySelectorAll('button')){
      const c=filter==='amrs'?null:cranes[Number(b.dataset.index)]
      const v=!online?'수신 대기':c?.fault?'C-214':s.paused?'일시 정지':c?phase[c.phase]:'주행 중'
      const target=b.querySelector('span')
      if(target.textContent!==v)target.textContent=v
      b.classList.toggle('bad',!!c?.fault)
    }
  }
  const meters=(root,n,callback,name)=>{
    return Array.from({length:n},(_,i)=>{
      const b=document.createElement('button')
      b.onclick=()=>callback(i+1)
      b.setAttribute('aria-label',name(i+1)+' 추적')
      $(root).append(b)
      return b
    })
  }
  const craneMeters=meters('#craneMeters',14,selectCrane,id=>'크레인 '+number(id))
  const mobileMeters=meters('#mobileMeters',24,selectMobile,mobileName)
  const bars=meters('#chart',14,selectCrane,id=>'크레인 '+number(id)+' 하역 상세')
  for(const [i,b] of bars.entries())b.innerHTML=`<i></i><small>${number(i+1)}</small>`
  function donut(running,paused,fault,online) {
    const key=[running,paused,fault,online].join('-')
    if(key===lastRing)return
    lastRing=key
    const total=running+paused+fault
    const ring=$('#ring svg')
    let from=0
    ring.innerHTML=[running,paused,fault].map((value,i)=>{
      if(!value||!total)return ''
      const length=value/total*100
      const markup=`<circle cx="55" cy="55" r="47" fill="none" stroke="${online?colors[i]:'#41505d'}" stroke-width="10" pathLength="100" stroke-dasharray="${Math.max(.45,length-(length<100?1:0))} 100" stroke-dashoffset="${-from}" transform="rotate(-90 55 55)"/>`
      from+=length;return markup
    }).join('')
    text('#ring b',online?Math.round(running*100/total)+'%':'—')
    text('#total','총 '+total+'대')
    for(const [i,id] of ['running','idle','broken'].entries())text('#'+id,online?[running,paused,fault][i]+'대':'—')
  }
  function refresh() {
    const {state:s,connected:online}=getState()
    if(!s?.amrs)return
    const {cranes,amrs,paused}=s
    const faults=cranes.filter(c=>c.fault).length,active=cranes.length-faults,all=active+amrs.length
    text('[data-show="faults"]','경보 '+faults)
    $('#bell i').hidden=!faults
    if(!$('#fleet').hidden)list(s,online)
    const metric=online?(paused?'일시 정지':'가동'):'수신 대기'
    donut(paused?0:all,paused?all:0,faults,online)
    text('#craneCount',online?(paused?0:active)+' / '+cranes.length:'—')
    text('#mobileCount',online?(paused?0:amrs.length)+' / '+amrs.length:'—')
    let lifted=0
    for(const [i,c] of cranes.entries()){
      const b=craneMeters[i]
      b.className=!online?'off':c.fault?'fault':paused?'off':''
      b.title=`크레인 ${number(c.id)} · ${!online?'수신 대기':c.fault?'C-214':paused?metric:phase[c.phase]}`
      if(!c.stored)lifted++
    }
    for(const [i,b] of mobileMeters.entries()){
      b.title=mobileName(i+1)+' · '+metric;b.className=paused||!online?'off':''
    }
    const occupied=count-lifted,ratio=occupied/totalSlots*100
    text('#capacityVal',online?ratio.toFixed(1)+'%':'—')
    $('.track i').style.width=(online?ratio:0)+'%'
    text('#usage',online?`${occupied.toLocaleString('ko')} / ${totalSlots.toLocaleString('ko')} 칸　·　팔레트 ${count.toLocaleString('ko')}개`:'ROS 2 수신 대기')
    const key=cranes.map(c=>c.cycles+'-'+Number(c.fault)).join(',')+online
    if(chartKey===key)return
    chartKey=key
    const peak=Math.max(1,...cranes.map(c=>c.cycles))
    text('.score strong',online?cranes.reduce((a,c)=>a+c.cycles,0).toLocaleString('ko'):'—')
    for(const [i,b] of bars.entries()){
      const c=cranes[i]
      b.title=`크레인 ${number(c.id)} · 누적 하역 ${c.cycles}회`
      b.querySelector('i').style.height=`${online?c.cycles/peak*100:0}%`
      b.classList.toggle('fault',c.fault)
    }
  }
  function dismiss(){
    if(!$('aside').hidden)clear()
    change('summary')
    document.body.classList.remove('panelOpen')
  }
  $('#drawer').onclick=()=>{
    const body=document.body.classList
    if(!matchMedia('(max-width:880px)').matches)return body.toggle('panelOff')
    if(body.contains('panelOpen'))dismiss()
    else reveal()
  }
  $('#shut').onclick=dismiss
  $('#bell').onclick=()=>showList('faults')
  $('#allUnits').onclick=()=>showList('cranes')
  for(const b of document.querySelectorAll('[data-show]'))b.onclick=()=>showList(b.dataset.show)
  for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>change(b.dataset.mode)
  for(const b of document.querySelectorAll('[data-zone]'))b.onclick=()=>area(b.dataset.zone)
  return {refresh,change,reveal,drawMarkers}
}
