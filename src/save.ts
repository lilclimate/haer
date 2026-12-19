import {saveKey, spots, start, type Point} from './places'
import {canStand, canTravel, type Travel} from './world'

import type {Harvest} from './fruit'

type Footing = Point & {yaw:number}
export type Trip = Footing & {
  energy?:number
  school?:import("./classroom").School
  harvest?:Harvest
  version:2
  y:number
  travel:Travel
  open:boolean
  safe:Footing
  cards:number[]
  moved:boolean
}

function footing(d:Partial<Footing>|null|undefined):Footing|null{
  if(!d||!Number.isFinite(d.x)||!Number.isFinite(d.z))return null
  return {x:d.x!,z:d.z!,yaw:Number.isFinite(d.yaw)?d.yaw!:0}
}

// Keep the original key so both previous builds work at the same file URL.
// An absent key is the only case that can safely start a fresh writable game.
export function readTrip(){
  try{
    const raw=localStorage.getItem(saveKey)
    if(raw===null)return null
    const data:Partial<Trip>=JSON.parse(raw)
    if(!data||typeof data!=='object'||Array.isArray(data))return 'error'
    const point=footing(data),backup=footing(data.safe)
    if(!point&&!backup&&!Array.isArray(data.cards))return 'error'
    const legacy=data.version===undefined&&data.travel===undefined&&data.safe===undefined
    const cards=new Set<number>()
    if(Array.isArray(data.cards)){
      for(const id of data.cards){
        if(Number.isInteger(id)&&id>=0&&id<(legacy?6:spots.length))cards.add(id)
      }
    }
    const safe=backup&&canStand(backup.x,backup.z)?backup:null
    const way=data.travel
    const travel=way==='climb'||way==='swim'||way==='fly'?way:'walk'
    const valid=point&&canTravel(travel,point.x,point.z)
    const fallback={...start,yaw:0}
    const restored=valid?point:safe??fallback
    // Height is deterministic for a given position and travel mode. The game's
    // terrain and flight envelope also repair missing or corrupt legacy heights.
    const onLand=canStand(restored.x,restored.z)
    return {
      ...restored,travel:valid?travel:'walk' as Travel,
      open:valid&&data.open===true&&travel!=='fly'&&(travel!=='climb'||onLand),
      safe:(!valid||travel==='walk'||travel==='climb'&&onLand)?restored:safe??fallback,
      energy:typeof data.energy==='number'&&data.energy>=0&&data.energy<=120?data.energy:120,
      school:data.school,harvest:data.harvest,cards,help:data.moved!==true&&!cards.size,
      reason:valid?'':safe?'原来的位置不安全，已回到最近的落脚点':'原来的位置不安全，已回到草坡岔路口'
    } as const
  }catch{return 'error'}
}
