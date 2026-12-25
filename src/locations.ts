import type {Journey} from './game'
import {spots,type Point} from './places'
import {caves} from './caves'
import {beaches,climbBases,snowBase,summit,takeoff} from './world'
import {hills} from './climbing'
import {names} from './fruit'
import {label,words} from './classroom'
import {language,t} from './language'

const copy=(zh:string,en:string)=>language==='zh'?zh:en
const row=(name:string,p:Point)=>({name,x:p.x,z:p.z})
function groups(g:Journey){
  return [
    [copy('课程','Lessons'),[
      row(copy('课堂岛','Classroom Island'),{x:81,z:-6}),
      ...g.school.items.map(p=>row(label(words.get(p.en)!),p)),
      ...g.school.balloons.map(p=>row(copy('复习气球 · ','Review · ')+label(words.get(p.en)!),p))
    ]],
    [copy('风景','Sights'),spots.map(p=>row(t(p.name),p))],
    [copy('山洞','Caves'),caves.map(p=>row(t(p.name),p))],
    [copy('攀爬','Climbing'),[
      row(t('东山脚'),climbBases[0]),row(t('西山脚'),climbBases[1]),row(t('山顶'),summit),
      row(t('雪山脚'),snowBase),row(copy('雪山顶','Snow summit'),{x:-40,z:-216}),
      ...hills.map((p,i)=>row(copy('山丘顶','Hilltop')+' '+(i+1),p))
    ]],
    [copy('飞行','Flight'),[row(t('峡谷起飞点'),takeoff)]],
    [copy('游泳','Swimming'),beaches.flatMap(({land,water},i)=>[
      row(copy('下水点','Enter water')+' '+(i+1),water),
      row(copy('上岸点','Go ashore')+' '+(i+1),land)
    ])],
    [copy('采集','Gathering'),g.harvest.fruit.map(p=>row(t(names[p.kind]),p))]
  ] as const
}

export function locations(hud:HTMLElement,g:Journey){
  const button=document.createElement('button')
  button.id='locations'
  button.className='paper'
  button.setAttribute('aria-controls','directory')
  const panel=document.createElement('section')
  panel.id='directory'
  panel.hidden=true
  panel.innerHTML='<header><strong></strong><button>×</button></header><div></div>'
  hud.append(button,panel)
  const list=panel.querySelector('div')!
  const close=panel.querySelector('button')!
  function toggle(open:boolean){
    panel.hidden=!open
    button.setAttribute('aria-expanded',String(open))
    if(open)update()
  }
  button.onclick=()=>toggle(panel.hidden)
  close.onclick=()=>toggle(false)
  toggle(false)

  // Harvest replaces its array, but classroom pickups replace a single item in place.
  let previous:unknown[]=[]
  function update(){
    button.hidden=!g.onMainMap
    if(button.hidden&&!panel.hidden)toggle(false)
    if(button.lang!==language){
      button.lang=language
      button.textContent=panel.querySelector('strong')!.textContent=copy('重要位置','Locations')
      close.setAttribute('aria-label',copy('关闭','Close'))
    }
    if(panel.hidden)return
    const current=[language,g.harvest.fruit,g.school.balloons,...g.school.items]
    if(current.length===previous.length&&current.every((v,i)=>v===previous[i]))return
    previous=current
    const scroll=list.scrollTop
    groups(g).forEach(([title,rows],i)=>{
      let section=list.children[i] as HTMLDetailsElement
      if(!section){
        section=document.createElement('details')
        section.open=i===0
        list.append(section)
      }
      const summary=document.createElement('summary')
      summary.textContent=title+' · '+rows.length
      section.replaceChildren(summary,...rows.map(({name,x,z})=>{
        const line=document.createElement('button')
        line.type='button'
        line.onclick=()=>g.flyTo({x,z})
        const coords=document.createElement('span')
        coords.textContent='X '+Math.round(x)+'   Z '+Math.round(z)
        line.append(name,coords)
        return line
      }))
    })
    list.scrollTop=scroll
  }
  return update
}
