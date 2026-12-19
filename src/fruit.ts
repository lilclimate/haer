import {start,type Point} from './places'
import {bounds,canStand,surface} from './world'

export const names=['西瓜','草莓','葡萄','苹果'] as const
export const icons=['🍉','🍓','🍇','🍎']
export type Fruit=Point & {kind:number}
export type Harvest={fruit:Fruit[],counts:number[]}
export const duration=2
const count=240
const range=6
const random=(lo:number,hi:number)=>lo+Math.random()*(hi-lo)
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

function free(p:Point,others:Fruit[]){
  return surface('walk',p.x,p.z)==='mainland'&&canStand(p.x,p.z)&&others.every(q=>distance(p,q)>8)
    &&canStand(p.x-1,p.z)&&canStand(p.x+1,p.z)
    &&canStand(p.x,p.z-1)&&canStand(p.x,p.z+1)
}

// Keep one discovery within view at the start. Other slots cover the whole map.
function spawn(others:Fruit[],kind:number){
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

export function restoreHarvest(data?:Harvest):Harvest{
  const counts=names.map((_,i)=>{
    const n=data?.counts?.[i]
    return typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:0
  })
  const fruit:Fruit[]=[]
  if(Array.isArray(data?.fruit))for(const p of data.fruit){
    if(fruit.length===count)break
    if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isInteger(p.kind)&&names[p.kind]&&free(p,fruit))
      fruit.push({x:p.x,z:p.z,kind:p.kind})
  }
  const first=Math.floor(Math.random()*names.length)
  while(fruit.length<count){
    const kind=fruit.length<names.length?(first+fruit.length)%names.length:Math.floor(Math.random()*names.length)
    fruit.push(spawn(fruit,kind))
  }
  return {fruit,counts}
}

export function nearest(fruit:Fruit[],pos:Point){
  let best:Fruit|undefined,limit=range
  for(const p of fruit){
    const d=distance(p,pos)
    if(d>limit)continue
    // A short straight reach may not cross water or a blocked strip.
    let clear=true
    for(let i=1;i<24;i++){
      if(!canStand(pos.x+(p.x-pos.x)*i/24,pos.z+(p.z-pos.z)*i/24)){clear=false;break}
    }
    if(clear){best=p;limit=d}
  }
  return best
}

export function collect(h:Harvest,target:Fruit):Harvest{
  const fruit=h.fruit.slice(),counts=h.counts.slice()
  fruit[fruit.indexOf(target)]=spawn(fruit,Math.floor(Math.random()*names.length))
  counts[target.kind]++
  return {fruit,counts}
}
