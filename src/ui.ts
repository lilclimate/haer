import {areasArt,icon,icons,postcard} from './art'
import {areas,regions,spots,clamp,smooth} from './places'
import type {Journey} from './game'
import type {Sound} from './sound'

export function createUI(host:HTMLElement,g:Journey,sound:Sound){
  const hud=document.createElement('div')
  hud.id='hud'
  hud.innerHTML=`
    <div id="region" class="paper"></div>
    <div id="tools">
      <button id="sound" class="paper round" aria-label="静音"></button>
      <button id="album" class="paper">${icons.album}<span>旅行相册</span><b id="count"></b></button>
    </div>
    <div id="guide" class="paper">
      <div class="arrows" aria-hidden="true">${[0,-90,180,90].map(turn=>`<i><svg viewBox="0 0 20 20" style="transform:rotate(${turn}deg)"><path d="M10 16V4M5 9L10 4L15 9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg></i>`).join('')}</div><span>方向键移动</span>
      <em></em>${icons.mouse}<span>点击地面行走</span>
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
    <div id="warning" role="alert" hidden>这次旅行还没保存好</div>`
  host.append(hud)
  const el=(id:string)=>hud.querySelector<HTMLElement>('#'+id)!
  const btn=(id:string)=>el(id) as HTMLButtonElement
  const transform=btn('transform'),verb=el('verb'),glyph=el('glyph'),album=btn('album')
  const count=el('count'),progress=el('progress'),local=el('local'),guide=el('guide'),journal=el('journal')
  const region=el('region'),pages=el('pages'),message=el('message'),earned=el('earned'),warning=el('warning')
  const audio=btn('sound')
  let area=-1,previous='',lastHint=-1,total=-1,card=-1,muted:boolean|undefined,detail=-2
  function update(){
    if(muted!==sound.muted){
      muted=sound.muted;audio.innerHTML=icons.audio(muted)
      audio.setAttribute('aria-label',muted?'打开声音':'静音')
    }
    const blend=regions(g.x,g.z),current=blend.indexOf(Math.max(...blend))
    if(current!==area){
      area=current
      region.innerHTML=`<div>${areasArt[area]}</div><span>${areas[area]}</span>`
    }
    if(total!==g.cards.size){total=g.cards.size;count.textContent=total+' / 6'}
    if(previous!==g.mode){
      previous=g.mode
      const fold=g.mode==='viewing'||g.mode==='closing'
      verb.textContent=g.busy?(fold?'收拢中':'展开中'):(fold?'收拢':'展开')
      glyph.innerHTML=icons.expand(fold)
      transform.disabled=album.disabled=g.busy
      transform.classList.toggle('busy',g.busy)
      transform.classList.toggle('fold',fold)
    }
    if(lastHint!==g.hint){
      lastHint=g.hint;local.hidden=lastHint===-1
      if(lastHint!==-1)local.innerHTML=icon(lastHint)+spots[lastHint].name
      transform.classList.toggle('ready',lastHint!==-1)
    }
    if(g.busy)progress.setAttribute('stroke-dashoffset',String(100*(g.mode==='opening'?1-g.openness:g.openness)))
    guide.classList.toggle('gone',!g.help||!g.walkingForm)
    warning.hidden=!g.failed
    const notice=g.messageUntil>g.time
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
    if(detail===g.detail)return
    detail=g.detail
    journal.classList.toggle('detail',detail>=0)
    if(detail>=0){pages.innerHTML=postcard(detail);return}
    pages.innerHTML=`<header>${icons.leaf}<h1>旅行相册</h1>${icons.leaf}</header>
      <div id="spread">${areas.map((name,i)=>`<div class="chapter"><h2>${name}</h2>
      ${[i*2,i*2+1].map(n=>g.cards.has(n)?`<button class="card" data-id="${n}">${postcard(n)}</button>`:`<div class="empty" aria-label="未发现">${icon(n)}</div>`).join('')}</div>`).join('')}</div>
      <footer>✦ &nbsp; ${total} / 6 &nbsp; ✦</footer>`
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
