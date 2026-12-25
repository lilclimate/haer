import {locations} from './locations'
import {caveHud} from "./caveHud"
import {imageTag} from './schoolView'
import {bagOrder,packs,label} from './classroom'
import {setupRepeat} from './repeat'
import {groups as catalogue} from './groups'
import {icons as fruitIcons,names as fruitNames,duration} from './fruit'
import {chooseLanguage,language,t,type Copy} from './language'
import {icon,icons,postcard,travelIcons} from './art'
import {mapArt,updatePins} from './map'
import {areas,spots,clamp,smooth} from './places'
import {isSea} from './world'
import type {Journey} from './game'
import type {Sound} from './sound'
import type {Travel} from './world'

const ways:Travel[]=['walk','climb','swim','fly']
const names={walk:'行走',climb:'攀爬',swim:'游泳',fly:'飞行'} as const

export function createUI(host:HTMLElement,g:Journey,sound:Sound,render:()=>void){
  const hud=document.createElement('div')
  hud.id='hud'
  hud.innerHTML=`
    <div id="minimap" role="img" aria-describedby="coordinates">
      ${mapArt()}
      <div id="region"></div>
      <div id="coordinates"></div>
    </div>
    <div id="tools">
      <button id="gear" class="paper round" aria-haspopup="dialog" aria-controls="settings">
        <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor">
          <circle cx="16" cy="16" r="9" stroke-width="5"/>
          <circle cx="16" cy="16" r="12" stroke-width="6" stroke-dasharray="5 4.425"/>
        </svg>
      </button>
      <button id="sound" class="paper round"></button>
      <button id="bag" class="paper"></button>
      <button id="album" class="paper">${icons.album}<span></span><b id="count"></b></button>
    </div>
    <div id="saved" role="status" hidden></div>
    <div id="warning" role="alert" hidden></div>
    <div id="guide" class="paper">
      <div class="arrows" aria-hidden="true">${[0,-90,180,90].map(turn=>`<i><svg viewBox="0 0 20 20" style="transform:rotate(${turn}deg)"><path d="M10 16V4M5 9L10 4L15 9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg></i>`).join('')}</div><span></span>
      <em></em>${icons.mouse}<span></span>
    </div>
    <button class="paper" id="boost">
      <strong></strong><span></span><i><b></b></i>
    </button>
    <div id="travel" role="group">
      ${ways.map((way,i)=>`<button id="${way}" aria-keyshortcuts="${i+1}">
        <kbd>${i+1}</kbd>${travelIcons[way]}<span></span>
        <i class="change-progress"></i>
      </button>`).join('')}
    </div>
    <div id="controls">
      <div id="local" class="paper" hidden></div>
      <div id="harvest"><progress id="pick-progress" max="2" hidden></progress>
        <button id="pick" class="paper"></button></div>
      <button id="transform">
        <span id="glyph"></span><strong id="verb"></strong>
        <kbd></kbd>
        <svg viewBox="0 0 120 120" class="ring"><circle id="progress" cx="60" cy="60" r="55" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg>
      </button>
    </div>
    <div id="message" role="status" hidden></div>
    <div id="earned" hidden></div>
    <div id="inventory" role="dialog" aria-modal="true" aria-labelledby="bag-title" hidden>
      <section><header><h1 id="bag-title"></h1><button id="bag-close" class="paper round">×</button></header>
        <div id="contents"></div>
      </section>
    </div>
    <div id="journal" hidden>
      <section role="dialog" aria-modal="true">
        <button class="paper round" id="back">${icons.back}</button>
        <div id="pages"></div>
      </section>
    </div>
    <div id="entry" hidden>
      <section role="dialog" aria-modal="true" aria-labelledby="title">
        <header>${icons.leaf}<h1 id="title"></h1>${icons.leaf}</header>
        <div id="resume">
          <p id="summary"></p>
          <button id="continue"></button>
        </div>
        <div id="unreadable">
          <p role="alert"></p>
          <div><button id="retry"></button><button id="temporary" class="paper"></button></div>
          <small></small>
        </div>
      </section>
    </div>`
  const settings=document.createElement('dialog')
  settings.id='settings'
  settings.setAttribute('aria-labelledby','settings-title')
  settings.innerHTML=`
    <header><h1 id="settings-title"></h1>
      <button class="paper round" id="close-settings">×</button>
    </header>
    <fieldset><legend></legend>
      <button class="paper" lang="zh-CN" id="lang-zh">中文</button>
      <button class="paper" lang="en" id="lang-en">English</button>
    </fieldset>
    <label id="boost-setting"><span></span><output></output>
      <input type="range" id="multiplier" min="1" max="5" step="0.5" value="2">
    </label>
    <button class="paper" id="refill" hidden><span></span><b aria-hidden="true"></b></button>
    <label id="voice-setting"><span></span><select id="recognizer">
      <option value="native"></option><option value="sense">SenseVoiceSmall</option><option value="kid"></option>
    </select></label>
    <label id="repeat-setting"><span></span><input id="repeat-enabled" type="checkbox" checked></label>
    <label id="reward-setting"><span></span><input id="reward-enabled" type="checkbox" checked></label>
    <label id="reward-rate"><span></span><output>20%</output>
      <input type="range" id="reward-percent" min="5" max="100" step="5" value="20">
    </label>
    <button class="paper" id="return-start" hidden></button>`
  host.append(hud,settings)
  const updateSchool=setupRepeat(host,g,sound,settings)
  const el=(id:string)=>host.querySelector<HTMLElement>('#'+id)!
  const btn=(id:string)=>el(id) as HTMLButtonElement
  const transform=btn('transform'),verb=el('verb'),glyph=el('glyph'),album=btn('album')
  const count=el('count'),progress=el('progress'),local=el('local'),guide=el('guide'),journal=el('journal')
  const coordinates=el('coordinates')
  const region=el('region'),pages=el('pages'),message=el('message'),earned=el('earned'),warning=el('warning')
  const saved=el('saved'),entry=el('entry')
  const boost=btn('boost'),slider=el('multiplier') as HTMLInputElement
  const preference='haer.boost.multiplier'
  try{g.setMultiplier(Number(localStorage.getItem(preference)))}catch{/* Session only. */}
  slider.value=String(g.multiplier)
  slider.oninput=()=>{
    g.setMultiplier(slider.valueAsNumber)
    try{localStorage.setItem(preference,slider.value)}catch{/* Session only. */}
    update()
  }
  boost.onclick=()=>{g.toggleBoost();update()}
  const refill=btn('refill')
  refill.onclick=()=>{g.refillBoost();update()}
  let lastBoost=''
  function updateBoost(){
    const unavailable=g.multiplier===1||!g.energy
    const status=unavailable?'不可用':!g.boosting?'已关闭':g.mode==='walking'?'助推中':'待移动'
    const percent=Math.ceil(g.energy/120*100-1e-10)
    boost.disabled=g.waiting||g.busy||g.paused
    const key=[language,status,percent,g.multiplier].join('/')
    if(lastBoost===key)return
    lastBoost=key
    refill.querySelector('b')!.textContent=percent+'%'
    el('boost-setting').querySelector('span')!.textContent=t('助推倍速')
    el('boost-setting').querySelector('output')!.textContent=g.multiplier+'×'
    slider.setAttribute('aria-label',t('助推倍速'))
    boost.setAttribute('aria-pressed',String(g.boosting))
    boost.classList.toggle('empty',unavailable)
    boost.setAttribute('aria-label',t('助推')+' · '+t(status)+' · '+t('能量')+' '+percent+'%')
    boost.querySelector('strong')!.textContent='⚡ '+t('助推')+' '+percent+'%'
    boost.querySelector('span')!.textContent=t(status)+' · '+g.multiplier+'×'
    boost.querySelector('b')!.style.width=percent+'%'
  }
  const gear=btn('gear')
  const pick=btn('pick'),bag=btn('bag'),inventory=el('inventory')
  const meter=el('pick-progress') as HTMLProgressElement
  meter.max=duration
  pick.onclick=()=>{g.pickFruit();update()}
  bag.onclick=()=>{g.openBag();update()}
  btn('bag-close').onclick=()=>{g.back();update()}
  let bagLanguage='',retried=false
  function updateFruit(){
    const target=g.picking?.target??g.nearby
    const action=g.travel==='fly'||g.travel==='swim'?'捕获':'采摘'
    if(meter.getAttribute("aria-label")!==t(action))meter.setAttribute("aria-label",t(action))
    const title=(target&&target.kind>=0?fruitIcons[target.kind]+' ':'')+t(action)
    if(pick.textContent!==title)pick.textContent=title
    pick.disabled=!!g.picking||!target
    bag.disabled=g.busy
    meter.hidden=!g.picking
    if(g.picking)meter.value=g.picking.elapsed
    if(inventory.hidden===g.bag){
      inventory.hidden=!g.bag
      btn(g.bag?'bag-close':'bag').focus()
      bagLanguage=''
    }
    if(g.bag&&bagLanguage!==language){
      bagLanguage=language
      const groups=[['水果',0,10],['海鱼',10,13],['小鸟',13,23]] as const
      const rows=groups.map(([title,start,end])=>{
        const items=catalogue.slice(start,end).flat().map(i=>{
          const name=fruitNames[i],n=g.harvest.counts[i]
          return n?'<p>'+fruitIcons[i]+' '+t(name)+'<b>× '+n+'</b></p>':''
        }).join('')
        return items?'<h2>'+t(title)+'</h2>'+items:''
      }).join('')
      const toys=bagOrder.map(w=>g.school.counts[w.en]?'<p>'+imageTag(w)+label(w)+'<b>× '+g.school.counts[w.en]+'</b></p>':'').join('')
      el('contents').innerHTML=rows+(toys?'<h2>'+(language==='zh'?'课堂':'Classroom')+'</h2>'+toys:'')||'<p>'+t('包裹还是空的，去摘水果、捕鱼或捕鸟吧')+'</p>'
    }
  }
  const returnStart=btn('return-start')
  gear.onclick=()=>{
    if(g.run)return
    refill.hidden=!g.onMainMap
    returnStart.hidden=!g.canReturn
    settings.showModal()
  }
  returnStart.onclick=()=>{
    g.returnToStart()
    settings.close()
    render()
  }
  btn('close-settings').onclick=()=>settings.close()
  for(const value of ['zh','en'] as const){
    btn('lang-'+value).onclick=()=>{
      chooseLanguage(value)
      sound.voice.switchLanguage()
      update()
    }
  }
  el('continue').onclick=()=>{g.resume();if(g.needsHarvestSave)g.save();render()}
  el('temporary').onclick=()=>{g.temporary();render()}
  el('retry').onclick=()=>{
    g.retry()
    retried=g.entry==='error'
    if(retried)sound.voice.say('还是读不到上次的旅行，请稍后再试')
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
      const reason=changing?'':t(g.reason(way))
      if(button.title!==reason)button.title=reason
      if(button.disabled!==g.busy)button.disabled=g.busy
      if(button.getAttribute('aria-pressed')!==String(selected))button.setAttribute('aria-pressed',String(selected))
      button.classList.toggle('dim',!!reason)
      button.classList.toggle('available',!reason&&!selected&&!g.busy)
      button.classList.toggle('changing',changing)
      if(changing&&change)bar.style.transform=`scaleX(${change.progress})`
      if(way==='fly'){
        let text:Copy='起飞'
        if(changing)text=selected?'降落中':'起飞中'
        else if(selected)text=g.landing==='walk'?'落到地面':g.landing==='swim'?(isSea(g.x,g.z)?'落到海面':'落到湖面'):'降落'
        if(label.textContent!==t(text))label.textContent=t(text)
      }
    }
  }
  const tools=el('tools'),entryPanel=entry.querySelector('section')!,albumPanel=journal.querySelector('section')!
  let shownLanguage=''
  function refreshLabels(){
    shownLanguage=language
    // Invalidate only view caches. Journey owns timers, routes and album state.
    area=previous=lastEntry=lastArrow=''
    muted=undefined
    detail=lastHint=card=-2
    const label=(node:Element,key:Copy)=>node.setAttribute('aria-label',t(key))
    refill.querySelector('span')!.textContent=t('一键补满助推能量')
    returnStart.textContent=t('回到中心点')
    label(gear,'设置')
    bag.textContent='🧺 '+t('包裹')
    el('bag-title').textContent=t('包裹')
    label(btn('bag-close'),'关闭包裹')
    label(btn('close-settings'),'关闭设置')
    el('reward-setting').querySelector('span')!.textContent=t('跟读成功恢复能量')
    el('reward-rate').querySelector('span')!.textContent=t('能量恢复比例')
    el('repeat-setting').querySelector('span')!.textContent=t('采集后跟读')
    el('voice-setting').querySelector('span')!.textContent=language==='zh'?'语音识别方案':'Speech recognition'
    el('recognizer').querySelector('option[value="kid"]')!.textContent=language==='zh'?'儿童版 Whisper':'Whisper for Kids'
    el('recognizer').querySelector('option')!.textContent=language==='zh'?'原生识别':'Native'
    el('settings-title').textContent=t('设置')
    settings.querySelector('legend')!.textContent=t('语言')
    for(const value of ['zh','en'])btn('lang-'+value).setAttribute('aria-pressed',String(language===value))
    album.querySelector('span')!.textContent=t('旅行相册')
    saved.textContent='✓ '+t('已保存')
    guide.querySelector('span')!.textContent=t('方向键移动')
    guide.querySelector('span:last-child')!.textContent=t('点击目的地')
    label(el('travel'),'移动方式')
    for(const {way,label} of buttons)label.textContent=t(names[way])
    transform.querySelector('kbd')!.textContent=t('空格')
    label(albumPanel,'旅行相册')
    label(el('back'),'返回')
    el('title').textContent=t('哈儿的移动城堡')
    el('continue').textContent=t('继续游戏')
    el('retry').textContent=t('重试')
    el('temporary').textContent=t('临时游玩')
    el('unreadable').querySelector('small')!.textContent=t('临时游玩不会保存，也不会覆盖原来的进度')
  }
  // These transitions are independent of label redraws and animation frames.
  let entryVoice='',guided=false,near=-1
  function updateVoice(){
    const say=sound.voice.say
    if(entryVoice!==g.entry){
      entryVoice=g.entry
      if(g.entry==='resume')say('继续上次的旅行吧')
      if(g.entry==='error'){
        say('暂时读不到上次的旅行')
        say('临时游玩不会保存，也不会覆盖原来的进度',true)
      }
      if(g.entry==='temporary')say('临时游玩 · 进度不会保存')
      if(!g.waiting&&g.messageUntil>g.time)say(g.message)
    }
    if(!guided&&g.help&&g.canMove&&g.messageUntil<=g.time){
      guided=true
      say('用方向键移动，或点击目的地',true)
    }
    if(g.hint!==near&&!g.album&&!g.busy){
      near=g.hint
      if(near>=0)say('可以打开阳台看看啦',true)
    }
  }
  let lessonTab=false,selected=-1
  const updateCave=caveHud(host,g)
  const updateLocations=locations(hud,g)
  function update(){
    updateLocations()
    updateSchool()
    updateCave()
    if(g.run)return
    updateBoost()
    if(!document.querySelector('#repeat[open]'))updateVoice()
    if(shownLanguage!==language)refreshLabels()
    // Keep the trigger inside the active dialog for assistive technology.
    const parent=g.waiting?entryPanel:g.album?albumPanel:g.bag?inventory:tools
    if(gear.parentElement!==parent)parent.prepend(gear)
    if(g.entry==='error') {
      const text=t(retried?'还是读不到上次的旅行，请稍后再试':'暂时读不到上次的旅行')
      const alert=el('unreadable').querySelector('p')!
      if(alert.textContent!==text)alert.textContent=text
    }
    if(lastEntry!==g.entry){
      lastEntry=g.entry
      hud.classList.toggle('waiting',g.waiting)
      entry.hidden=!g.waiting
      el('resume').hidden=g.entry!=='resume'
      el('unreadable').hidden=g.entry!=='error'
      if(g.entry==='resume'){
        el('summary').innerHTML=`${travelIcons[g.travel]}<span>${t(g.region)} · ${t(names[g.travel])} · ${g.cards.size}/${spots.length}</span>`
      }
      warning.textContent=t(g.entry==='temporary'?'临时游玩 · 进度不会保存':'这次旅行还没保存好')
    }
    if(muted!==sound.muted){
      muted=sound.muted;audio.innerHTML=icons.audio(muted)
      audio.setAttribute('aria-label',t(muted?'打开声音':'静音'))
    }
    const current=t(g.region)
    if(current!==area||travel!==g.travel){
      area=current;travel=g.travel
      region.innerHTML=`${travelIcons[travel]}<span>${area}</span>`
      region.classList.toggle('long',current.length>10)
      region.dataset.travel=travel
      el('minimap').setAttribute('aria-label',[t('旅行地图'),area,t(names[travel])].join(language==='zh'?'，':', '))
    }
    const reading=`X ${Math.round(g.x)}   Z ${Math.round(g.z)}`
    if(coordinates.textContent!==reading)coordinates.textContent=reading
    const position=`translate(${g.x} ${g.z}) rotate(${-g.yaw*180/Math.PI}) scale(1.9)`
    if(lastArrow!==position||total!==g.cards.size){
      lastArrow=position;arrow.setAttribute('transform',position)
      updatePins(discoveries,g.cards,g.x,g.z)
    }
    if(total!==g.cards.size){
      total=g.cards.size;count.textContent=total+' / '+spots.length
    }
    updateFruit()
    updateTravel()
    if(transform.disabled!==g.busy)transform.disabled=album.disabled=g.busy
    const folding=g.mode==='opening'||g.mode==='closing'
    if(previous!==g.mode){
      previous=g.mode
      const fold=g.mode==='viewing'||g.mode==='closing'
      verb.textContent=t(folding?(fold?'收拢中':'展开中'):(fold?'收拢':'展开'))
      transform.setAttribute('aria-label',verb.textContent+' '+t('阳台'))
      glyph.innerHTML=icons.expand(fold)
      transform.classList.toggle('busy',folding)
      transform.classList.toggle('fold',fold)
    }
    transform.classList.toggle('dim',!!g.balconyReason||!!g.change)
    if(lastHint!==g.hint){
      lastHint=g.hint;local.hidden=lastHint===-1
      if(lastHint!==-1)local.innerHTML=icon(lastHint)+t(spots[lastHint].name)
      transform.classList.toggle('ready',lastHint!==-1)
    }
    if(folding)progress.setAttribute('stroke-dashoffset',String(100*(g.mode==='opening'?1-g.openness:g.openness)))
    warning.hidden=!g.failed&&g.entry!=='temporary'
    saved.hidden=g.savedUntil<=g.time
    if(!saved.hidden)saved.style.opacity=String(clamp((g.savedUntil-g.time)/.45))
    const notice=g.messageUntil>g.time
    guide.classList.toggle('gone',!g.help||!g.canMove||notice)
    message.hidden=!notice
    if(notice&&message.textContent!==t(g.message))message.textContent=t(g.message)
    transform.classList.toggle('bump',notice&&g.mode==='viewing'&&g.message===g.reason('walk'))
    const age=g.time-g.cardTime
    earned.hidden=g.newCard<0||age>2.8
    if(!earned.hidden){
      if(card!==g.newCard){card=g.newCard;earned.innerHTML=postcard(card)}
      const u=smooth((age-2.05)/.75),v=smooth(age/.36)
      earned.style.transform=`translate(50%,-50%) translate(${-innerWidth*.144*(1-u)-113*u}px,${innerHeight*.42*(1-u)+54*u}px) scale(${(.45+v*.55)*(1-.92*u)}) rotate(${5+u*14}deg)`
      earned.style.opacity=String(clamp(v*2)*(1-u**4))
    }
    journal.hidden=!g.album
    if(!g.album){lessonTab=false;selected=-1;detail=-2;return}
    if(detail===g.detail&&page===g.albumPage)return
    detail=g.detail;page=g.albumPage
    journal.classList.toggle('detail',detail>=0)
    if(detail>=0){pages.innerHTML=postcard(detail);return}
    const zh=language==='zh'
    const tabs=`<nav class="lesson-tabs"><button id="postcards" aria-pressed="${!lessonTab}">${zh?'明信片':'Postcards'}</button><button id="lessons" aria-pressed="${lessonTab}">${zh?'课程卡':'Lessons'}</button></nav>`
    if(lessonTab){
      const p=packs[selected]
      const title=(lesson:typeof packs[number])=>lesson.title+(zh?' · '+lesson.zh:'')+' · '+lesson.date
      pages.innerHTML=tabs+'<section class="lesson-grid">'+(p?
        '<button class="lesson-title" data-pack="-1">‹ '+title(p)+'</button>'+p.words.map(w=>{
          const record=g.school.learned[w.en]
          return `<button data-word="${w.en}" ${record?'':'disabled'}>${imageTag(w)}${label(w)}${record?.stage===4?' ★':''}</button>`
        }).join(''):packs.map((lesson,i)=>`<button data-pack="${i}">${imageTag(lesson.words[0])}${title(lesson)}</button>`).reverse().join(''))+'</section>'
      return
    }
    const start=[0,3,6,8][page-1]
    pages.innerHTML=tabs+`<header>${icons.leaf}<h1>${t('旅行相册')}</h1>${icons.leaf}</header>
      <div id="spread">${areas.slice(start,start+(page<3?3:2)).map((name,i)=>`<div class="chapter"><h2>${t(name)}</h2>
      ${[0,1].map(j=>(start+i)*2+j).map(n=>g.cards.has(n)?`<button class="card" data-id="${n}">${postcard(n)}</button>`:`<div class="empty" aria-label="${t('未发现')}">${icons.leaf}</div>`).join('')}</div>`).join('')}</div>
      <footer>✦ &nbsp; ${total} / ${spots.length} &nbsp; ✦
        <nav aria-label="${t('相册翻页')}">
          <button class="paper round" id="prev" aria-label="${t('上一页')}" ${page===1?'disabled':''}>${icons.prev}</button>
          <span id="page">${page} / 4</span>
          <button class="paper round" id="next" aria-label="${t('下一页')}" ${page===4?'disabled':''}>${icons.prev}</button>
        </nav>
      </footer>`
    btn('prev').onclick=()=>{g.turnPage(page-1);update()}
    btn('next').onclick=()=>{g.turnPage(page+1);update()}
  }
  pages.addEventListener('click',e=>{
    const button=(e.target as HTMLElement).closest('button')
    if(button?.dataset.word){sound.voice.english(button.dataset.word);return}
    if(button&&(button.id==='lessons'||button.id==='postcards'||button.dataset.pack)){
      lessonTab=button.id!=='postcards';selected=Number(button.dataset.pack??-1);detail=-2;update();return
    }
    const target=(e.target as HTMLElement).closest<HTMLElement>('[data-id]')
    if(target&&g.album){g.detail=Number(target.dataset.id);sound.play('page',-1);update()}
  })
  el('back').onclick=()=>{g.back();update()}
  audio.onclick=()=>{sound.mute();update()}
  album.onclick=()=>{g.openAlbum();update()}
  transform.onclick=()=>{g.toggle();update()}
  return update
}
