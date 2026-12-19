import {caves} from './caves'
import {stacks,grippable,columns,hills} from './climbing'
import {t,language} from './language'
import {motifs} from './art'
import {spots} from './places'
import {beaches,bounds,coastZ,paths,summit,snowBase} from './world'

// One world-space transform for the painted atlas, the pins and the player.
// The margin also clears the rounded corners when flying along the boundary.
const pad=110
const {minX,maxX,minZ,maxZ}=bounds
const left=minX-pad,right=maxX+pad,top=minZ-pad,bottom=maxZ+pad
const repeat=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('')
export function mapArt(){
  const roads=paths.map(p=>'M'+p.join(' ')).join('')
  const shore=repeat(335,i=>`${i?'L':'M'}${i*5-365} ${coastZ(i*5-365)}`)+`V${bottom}H-365Z`
  const peak=(x:number,z:number,size:number,snow:boolean)=>`
    <g transform="translate(${x} ${z}) scale(${size})" stroke-linejoin="round">
      <path d="M-42 12L-25-21L-17-12L-2-42L15-18L22-24L43 12Z" fill="${snow?'#7cb5c8':'#b3784a'}" stroke="${snow?'#417e9f':'#874520'}" stroke-width="3"/>
      <path d="M-2-42L-16 11H-37L-22-15L-17-10ZM16-13L5 11H33Z" fill="${snow?'#b4e6f4':'#f1bd69'}"/>
      <path d="M-18-14L-2-42L12-20L0-23L-3-15L-9-20Z" fill="#ffffef"/>
    </g>`
  return `<svg id="atlas" viewBox="${left} ${top} ${right-left} ${bottom-top}" aria-hidden="true">
    <defs>
      <linearGradient id="grass" x2="0" y2="1"><stop stop-color="#62a67e"/><stop offset=".68" stop-color="#add06d"/><stop offset="1" stop-color="#ebcf82"/></linearGradient>
      <pattern id="waves" width="44" height="26" patternUnits="userSpaceOnUse"><path d="M0 4q8 8 18 0m2 12q12 10 21 0" fill="none" stroke="#d2fff7" stroke-width="3"/></pattern>
      <g id="tree" stroke-linejoin="round">
        <path d="M0 0v9" stroke="#76522d" stroke-width="5"/>
        <path d="M-13-4q-2-7 6-10Q-1-30 10-13Q19-5 8 0Q-4 5-13-4Z" stroke="#366954" stroke-width="2.4"/>
        <path d="M-8-8q4-7 10-6" stroke="#daea8f" stroke-width="3" fill="none" opacity=".76"/>
      </g>
      <g id="lake"><ellipse cx="62" cy="5" rx="51.9" ry="35.5"/><ellipse cx="33.7" cy="20.5" rx="22.8" ry="18.7"/>
        <path d="M55-34Q62-32 76-35T105-35T138-36V-26Q119-21 105-25T76-25T55-24Z"/></g>
    </defs>
    <rect x="-1300" y="-930" width="2700" height="1900" fill="#ecc582"/>
    <path d="M-1300-110H-128V198H-1300Z" fill="#c96943"/>
    <path d="M-1300-930H290V-110H-1300Z" fill="#e5f4fc"/>
    <path d="M-1300-930H285V-480H-1300Z" fill="#89cfe9"/>
    <path d="M-1300-930H200V-670H-1300Z" fill="#448abb"/>
    <path d="M-1300 190H-350V930H-1300Z" fill="#ffb437"/>
    <path d="M-350 190H170V930H-350Z" fill="#239d64"/>
    <path d="M260-930H1300V-55H260Z" fill="#74475a"/>
    <path d="M-130-110H150V97H-130Z" fill="url(#grass)"/>
    ${peak(780,-490,2.4,false)}
    ${peak(-320,-750,1.3,true)}
    <g fill="none" stroke="#ffecad" stroke-width="12">${repeat(6,i=>`<path d="M-1160 ${300+i*87}q110-90 220 0t220 0"/>`)}</g>
    ${peak(-40,-213,1.8,true)}
    ${repeat(70,i=>{
      const x=-121+i%14*29+8*Math.sin(i),z=-134+Math.floor(i/14)*21+4*Math.cos(i)
      if((z>-43&&x>0)||(z>-20&&x>-60))return ''
      return `<use href="#tree" transform="translate(${x} ${z}) scale(${.85+.28*Math.cos(9*i)})" fill="${['#60955d','#85b563','#41826c'][i%3]}"/>`
    })}
    ${repeat(23,i=>`<path d="M${-183+i*13} ${92+61*Math.sin(i*5.4)}l10-10 5 7 13-6" stroke="#729546" stroke-width="4" fill="none"/>`)}
    <path d="${shore}" stroke="#ebc677" stroke-width="65" fill="#56b6cb"/>
    <path d="${shore}" stroke="#fff0b2" stroke-width="14" fill="#56b6cb"/>
    <path d="${shore}" fill="url(#waves)"/>
    <path d="M-240 440H100L170 240V920H-240Z" fill="#36d4c7"/>
    <circle cy="550" r="22" fill="#fff6cb"/><circle cx="94" cy="515" r="23" fill="#fff6cb"/><circle cx="-120" cy="620" r="25" fill="#fff6cb"/>
    <circle cx="690" cy="-420" r="26" fill="#75ecdd"/>
    <circle cx="284" cy="174" r="17" fill="#fadc92" stroke="#fff5c6" stroke-width="5"/>
    <use href="#lake" fill="#5db9ce" stroke="#f9e6a0" stroke-width="7"/>
    <use href="#lake" fill="#50aabe"/>
    <use href="#lake" fill="url(#waves)" opacity=".8"/>
    ${peak(summit.x,summit.z,.68,false)}
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="${roads}" stroke="#964827" opacity=".62" stroke-width="16"/>
      <path d="${roads}" stroke="#fff0ad" stroke-width="9"/>
      <path d="M${snowBase.x} ${snowBase.z}V-215" stroke="#357caa" stroke-width="6" stroke-dasharray="4 9"/>
    </g>
    ${hills.map(p=>peak(p.x,p.z,p.z<-150?.84:.46,p.z<-150)).join('')}
    ${stacks.filter(grippable).map(p=>`<path transform="translate(${p.x} ${p.z})" d="M-4 4Q0-5 4 4Z M-4-1v-3 M0-2v-4 M4-1v-3" stroke="#543626" stroke-width="2" fill="#fff7ca"/>`).join('')}
    ${columns.filter(grippable).map(p=>`<g transform="translate(${p.x} ${p.z})" fill="#fff7ca"><circle r="12" fill="#294f49" stroke="#fff7ca" stroke-width="2"/><ellipse cy="4" rx="6" ry="4"/><circle cx="-6" cy="-3" r="2.4"/><circle cy="-6" r="2.6"/><circle cx="6" cy="-3" r="2.4"/></g>`).join('')}
    ${beaches.map(({land})=>`<g transform="translate(${land.x} ${land.z})">
      <ellipse rx="12" ry="9" fill="#fff0b5"/>
      <path d="M-10-3q5-4 10 0t10 0M-10 4q5-4 10 0t10 0" stroke="#28788a" stroke-width="3" fill="none"/>
    </g>`).join('')}
    <g stroke="#71472b" stroke-width="3" fill="#e8b96d">
      <rect x="98" y="-44" width="14" height="28" rx="2"/><path d="M98-37h14m-14 7h14m-14 7h14"/>
      <path fill="#fff7d5" d="M101 16H114V24H101Z"/>
      <path fill="#ffc887" d="M-332 15Q-300-4-280 15L-287-7H-325Z"/>
    </g>
    <g transform="translate(-1120 -735) scale(2)" fill="#fff6ce" stroke="#82552b">
      <circle r="32" stroke-width="4"/><path d="M0-37L10-10L33 0L10 9L0 28L-10 9L-33 0L-10-10Z" stroke-width="3"/>
      <path d="M-12 3L0-37L12 3L0-3Z" fill="#d44b24"/>
    </g>
    <g id="reviews"></g>
    <path d="M81 -38Q56 -57 24 -48V26Q56 18 81 36Q106 18 138 26V-48Q106 -57 81 -38V36" fill="#fff6c2" stroke="#873c21" stroke-width="10"/>
    <g id="discoveries"></g>
    <g id="player-arrow" stroke-linejoin="round">
      <path d="M0-39L29 28L0 15L-29 28Z" stroke="#693923" stroke-width="17"/>
      <path d="M0-39L29 28L0 15L-29 28Z" fill="#ec4425" stroke="#ffffda" stroke-width="9"/>
    </g>
  </svg>`
}

