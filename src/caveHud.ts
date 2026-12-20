import {caveHint} from './caveVoice'
import type {Journey} from './game'
import {duration,side} from './caves'
import {language,t} from './language'

export function caveHud(host:HTMLElement,g:Journey){
  const door=document.createElement('div'),panel=document.createElement('div')
  door.id='cave-door';panel.id='cave-hud'
  panel.innerHTML='<header><strong></strong><div><i></i></div><b></b></header><aside></aside><footer><div></div><div></div></footer>'
  host.append(door,panel)
  const road=panel.querySelector('i')!,sign=panel.querySelector('aside')!
  let previous=''
  return ()=>{
    const r=g.run,c=g.cave
    panel.hidden=!r
    host.classList.toggle('running',!!r)
    door.hidden=!!r||!c||g.waiting||g.paused||g.busy||g.messageUntil>g.time
    if(!door.hidden&&c){
      const hint=g.canEnter?'按 E 进入 · 方向键操作或按住 V 说口令':'先到洞口站稳，收起阳台'
      door.textContent=c.icon+'  '+t(c.name)+'   ·   '+t(hint)
      if(previous!==door.textContent){g.speak(c.name);g.speak(hint,true)}
      previous=door.textContent
    }else previous=''
    if(!r)return
    const en=language==='en'
    panel.querySelector('strong')!.textContent=r.cave.icon+'  '+t(r.cave.name)
    panel.querySelector('b')!.textContent='♥'.repeat(r.hearts)+'♡'.repeat(3-r.hearts)
    road.style.width=100*r.elapsed/duration+'%'
    panel.classList.toggle('hurt',r.elapsed-r.hit<.42)
    const i=r.gate
    sign.hidden=i<0
    if(i>=0){
      const arrow=side(i)<0?'←':'→'
      sign.textContent=arrow+'  '+t(r.cave.signs[i])+'  ·  '+(r.ready&&r.lane===side(i)?
        (en?'Press ':'再按 ')+arrow:r.lane===side(i)?(en?'Get ready':'准备转向'):(en?'Move to edge':'靠边准备'))
      sign.classList.toggle('ready',r.ready&&r.lane===side(i))
    }
    panel.querySelector('footer div:last-child')!.textContent=caveHint()
    panel.querySelector('footer div')!.textContent=en?'← →  Switch lanes     ↑  Jump     ↓  Slide':'← →  换道      ↑  跳跃      ↓  下滑'
  }
}
