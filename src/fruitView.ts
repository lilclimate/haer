import * as T from 'three'
import type {Journey} from './game'
import {wildlifeView} from './wildlifeView'
import {flightHeight,heightAt} from './world'
import {icons,isFruit,isBird} from './fruit'

// Each icon needs just one plain and one highlighted material.
export function fruitView(scene:T.Scene){
  const symbols=[...new Set(icons)]
  const slots=icons.map(icon=>symbols.indexOf(icon))
  const materials=[false,true].flatMap(active=>symbols.map(icon=>{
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
  const animals=wildlifeView(scene)
  const pool:T.Sprite[]=[]
  return (game:Journey)=>{
    let used=0
    const target=game.picking?.target??game.nearby
    animals(game,target)
    const markers=target&&target.kind>=0&&!isFruit(target.kind)?[...game.harvest.fruit,target]:game.harvest.fruit
    for(const p of markers){
      if(Math.hypot(p.x-game.x,p.z-game.z)>65)continue
      const active=target===p
      const animal=!isFruit(p.kind)
      const material=materials[slots[p.kind]+(active?symbols.length:0)]
      if(!pool[used]){
        const sprite=new T.Sprite(material)
        pool.push(sprite);scene.add(sprite)
      }
      const sprite=pool[used++]
      sprite.visible=true;sprite.material=material;sprite.renderOrder=active?20:0
      const size=active?3.5:2.6
      sprite.scale.setScalar(size)
      const y=animal?(isBird(p.kind)?flightHeight(p.x,p.z):0)+1.4:heightAt(p.x,p.z)
      sprite.position.set(p.x,y+size*.56+(animal?0:.12*Math.sin(game.time*3+p.x)),p.z)
    }
    for(;used<pool.length;used++)pool[used].visible=false
  }
}
