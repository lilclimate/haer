import data from './lessons.json'
import {canStand,paths,surface} from './world'
import type {Point} from './places'
import {language} from './language'

export const packs=data.packs
export const latest=packs.at(-1)!
export const fence=packs.slice().reverse().find(p=>p.sentence)
export type Word=typeof latest.words[number]
export const subjects=fence?.words.filter(w=>w.role==='subject')??[]
export const commands=[...new Set(packs.flatMap(p=>p.commands))]
export const words=new Map(packs.flatMap(p=>p.words.map(w=>[w.en,w] as const)))
export const bagOrder=packs.slice().reverse().flatMap(p=>p.words).filter(w=>words.get(w.en)===w)
export const label=(w:Word)=>w.en[0].toUpperCase()+w.en.slice(1)+(language==='zh'?' '+w.zh:'')
export const sentence=(w:Word)=>fence!.sentence.replace('{subject}',w.en)
export function candidates(w:Word){
  return packs.slice().reverse().find(p=>p.words.includes(w))!.words.filter(v=>v.role===w.role)
}
export type Token=Point & {kind:-1,en:string,review:boolean}
type Progress={stage:number,due:number}
export type School={lesson:number,items:Token[],balloons:Token[],counts:Record<string,number>,
  learned:Record<string,Progress>,day:number,rewarded:string[],completed:string[]}
const intervals=[1,3,7,14]
export function today(d=new Date()){
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000
}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const meadow=[-14,-9,-4,1].flatMap(z=>[74,79,84].map(x=>({x,z})))
function spawn(en:string,items:Token[]):Token{
  const free=meadow.filter(p=>items.every(q=>distance(p,q)>=4))
  return {...free[Math.floor(Math.random()*free.length)],kind:-1,en,review:false}
}
function shoulders(origin:Point){
  const list:Point[]=[]
  for(const road of paths)for(let i=1;i<road.length;i++){
    const [x,z]=road[i-1],[u,v]=road[i],length=Math.hypot(u-x,v-z)
    const dx=(u-x)/length,dz=(v-z)/length
    for(let s=0;s<length;s+=10)for(const sign of [-3,3]){
      list.push({x:x+s*dx+sign*dz,z:z+s*dz-sign*dx})
    }
  }
  return list.sort((a,b)=>distance(a,origin)-distance(b,origin))
}
export function restoreSchool(old:School|undefined,origin:Point,day=today()):School{
  const s:School={lesson:latest.id,items:[],balloons:[],counts:old?.counts??{},learned:old?.learned??{},
    day:Math.max(day,old?.day??day),rewarded:[],completed:[]}
  for(const w of latest.words.filter(w=>w.role==='noun')){
    const saved=old?.lesson===s.lesson&&old.items?.find(p=>p.en===w.en&&meadow.some(q=>distance(q,p)===0))
    s.items.push(saved&&s.items.every(p=>distance(p,saved)>=4)?saved:spawn(w.en,s.items))
  }
  if(old?.day===s.day){
    s.rewarded=old.rewarded??[]
    s.completed=old.completed??[]
    s.balloons=(old.balloons??[]).filter(p=>words.has(p.en)&&canStand(p.x,p.z))
  }
  const due=Object.entries(s.learned).filter(([en,r])=>words.has(en)&&r.stage<4&&r.due<=s.day&&
    !s.completed.includes(en)&&!s.balloons.some(p=>p.en===en)).sort((a,b)=>a[1].due-b[1].due)
  if(due.length){
    const points=shoulders(origin)
    for(const [en] of due){
      if(s.completed.length+s.balloons.length>=6)break
      const p=points.find(p=>surface('walk',p.x,p.z)==='mainland'&&canStand(p.x,p.z)&&
        s.balloons.every(q=>distance(p,q)>8)&&[-1,1].every(d=>canStand(p.x+d,p.z)&&canStand(p.x,p.z+d)))
      if(p)s.balloons.push({...p,en,kind:-1,review:true})
    }
  }
  return s
}
export function take(s:School,p:Token){
  if(p.review){
    s.balloons=s.balloons.filter(q=>q!==p)
    s.completed.push(p.en)
    s.learned[p.en].due=s.day+1
  }else{
    s.counts[p.en]=(s.counts[p.en]??0)+1
    s.items[s.items.indexOf(p)]=spawn(p.en,s.items)
  }
}
export function pass(s:School,en:string,mode:'hunt'|'review'|'fence',reward:boolean){
  const r=s.learned[en]??={stage:0,due:s.day+1}
  if(mode==='review'&&r.stage<4)r.due=s.day+(intervals[++r.stage]??0)
  if(!reward)return false
  if(mode==='hunt')return true
  if(s.rewarded.includes(en))return false
  s.rewarded.push(en)
  return true
}