// Layout uses a stable ID order, independent of the order of discovery. Only
// move a pin when a neighbouring badge or the live arrow would cover it.
function caveBadge(i:number){
  const c=caves[i]
  return `<g class="cave-pin"><title>${t(c.name)}</title><path stroke="#473321" stroke-width="6" fill="none"/>
    <g><circle r="65" fill="#${c.tint.toString(16)}" stroke="#fff4c8" stroke-width="10"/>
    <text text-anchor="middle" y="31" font-size="87" fill="white">${c.icon}</text></g></g>`
}
const badges=new WeakMap<HTMLElement,{key:string,order:number[],positions:{x:number,z:number}[]}>()
export function updatePins(node:HTMLElement,cards:Set<number>,x:number,z:number){
  const origins=[...spots,...caves]
  const ids=[...cards,...caves.map((_,i)=>spots.length+i)],key=language+ids.join(',')
  let layout=badges.get(node)
  if(!layout||layout.key!==key){
    node.innerHTML=ids.map(id=>id>=spots.length?caveBadge(id-spots.length):`<g class="map-spot" data-spot="${id}"><title>${t(spots[id].name)}</title>
      <path stroke="#6c4127" stroke-width="4" fill="none"/>
      <g><circle r="61" fill="#fff7ce" stroke="#753c21" stroke-width="5"/>
      <g transform="translate(-53 -53) scale(1.66)">${motifs[id]}</g></g></g>`).join('')
    layout={key,order:ids.slice().sort((a,b)=>a-b),positions:[]}
    badges.set(node,layout)
  }
  if(layout.positions.length===ids.length&&layout.positions.every(p=>Math.hypot(x-p.x,z-p.z)>157))return
  const positions:{x:number,z:number}[]=[]
  for(const id of layout.order){
    const origin=origins[id]
    let best=origin as {x:number,z:number},cost=Infinity
    // Spiral of candidate positions. Prefer the nearest, then a short
    // pointer leading outwards from the dense cluster by the old lake.
    for(let r=0;r<=670;r+=34){
      if(r>cost)break
      for(let k=0;k<(r?24:1);k++){
        const a=Math.PI*k/12
        const px=origin.x+r*Math.sin(a),pz=origin.z-r*Math.cos(a)
        if(px<left+75||px>right-75||pz<top+75||pz>bottom-75)continue
        const d=Math.hypot(px-x,pz-z)
        if(d<163||positions.some(p=>Math.hypot(p.x-px,p.z-pz)<140))continue
        const overlap=layout.order.some(other=>other!==id&&Math.hypot(origins[other].x-px,origins[other].z-pz)<78)
        const score=r+(overlap?44:0)+(d<185?8:0)
        if(score<cost){best={x:px,z:pz};cost=score}
      }
    }
    positions.push(best)
    const pin=node.children[ids.indexOf(id)]
    pin.children[1].setAttribute('d',`M${origin.x} ${origin.z}L${best.x} ${best.z}`)
    pin.children[2].setAttribute('transform',`translate(${best.x} ${best.z})`)
  }
  layout.positions=positions
}
