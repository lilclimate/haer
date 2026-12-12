import {motifs} from './art'
import {spots} from './places'
import {beaches, paths, summit} from './world'

// SVG positions share the world's (x,z) coordinates. The extra margin keeps the
// arrow visible at the edges, including the corners of the rounded brass frame.
export function mapArt(){
  const roads=paths.map(p=>'M'+p.join(' ')).join('')
  const trees=[]
  for(let j=0;j<5;j++)for(let i=0;i<17;i++){
    const x=-115+16*i+(j%2)*8,z=-92+j*15+4*Math.sin(3*i+j)
    if(z>-39&&x>0 || z>-28&&x>-60)continue
    trees.push(`<use href="#tree" transform="translate(${x} ${z}) scale(${.94+.22*Math.cos(9*i+4*j)})" fill="${['#60955d','#87ab5c','#4c8867'][(i+2*j)%3]}"/>`)
  }
  return `<svg id="atlas" viewBox="-126 -111 272 195" aria-hidden="true">
    <defs>
      <linearGradient id="grass" x2="0" y2="1">
        <stop stop-color="#58916e"/><stop offset=".38" stop-color="#a9c775"/><stop offset="1" stop-color="#e7d391"/>
      </linearGradient>
      <pattern id="waves" width="22" height="13" patternUnits="userSpaceOnUse">
        <path d="M0 4q4 3 9 0m1 6q6 2 10 0" fill="none" stroke="#def9ed" stroke-width="1.3"/>
      </pattern>
      <g id="tree" stroke-linejoin="round">
        <path d="M0 0v5" stroke="#76522d" stroke-width="2"/>
        <path d="M-8-4q-1-4 3-5Q-1-19 5-9Q13-4 5-1Q-3 3-8-4Z" stroke="#366954" stroke-width="1.2"/>
        <path d="M-5-6q2-4 5-4" stroke="#daea8f" opacity=".7" fill="none"/>
      </g>
      <g id="lake">
        <ellipse cx="62" cy="5" rx="51.9" ry="35.5"/>
        <ellipse cx="33.7" cy="20.5" rx="22.8" ry="18.7"/>
        <path d="M55-34Q62-32 76-35T105-35T148-36V-26Q119-21 105-25T76-25T55-24Z"/>
      </g>
    </defs>
    <path d="M-126-111H146V84H-126Z" fill="url(#grass)"/>
    <path d="M-126 28Q-76 8-62 55T36 62T146 47V84H-126Z" fill="#8fba67" opacity=".52"/>
    <path d="M-108 11l4 3 3-5m24 5 2 4 6-3m14 33 5 3 3-5m7-52 3 4 5-5m45 65 4 4 4-5m101-12 3 5 5-6" stroke="#73954b" stroke-width="2" fill="none"/>
    ${trees.join('')}
    <use href="#lake" fill="#6f9c74" stroke="#f9e6a0" stroke-width="6"/>
    <use href="#lake" fill="#57b6c2"/>
    <ellipse cx="62" cy="4" rx="44" ry="28" fill="#438fb1" opacity=".45"/>
    <use href="#lake" fill="url(#waves)" opacity=".8"/>
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="${roads}" stroke="#986935" opacity=".47" stroke-width="4.7"/>
      <path d="${roads}" stroke="#ffedb4" stroke-width="2.7"/>
    </g>
    ${beaches.map(({land})=>`<g transform="translate(${land.x} ${land.z})">
      <ellipse rx="7" ry="6" fill="#fff0b5"/>
      <path d="M-5-1q2-2 5 0t5 0M-5 2q2-2 5 0t5 0" stroke="#28788a" stroke-width="1.5" fill="none"/>
    </g>`).join('')}
    <g transform="translate(${summit.x} ${summit.z})" stroke-linejoin="round">
      <path d="M-20 9L-12-5L-8-2L0-17L7-5L10-8L20 9Z" fill="#c38a54" stroke="#744e38" stroke-width="1.7"/>
      <path d="M-11 8L0-16L-4 8M2-11L8 1L7-5L10-8L15 3L10 0L12 8" fill="#f6cd86"/>
      <path d="M-6-6L0-16L6-5L1-8L-2-4L-2-7Z" fill="#fff4d5"/>
      <path d="M-14 5l3-5m3 7 3-6M3 5l-2-5m6 6-3-6m12 6-3-5" stroke="#815136" stroke-width="1.6"/>
    </g>
    <g stroke="#71472b" stroke-width="1.6" fill="#e8b96d">
      <rect x="101" y="-38" width="8" height="16" rx="1"/>
      <path d="M101-34h8m-8 4h8m-8 4h8"/>
      <path fill="#fff7d5" d="M102 17H114V23H102Z"/>
    </g>
    <g transform="translate(-101 -85)" fill="#ffefb4" stroke="#755532">
      <circle r="11" stroke-width="1.5"/>
      <path d="M0-13L4-3L12 0L4 3L0 13L-4 3L-12 0L-4-3Z" fill="#faf0cf"/>
      <path d="M0-13L4 2L0 0L-4 2Z" fill="#d44b24"/>
    </g>
    <g id="discoveries"></g>
    <g id="player-arrow" stroke-linejoin="round">
      <path d="M0-11L8 8L0 4L-8 8Z" stroke="#693923" stroke-width="5"/>
      <path d="M0-11L8 8L0 4L-8 8Z" fill="#ed4929" stroke="#ffffda" stroke-width="2.7"/>
    </g>
  </svg>`
}

export function pin(id:number){
  const {x,z,name}=spots[id]
  // Offset the two neighbouring badges so both remain readable at the fork.
  const dx=id===0?-4:id===2?4:0
  return `<g class="map-spot" data-spot="${id}" transform="translate(${x} ${z})">
    <title>${name}</title>
    <path d="M0 0L${dx}-22" stroke="#743d1c" stroke-width="2"/>
    <g transform="translate(${dx} -22)">
      <circle r="10" fill="#fff7ce" stroke="#753c21" stroke-width="1.8"/>
      <g transform="translate(-8 -8) scale(.25)">${motifs[id]}</g>
    </g>
  </g>`
}
