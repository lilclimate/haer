import * as T from 'three'
import type {Point} from './places'
import {smooth} from './places'

export const hills=[
  {x:780,z:-490,r:39,h:36},
  {x:-110,z:350,r:28,h:23},
  {x:-175,z:-350,r:33,h:27},
  {x:-147,z:-179,r:20,h:19},
  {x:92,z:-189,r:21,h:21},
  {x:148,z:3,r:18,h:14},
  {x:14,z:-90,r:17,h:16},
  {x:243,z:43,r:16,h:12},
  {x:-185,z:-14,r:20,h:18}
]
// The foot span needs a 5 m diameter to grip and a wider flat crown to stand.
export const columns=[
  {x:-32,z:41,r:6.5,h:15,kind:'stone'},
  {x:-14,z:44,r:1,h:8,kind:'wood'},
  {x:1,z:-43,r:3.5,h:13,kind:'wood'},
  {x:-114,z:7,r:4,h:17,kind:'support'},
  {x:-246,z:4,r:9,h:22,kind:'cliff'},
  {x:198,z:32,r:5,h:12,kind:'stone'}
]
export type Column=typeof columns[number]
export const radius=(p:Point,x:number,z:number)=>Math.hypot(x-p.x,z-p.z)
export const grippable=(p:Column)=>p.r>=2.5
export const topRadius=(p:Column)=>p.kind==='support'||p.r<4.5?0:p.r-2.6
export const outer=(p:Column)=>p.r+2.6
export const footRadius=(p:Column)=>outer(p)+(p.kind==='cliff'?5:0)
export const inner=(p:Column)=>topRadius(p)||p.r-1
export const high=(p:Column)=>p.kind==='support'?p.h-7:p.h
// Canyon stacks come from the original seeded landscape. Index nearby
// faces so long route checks do not scan the entire canyon on every step.
export const stacks:Column[]=[]
const cells=new Map<number,Column[]>()
const cell=(x:number,z:number)=>Math.floor(x/16)+Math.floor(z/16)*256
export function addStack(p:Column){
  stacks.push(p)
  const key=cell(p.x,p.z)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const k=key+i+256*j
    if(!cells.has(k))cells.set(k,[])
    cells.get(k)!.push(p)
  }
}
export function columnAt(x:number,z:number){
  const close=(p:Column)=>Math.abs(p.x-x)<=footRadius(p)+1.4&&radius(p,x,z)<=footRadius(p)+1.4
  return columns.find(close)??cells.get(cell(x,z))?.find(close)
}
export function hillAt(x:number,z:number,pad=0){
  return hills.find(p=>Math.abs(p.x-x)<=p.r+pad&&radius(p,x,z)<=p.r+pad)
}
// Unroll a vertical cylinder into an annulus for the existing XZ navigation
// and save format. Angle selects the face, radial depth selects elevation.
export function wall(p:Column,x:number,z:number){
  const d=radius(p,x,z)
  const t=(outer(p)-d)/(outer(p)-inner(p))
  const angle=Math.atan2(x-p.x,z-p.z)
  return {d,t,angle}
}
export function polar(p:Point,d:number,a:number){
  return {x:p.x+d*Math.sin(a),z:p.z+d*Math.cos(a)}
}
export function columnRoute(p:Column,from:Point,to:Point){
  const a=wall(p,from.x,from.z),b=wall(p,to.x,to.z)
  if(topRadius(p)){
    // Enter the crown on the current side. A chord to the far side
    // would otherwise cut through the shaft instead of climbing it.
    if(a.t>=1&&b.t>=1)return [to]
    if(b.t>=1)return [polar(p,inner(p)-.001,a.angle),to]
    if(a.t>=1)return [polar(p,inner(p)-.001,b.angle),to]
  }
  const delta=Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle))
  const count=Math.max(1,Math.ceil(Math.abs(delta)*p.r/.25))
  const path:Point[]=[]
  for(let i=1;i<count;i++){
    const t=i/count
    path.push(polar(p,Math.max(inner(p)+.012,a.d+(b.d-a.d)*t),a.angle+delta*t))
  }
  return [...path,to]
}
// Step in metres along the shaft, not in compressed map coordinates.
export function columnStep(p:Column,from:Point,dx:number,dz:number,metres:number){
  const {d,angle}=wall(p,from.x,from.z)
  const stride=metres/Math.hypot(dx,dz)
  const limit=inner(p)
  const apron=d>outer(p)||d<limit
  const radial=apron?1:(outer(p)-limit)/high(p)
  const next=Math.max(0,d+dz*stride*radial)
  const blocked=!topRadius(p)&&next<=limit
  const r=blocked?limit:next
  return {...polar(p,r,angle+dx*stride/Math.max(d,p.r)),blocked}
}
export function buildColumns(scene:T.Scene,picks:T.Object3D[]){
  const meshes=columns.map(p=>{
    const wood=p.kind==='wood',cliff=p.kind==='cliff'
    const color=wood?0xac6535:cliff?0xc96d48:0x8189a2
    const group=new T.Group()
    group.position.set(p.x,0,p.z)
    scene.add(group)
    const drum=(r:number,y:number,h:number,c:number)=>{
      const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,32),new T.MeshStandardMaterial({color:c,flatShading:true}))
      mesh.position.y=y;mesh.castShadow=mesh.receiveShadow=true
      group.add(mesh)
      return mesh
    }
    const shaft=drum(p.r,(p.h-2.2)/2,p.h+1.8,color)
    // Hand-painted seams, small mineral flecks and grain on the curved wall.
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=512
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='#fff';ctx.fillRect(0,0,1024,512)
    for(let i=0;i<800;i++){
      const x=i*277%1024,y=i*179%512
      ctx.fillStyle=i%3?'#40231130':'#51261818'
      ctx.beginPath()
      ctx.ellipse(x,y,wood?1:3+i%11,wood?4+i%23:1+i%3,.11*Math.sin(i),0,Math.PI*2)
      ctx.fill()
    }
    for(let i=0;i<32;i++){
      ctx.fillStyle='#36192040'
      ctx.fillRect(i*32,wood?0:(i*73)%490,wood?3:2,wood?512:29)
    }
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    shaft.material.map=map
    shaft.userData.column=p;picks.push(shaft)
    for(let y=3;y<p.h-1;y+=wood?4:2.6)
      drum(p.r+.04,y,.14,wood?0x643b24:cliff?0xe59662:0x626a86)
    if(p.kind!=='support'){
      const rim=drum(p.r+.06,p.h-.15,.3,wood?0xe6a660:cliff?0xeeaa69:0xd6cba1)
      rim.userData.column=p;picks.push(rim)
      drum(p.r-.33,p.h-.06,.15,wood?0xba713e:cliff?0xd97c4a:0x94af63)
      drum(p.r*.78,p.h-.03,.12,wood?0xd68d4e:cliff?0xe59c61:0xb3c979)
    }
    if(p.kind==='support')drum(p.r+2,p.h-.65,1.3,0x525971)
    return group
  })
  return (x:number,z:number,y:number)=>{
    meshes.forEach((group,i)=>{
      const p=columns[i]
      group.visible=radius(p,x,z)<123
      const fade=z<p.z&&Math.abs(x-p.x)<p.r+2&&y<p.h&&p.z-z<p.h+9
      for(const child of group.children){
        const m=(child as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material
        m.transparent=true;m.opacity=fade?.19:1;m.depthWrite=!fade
      }
    })
  }
}

// Tilt the local foot plane onto the vertical wall, easing across both lips.
export const wallTilt=(p:Column,t:number)=>smooth(t*5)*(topRadius(p)?smooth((1-t)*5):1)
export function pose(root:T.Group,p:Column,x:number,z:number){
  const {angle,t,d}=wall(p,x,z)
  const tilt=wallTilt(p,t)
  const point=polar(p,d+(p.r-d)*tilt,angle)
  root.position.x=point.x;root.position.z=point.z
  root.rotation.set(tilt*Math.PI/2,angle,0,'YXZ')
  root.userData.curvature=tilt/p.r
}
