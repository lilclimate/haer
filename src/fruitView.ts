import * as T from 'three'
import type {Journey} from './game'
import {heightAt} from './world'
import {icons} from './fruit'

// Reuse the four painted markers and a small pool of visible sprites.
export function fruitView(scene:T.Scene){
  const materials=[false,true].flatMap(active=>icons.map(icon=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=192
    const c=canvas.getContext('2d')!
    c.beginPath();c.arc(96,90,76,0,Math.PI*2)
    c.fillStyle=active?'#ffeb87':'#fff6d9';c.fill()
    c.lineWidth=8;c.strokeStyle=active?'#239875':'#995928';c.stroke()
    c.font='100px system-ui';c.textAlign='center';c.textBaseline='middle'
    c.fillText(icon,96,92)
    c.beginPath();c.moveTo(80,162);c.lineTo(112,162);c.lineTo(96,188)
    c.fillStyle=c.strokeStyle;c.fill()
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    return new T.SpriteMaterial({map,depthTest:!active,depthWrite:false})
  }))
  const pool:T.Sprite[]=[]
  return (game:Journey)=>{
    let used=0
    const target=game.picking?.target??game.nearby
    for(const p of game.harvest.fruit){
      if(Math.hypot(p.x-game.x,p.z-game.z)>65)continue
      const active=target===p
      const material=materials[p.kind+(active?icons.length:0)]
      if(!pool[used]){
        const sprite=new T.Sprite(material)
        pool.push(sprite);scene.add(sprite)
      }
      const sprite=pool[used++]
      sprite.visible=true;sprite.material=material;sprite.renderOrder=active?20:0
      const size=active?3.5:2.6
      sprite.scale.setScalar(size)
      sprite.position.set(p.x,heightAt(p.x,p.z)+size*.56+.12*Math.sin(game.time*3+p.x),p.z)
    }
    for(;used<pool.length;used++)pool[used].visible=false
  }
}
