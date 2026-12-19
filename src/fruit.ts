import {caves} from './caves'
import {regionAt,start,type Point} from './places'
import {canStand,canTravel,flightHeight,isSea,surface,type Travel} from './world'

import wildlife from './wildlife.json'

import {groups} from './groups'

// IDs 0–27 retain their original meanings. Catalogue order is independent of save IDs.
const animals=Object.keys(wildlife) as (keyof typeof wildlife)[]
export const names=['西瓜','草莓','葡萄','苹果',...animals] as const
const group=names.map((_,id)=>groups.findIndex(row=>row.includes(id)))
export const isFruit=(id:number)=>group[id]<10
export const isBird=(id:number)=>group[id]>=13
export function habitat(kind:number){
  return isFruit(kind)?'walk':isBird(kind)?'fly':'swim'
}
export const zone=group.map(i=>i<10?i:i<13?[4,8,9][i-10]:i-13)
const extra=Array.from('🍐🍒🫐🔴🥥🍍🟣🔴🌰🍈🐉🍊🍌🥭🟠🔴')
export const icons=names.map((_,i)=>isFruit(i)?(['🍉','🍓','🍇','🍎'][i]??extra[i-28]):isBird(i)?'🐦':'🐟')
export type Collectible=Point & {kind:number}
export type Harvest={fruit:Collectible[],wildlife:Collectible[],counts:number[]}
export const duration=2
// Candidate rectangles only accelerate rejection sampling. Always check the actual biome.
const boxes=[
  [-110,5,-18,88],[6,129,-18,90],[-123,129,-107,-16],[-1170,240,-465,-110],
  [145,1190,-50,790],[-1170,-135,-105,175],[-1170,-350,190,790],
  [270,1190,-810,-60],[-350,165,190,790],[-1170,250,-810,-490]
]
const range=6
const random=(lo:number,hi:number)=>lo+Math.random()*(hi-lo)
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

function free(p:Point,others:Collectible[],spacing:number){
  return caves.every(c=>distance(p,c)>10&&c.exits.every(e=>distance(p,e)>6))&&surface('walk',p.x,p.z)==='mainland'&&canStand(p.x,p.z)&&others.every(q=>distance(p,q)>spacing)
    &&canStand(p.x-1,p.z)&&canStand(p.x+1,p.z)
    &&canStand(p.x,p.z-1)&&canStand(p.x,p.z+1)
}

function valid(p:Collectible,others:Collectible[],spacing=4){
  const {x,z,kind}=p,mode=habitat(kind)
  if(!Number.isFinite(x)||!Number.isFinite(z)||regionAt(x,z)!==zone[kind])return false
  if(mode==='walk')return free(p,others,spacing)
  return canTravel(mode,x,z)&&(mode==='fly'||isSea(x,z))&&
    others.every(q=>habitat(q.kind)!==mode||distance(p,q)>8)
}
function spawn(others:Collectible[],kind:number){
  const [left,right,top,bottom]=boxes[zone[kind]]
  for(let i=0;i<800;i++){
    const p=kind===0&&!others.length&&i<100
      ? {x:start.x+random(4,5.5),z:start.z+random(-1,1),kind}
      : {x:random(left,right),z:random(top,bottom),kind}
    if(valid(p,others,i<120?8:4))return p
  }
  for(let x=left;x<right;x+=3)for(let z=top;z<bottom;z+=3)
    if(valid({x,z,kind},others))return {x,z,kind}
  throw Error('No habitat for '+names[kind])
}

export function restoreHarvest(data?:Harvest):Harvest{
  const counts=names.map((_,i)=>{
    const n=data?.counts?.[i]
    return typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:0
  })
  function restore(items:Collectible[]|undefined,fruit:boolean){
    const result:Collectible[]=[],missing:number[]=[]
    const totals=names.map(()=>0)
    if(Array.isArray(items))for(const p of items){
      if(!p||!Number.isInteger(p.kind)||!names[p.kind]||isFruit(p.kind)!==fruit)continue
      if(totals[p.kind]>=(fruit?120:32))continue
      totals[p.kind]++
      if(valid(p,result))result.push({x:p.x,z:p.z,kind:p.kind})
      else missing.push(p.kind)
    }
    for(const kind of missing)result.push(spawn(result,kind))
    for(let kind=0;kind<names.length;kind++){
      if(isFruit(kind)!==fruit||totals[kind])continue
      const population=fruit?12:isBird(kind)?16:10
      for(let i=0;i<population;i++)result.push(spawn(result,kind))
    }
    return result
  }
  return {fruit:restore(data?.fruit,true),wildlife:restore(data?.wildlife,false),counts}
}

export function nearest(items:Collectible[],pos:Point,mode:Travel='walk'){
  if(mode==='swim'&&!isSea(pos.x,pos.z))return
  let best:Collectible|undefined,limit=range
  for(const p of items){
    if(p.kind>=0&&habitat(p.kind)!==mode)continue
    const horizontal=distance(p,pos)
    if(horizontal>limit)continue
    const y=mode==='fly'?flightHeight(pos.x,pos.z):0
    const dy=mode==='fly'?flightHeight(p.x,p.z)-y:0
    const d=Math.hypot(horizontal,dy)
    if(d>limit)continue
    // A short straight reach may not cross water or a blocked strip.
    let clear=true
    for(let i=1;i<24;i++){
      const t=i/24,x=pos.x+(p.x-pos.x)*t,z=pos.z+(p.z-pos.z)*t
      if(!canTravel(mode,x,z)||(mode==='swim'&&!isSea(x,z))||
        (mode==='fly'&&flightHeight(x,z)>y+dy*t+1)){clear=false;break}
    }
    if(clear){best=p;limit=d}
  }
  return best
}

export function collect(h:Harvest,target:Collectible):Harvest{
  const key=isFruit(target.kind)?'fruit':'wildlife'
  const list=h[key],index=list.indexOf(target)
  if(index<0)return h
  const next=list.slice(),counts=h.counts.slice()
  next[index]=spawn(list,target.kind)
  counts[target.kind]++
  return {...h,[key]:next,counts}
}
