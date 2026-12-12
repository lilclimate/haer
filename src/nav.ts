import type {Point} from './places'
import {canTravel,onSummit,type Travel} from './world'

// The graph only proposes routes. Validate every continuous segment against the
// same footprint used for keyboard movement, including short diagonals.
export function clear(a:Point,b:Point,travel:Travel='walk'){
  if(travel==='fly')return canTravel(travel,b.x,b.z)
  const dx=b.x-a.x,dz=b.z-a.z
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.01))
  for(let i=1;i<=n;i++) if(!canTravel(travel,a.x+dx*i/n,a.z+dz*i/n))return false
  return true
}
type Node=Point & {prev:Node|null,cost:number,score:number}
class Heap {
  data:Node[]=[]
  push(node:Node){
    const h=this.data
    let i=h.length
    while(i>0){
      const p=(i-1)>>1
      if(h[p].score<=node.score)break
      h[i]=h[p];i=p
    }
    h[i]=node
  }
  pop(){
    const h=this.data,first=h[0],tail=h.pop()!
    if(h.length){
      let i=0
      while(2*i+1<h.length){
        let child=2*i+1
        if(child+1<h.length&&h[child+1].score<h[child].score)child++
        if(h[child].score>=tail.score)break
        h[i]=h[child];i=child
      }
      h[i]=tail
    }
    return first
  }
}
const key=(p:Point)=>p.z*2048+p.x
export function route(from:Point,to:Point,travel:Travel='walk'):Point[]{
  if(!canTravel(travel,to.x,to.z))return []
  // The platform is a separate walkable island. Only a mode change connects
  // it to the valley, so searching the whole map on foot cannot help.
  if(travel==='walk' && onSummit(from.x,from.z)!==onSummit(to.x,to.z))return []
  if(clear(from,to,travel))return [to]
  const heap=new Heap(),best=new Map<number,number>()
  const dist=(x:number,z:number)=>Math.hypot(to.x-x,to.z-z)
  function offer(x:number,z:number,prev:Node|null,step:number){
    const cost=(prev?.cost??0)+step
    const id=key({x,z})
    if((best.get(id)??Infinity)<=cost||!canTravel(travel,x,z)||!clear(prev??from,{x,z},travel))return
    best.set(id,cost)
    heap.push({x,z,prev,cost,score:cost+dist(x,z)*1.035})
  }
  for(let x=Math.round(from.x*2)/2-.5;x<=from.x+.76;x+=.5)
    for(let z=Math.round(from.z*2)/2-.5;z<=from.z+.76;z+=.5)
      offer(x,z,null,Math.hypot(x-from.x,z-from.z))
  while(heap.data.length&&best.size<170000){
    const p=heap.pop()
    if(p.cost>best.get(key(p))!)continue
    if(dist(p.x,p.z)<1.15&&clear(p,to,travel)){
      const raw:Point[]=[to],path:Point[]=[]
      for(let q:Node|null=p;q;q=q.prev)raw.push({x:q.x,z:q.z})
      let base=from
      for(let j=raw.length-1;j>=0;j--){
        if(j===0||!clear(base,raw[j-1],travel)){base=raw[j];path.push(base)}
      }
      return path
    }
    for(let dx=-.5;dx<=.5;dx+=.5)for(let dz=-.5;dz<=.5;dz+=.5){
      if(dx||dz)offer(p.x+dx,p.z+dz,p,dx*dz?Math.SQRT1_2:.5)
    }
  }
  return []
}
