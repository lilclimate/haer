import {start,type Point} from './places'
import {bounds,canStand,canTravel,flightHeight,isSea,surface,type Travel} from './world'

import wildlife from './wildlife.json'

// Saved kind IDs are append-only: fruit 0–3, fish 4–15, birds 16–27.
const animals=Object.keys(wildlife) as (keyof typeof wildlife)[]
export const fruitCount=4,birdStart=16
export const names=['西瓜','草莓','葡萄','苹果',...animals] as const
export const icons=['🍉','🍓','🍇','🍎',...animals.map((_,i)=>i<12?'🐟':'🐦')]
export type Collectible=Point & {kind:number}
export type Harvest={fruit:Collectible[],wildlife:Collectible[],counts:number[]}
export const duration=2
const count=240
const range=6
const random=(lo:number,hi:number)=>lo+Math.random()*(hi-lo)
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

function free(p:Point,others:Collectible[]){
  return surface('walk',p.x,p.z)==='mainland'&&canStand(p.x,p.z)&&others.every(q=>distance(p,q)>8)
    &&canStand(p.x-1,p.z)&&canStand(p.x+1,p.z)
    &&canStand(p.x,p.z-1)&&canStand(p.x,p.z+1)
}

// Keep one discovery within view at the start. Other slots cover the whole map.
function spawn(others:Collectible[],kind:number){
  for(let i=0;i<500;i++){
    const p=!others.length&&i<100
      ? {x:start.x+random(4,5.5),z:start.z+random(-1,1)}
      : {x:random(bounds.minX,bounds.maxX),z:random(bounds.minZ,bounds.maxZ)}
    if(free(p,others))return {...p,kind}
  }
  // Deterministic fallback for unlucky rolls.
  for(let x=bounds.minX;x<bounds.maxX;x+=4)
    for(let z=bounds.minZ;z<bounds.maxZ;z+=4)
      if(free({x,z},others))return {x,z,kind}
  throw Error('No free fruit positions')
}

function habitat(kind:number){
  return kind<fruitCount?'walk':kind<birdStart?'swim':'fly'
}

function validAnimal(p:Collectible,others:Collectible[]){
  const mode=habitat(p.kind)
  return Number.isFinite(p.x)&&Number.isFinite(p.z)&&canTravel(mode,p.x,p.z)
    &&(mode==='fly'||isSea(p.x,p.z))
    &&others.every(q=>habitat(q.kind)!==mode||distance(p,q)>8)
}

function spawnAnimal(others:Collectible[],kind:number){
  const sea=habitat(kind)==='swim'
  const left=sea?110:bounds.minX,top=sea?100:bounds.minZ
  for(let i=0;i<500;i++){
    const p={x:random(left,bounds.maxX),z:random(top,bounds.maxZ),kind}
    if(validAnimal(p,others))return p
  }
  for(let x=left;x<bounds.maxX;x+=4)for(let z=top;z<bounds.maxZ;z+=4){
    if(validAnimal({x,z,kind},others))return {x,z,kind}
  }
  throw Error('No wildlife position')
}

export function restoreHarvest(data?:Harvest):Harvest{
  const counts=names.map((_,i)=>{
    const n=data?.counts?.[i]
    return typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:0
  })
  const fruit:Collectible[]=[]
  if(Array.isArray(data?.fruit))for(const p of data.fruit){
    if(fruit.length===count)break
    if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isInteger(p.kind)&&p.kind>=0&&p.kind<fruitCount&&free(p,fruit))
      fruit.push({x:p.x,z:p.z,kind:p.kind})
  }
  const first=Math.floor(Math.random()*fruitCount)
  while(fruit.length<count){
    const kind=fruit.length<fruitCount?(first+fruit.length)%fruitCount:Math.floor(Math.random()*fruitCount)
    fruit.push(spawn(fruit,kind))
  }
  const wildlife:Collectible[]=[]
  const present=new Set<number>()
  if(Array.isArray(data?.wildlife))for(const p of data.wildlife){
    if(p&&Number.isInteger(p.kind)&&p.kind>=fruitCount&&p.kind<names.length&&validAnimal(p,wildlife)){
      wildlife.push({x:p.x,z:p.z,kind:p.kind})
      present.add(p.kind)
    }
  }
  for(let kind=fruitCount;kind<names.length;kind++){
    if(present.has(kind))continue
    // The airspace covers the whole map, much larger than the coastal waters.
    const population=kind<birdStart?3:16
    for(let i=0;i<population;i++)wildlife.push(spawnAnimal(wildlife,kind))
  }
  return {fruit,wildlife,counts}
}

export function nearest(items:Collectible[],pos:Point,mode:Travel='walk'){
  if(mode==='swim'&&!isSea(pos.x,pos.z))return
  let best:Collectible|undefined,limit=range
  for(const p of items){
    if(habitat(p.kind)!==mode)continue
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
  const key=target.kind<fruitCount?'fruit':'wildlife'
  const list=h[key],index=list.indexOf(target)
  if(index<0)return h
  const next=list.slice(),counts=h.counts.slice()
  next[index]=key==='fruit'?spawn(list,Math.floor(Math.random()*fruitCount)):spawnAnimal(list,target.kind)
  counts[target.kind]++
  return {...h,[key]:next,counts}
}
