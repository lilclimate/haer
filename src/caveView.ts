import * as T from 'three'
import {caves,gates,duration,side,type Run} from './caves'
import {heightAt} from './world'

const box=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(.5),spire=new T.ConeGeometry(.5,1,6)
const wheel=new T.CylinderGeometry(.5,.5,1,10)
const materials=new Map<number,T.Material>()
function part(group:T.Object3D,color:number,x:number,y:number,z:number,w:number,h:number,d:number,geo:T.BufferGeometry=box,angle=0){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,flatShading:true}))
  const mesh=new T.Mesh(geo,materials.get(color))
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.z=angle
  group.add(mesh)
  return mesh
}
const brass=0xf9bf62
function arch(parent:T.Object3D,color:number){
  for(let i=0;i<=10;i++){
    const a=i*Math.PI/10
    part(parent,i===5?brass:color,Math.cos(a)*5,2+Math.sin(a)*5,0,2.9,2.9,3,rock,a)
  }
  for(const s of [-1,1]){
    part(parent,color,s*5,1,0,2.4,3,2.5)
    part(parent,brass,s*4.9,2,1.4,.55,1,.5)
  }
}
export function portals(scene:T.Scene){
  return caves.map(c=>{
    const group=new T.Group()
    group.position.set(c.x,heightAt(c.x,c.z),c.z-4)
    scene.add(group)
    arch(group,c.tint)
    // Frame each door with the same landmarks visible along its route.
    for(const s of [-1,1]){
      if(c===caves[0]){
        for(let j=0;j<4;j++)part(group,0x507d39,s*(5-j),4+j,0,3,2,3,rock)
        part(group,0x794127,s*5.4,2,.5,1.2,6,1.3,wheel,-s*.27)
      }else if(c===caves[1]||c===caves[4]){
        for(let j=0;j<3;j++)part(group,c===caves[1]?0xa0e3ff:0x572e35,s*(5.8+j),1,0,2,4+j,3,spire,-s*.16)
      }else{
        part(group,c===caves[2]?0x693f28:0xd29b54,s*4.2,2.65,1.1,1.1,6,1)
        part(group,brass,s*4.2,4.9,1.1,1.35,.45,1.3)
      }
    }
    if(c===caves[2]||c===caves[3])part(group,c===caves[2]?0x8e5932:0xe9ac63,0,5.6,1.1,11,.74,1.4)
    part(group,0x182031,0,1.8,-.5,9,9,1.7,rock)
    const badge=document.createElement('canvas')
    badge.width=badge.height=160
    const ctx=badge.getContext('2d')!
    ctx.fillStyle='#fff1cc';ctx.beginPath();ctx.arc(80,80,76,0,7);ctx.fill()
    ctx.fillStyle='#254967';ctx.font='98px system-ui';ctx.textAlign='center';ctx.fillText(c.icon,80,114)
    const map=new T.CanvasTexture(badge);map.colorSpace=T.SRGBColorSpace
    const icon=new T.Sprite(new T.SpriteMaterial({map}))
    icon.position.set(0,7,1.6);icon.scale.setScalar(3);group.add(icon)
    const ring=new T.Mesh(new T.RingGeometry(3.7,4,48),new T.MeshBasicMaterial({color:0xffd974,side:T.DoubleSide}))
    const vertices=ring.geometry.attributes.position
    for(let i=0;i<vertices.count;i++){
      const h=heightAt(c.x+vertices.getX(i),c.z-vertices.getY(i))
      vertices.setZ(i,h-group.position.y)
    }
    ring.rotation.x=-Math.PI/2;ring.position.set(0,.14,4);group.add(ring)
    return group
  })
}

