import * as T from 'three'
import {birdStart,fruitCount,names,type Collectible} from './fruit'
import type {Journey} from './game'
import {flightHeight} from './world'

// Local +X points towards the nose. Share geometry and paints across nearby animals.
const oval=new T.SphereGeometry(1,12,8)
const point=new T.ConeGeometry(1,2,8)
const paints=new Map<number,T.MeshStandardMaterial>()
const colors=[
  0xff8029,0x2069ce,0xffd343,0xf79048,0x46bdd2,0xe5b546,
  0x36588a,0x8fbacf,0x359d95,0xad634d,0xc39966,0x234d8a,
  0x966444,0x37476f,0x1dbf93,0xd35e29,0xae7646,0x168fbc,
  0xb58b56,0xffcf25,0x708343,0xd73e28,0x576d7a,0x925440
]
function part(parent:T.Object3D,color:number,x:number,y:number,z:number,w:number,h:number,d:number,shape:T.BufferGeometry=oval){
  let paint=paints.get(color)
  if(!paint){paint=new T.MeshStandardMaterial({color,roughness:.72});paints.set(color,paint)}
  const mesh=new T.Mesh(shape,paint)
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh)
  return mesh
}

function animal(kind:number){
  const bird=kind>=birdStart,color=colors[kind-fruitCount]
  const root=new T.Group(),wings:T.Group[]=[]
  const dark=0x263747,cream=0xfff4cf
  const species=names[kind]
  const round=species==='河豚'
  part(root,color,0,0,0,.81,round ? .66 : .45,round ? .58 : .36)
  part(root,cream,.08,-.19,0,.65,.29,.32)
  const tail=part(root,bird?dark:color,-.9,0,0,bird ? .12 : .48,.41,bird ? .34 : .12,point)
  tail.rotation.z=-Math.PI/2
  if(bird){
    part(root,color,.49,.32,0,.4,.4,.38)
    part(root,0xffac32,.98,.3,0,.12,species==='蜂鸟'||species==='翠鸟' ? .38 : .21,.14,point).rotation.z=-Math.PI/2
  }else{
    part(root,color,-.14,.38,0,.29,species==='旗鱼' ? .54 : .27,.08,point).rotation.z=.35
    if(species==='小丑鱼'||species==='蝴蝶鱼')for(const x of [-.41,.16])part(root,cream,x,0,0,.13,.46,.375)
    if(species==='海马')root.rotation.z=.92
    if(species==='比目鱼')root.scale.set(1,.52,1.6)
  }
  for(const side of [-1,1]){
    const x=bird ? .62 : .45,y=bird ? .4 : .1,z=side*(bird ? .34 : .29)
    part(root,cream,x,y,z,.127,.127,.06)
    part(root,dark,x+.018,y,z+side*.045,.085,.088,.047)
    const wing=new T.Group()
    root.add(wing);wings.push(wing)
    wing.position.set(-.1,.04,side*.21)
    part(wing,bird?dark:color,-.11,0,side*(bird ? .57 : .22),.41,.09,bird ? .76 : .32).rotation.y=-side*.32
  }
  return {root,wings,tail}
}

export function wildlifeView(scene:T.Scene){
  const visible=new Map<Collectible,ReturnType<typeof animal>>()
  return (g:Journey,target?:Collectible)=>{
    for(const a of visible.values())a.root.visible=false
    for(const p of g.harvest.wildlife){
      if(Math.hypot(g.x-p.x,g.z-p.z)>55)continue
      let a=visible.get(p)
      if(!a){a=animal(p.kind);scene.add(a.root);visible.set(p,a)}
      const {root,wings,tail}=a,bird=p.kind>=birdStart
      const time=g.time-(g.picking?.target===p?g.picking.elapsed:0)
      const phase=time*(bird?1.6:1.1)+p.x
      const flap=Math.sin(phase*(names[p.kind]==='蜂鸟'?12:5))
      root.visible=true
      root.position.set(p.x,(bird?flightHeight(p.x,p.z):0)+.48+.14*Math.sin(phase),p.z)
      root.rotation.y=p.z+.45*Math.sin(phase)
      tail.rotation.y=bird?0:.55*flap
      wings[0].rotation.x=(bird ? .85 : .38)*flap
      wings[1].rotation.x=-wings[0].rotation.x
      if(target===p)root.position.y+=.12
    }
    for(const [p,a] of visible)if(!a.root.visible){scene.remove(a.root);visible.delete(p)}
  }
}
