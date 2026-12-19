import * as T from 'three'
import {words,latest,type Word} from './classroom'
import {heightAt} from './world'
import type {Journey} from './game'

const images=new Map<string,string>()
export const picture=(w:Word)=>images.get(w.image)??w.image
export const imageTag=(w:Word)=>'<img class="lesson-art" alt="" src="'+picture(w)+'">'
const cube=new T.BoxGeometry(),round=new T.DodecahedronGeometry(.55),tube=new T.CylinderGeometry(.5,.5,1,12)
const materials=new Map<string,T.MeshStandardMaterial>()
function part(root:T.Group,color:string,x:number,y:number,z:number,a:number,b:number,c:number,geo:T.BufferGeometry=cube){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,flatShading:true}))
  const mesh=new T.Mesh(geo,materials.get(color))
  mesh.scale.set(a,b,c);mesh.position.set(x,y,z);root.add(mesh)
  return mesh
}
const dark='#392939',red='#ef5346',gold='#ffb032',blue='#358abc',white='#fff2c9',brown='#885237'
const coats:Record<string,string>={cat:'#f29442',dog:'#b87946',fox:'#e45125',horse:brown,goat:white,cow:'#fffcf3',girl:'#ffb989',bear:'#b66a36'}
function model(id:string){
  const root=new T.Group(),fur=coats[id]
  const add=(...args:Parameters<typeof part> extends [any,...infer R]?R:never)=>part(root,...args)
  if(fur){
    const girl=id==='girl',long=id==='horse'
    add(girl?red:fur,0,.65,0,1,1,1,round)
    add(fur,0,1.35,.15,1.32,1.16,1.1,round)
    if(girl||long)add(dark,0,1.79,.05,1.26,.57,1,round)
    for(const k of [-1,1]){
      add(dark,k*.26,1.44,.66,.14,.2,.12,round)
      add(girl?brown:id==='dog'?dark:fur,k*.54,id==='dog'?1.32:1.8,0,.46,id==='dog'?.92:.55,.42,
        ['fox','cat','horse'].includes(id)?new T.ConeGeometry(.55,1,4):round).rotation.z=-k*.4
      add(girl?dark:fur,k*.29,.24,.2,.35,.46,.42,round)
      add(fur,k*.49,.78,.15,.32,.52,.4,round)
      if(id==='cow'||id==='goat')add(id==='goat'?brown:gold,k*.32,1.98,.04,.2,id==='goat'?.68:.35,.2).rotation.z=-k*.24
    }
    if(!girl){
      add(id==='cow'?'#f39499':white,0,1.11,.64,long?.68:.73,long?.73:.43,.48,round)
      add(dark,0,1.18,.88,.26,.17,.12,round)
    }
    if(id==='cow')add(dark,-.34,1.55,.51,.53,.58,.22,round)
    if(id==='goat')add(white,0,.84,.7,.3,.53,.24)
    if(id==='fox')add(red,.78,.65,-.2,.63,1.25,.5,round).rotation.z=-.7
  }else switch(id){
    case 'robot':
      add(blue,0,.78,0,1,.88,.7);add(gold,0,1.61,0,1.44,.74,.85)
      for(const k of [-1,1]){
        add(dark,k*.32,1.64,.44,.22,.24,.11);add(red,k*.7,.82,0,.32,.78,.41)
        add(dark,k*.3,.21,0,.36,.42,.55)
      }
      add(red,0,2.1,0,.24,.32,.24,round);break
    case 'block':
      add(red,-.46,.45,0,.9,.9,.9);add(blue,.46,.45,0,.9,.9,.9);add(gold,0,1.36,0,.9,.9,.9);break
    case 'wagon':
      add(red,0,.8,0,1.8,.55,1);add(brown,1.03,1.28,0,.11,1.36,.12).rotation.z=-.38
      for(const k of [-1,1])for(const j of [-1,1])add(dark,k*.59,.36,j*.49,.68,.24,.68,tube).rotation.x=Math.PI/2
      break
    case 'kite':
      add(gold,0,1.44,0,1.22,1.22,.13).rotation.z=.785
      add(red,0,1.44,.1,.08,1.71,.07);add(blue,0,1.44,.1,1.71,.08,.07)
      for(let i=0;i<3;i++)add(red,.1*i,.52-.2*i,0,.38,.14,.13).rotation.z=.32;break
    case 'plane':
      add(white,0,1,0,.6,.6,2.55,round);add(blue,0,1,0,2.58,.14,.62)
      add(red,0,1.35,-.93,.12,.78,.48);add(red,0,1,1.14,.42,.42,.45,round);root.rotation.y=-.6;break
    case 'drum':
      add(red,0,.75,0,1.72,1.21,1.72,tube)
      for(const k of [-1,1]){
        add(white,0,.75+k*.62,0,1.84,.16,1.84,tube)
        add(brown,k*.45,1.76,0,.1,1.16,.1).rotation.z=-k*.94
      }break
    case 'paint':
      add(white,0,1,0,2,1.62,.22,round)
      ;[red,blue,gold,'#65af48'].forEach((c,i)=>add(c,.57*Math.cos(i*1.6),1+.49*Math.sin(i*1.6),.17,.51,.44,.1,round))
      add(brown,.74,1.16,.26,.14,2,.15).rotation.z=-.38;break
    case 'fast':case 'jump':
      for(const k of [-1,1])add(blue,k*.36,1.35,0,.26,1.2,.2).rotation.z=k*.72
      add(red,0,.74,0,.31,1.38,.2)
      if(id==='fast')root.rotation.z=-1.57
  }
  return root
}
export function schoolView(scene:T.Scene,renderer:T.WebGLRenderer){
  const gallery=new T.Scene(),cam=new T.OrthographicCamera(-1.6,1.6,1.6,-1.6,.1,20)
  gallery.background=new T.Color('#fff0ca')
  cam.position.set(2,3.6,7);cam.lookAt(0,1,0)
  const sun=new T.DirectionalLight(0xfff2cf,2)
  sun.position.set(-3,6,4)
  gallery.add(sun,new T.HemisphereLight(0xffffff,0xffd2ac,1.8))
  renderer.setSize(160,160,false)
  for(const w of words.values()){
    if(w.image.startsWith('data:'))continue
    const toy=model(w.image)
    if(!toy.children.length)continue
    if(w.image==='fast')toy.position.set(-1,1,0)
    gallery.add(toy);renderer.render(gallery,cam)
    images.set(w.image,renderer.domElement.toDataURL());gallery.remove(toy)
  }
  const island=new T.Group()
  scene.add(island)
  for(const [x,z] of [[71,-14],[79,-18],[89,-15],[73,3],[87,-16],[93,-10]]){
    part(island,brown,x,3,z,.8,6,.8,tube)
    part(island,'#489367',x,6,z,6,5,6,round)
    part(island,'#84b94e',x-1,7,z,4,3,4,round)
  }
  for(let z=-13;z<=-5;z+=2)part(island,brown,88,heightAt(88,z)+.8,z,.27,1.6,.27)
  for(const y of [.5,1.1])part(island,'#e1a45d',88,1+y,-9,.21,.24,8.5)
  part(island,brown,70,1,-9,.23,3,.24)
  part(island,'#ae6632',70,2.8,-9,4,2,.26)
  const board=document.createElement('canvas');board.width=512;board.height=240
  const ctx=board.getContext('2d')!
  ctx.fillStyle='#fff1bf';ctx.fillRect(0,0,512,240);ctx.fillStyle=dark;ctx.textAlign='center'
  ctx.font='bold 40px sans-serif';ctx.fillText(latest.title,256,153,480);ctx.fillText(latest.date,256,207)
  const tex=new T.CanvasTexture(board);tex.colorSpace=T.SRGBColorSpace
  const img=new Image();img.onload=()=>{ctx.drawImage(img,202,0,108,108);tex.needsUpdate=true}
  img.src=picture(latest.words[0])
  const sign=new T.Mesh(new T.PlaneGeometry(3.8,1.85),new T.MeshBasicMaterial({map:tex}))
  sign.position.set(70,2.8,-8.85);island.add(sign)
  // Low timber platform marks the stopping place opposite the fence.
  for(let i=-3;i<=3;i++){
    const z=-8+i*.55
    part(island,i%2?'#c5905b':'#d9aa70',90,heightAt(90,z)+.03,z,3.4,.1,.52)
  }
  const cache=new Map<string,T.Group>()
  return (g:Journey)=>{
    island.visible=Math.hypot(g.x-81,g.z+6)<140
    for(const obj of cache.values())obj.visible=false
    const target=g.picking?.target??g.nearby
    for(const p of [...g.school.items,...g.school.balloons]){
      if(Math.hypot(g.x-p.x,g.z-p.z)>95)continue
      const key=p.review?'balloon:'+p.en:p.en
      let obj=cache.get(key)
      if(!obj){
        const w=words.get(p.en)!
        obj=model(p.review?'':w.model??'')
        if(p.review){
          part(obj,'#fa5960',0,2.6,0,1.66,2.1,1.66,round)
          part(obj,white,0,1,0,.05,2,.05)
        }else if(!obj.children.length){
          part(obj,brown,0,.6,0,.15,1.2,.15)
          const map=new T.TextureLoader().load(picture(w));map.colorSpace=T.SRGBColorSpace
          const card=new T.Mesh(new T.PlaneGeometry(1.9,1.9),new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide}))
          card.position.y=1.45;obj.add(card)
        }
        cache.set(key,obj);scene.add(obj)
      }
      obj.visible=true
      obj.scale.setScalar(target===p?1.24:1)
      obj.position.set(p.x,heightAt(p.x,p.z)+.18+.13*Math.sin(g.time*3+p.x),p.z)
    }
  }
}