// Track, walls and obstacles recycle around the player in camera space.
const palettes=[
  [0x193e3c,0x315e48,0x658754,0x996343,0x79e4a8],
  [0x315781,0x578eb9,0xa8ddfc,0x76bddd,0xc1ffff],
  [0x422b30,0x714139,0xab6241,0x975e45,0xffc66d],
  [0x835333,0xb57239,0xf1bc70,0xd99a4e,0x6ae4d3],
  [0x411e36,0x503549,0x795162,0x694450,0xff6527]
]
function obstacle(theme:number,kind:number){
  const group=new T.Group()
  const [dark,wall,light,,accent]=palettes[theme]
  if(kind===0){
    if(theme===2){
      part(group,0x344355,0,1,0,3.2,1.5,2)
      part(group,brass,0,1.7,0,3.5,.22,2.2)
      for(const x of [-1,0,1])part(group,dark,x,1.95,0,1.45,1.25,1.7,rock)
      for(const x of [-1,1])part(group,0x24202c,x,.42,1,1,.35,1,wheel).rotation.x=Math.PI/2
    }else if(theme===3){
      part(group,light,0,1.7,0,2,3.4,2)
      for(const y of [.32,3.15])part(group,wall,0,y,0,2.9,.6,2.9)
    }else for(const x of [-1,0,1]){
      part(group,theme===0?0x814526:light,x,1.3,0,1.8,x?3.4:5,2,
        theme===1?spire:theme===0?wheel:rock,x*.35)
    }
  }else if(kind===1){
    if(theme===0)part(group,0x713a25,0,.55,0,1.2,3.6,1.2,wheel,Math.PI/2)
    else {
      part(group,theme===4?accent:theme===3?0x8b421b:0x131927,0,.04,0,4,.09,2.6)
      for(const s of [-1,1])part(group,brass,0,.13,s*1.3,4,.2,.2)
      for(let i=-2;i<=2;i++)part(group,theme===4?0xffda63:wall,i*.75,.1,0,.26,.1,1.6).rotation.y=i*.17
    }
  }else{
    for(const s of [-1,1])part(group,wall,s*1.9,2,0,.25,4,.6)
    part(group,theme===0?0x5b3726:wall,0,3.6,0,4,1.8,1.1)
    for(let i=-2;i<=2;i++)part(group,theme===0?0x86c15a:light,i*.76,2.7,0,
      theme===0?.28:.88,1.6+.3*Math.cos(i),1,theme===1?spire:theme===2?rock:box,Math.PI)
  }
  // Contrasting approach chevrons show the required action even in fog.
  const y=[1.6,.95,2.88][kind]
  for(const s of [-1,1]){
    if(!kind)part(group,0xffe0a2,0,y,1.28,.21,1.45,.14,box,s*.78)
    else part(group,0xffefb1,s*.38,y,1.38,1.05,.23,.14,box,s*(kind===1?-.7:.7))
  }
  return group
}
// The repeating scenery uses a single draw call per geometry and material.
function batchScenery(road:T.Group){
  const batches=new Map<string,T.Mesh[]>()
  for(const mesh of road.children){
    if(!(mesh instanceof T.Mesh))continue
    const key=mesh.geometry.id+':'+mesh.material.id
    if(!batches.has(key))batches.set(key,[])
    batches.get(key)!.push(mesh)
  }
  road.clear()
  for(const list of batches.values()){
    const instances=new T.InstancedMesh(list[0].geometry,list[0].material,list.length)
    list.forEach((m,i)=>{m.updateMatrix();instances.setMatrixAt(i,m.matrix)})
    road.add(instances)
  }
}
function tunnel(theme:number){
  const [dark,wall,light,floor,accent]=palettes[theme]
  const scene=new T.Scene(),road=new T.Group()
  scene.background=new T.Color(dark);scene.fog=new T.Fog(dark,17,62)
  const sun=new T.DirectionalLight(0xffebcd,2.2);sun.position.set(6,13,8)
  scene.add(road,new T.HemisphereLight(0xfff7ec,0xb4a3a4,1.7),sun)
  for(let i=-1;i<6;i++){
    const z=-i*12
    for(const x of [-4,0,4]){
      part(road,floor,x,-.3,z,3.96,.6,11.96)
      for(const d of [-4,0,4])part(road,light,x,-.02,z+d,3.95,.05,.09)
    }
    for(const s of [-1,1]){
      if(theme===0){
        for(let j=0;j<5;j++)part(road,j%2?0x579547:0x347844,s*(6-j*.72),7.65+.4*j,z,2.8,2,3,rock)
        part(road,0x729a47,s*5.7,6.6,z,.12,2.7,.12,wheel)
      }else if(theme===1){
        for(let j=0;j<4;j++)part(road,j%2?accent:light,s*(5-j*.65),8.4,z,.85,3+j%2,1,spire,Math.PI)
      }else if(theme===2){
        for(const x of [3.2,4.8])part(road,0x453639,s*x,.014,z,.1,.05,12)
        for(let j=0;j<6;j++)part(road,0x74482c,s*4,.008,z+j*2-5,2.25,.05,.25)
      }else if(theme===3){
        for(const y of [.5,3,6])part(road,brass,s*6.72,y,z,1.4,.35,1.45)
        part(road,accent,s*6.72,2,z+.6,.68,.68,.18,box,Math.PI/4)
      }else{
        for(let j=0;j<5;j++)part(road,accent,s*6.3,2+j*.6,z+j*.16,.14,1,.4,box,s*(j%2?.5:-.5))
      }
      part(road,0xffdf9a,s*2,.02,z,.1,.04,5)
      part(road,accent,s*6,.03,z,.28,.1,12)
      part(road,wall,s*10,3,z,7,14,18,rock,s*.2)
      part(road,dark,s*7,4,z,.62,8,.72)
      part(road,light,s*5.85,8,z,.6,4.4,.75,box,s*.84)
      part(road,brass,s*6.6,4.5,z,.86,1.4,.85)
      part(road,0xfff1ae,s*6.4,4.5,z,.9,.86,.9)
      for(let j=0;j<4;j++)part(road,j%2?accent:light,s*(7.3+j*.27),.85,z-4+j*2.4,
        1.6,2+j%3,1.7,theme===1||theme===0?spire:rock,s*.22)
    }
    part(road,wall,0,10,z,16,1.2,1)
    part(road,dark,0,13,z,25,6,18,rock)
  }
  batchScenery(road)
  const hazards=[0,1,2].map(k=>obstacle(theme,k))
  const fork=new T.Group()
  part(fork,0x183d3a,0,3,0,4.6,6,.55)
  for(const s of [-1,1]){
    part(fork,0x8bffbb,s*2.25,3,0,.22,6,.8)
    part(fork,0x8bffbb,.42,3+s*.55,.46,.25,1.85,.25,box,s*.8)
  }
  part(fork,0x8bffbb,-.35,3,.46,2.2,.25,.25)
  const finish=new T.Group()
  arch(finish,light);finish.scale.setScalar(1.46)
  for(let i=-6;i<=6;i++)for(let j=0;j<2;j++)
    part(finish,(i+j)%2?0xffedba:dark,i*.62,.03,j*.62,.62,.05,.62)
  const shadow=part(scene,0x342331,0,.04,0,2.6,.025,1.65,wheel)
  scene.add(...hazards,fork,finish)
  return {scene,road,hazards,fork,finish,shadow}
}
export function runnerView(renderer:T.WebGLRenderer,root:T.Group){
  const camera=new T.PerspectiveCamera(52,1,.15,80)
  camera.position.set(0,7.6,10);camera.lookAt(0,1.6,-6)
  const tunnels=new Map<number,ReturnType<typeof tunnel>>()
  return (r:Run,aspect:number)=>{
    const theme=caves.indexOf(r.cave)
    if(!tunnels.has(theme))tunnels.set(theme,tunnel(theme))
    const {scene,road,hazards,fork,finish,shadow}=tunnels.get(theme)!
    if(root.parent!==scene)scene.add(root)
    camera.aspect=aspect;camera.updateProjectionMatrix()
    const speed=9
    road.position.z=r.elapsed*speed%12
    for(const h of hazards)h.visible=false
    for(const o of r.obstacles){
      const d=(o.at-r.elapsed)*speed
      if(d< -1.4||d>37)continue
      const h=hazards[o.kind]
      h.visible=true;h.position.set(o.lane*4,0,-d)
    }
    fork.visible=r.gate>=0
    if(fork.visible){
      const s=side(r.gate)
      fork.position.set(6*s,0,(r.elapsed-gates[r.gate])*speed)
      fork.rotation.y=-s*.65;fork.scale.x=s
    }
    finish.position.z=(r.elapsed-duration)*speed
    shadow.position.x=r.offset*4
    const jump=r.action==='ArrowUp'?4*r.phase*(1-r.phase):0
    root.position.set(r.offset*4,.08+jump*2.35,0)
    root.rotation.set(0,0,(r.offset-r.lane)*.12)
    root.scale.setScalar(.51)
    if(r.action==='ArrowDown')root.scale.y*=1-.62*Math.min(1,8*r.phase,8*(1-r.phase))
    renderer.render(scene,camera)
  }
}
