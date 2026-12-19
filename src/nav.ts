import {columnAt,columnRoute} from './climbing'
import type {Point} from './places'
import {canTravel,paths,surface,type Travel} from './world'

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
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
// Roads are also a sparse graph of known clear corridors. A long click on
// another road should not flood-fill the intervening forest or lake.
type Junction=Point & {links:Junction[]}
const road=new Map<number,Junction>()
function junction(x:number,z:number) {
  const id=key({x,z})
  if(!road.has(id))road.set(id,{x,z,links:[]})
  return road.get(id)!
}
function onRoad(from:Point,to:Point){
  if(!road.size)for(const points of paths){
    let last:Junction|undefined
    for(const [x,z] of points){
      const point=junction(x,z)
      if(last && clear(last,point)){
        last.links.push(point)
        point.links.push(last)
      }
      last=point
    }
  }
  const join=(p:Point)=>[...road.values()].filter(q=>distance(p,q)<=44)
    .sort((a,b)=>distance(a,p)-distance(b,p)).find(q=>clear(p,q))
  const a=join(from), b=join(to)
  if(!a||!b)return []
  const heap=new Heap(),best=new Map<number,number>()
  heap.push({...a,prev:null,cost:0,score:0})
  while(heap.data.length){
    const p=heap.pop(),next=road.get(key(p))!
    if(best.has(key(p)))continue
    best.set(key(p),p.cost)
    if(next===b){
      const result:Point[]=[to]
      for(let q:Node|null=p;q;q=q.prev)
        if(distance(q,result[0])>.001 && distance(q,from)>.001)result.unshift({x:q.x,z:q.z})
      return result
    }
    for(const q of next.links){
      if(best.has(key(q)))continue
      const cost=p.cost+distance(p,q)
      heap.push({x:q.x,z:q.z,prev:p,cost,score:cost+distance(q,b)})
    }
  }
  return []
}
function grid(from:Point,to:Point,travel:Travel,spacing:number):Point[]{
  const heap=new Heap(),best=new Map<number,number>()
  const dist=(x:number,z:number)=>Math.hypot(to.x-x,to.z-z)
  function offer(x:number,z:number,prev:Node|null,step:number){
    const cost=(prev?.cost??0)+step
    const id=key({x,z})
    if((best.get(id)??Infinity)<=cost||!canTravel(travel,x,z)||!clear(prev??from,{x,z},travel))return
    best.set(id,cost)
    heap.push({x,z,prev,cost,score:cost+dist(x,z)*1.035})
  }
  const start=(axis:number)=>(Math.round(axis/spacing)-1)*spacing
  for(let x=start(from.x);x<=from.x+1.5*spacing;x+=spacing)
    for(let z=start(from.z);z<=from.z+1.5*spacing;z+=spacing)
      offer(x,z,null,Math.hypot(x-from.x,z-from.z))
  while(heap.data.length){
    const p=heap.pop()
    if(p.cost>best.get(key(p))!)continue
    if(dist(p.x,p.z)<2.3*spacing&&clear(p,to,travel)){
      const raw:Point[]=[to],path:Point[]=[]
      for(let q:Node|null=p;q;q=q.prev)raw.push({x:q.x,z:q.z})
      let base=from
      for(let j=raw.length-1;j>=0;j--){
        if(j===0||!clear(base,raw[j-1],travel)){base=raw[j];path.push(base)}
      }
      return path
    }
    for(let dx=-spacing;dx<=spacing;dx+=spacing)for(let dz=-spacing;dz<=spacing;dz+=spacing){
      if(dx||dz)offer(p.x+dx,p.z+dz,p,dx*dz?Math.SQRT2*spacing:spacing)
    }
  }
  return []
}
export function route(from:Point,to:Point,travel:Travel='walk'):Point[]{
  if(!canTravel(travel,to.x,to.z) || surface(travel,from.x,from.z)!==surface(travel,to.x,to.z))return []
  const col=columnAt(from.x,from.z)
  if(travel==='climb'&&col)return columnRoute(col,from,to)
  if(clear(from,to,travel))return [to]
  const far=distance(from,to)>40
  if(far && travel==='walk'){
    const road=onRoad(from,to)
    if(road.length)return road
  }
  // Keep the half-metre fallback for narrow gaps next to piers and trunks.
  if(far){
    const wide=grid(from,to,travel,2)
    if(wide.length)return wide
  }
  return grid(from,to,travel,.5)
}
