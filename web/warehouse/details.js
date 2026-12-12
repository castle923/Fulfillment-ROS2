import icons from '/vendor/icons.js'
import {position, number, products, showcase} from './layout.mjs'
import {carrying} from './mobile.js'
export const mobileName=id=>'AMR-'+ 'ABCD'[Math.floor((id-1)/6)]+number((id-1)%6+1)

const paths={
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>',
  tag:'<path d="M2.5 4v7.2L13 21.6l8.5-8.5L11.2 2.8H4A1.5 1.5 0 0 0 2.5 4Z"/><circle cx="7.5" cy="7.6" r="1.3"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  play:'<path d="M6 4 20 12 6 20Z" fill="currentColor"/>',
  pause:'<path stroke-width="4" d="M7 5v14M17 5v14"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="1" fill="currentColor"/>',
  warning:'<path d="M10.3 4 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0Z"/><path d="M12 10v4m0 3v.1"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  crane:'<path d="M3 20h18M4 4h8M6 4v16M10 4v16m0-7h9v-2m-5 2V7h5v6"/>'
}
export function icon(name) {
  const body=paths[name] || icons[name].map(([t,props])=>`<${t} ${Object.entries(props).map(([k,v])=>k+'="'+v+'"').join(' ')}/>`).join('')
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
}
export const $=s=>document.querySelector(s)
export const text=(selector,value)=>{
  const el=$(selector)
  if(el && el.textContent!==value)el.textContent=value
}
export const phase={to_rack:'랙으로 이동',store:'적치',retrieve:'인출',to_dock:'입출고대로 이동',unload:'하역',pickup:'상차'}
const meters=n=>n.toFixed(2)+' m'
const cell=c=>`${number(c.id)}${c.side<0?'L':'R'} · ${number(c.bay)}열 ${number(c.level)}단`
const title=(symbol,name,sub)=>`<div class="cardTitle"><div class="tile">${icon(symbol)}</div><div><h2>${name}</h2><small>${sub}</small></div><button class="square" id="close" aria-label="상세 닫기">${icon('x')}</button></div>`
const list=entries=>'<dl>'+entries.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')+'</dl>'
const metric=name=>`<span id="${name}">—</span>`

function craneImage() {
  return `<svg viewBox="0 0 128 122" aria-label="스태커 크레인">
   <path d="m14 97 44 18 57-22-41-15Z" fill="#d6deec"/>
   <path d="M31 97 82 78m-30 29 50-20" stroke="#8595ac" stroke-width="2"/>
   <g transform="translate(36 0)">
    <path d="m-2 87 29-10 29 11-29 12Z" fill="#4c6582"/><path d="M-2 87v7l29 12v-6Z" fill="#1e3657"/><path d="M27 100v6l29-12v-6Z" fill="#3186d9"/>
    <path d="M6 89V15l9 3v74Z" fill="#263349"/><path d="M15 18v74l9-3V14Z" fill="#427cb9"/><path d="M6 15l9-4 9 3-9 4Z" fill="#8297aa"/>
    <path d="M10 18v70" stroke="#98b5d5" stroke-width="2"/>
    <g id="cab"><path d="M4 50v13l15 5v-9Z" fill="#ffae34"/><path d="M19 59v9l13-6V52Z" fill="#ab6924"/><path d="m22 57 26-10M28 61l26-10" stroke="#303e54" stroke-width="3"/></g>
   </g>
   <g id="redMark"><circle cx="54" cy="57" r="21" fill="#f436434f"/><circle cx="54" cy="57" r="13" stroke="white" stroke-width="2" fill="#eb3f4e"/><path d="M54 51v7m0 4v.1" stroke="white" stroke-linecap="round" stroke-width="3"/></g>
  </svg>`
}
function productImage(product) {
  const [,label,,color]=products[product]
  return `<svg viewBox="0 0 128 122" aria-label="품목 포장 예시">
    <ellipse cx="65" cy="83" rx="52" ry="5" fill="#d6dce7"/>
    <g transform="rotate(-10 64 62)">
      <path d="m11 45 6-5h99l-5 5Z" fill="#8ea6bd"/><path d="M111 45l5-5v34l-5 5Z" fill="#172f50"/>
      <rect x="11" y="45" width="100" height="34" fill="${color}"/>
      <rect x="69" y="52" width="36" height="19" rx="3" fill="#f9cb72"/>
      ${Array.from({length:6},(_,i)=>`<path d="M71 ${54+3*i}h32" stroke="#fff4bb"/>`).join('')}
      <text x="16" y="62" fill="white" font-weight="800" font-family="Arial" font-size="7.2">${label}</text>
      <text x="16" y="71" fill="#f2c873" font-weight="700" font-family="Arial" font-size="5">LOT 74102</text>
    </g></svg>`
}

