import {caves} from './caves'
import {duration} from './fruit'
import {initLanguage,language,t} from './language'
import {Journey,movement,travelKeys} from './game'
import {Sound} from './sound'
import {createView} from './view'
import {spots} from './places'
import {beaches,bounds,climbBases,snowBase,summit,takeoff} from './world'
import {createUI} from './ui'

function launch(){
  initLanguage()
  const host=document.querySelector<HTMLElement>('#game')!
  const g=new Journey(),sound=new Sound()
  if(!g.waiting)g.save()
  g.cue=sound.play
  g.speak=sound.voice.say
  const view=createView(g,host)
  const ui=createUI(host,g,sound,render)
  const landmarks=[
    {...climbBases[0],name:'东山脚'},{...climbBases[1],name:'西山脚'},{...summit,name:'山顶'},
    {...beaches[0].land,name:'月牙湖缓岸'},{...beaches[0].water,name:'月牙湖入水处'},
    {...beaches[1].land,name:'码头缓岸'},{...beaches[1].water,name:'码头入水处'},
    {x:62,z:5,name:'湖心'},{...snowBase,name:'雪山脚'},
    {...beaches[2].land,name:'灯塔沙滩'},{...beaches[2].water,name:'灯塔入水处'},
    {...beaches[3].land,name:'海岛沙滩'},{...beaches[3].water,name:'海岛入水处'},
    {...takeoff,name:'峡谷起飞点'}
  ] as const
  function sync(){
    if(!g.waiting)sound.update(g)
    ui()
  }
  function render(){view.draw();sync()}
  function step(dt:number){
    g.refreshDay()
    if(document.querySelector('#repeat[open]'))return
    const n=Math.max(1,Math.ceil(dt*60))
    for(let j=0;j<n;j++)g.tick(dt/n)
  }
  const keys=new Set([...Object.keys(movement),...Object.keys(travelKeys),'Space','KeyE','KeyF','Escape'])
  window.addEventListener('pointerdown',()=>sound.unlock(),{capture:true})
  window.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return
    sound.unlock()
    if(!keys.has(e.code))return
    e.preventDefault()
    if(e.repeat)return
    if(g.run&&!e.code.startsWith('Arrow'))return
    if(e.code==='KeyF'){
      if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
      else document.documentElement.requestFullscreen?.().catch(()=>{})
    }else if(e.code==='Escape')g.back()
    else g.press(e.code)
    sync()
  })
  window.addEventListener('keyup',e=>g.release(e.code))
  view.canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||g.waiting||g.paused||g.busy)return
    const hit=view.pick(e.clientX,e.clientY)
    if(hit)g.target({x:hit.x,z:hit.z},hit.blocked)
    else if(g.requestMove())g.halt()
  })
  window.addEventListener('resize',view.resize)
  window.addEventListener('pagehide',()=>g.save())
  window.addEventListener('blur',()=>{g.resetKeys();if(!g.path.length)g.halt()})
  let last=performance.now()
  document.addEventListener('visibilitychange',()=>{
    last=performance.now()
    if(document.hidden){g.save();sound.ctx?.suspend().catch(()=>{})}
    else if(sound.ctx&&!sound.muted)sound.ctx.resume().catch(()=>{})
  })
  function frame(now:number){
    // Movement is capped after a slow frame. A locked pick must still take two seconds.
    const pick=g.picking
    const dt=pick
      ? Math.max(0,Math.min(duration,(now-pick.startedAt)/1000)-pick.elapsed)
      : Math.max(0,Math.min(.16,(now-last)/1000))
    last=now
    if(!document.hidden&&!g.waiting){step(dt);render()}
    requestAnimationFrame(frame)
  }
  Object.assign(window,{
    advanceTime(ms:number){
      step(Math.max(0,ms/1000));render();last=performance.now()
    },
    render_game_to_text(){
      return JSON.stringify({
        caves:caves.map(c=>({name:t(c.name),x:c.x,z:c.z,screen:view.project(c.x,c.z)})),
        run:g.run?{...g.run,gate:g.run.gate,ready:g.run.ready}:null,
        coordinates:'World metres, +x east/right, +z south/down, +y up, yaw 0 north, positive west. Screen pixels from top left.',
        recognition:document.querySelector<HTMLSelectElement>('#recognizer')?.value,
        language,bounds,entry:g.entry,region:t(g.region),mode:g.mode,travel:g.travel,change:g.change,landing:g.landing,
        boost:{enabled:g.boosting,multiplier:g.multiplier,percent:g.energy/120*100},
        player:{...g.pos,y:g.baseY,yaw:g.yaw,distance:g.distance},openness:g.openness,
        landmarks:landmarks.map(p=>({...p,name:t(p.name),screen:view.project(p.x,p.z)})),
        actions:!g.waiting&&!g.busy&&!g.album?{walk:t(g.reason('walk')),climb:t(g.reason('climb')),swim:t(g.reason('swim')),fly:t(g.reason('fly')),balcony:t(g.balconyReason)}:null,
        target:g.destination??null,invalid:g.invalid,near:g.hint,locked:g.locked,active:g.active,elapsed:g.elapsed,
        bag:g.bag,counts:g.harvest.counts,nearby:g.nearby,picking:g.picking,
        wildlife:g.harvest.wildlife.filter(p=>Math.hypot(p.x-g.x,p.z-g.z)<65),
        fruit:g.harvest.fruit.filter(p=>Math.hypot(p.x-g.x,p.z-g.z)<40),
        album:g.album,albumPage:g.albumPage,detail:g.detail,cards:[...g.cards],saved:g.savedUntil>g.time,
        saveFailed:g.failed,help:g.help,muted:sound.muted,
        note:g.messageUntil>g.time?t(g.message):'',spots:spots.map(s=>({...s,name:t(s.name),screen:view.project(s.x,s.z)})),
        render:view.stats()
      })
    }
  })
  sync();requestAnimationFrame(frame)
}
try{launch()}catch(error){
  console.error(error)
  const errorText=document.createElement('article')
  errorText.textContent=t('城堡暂时无法出发。请用支持 WebGL 2 的电脑浏览器打开，并开启硬件加速。')
  document.body.replaceChildren(errorText)
  const sound=new Sound()
  sound.voice.say('城堡暂时无法出发。请用支持 WebGL 2 的电脑浏览器打开，并开启硬件加速。')
  const unlock=()=>sound.unlock()
  window.addEventListener('pointerdown',unlock,{once:true})
  window.addEventListener('keydown',unlock,{once:true})
}
