import {warehouse} from './view.js'
import {LOW,HIGH,LANES,number,sliceFor,showcase,sampleBetween} from './layout.mjs'
import {icon,$,text,inspector,dialog} from './details.js'
import {dashboard} from './dashboard.js'

for(const el of document.querySelectorAll('[data-icon]'))el.outerHTML=icon(el.dataset.icon)
let state=null,previous=null,lastTick=-Infinity,connected=false,tour=null,tipTimer
let bounds=[LOW,HIGH],transition=null,alarmKey='',axisKey='',lastPause
let zone='all',walking=false,labels=true,viewMode='orbit',panelAt=-Infinity
const laneButtons=[$('#lanes>button')]
const card=inspector({close:()=>{stopTour();clear()},command:manual,selectCrane,selectItem})
let view
try {
  view=warehouse($('#site'),{crane:selectCrane,item:selectItem,mobile:selectMobile,clear,interrupt:stopTour,after,step,walk:walkMode})
} catch(error) {
  text('#load','3D 창고를 열 수 없습니다. 브라우저에서 WebGL 2를 사용할 수 있는지 확인해 주세요.')
  throw error
}
const dash=dashboard({selectCrane,selectMobile,area,clear:()=>{stopTour();clear()},getState:()=>({state,connected}),count:view.items.length})
function walkMode(value){
  walking=value
  $('main').classList.toggle('walking',value)
  $('#walkHelp').hidden=!value
  text('#walk span',value?'현장 나가기':'현장 시점')
  $('#walk').setAttribute('aria-label',value?'현장 나가기':'현장 시점')
  $('#walk').title=value?'현장 나가기 (G)':'현장 시점 (G)'
  $('#walk').classList.toggle('on',value)
}
walkMode(false)
for(const btn of document.querySelectorAll('#pad button')){
  btn.onpointerdown=e=>{
    if(e.button!==0)return
    btn.setPointerCapture(e.pointerId)
    view.walkKey(btn.dataset.key,true)
  }
  btn.onlostpointercapture=()=>view.walkKey(btn.dataset.key,false)
  btn.onclick=e=>{if(!e.detail)view.walkKey(btn.dataset.key,null)}
}
function setZone(id) {
  if(id!=='all')$('#top').setAttribute('aria-pressed','false')
  zone=id
  for(const b of document.querySelectorAll('[data-zone]'))b.classList.toggle('on',id===b.dataset.zone)
  $('#lanes').hidden=zone!=='store'
  $('#markers').hidden=zone!=='all'||!labels
  if(id!=='store')section(false)
}
function section(open){
  $('#slice').hidden=!open
  $('#layers').setAttribute('aria-pressed',String(open))
}
function area(id,automatic=false,ms=1100){
  if(!automatic)stopTour()
  if(id==='all')return overview('orbit',ms)
  clear();lane(0);setZone(id);viewMode='orbit'
  slide([LOW,HIGH])
  view.area(id,ms)
}
function inspect(){
  card.refresh(state,connected)
  dash.change()
  dash.reveal()
  updateAlert()
}
function selectMobile(id) {
  if(!state?.amrs?.[id-1])return tip('이동 로봇 신호를 기다리고 있습니다.')
  stopTour();view.select(null);lane(0)
  setZone('mobile');slide([LOW,HIGH])
  view.mobileView(id)
  card.mobile(id);inspect()
  $('#follow').onclick=()=>view.mobileView(id)
}
function tip(message) {
  clearTimeout(tipTimer)
  text('#tip',message)
  $('#tip').hidden=false
  tipTimer=setTimeout(()=>$('#tip').hidden=true,3200)
}
for(let id=1;id<=LANES;id++){
  const b=document.createElement('button')
  b.innerHTML=number(id)+'<i></i>'
  b.title=number(id)+'번 통로의 크레인 보기'
  b.setAttribute('aria-label',b.title)
  b.onclick=()=>selectCrane(id)
  $('#lanes>div').append(b)
  laneButtons.push(b)
}
function lane(id){
  laneButtons.forEach((b,i)=>b.classList.toggle('on',i===id))
  $('#all').classList.toggle('on',bounds[0]===LOW&&bounds[1]===HIGH)
}
function setSlice(low,high) {
  bounds=[low,high]
  view.cut(low,high)
  const scale=$('#scale')
  for(const [i,selector,prop] of [[0,'#lo','--lower'],[1,'#hi','--upper']]){
    const el=$(selector)
    scale.style.setProperty(prop,(HIGH-bounds[i])/(HIGH-LOW)*100+'%')
    text(selector,bounds[i].toFixed(1)+' m')
    el.setAttribute('aria-valuenow',bounds[i].toFixed(1))
    el.setAttribute('aria-valuemin',i?(low+.5).toFixed(1):LOW)
    el.setAttribute('aria-valuemax',i?HIGH:(high-.5).toFixed(1))
  }
  scale.classList.toggle('near',(high-low)/(HIGH-LOW)*scale.offsetHeight<25)
  $('#all').classList.toggle('on',low===LOW&&high===HIGH)
}
function slide(to,ms=720) {
  transition={start:performance.now(),ms,from:bounds,to}
}
function clear() {
  card.hide()
  dash.change(matchMedia('(max-width:880px)').matches?'summary':undefined)
  if(zone==='mobile')setZone('all')
  document.body.classList.remove('panelOpen')
  view.select(null)
  view.release()
  updateAlert()
}
function overview(angle='orbit',ms=1040) {
  clear();lane(0);setZone('all');viewMode=angle
  $('#top').setAttribute('aria-pressed',String(angle==='top'))
  view.home(ms,angle)
  slide([LOW,HIGH])
}
function selectCrane(id,automatic=false) {
  if(!automatic)stopTour()
  view.select(null)
  setZone('store');lane(id)
  slide(sliceFor(id,state?.cranes[id-1].side))
  view.craneView(id)
  card.crane(id)
  inspect()
}
function selectItem(it,automatic=false) {
  if(!automatic)stopTour()
  setZone('store');lane(it.id)
  slide(sliceFor(it.id,it.side))
  view.select(it)
  view.itemView(it)
  card.item(it)
  inspect()
}
function manualSlice(i,value){
  stopTour()
  clear()
  transition=null
  lane(-1)
  const b=bounds.slice()
  b[i]=Math.min(i?HIGH:b[1]-.5,Math.max(i?b[0]+.5:LOW,Math.round(value*10)/10))
  setSlice(...b)
}
const scale=$('#scale')
function valueAt(e){
  const r=scale.getBoundingClientRect()
  return HIGH-(e.clientY-r.top)/r.height*(HIGH-LOW)
}
let dragging=null
scale.onpointerdown=e=>{
  if(!e.isPrimary || e.button!==0)return
  const n=valueAt(e)
  dragging=e.target.id==='lo'?0:e.target.id==='hi'?1:Number(Math.abs(n-bounds[0])>Math.abs(n-bounds[1]))
  scale.setPointerCapture(e.pointerId)
  $(dragging?'#hi':'#lo').classList.add('drag')
  manualSlice(dragging,n)
}
scale.onpointermove=e=>{if(dragging!==null && scale.hasPointerCapture(e.pointerId))manualSlice(dragging,valueAt(e))}
scale.onlostpointercapture=()=>{dragging=null;$('.drag')?.classList.remove('drag')}
for(const [i,sel] of [[0,'#lo'],[1,'#hi']])$(sel).onkeydown=e=>{
  const inc=e.shiftKey?5:.5
  const values={ArrowUp:bounds[i]+inc,ArrowDown:bounds[i]-inc,Home:LOW,End:HIGH}
  if(Object.hasOwn(values,e.key)){
    e.preventDefault()
    manualSlice(i,values[e.key])
  }
}
setSlice(...bounds)
function updateAlert(){
  const faults=state?.cranes.filter(c=>c.fault)||[]
  const alarm=$('#alarm')
  alarm.hidden=!faults.length
  const key=faults.map(c=>c.id).join(',')
  if(key===alarmKey)return
  alarmKey=key
  $('#locator').replaceChildren()
  if(faults.length){
    text('#alarm strong','경보 '+faults.length+'건')
    text('#alarm span','크레인 '+number(faults[0].id)+' · C-214')
    alarm.onclick=()=>selectCrane(faults[0].id)
    for(const c of faults){
      const b=document.createElement('button')
      b.className='pin'
      b.dataset.id=c.id
      b.innerHTML=icon('warning')+'C-214'
      b.title=number(c.id)+'번 크레인 고장 위치 보기'
      b.onclick=()=>selectCrane(c.id)
      $('#locator').append(b)
    }
  }
}
function after(project,camera){
  $('#load').hidden=true
  if(!$('#markers').hidden)dash.drawMarkers(project,camera)
  for(const el of $('#locator').children){
    const c=state.cranes[Number(el.dataset.id)-1]
    const p=project(c.x-.94,22.87,c.z,true)
    el.hidden=!p || !$('aside').hidden || p[1]<103 || !['all','store'].includes(zone) || walking
    if(p)el.style.cssText=`left:${p[0]}px;top:${p[1]}px`
  }
  const e=camera.matrixWorldInverse.elements
  const key=e.slice(0,11).map(n=>n.toFixed(3)).join(',')
  if(key===axisKey)return
  axisKey=key
  $('#axes svg').innerHTML=['#ff7d84','#65dfa3','#6daaff'].map((color,i)=>{
    const x=e[i*4],y=-e[i*4+1]
    return `<path d="M0 0 L${28*x} ${28*y}" stroke="${color}" stroke-width="2"/><text fill="${color}" x="${38*x}" y="${38*y+4}" text-anchor="middle">${'XYZ'[i]}</text>`
  }).join('')+'<circle r="3" fill="#d6e2fa"/>'
}
function status(value,failed=false) {
  connected=value
  $('#link').className=value?'live':failed?'lost':''
  text('#link span',value?'ROS 2 연결됨':failed?'ROS 2 수신 끊김':'ROS 2 연결 중')
  for(const sel of ['#tour','#pause','#speed'])$(sel).disabled=!value
  if(!value) {
    previous=null
    stopTour()
    card.refresh(state,false)
    for(const b of laneButtons)b.classList.remove('live')
    dash.refresh()
  }
}
const source=new EventSource('/api/stream')
source.onmessage=e=>{
  const next=JSON.parse(e.data)
  const restart=state && next.seq<state.seq
  const redraw=!connected || !state || !next.paused || !state.paused || restart ||
    next.cranes.some((c,i)=>c.fault!==state.cranes[i].fault)
  previous=connected && redraw && !next.paused && !restart ? state : null
  lastTick=performance.now()
  if(!connected)status(true)
  const old=state
  state=next
  if(restart){stopTour();overview();tip('ROS 2 시뮬레이터가 다시 시작됐습니다.')}
  if(redraw && !previous)view.state(state)
  for(const c of state.cranes) {
    const b=laneButtons[c.id]
    b.classList.toggle('fault',c.fault)
    b.classList.toggle('live',!c.fault&&!state.paused)
    if(!restart && old?.cranes[c.id-1].fault && !c.fault)tip(`C-214 해제 · 크레인 ${number(c.id)} ${state.paused?'일시 정지 중':'자동 운전 복귀'}`)
  }
  if(lastPause!==state.paused){
    lastPause=state.paused
    $('#pause').innerHTML=icon(lastPause?'play':'pause')
    $('#pause').setAttribute('aria-label',lastPause?'재개':'일시 정지')
  }
  const seconds=Math.floor(state.time)
  text('time',[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(number).join(':'))
  text('#speed',state.speed+'×')
  if(lastTick-panelAt>200 || !old || old.paused!==state.paused){
    dash.refresh()
    panelAt=lastTick
  }
  card.refresh(state,true)
  updateAlert()
}
source.onerror=()=>status(false,true)
setInterval(()=>{
  if(connected && performance.now()-lastTick>2000)status(false,true)
},500)
async function send(body) {
  try{
    if(!connected)throw Error()
    const response=await fetch('/api/command',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(2500)})
    if(!response.ok)throw Error()
  }catch{
    stopTour()
    tip('명령을 전달하지 못했습니다. ROS 2 연결을 확인해 주세요.')
  }
}
function manual(body) {stopTour();send(body)}
$('#pause').onclick=()=>manual({op:'pause',value:!state.paused})
$('#speed').onclick=()=>manual({op:'speed',value:state.speed===2?.5:state.speed*2})
$('#all').onclick=()=>{stopTour();clear();slide([LOW,HIGH]);lane(0)}
$('#home').onclick=laneButtons[0].onclick=()=>{stopTour();overview()}
$('#top').onclick=()=>{stopTour();overview(zone==='all'&&viewMode==='top'?'orbit':'top')}
$('#walk').onclick=()=>{
  stopTour()
  if(walking)return overview()
  clear();setZone('walk');slide([LOW,HIGH],220);view.enterWalk()
}
$('#labelToggle').onclick=()=>{
  labels=!labels;$('#labelToggle').setAttribute('aria-pressed',String(labels))
  if(zone!=='all'&&labels){stopTour();overview()}
  $('#markers').hidden=!labels||zone!=='all'
  view.repaint()
}
$('#layers').onclick=()=>{
  stopTour()
  if($('#slice').hidden){
    if(zone!=='store')area('store')
    section(true);setSlice(...bounds)
  }else{
    section(false)
    clear();slide([LOW,HIGH])
  }
}
$('#plus').onclick=()=>view.zoom(.75)
$('#minus').onclick=()=>view.zoom(1.33)
$('#full').onclick=async()=>{
  try {if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{tip('이 브라우저에서는 전체 화면을 사용할 수 없습니다.')}
}
document.onfullscreenchange=()=>$('#full').innerHTML=icon(document.fullscreenElement?'minimize':'maximize')
$('#find').onclick=()=>{stopTour();card.search(view.items)}
$('#help').onclick=()=>{
  stopTour()
  dialog('풀필먼트 센터 둘러보기',`<p><b>센터 투어</b>로 입고에서 출고까지 살펴보세요. 상단 구역 이름을 누르면 그곳으로 이동합니다. 현장 시점에서 WASD로 이동하고 마우스로 드래그해 주변을 둘러보세요.</p>
  <p><b>경보 시연</b>은 10번 크레인에 고장을 발생시킨 다음, 단면과 재고 확인을 거쳐 경보를 리셋합니다. 실행 중에는 일시 정지가 풀립니다.</p>
  <p><b>단면</b>의 두 수치를 위아래로 끌어 표시할 범위를 정하세요. 하단 통로 번호를 누르면 해당 크레인을 따라갑니다.</p>
  <p>팔레트를 클릭하거나 <b>Ctrl + K</b>로 재고를 검색하세요. 각 통로에서 한 팔레트가 입출고대와 지정된 칸 사이를 왕복합니다.</p>
  <p><b>H</b> 전체 보기　 <b>T</b> 위에서 보기　 <b>F</b> 전체 화면<br><b>Space</b> 정지와 재개　 <b>Esc</b> 닫기 또는 전체 보기</p>
  <p>ROS 2 Jazzy가 크레인 14대와 지정 경로를 순환하는 이동 로봇 24대를 구동합니다. 가동률은 전체 38대 중 현재 작동 중인 비율입니다. 누적 하역량은 크레인의 완료 건수입니다.</p>`)
}
window.addEventListener('keydown',e=>{
  if($('dialog').open || e.repeat || e.altKey || e.metaKey)return
  if(e.ctrlKey){if(e.code==='KeyK'){e.preventDefault();$('#find').click()}return}
  if(e.code==='Escape'){
    if(tour){stopTour();overview()}
    else if(!$('aside').hidden)clear()
    else overview()
    return
  }
  if(e.code==='Space'&&e.target.closest('button,summary'))return
  const sel={Space:'#pause',KeyT:'#top',KeyH:'#home',KeyF:'#full',KeyG:'#walk'}[e.code]
  if(sel){e.preventDefault();$(sel).click()}
})

// Camera and UI cues only. Even during the guided tour a reset is a ROS command.
const cues=[
  [0,1,'자동창고 전경',()=>area('store',true,1350)],
  [2.2,2,'Z축 단면으로 10번 통로 열기',()=>{section(true);slide(sliceFor(10),3300);lane(10)}],
  [5.2,2,'10번 통로 확대',()=>view.rackView(10,1900)],
  [7.2,3,'팔레트 재고 확인',()=>selectItem(view.items.find(it=>it.code===showcase),true)],
  [12.2,4,'정지한 크레인 찾기',()=>{clear();view.craneView(10,1800)}],
  [14.5,4,'C-214 경보 확인',()=>selectCrane(10,true)],
  [18.6,5,'경보 리셋과 자동 운전 복귀',()=>send({op:'reset',id:10})],
  [23.5,5,'전체 보기로 복귀',()=>overview('orbit',1900)],
  [26,5,'',()=>stopTour()]
]
function stopTour(){
  if(!tour)return
  tour=null
  view.freeze()
  transition=null
  $('#story').hidden=true
  $('#tour').innerHTML=icon('activity')+'<span>경보 시연</span>'
  $('#fly').innerHTML=icon('play')+'<span>센터 투어</span>'
}
const route=[['in','입고 도크'],['pick','피킹 구역'],['store','자동창고'],['sort','자동 분류기'],['pack','포장 라인'],['out','출고 도크'],['all','센터 전경']]
const visits=route.map(([id,label],i)=>[i*4.4,i+1,label,()=>area(id,true,2150)])
visits.push([30.1,7,'',stopTour])
$('#story').onclick=()=>{stopTour();overview()}
$('#fly').onclick=()=>{
  if(tour?.cues===visits)return $('#story').click()
  stopTour()
  tour={i:0,start:performance.now(),cues:visits,total:7}
  $('#fly').innerHTML=icon('stop')+'<span>투어 중지</span>'
  $('#story').hidden=false
}
$('#tour').onclick=()=>{
  if(tour?.cues===cues)return $('#story').click()
  stopTour()
  send({op:'demo',id:10})
  tour={i:0,start:performance.now(),cues,total:5}
  $('#tour').innerHTML=icon('stop')+'<span>시연 중지</span>'
  $('#story').hidden=false
}
function step(now){
  if(previous){
    const sample=sampleBetween(previous,state,(now-lastTick)/50)
    view.state(sample)
    if(sample===state)previous=null
  }
  if(tour){
    const cue=tour.cues[tour.i]
    if(now-tour.start>=cue[0]*1000){
      tour.i++
      text('#story span',number(cue[1])+' / '+number(tour.total))
      text('#story b',cue[2])
      cue[3]()
    }
  }
  if(!transition)return false
  const {start,ms,from,to}=transition
  const t=Math.min(1,Math.max(0,(now-start)/ms))
  if(t===1){setSlice(...to);transition=null}
  else setSlice(...to.map((n,i)=>from[i]+(n-from[i])*t*t*(3-2*t)))
  return true
}
