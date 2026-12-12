import {Journey,movement} from './game'
import {Sound} from './sound'
import {createView} from './view'
import {spots} from './places'
import {createUI} from './ui'

function launch(){
  const host=document.querySelector<HTMLElement>('#game')!
  const g=new Journey(),sound=new Sound()
  g.cue=sound.play
  const view=createView(g,host)
  const ui=createUI(host,g,sound)
  function sync(){
    sound.update(g)
    ui()
  }
  function render(){view.draw();sync()}
  function step(dt:number){
    const n=Math.max(1,Math.ceil(dt*60))
    for(let j=0;j<n;j++)g.tick(dt/n)
  }
  const keys=new Set([...Object.keys(movement),'Space','KeyF','Escape'])
  window.addEventListener('pointerdown',()=>sound.unlock(),{capture:true})
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    sound.unlock()
    if(!keys.has(e.code))return
    e.preventDefault()
    if(e.repeat)return
    if(e.code==='KeyF'){
      if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
      else document.documentElement.requestFullscreen?.().catch(()=>{})
    }else if(e.code==='Escape')g.back()
    else g.press(e.code)
    sync()
  })
  window.addEventListener('keyup',e=>g.release(e.code))
  view.canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||g.album||g.busy)return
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
    const dt=Math.max(0,Math.min(.16,(now-last)/1000))
    last=now
    if(!document.hidden){step(dt);render()}
    requestAnimationFrame(frame)
  }
  Object.assign(window,{
    advanceTime(ms:number){
      step(Math.max(0,ms/1000));render();last=performance.now()
    },
    render_game_to_text(){
      return JSON.stringify({
        coordinates:'World metres, origin (0,0), +x east/right, +z south/down. Screen pixels from top left.',
        mode:g.mode,player:{...g.pos,yaw:g.yaw,distance:g.distance},openness:g.openness,
        target:g.destination??null,invalid:g.invalid,near:g.hint,locked:g.locked,active:g.active,elapsed:g.elapsed,
        album:g.album,detail:g.detail,cards:[...g.cards],saveFailed:g.failed,help:g.help,muted:sound.muted,
        note:g.messageUntil>g.time?g.message:'',spots:spots.map(s=>({...s,screen:view.project(s.x,s.z)})),
        render:view.stats()
      })
    }
  })
  sync();requestAnimationFrame(frame)
}
try{launch()}catch(error){
  console.error(error)
  document.body.innerHTML='<article>城堡暂时无法出发。请用支持 WebGL 2 的电脑浏览器打开，并开启硬件加速。</article>'
}