// The modal has its own fixed camera so the castle and the world stay parked.
export function hurdleStage(){
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.setSize(640,288,false)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,1.8,-1.8,.1,40)
  camera.position.set(3,4,13);camera.lookAt(0,1.5,0)
  scene.background=new T.Color('#acddeb')
  const sun=new T.DirectionalLight(0xffedd7,2)
  sun.position.set(-5,6,4)
  const field=new T.Group()
  scene.add(field,sun,new T.HemisphereLight(0xffffff,0xffdfa3,1.9))
  part(field,'#91c863',0,-.14,0,24,.24,12)
  for(let i=-5;i<=5;i++){
    part(field,i%2?'#608e47':'#81b254',i,.35,-4.7,1.8,1.2,1.6,round)
    part(field,white,i,.012,1.45,.48,.02,.09)
  }
  for(const k of [-1,1]){
    part(field,brown,0,.56,k, .16,1.12,.16)
    part(field,gold,0,1.15,k,.24,.24,.24,round)
  }
  for(const y of [.4,.87])part(field,'#e0a263',0,y,0,.14,.17,2)
  const shadow=part(field,'#638e46',0,.02,0,1.2,.035,.75,round)
  const cast=new Map<Word,T.Group>()
  let frame=0
  function stop(){cancelAnimationFrame(frame)}
  function play(w:Word,jumping=false){
    stop()
    for(const actor of cast.values())actor.visible=false
    let actor=cast.get(w)
    if(!actor){
      actor=model(w.model??'')
      if(!actor.children.length){
        const map=new T.TextureLoader().load(picture(w),()=>renderer.render(scene,camera))
        map.colorSpace=T.SRGBColorSpace
        const card=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map,transparent:true}))
        card.position.y=1;actor.add(card)
      }
      scene.add(actor);cast.set(w,actor)
    }
    const animal=actor,begin=performance.now()
    animal.visible=true
    function animate(){
      const t=Math.min(1,(performance.now()-begin)/(jumping?1300:540))
      const u=Math.max(0,Math.min(1,(t-.15)/.7))
      const height=jumping?4*u*(1-u)*1.48:0
      const x=jumping?-2+4*t:-4.8+2.8*t
      animal.position.set(x,height+.05+.09*Math.abs(Math.sin(t*4*Math.PI)),0)
      animal.scale.setScalar(.82)
      animal.rotation.set(0,.55+.36*Math.sin(t*Math.PI),jumping?.25*Math.sin(u*2*Math.PI):.08*Math.sin(6*t*Math.PI))
      shadow.position.x=x;shadow.scale.x=1.15-.27*height
      renderer.render(scene,camera)
      if(t<1)frame=requestAnimationFrame(animate)
    }
    animate()
    return renderer.domElement
  }
  return {play,stop}
}