export function inspector({close,command,selectCrane,selectItem}) {
  const panel=$('aside')
  let selected=null, lastFault
  function open(subject,markup) {
    selected=subject
    panel.hidden=false
    $('main').classList.add('detail')
    panel.innerHTML=markup
    panel.scrollTop=0
    $('#close').onclick=close
  }
  function hide(){
    selected=null
    panel.hidden=true
    $('main').classList.remove('detail')
    panel.innerHTML=''
  }
  function crane(id) {
    lastFault=null
    open({id}, title('crane','크레인 '+number(id),'STACKER CRANE · ROS 2')+
      `<div class="preview">${craneImage()}<div><h3>축 위치</h3>${list([['주행',metric('rail')],['승강',metric('lift')],['포크',metric('fork')]])}<b id="phase"></b></div></div>
      <div id="danger" class="danger" hidden><strong>${icon('warning')} C-214</strong><p>팔레트 돌출 감지로 크레인이 정지했습니다.</p>
      <button id="reset">${icon('rotate-ccw')} 경보 리셋</button></div>
      <section>${list([['작업 위치',metric('cell')],['적재 상태',metric('carrying')],['주행 속도',metric('vx')],['하역 완료',metric('cycles')]])}</section>
      <details><summary>시뮬레이션 설정</summary><button id="inject">고장 발생</button></details>`)
    $('#reset').onclick=()=>command({op:'reset',id})
    $('#inject').onclick=()=>command({op:'fault',id})
  }
  function item(it){
    const [name,,pack]=products[it.product]
    open(it,title('package',it.code,'재고 팔레트 · '+cell(it))+
      `<div class="preview">${productImage(it.product)}<div><h3>현재 좌표</h3>${list([['X',metric('x')],['Y',metric('y')],['Z',metric('z')]])}</div></div>
      <section><h3>품목</h3><b>${name} · ${pack}</b></section>
      <section>${list([['팔레트 위치',metric('loc')],['수량',it.cartons+' 상자'],['총중량',it.weight+' kg']])}
      <button id="related" class="line">${icon('crane')} ${number(it.id)}번 크레인 보기</button></section>`)
    $('#related').onclick=()=>selectCrane(it.id)
  }
  function mobile(id) {
    const route=Math.floor((id-1)/6)
    open({unit:id},title('bot',mobileName(id),'이동 로봇 · ROS 2')+
      '<section><h3>현재 상태</h3><b id="phase"></b></section><section>'+
      list([['순환 경로',['A · 피킹','B · 포장','C · 분류','D · 자동창고'][route]],['적재물',carrying(id)?'피킹 선반':'없음'],['X 위치',metric('mx')],['Z 위치',metric('mz')],['주행 방향',metric('heading')]])+
      '</section><section><h3>위치 토픽</h3><code>/warehouse/amr_poses</code></section><section><button class="line" id="follow">'+icon('focus')+' 다시 추적</button></section>')
  }
  function refresh(state,connected) {
    if(!selected)return
    if(selected.unit){
      const pose=state?.amrs?.[selected.unit-1]
      text('#phase',!connected||!pose?'수신 대기':state.paused?'일시 정지':'주행 중')
      if(pose){
        text('#mx',meters(pose[0]));text('#mz',meters(pose[1]))
        text('#heading',((pose[2]*180/Math.PI+360)%360).toFixed(1)+'°')
      }
      return
    }
    const c=state?.cranes[selected.id-1]
    if(selected.code) {
      const loc=position(selected,c)
      for (const k of ['x','y','z'])text('#'+k,meters(loc[k]))
      text('#loc',selected.dynamic && !c?.stored ? !c?'수신 대기':c.loaded?'크레인 포크':'입출고대':cell(selected))
      return
    }
    if(c){
      text('#rail',meters(c.x));text('#lift',meters(c.lift));text('#fork',meters(c.fork))
      text('#cell',cell(c));text('#carrying',c.loaded?'적재':'비어 있음')
      text('#vx',c.vx.toFixed(2)+' m/s');text('#cycles',c.cycles+' 회')
      $('#cab').setAttribute('transform','translate(0 '+(23-c.lift*2.35)+')')
      if(lastFault!==c.fault){
        lastFault=c.fault
        $('#danger').hidden=!c.fault
        $('#redMark').style.display=c.fault?'':'none'
        $('#phase').classList.toggle('bad',c.fault)
      }
    }
    text('#phase',!connected?'수신 대기':c.fault?'고장 정지':state.paused?'일시 정지':phase[c.phase])
    $('#reset').disabled=!connected
    $('#inject').disabled=!connected||!!c?.fault
  }
  function search(items){
    dialog('팔레트 검색',`<input aria-label="팔레트 번호 또는 품목" placeholder="STK-03393 또는 품목명" maxlength="30" autocomplete="off">
      <div id="results"></div>`)
    const input=$('#content input'),results=$('#results')
    function show(){
      const q=input.value.toUpperCase().trim()
      const subset=q?items.filter(it=>it.code.includes(q)||products[it.product][0].includes(q)||cell(it).includes(q)):
        [items.find(it=>it.code===showcase),...items.filter(it=>it.dynamic)]
      results.innerHTML=subset.length?'':'<p>일치하는 팔레트가 없습니다.</p>'
      for(const it of subset.slice(0,80)){
        const b=document.createElement('button')
        b.innerHTML=`${it.code}<small>${products[it.product][0]} · ${cell(it)}</small>`
        b.onclick=()=>{$('dialog').close();selectItem(it)}
        results.append(b)
      }
    }
    input.oninput=show
    input.onkeydown=e=>{if(e.key==='Enter' && !e.isComposing)results.querySelector('button')?.click()}
    input.focus()
    show()
  }
  return {crane,mobile,item,hide,refresh,search}
}

export function dialog(title,html){
  const el=$('dialog')
  text('dialog h2',title)
  $('#content').innerHTML=html
  $('.dialogHead button').onclick=()=>el.close()
  el.showModal()
}
