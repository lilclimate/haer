import {icon,icons,postcard,travelIcons} from './art'
import {mapArt,updatePins} from './map'
import {areas,spots,clamp,smooth} from './places'
import {isSea} from './world'
import type {Journey} from './game'
import type {Sound} from './sound'
import type {Travel} from './world'

const ways:Travel[]=['walk','climb','swim','fly']
const names={walk:'行走',climb:'爬山',swim:'游泳',fly:'飞行'}

export function createUI(host:HTMLElement,g:Journey,sound:Sound,render:()=>void){
  const hud=document.createElement('div')
  hud.id='hud'
  hud.innerHTML=`
    <div id="minimap" role="img" aria-label="旅行地图">
      ${mapArt()}
      <div id="region"></div>
    </div>
    <div id="tools">
      <button id="sound" class="paper round" aria-label="静音"></button>
      <button id="album" class="paper">${icons.album}<span>旅行相册</span><b id="count"></b></button>
    </div>
    <div id="saved" role="status" hidden>✓ 已保存</div>
    <div id="warning" role="alert" hidden>这次旅行还没保存好</div>
    <div id="guide" class="paper">
      <div class="arrows" aria-hidden="true">${[0,-90,180,90].map(turn=>`<i><svg viewBox="0 0 20 20" style="transform:rotate(${turn}deg)"><path d="M10 16V4M5 9L10 4L15 9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg></i>`).join('')}</div><span>方向键移动</span>
      <em></em>${icons.mouse}<span>点击目的地</span>
    </div>
    <div id="travel" role="group" aria-label="移动方式">
      ${ways.map((way,i)=>`<button id="${way}" aria-keyshortcuts="${i+1}">
        <kbd>${i+1}</kbd>${travelIcons[way]}<span>${names[way]}</span>
        <i class="change-progress"></i>
      </button>`).join('')}
    </div>
    <div id="controls">
      <div id="local" class="paper" hidden></div>
      <button id="transform">
        <span id="glyph"></span><strong id="verb"></strong>
        <kbd>空格</kbd>
        <svg viewBox="0 0 120 120" class="ring"><circle id="progress" cx="60" cy="60" r="55" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg>
      </button>
    </div>
    <div id="message" role="status" hidden></div>
    <div id="earned" hidden></div>
    <div id="journal" hidden>
      <section role="dialog" aria-label="旅行相册" aria-modal="true">
        <button class="paper round" id="back" aria-label="返回">${icons.back}</button>
        <div id="pages"></div>
      </section>
    </div>
    <div id="entry" hidden>
      <section role="dialog" aria-modal="true" aria-labelledby="title">
        <header>${icons.leaf}<h1 id="title">哈儿的移动城堡</h1>${icons.leaf}</header>
        <div id="resume">
          <p id="summary"></p>
          <button id="continue">继续游戏</button>
        </div>
        <div id="unreadable">
          <p role="alert">暂时读不到上次的旅行</p>
          <div><button id="retry">重试</button><button id="temporary" class="paper">临时游玩</button></div>
          <small>临时游玩不会保存，也不会覆盖原来的进度</small>
        </div>
      </section>
    </div>`
  host.append(hud)
  const el=(id:string)=>hud.querySelector<HTMLElement>('#'+id)!
  const btn=(id:string)=>el(id) as HTMLButtonElement
  const transform=btn('transform'),verb=el('verb'),glyph=el('glyph'),album=btn('album')
  const count=el('count'),progress=el('progress'),local=el('local'),guide=el('guide'),journal=el('journal')
  const region=el('region'),pages=el('pages'),message=el('message'),earned=el('earned'),warning=el('warning')
  const saved=el('saved'),entry=el('entry')
  el('continue').onclick=()=>{g.resume();render()}
  el('temporary').onclick=()=>{g.temporary();render()}
  el('retry').onclick=()=>{
    g.retry()
    if(g.entry==='error')el('unreadable').querySelector('p')!.textContent='还是读不到上次的旅行，请稍后再试'
    render()
  }
  const audio=btn('sound'),arrow=el('player-arrow'),discoveries=el('discoveries')
  const buttons=ways.map(way=>{
    const button=btn(way)
    button.onclick=()=>{g.switchTravel(way);update()}
    return {way,button,label:button.querySelector('span')!,bar:button.querySelector('i')!}
  })
  let area='',travel:Travel|undefined,previous='',lastHint=-1,total=-1,card=-1,muted:boolean|undefined,detail=-2
  let lastArrow='',lastEntry='',page=0
  function updateTravel(){
    const change=g.change
    const switching=change?.from==='fly'?'fly':change?.to
    for(const {way,button,label,bar} of buttons){
      const selected=way===g.travel,changing=switching===way
      // Dimmed buttons still explain the next step when clicked.
      const reason=changing?'':g.reason(way)
      if(button.title!==reason)button.title=reason
      if(button.disabled!==g.busy)button.disabled=g.busy
      if(button.getAttribute('aria-pressed')!==String(selected))button.setAttribute('aria-pressed',String(selected))
      button.classList.toggle('dim',!!reason)
      button.classList.toggle('available',!reason&&!selected&&!g.busy)
      button.classList.toggle('changing',changing)
      if(changing&&change)bar.style.transform=`scaleX(${change.progress})`
      if(way==='fly'){
        let text='起飞'
        if(changing)text=selected?'降落中':'起飞中'
        else if(selected)text=g.landing==='walk'?'落到地面':g.landing==='swim'?(isSea(g.x,g.z)?'落到海面':'落到湖面'):'降落'
        if(label.textContent!==text)label.textContent=text
      }
    }
  }
  function update(){
    if(lastEntry!==g.entry){
      lastEntry=g.entry
      hud.classList.toggle('waiting',g.waiting)
      entry.hidden=!g.waiting
      el('resume').hidden=g.entry!=='resume'
      el('unreadable').hidden=g.entry!=='error'
      if(g.entry==='resume'){
        el('summary').innerHTML=`${travelIcons[g.travel]}<span>${g.region} · ${names[g.travel]} · ${g.cards.size}/${spots.length}</span>`
      }
      if(g.entry==='temporary')warning.textContent='临时游玩 · 进度不会保存'
    }
    if(muted!==sound.muted){
      muted=sound.muted;audio.innerHTML=icons.audio(muted)
      audio.setAttribute('aria-label',muted?'打开声音':'静音')
    }
    const current=g.region
    if(current!==area||travel!==g.travel){
      area=current;travel=g.travel
      region.innerHTML=`${travelIcons[travel]}<span>${area}</span>`
      region.dataset.travel=travel
      el('minimap').setAttribute('aria-label',`旅行地图，${area}，${names[travel]}`)
    }
    const position=`translate(${g.x} ${g.z}) rotate(${-g.yaw*180/Math.PI})`
    if(lastArrow!==position||total!==g.cards.size){
      lastArrow=position;arrow.setAttribute('transform',position)
      updatePins(discoveries,g.cards,g.x,g.z)
    }
    if(total!==g.cards.size){
      total=g.cards.size;count.textContent=total+' / '+spots.length
    }
    updateTravel()
    if(transform.disabled!==g.busy)transform.disabled=album.disabled=g.busy
    const folding=g.mode==='opening'||g.mode==='closing'
    if(previous!==g.mode){
      previous=g.mode
      const fold=g.mode==='viewing'||g.mode==='closing'
      verb.textContent=folding?(fold?'收拢中':'展开中'):(fold?'收拢':'展开')
      glyph.innerHTML=icons.expand(fold)
      transform.classList.toggle('busy',folding)
      transform.classList.toggle('fold',fold)
    }
    transform.classList.toggle('dim',!!g.balconyReason||!!g.change)
    if(lastHint!==g.hint){
      lastHint=g.hint;local.hidden=lastHint===-1
      if(lastHint!==-1)local.innerHTML=icon(lastHint)+spots[lastHint].name
      transform.classList.toggle('ready',lastHint!==-1)
    }
    if(folding)progress.setAttribute('stroke-dashoffset',String(100*(g.mode==='opening'?1-g.openness:g.openness)))
    warning.hidden=!g.failed&&g.entry!=='temporary'
    saved.hidden=g.savedUntil<=g.time
    if(!saved.hidden)saved.style.opacity=String(clamp((g.savedUntil-g.time)/.45))
    const notice=g.messageUntil>g.time
    guide.classList.toggle('gone',!g.help||!g.canMove||notice)
    message.hidden=!notice
    if(notice&&message.textContent!==g.message)message.textContent=g.message
    transform.classList.toggle('bump',notice&&g.message.startsWith('先收'))
    const age=g.time-g.cardTime
    earned.hidden=g.newCard<0||age>2.8
    if(!earned.hidden){
      if(card!==g.newCard){card=g.newCard;earned.innerHTML=postcard(card)}
      const u=smooth((age-2.05)/.75),v=smooth(age/.36)
      earned.style.transform=`translate(50%,-50%) translate(${-innerWidth*.144*(1-u)-113*u}px,${innerHeight*.42*(1-u)+54*u}px) scale(${(.45+v*.55)*(1-.92*u)}) rotate(${5+u*14}deg)`
      earned.style.opacity=String(clamp(v*2)*(1-u**4))
    }
    journal.hidden=!g.album
    if(!g.album){detail=-2;return}
    if(detail===g.detail&&page===g.albumPage)return
    detail=g.detail;page=g.albumPage
    journal.classList.toggle('detail',detail>=0)
    if(detail>=0){pages.innerHTML=postcard(detail);return}
    const start=(page-1)*3
    pages.innerHTML=`<header>${icons.leaf}<h1>旅行相册</h1>${icons.leaf}</header>
      <div id="spread">${areas.slice(start,start+3).map((name,i)=>`<div class="chapter"><h2>${name}</h2>
      ${[0,1].map(j=>(start+i)*2+j).map(n=>g.cards.has(n)?`<button class="card" data-id="${n}">${postcard(n)}</button>`:`<div class="empty" aria-label="未发现">${icons.leaf}</div>`).join('')}</div>`).join('')}</div>
      <footer>✦ &nbsp; ${total} / ${spots.length} &nbsp; ✦
        <nav aria-label="相册翻页">
          <button class="paper round" id="prev" aria-label="上一页" ${page===1?'disabled':''}>${icons.prev}</button>
          <span id="page">${page} / 2</span>
          <button class="paper round" id="next" aria-label="下一页" ${page===2?'disabled':''}>${icons.prev}</button>
        </nav>
      </footer>`
    btn('prev').onclick=()=>{g.turnPage(page-1);update()}
    btn('next').onclick=()=>{g.turnPage(page+1);update()}
  }
  pages.addEventListener('click',e=>{
    const target=(e.target as HTMLElement).closest<HTMLElement>('[data-id]')
    if(target&&g.album){g.detail=Number(target.dataset.id);sound.play('page',-1);update()}
  })
  el('back').onclick=()=>{g.back();update()}
  audio.onclick=()=>{sound.mute();update()}
  album.onclick=()=>{g.openAlbum();update()}
  transform.onclick=()=>{g.toggle();update()}
  return update
}
