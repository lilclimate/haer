import {emblems,printFrontier} from './frontierArt'
import {t} from './language'
// All icons and postcard prints are drawn locally. Reuse the same visual motif
// on the map hint, album slot and full-size card.
import {spots} from './places'
import {newMotifs,newPrint} from './newPrints'
const range=(count:number,fn:(i:number)=>string)=>Array.from({length:count},(_,i)=>fn(i)).join('')
const svg=(art:string,view='0 0 64 64')=>`<svg aria-hidden="true" viewBox="${view}" xmlns="http://www.w3.org/2000/svg">${art}</svg>`
const group=(x:number,y:number,s:number,content:string,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${content}</g>`
const mill=`<path d="M13 58 21 23H42L51 58Z" fill="#fff1c5" stroke="#854526" stroke-width="2"/><path d="M23 58V48a7 7 0 0 1 14 0V58" fill="#99502c"/><path d="M12 26Q31-10 51 26Z" fill="#e6542d" stroke="#9f3926" stroke-width="2"/><path d="M11 31H52" stroke="#c4793d" stroke-width="4"/><g transform="translate(31 26) rotate(33)">${range(4,i=>`<g transform="rotate(${i*90})"><path d="M0 0V-29H9L6-9H0" stroke="#80421f" stroke-width="2" fill="#fff8da"/><path d="M0-22H7M0-16H6" stroke="#dd9a53" stroke-width="2"/></g>`)}</g><circle cx="31" cy="26" r="5" fill="#e3a038" stroke="#793f27" stroke-width="2"/>`
const butterfly=`<g stroke="#62362b" stroke-width="2" stroke-linejoin="round">${[-1,1].map(k=>`<g transform="translate(32 30) scale(${k} 1)"><path d="M0 7C11-21 31-27 29-9Q28 4 14 7Q27 12 19 23Q11 32 0 10Z" fill="#ed7940"/><path d="M3 6Q15-14 22-13Q22 0 3 6M5 10Q22 9 14 19Z" stroke="none" fill="#ffcd54"/><path d="M0 2q0-10 6-13" fill="none"/><circle cx="23" cy="-14" r="2" fill="white" stroke="none"/></g>`).join('')}<path d="M32 30v15" stroke-width="4"/></g>`
const fish=`<path d="M5 33Q20 8 47 28Q55 20 62 21L59 32L62 42Q55 42 47 36Q22 55 5 33Z" fill="#f57835" stroke="#924d2a" stroke-width="2"/><path d="M19 22Q16 34 24 43L33 42Q25 34 29 21M39 24Q36 32 41 38L46 36L46 28" fill="#fffae8"/><circle cx="13" cy="31" r="2" fill="#413225"/><path d="M30 36L38 44L24 41" fill="#ffb537"/>`
const bird=`<path d="M4 34Q13 28 21 32Q19 15 14 9Q32 10 35 31Q44 15 60 12L52 20L56 19L47 27L52 26L40 36L53 44Q36 46 24 40L12 36Z" fill="#fffef3" stroke="#6c858c" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 33L0 36L10 37" fill="#ed9637"/><circle cx="13" cy="33" r="1.6" fill="#555"/>`
const flower=`<g transform="translate(32 32)">${range(5,i=>`<ellipse transform="rotate(${i*72})" cy="-13" rx="11" ry="16" fill="#ff9e95" stroke="#cb5452" stroke-width="2"/>`)}<circle r="10" fill="#ffdc5b" stroke="#fff3ad" stroke-width="3"/></g>`
const light=`<g transform="rotate(28 32 32)" stroke="#6e4b31" stroke-width="2"><path d="M32 31Q3-2 9 29Q14 42 32 31Q60-1 55 28Q53 42 32 31" fill="#d7f4e9"/><rect x="23" y="15" width="18" height="37" rx="9" fill="#5d4b31"/><circle cx="32" cy="44" r="12" fill="#ffe561"/><path d="M18 6Q25 6 30 19M44 6Q37 6 35 18M17 46l-7 3M47 44l8 3M32 59v5" fill="none"/></g>`
const pine=`<path d="M-3 0V-22H3V0" fill="#794230"/><path d="M0-72L-15-40H-9L-22-20H-15L-28-5H28L15-20H22L9-40H15Z" fill="currentColor"/>`
const sprig=`<path d="M9 55Q29 33 55 12M19 45Q7 17 24 12Q33 22 19 45M24 42Q44 20 55 35Q50 49 24 42M36 25Q36 6 53 6Q58 22 36 25" stroke="#396447" fill="#76a856" stroke-width="3"/>`
export const motifs=[mill,butterfly,fish,bird,flower,light,...newMotifs,...emblems]
export const icon=(n:number)=>svg(motifs[n])
const badge=(body:string)=>svg(`<g stroke="#674025" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</g>`)
export const travelIcons={
  walk:badge(`<path d="M12 6H38V22Q38 27 48 31Q59 33 58 46L55 51H12Q7 50 8 42L14 26Z" fill="#cd6b36"/>
    <path d="M9 43H58V48Q58 55 51 55H11Q6 55 9 43" fill="#764431"/>
    <path d="M13 6H40V14H13Z" fill="#f6c05a"/>
    <path d="M30 21L38 19M32 28L41 25M38 34L46 30" stroke="#ffedb3" stroke-width="4"/>
    <path d="M12 33Q20 32 22 42H9" fill="#f8b638"/>`),
  climb:badge(`<path d="M5 51L22 22L41 51Z" fill="#bc875e"/>
    <path d="M13 51L36 9L60 51Z" fill="#d79d56"/>
    <path d="M36 10L34 32L27 51H14Z" fill="#ffd588" stroke="none"/>
    <path d="M24 31L36 9L49 32L40 28L35 33L30 27Z" fill="#fff9d4"/>
    <path d="M5 51H60" stroke="#654728" stroke-width="5"/>
    <path d="M46 41L49 46M36 39L34 44" stroke="#ae683e"/>`),
  swim:badge(`<path d="M6 33Q12 25 22 27Q41 25 46 9Q51 30 60 33V50H6Z" fill="#9ee1de"/>
    <path d="M5 45C18 39 11 15 32 14Q43 13 45 26Q32 22 35 35Q40 43 59 39L59 51H5Z" fill="#55b8d6"/>
    <path d="M5 51Q12 45 19 51T33 51T47 51T59 51" fill="none" stroke="#f9fce3" stroke-width="5"/>
    <path d="M9 46Q16 41 22 46T35 46T48 46T59 46M6 54Q13 49 19 54T32 54T45 54T58 54" fill="none" stroke="#286885"/>
    <circle cx="52" cy="16" r="4" fill="#fffcd9"/>`),
  fly:badge(`<g transform="rotate(19 32 32)">
    ${range(3,i=>`<g transform="rotate(${120*i} 32 32)">
      <path d="M29 32Q20 4 33 3Q45 4 35 32Z" fill="#d78336"/>
      <path d="M29 12H36" stroke="#ffe082" stroke-width="5"/>
    </g>`)}
    <circle cx="32" cy="32" r="9" fill="#ffcc57"/>
    <circle cx="32" cy="32" r="2" fill="#a45831"/>
    </g>`)
}
export const icons={
  prev:svg('<path d="M42 12L22 32L42 52" fill="none" stroke="#694731" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'),
  leaf:svg(sprig),
  album:svg(`<g transform="rotate(-10 32 32)" stroke-linejoin="round" stroke-width="2.4" stroke="#693822"><rect x="8" y="11" width="46" height="48" rx="6" fill="#945032"/><rect x="10" y="9" width="43" height="46" rx="5" fill="#fff1cc"/><path d="M15 6H54V50H15Q8 50 8 56V13Q8 6 15 6" fill="#be5b32"/><path d="M17 6V50"/><rect x="22" y="13" width="27" height="28" rx="1" fill="#fff5cd" stroke="#f1ae54"/><path d="M24 15H47V35H24" fill="#78ced1" stroke="none"/><path d="M24 30L32 22L39 29L44 26L47 30V35H24" stroke="none" fill="#508f68"/><circle cx="40" cy="20" r="3" fill="#ffe26e" stroke="none"/><path d="M38 51V62L43 58L47 62V51" stroke="#855120" fill="#ebb131"/></g>`),
  audio:(mute:boolean)=>svg(`<g stroke="#66452e" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M7 24H17L31 13V51L17 40H7Z" fill="#81573b"/>${mute?'<path d="M42 24L56 40M42 40L56 24"/>':'<path d="M41 22Q50 32 41 42M49 14Q65 32 49 50"/>'}</g>`),
  expand:(fold:boolean)=>svg(`<g fill="#ffebb5" stroke="#ffebb5" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"><path d="M25 17V10H30V17M18 26L32 13L46 26Z"/><path d="M22 27H42V44H22Z"/><path d="M29 44V35A3 3 0 0 1 35 35V44" fill="#235451" stroke="none"/><path d="M16 46H48M13 51H51M16 38V46M48 38V46" fill="none"/><g stroke="#ffcf70" fill="none">${[-1,1].map(k=>`<g transform="translate(${32+k*22} 30) scale(${fold?-k:k} 1)"><path d="M-5 0H6M1 -5L6 0L1 5"/></g>`).join('')}</g></g>`),
  mouse:svg(`<g stroke="#6e4d30" stroke-width="4" fill="#fff8dc"><rect x="14" y="6" width="36" height="52" rx="18"/><path d="M14 29H32V6Q14 6 14 25Z" fill="#ec9c42"/><path d="M32 29H50"/></g>`),
  back:svg('<path d="M17 17L47 47M17 47L47 17" fill="none" stroke="#694731" stroke-width="6" stroke-linecap="round"/>')
}
const wave=(x:number,y:number,w:number)=>`<path d="M${x} ${y}q${w/4} 4 ${w} 0" fill="none" stroke="white" stroke-width="2" opacity=".56"/>`
const lum=(x:number,y:number,r:number)=>`<circle cx="${x}" cy="${y}" r="${r*3}" fill="#faff8a" opacity=".11"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fffb9f"/>`
function print(i:number){
  if(i>=12)return svg(printFrontier(i),'0 0 480 320')
  if(i>=6)return svg(newPrint(i),'0 0 480 320')
  const water=i===2||i===3,night=i===5
  const sky=['#7bcfd9','#ffc689','#58c9e6','#74bce1','#e6af9b','#11354e'][i]
  const ground=water?'#2a9cbc':night?'#10454e':i===4?'#518c64':'#87b743'
  const hill=night?'#196069':water?'#528e83':'#5b9c58'
  let art=`<defs><linearGradient id="sky${i}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${night?'#468883':'#fff4c6'}"/></linearGradient></defs>
  <path d="M0 0H480V320H0" fill="url(#sky${i})"/><circle cx="355" cy="71" r="37" fill="#fff2b2"/>
  <path d="M-20 162L78 60L149 124L199 78L288 153L404 92L515 155V235H-20" fill="${night?'#275768':'#80b5ad'}"/>
  <path d="M0 157Q38 101 142 153T325 146T490 123V247H0" fill="${hill}"/>
  <g color="${night?'#134757':'#357965'}">${range(37,j=>group(13*j,176+6*Math.sin(j),.31+.44*Math.cos(j*23)**2,pine))}</g>
  <path d="M0 163Q160 189 480 158V320H0" fill="${ground}"/>`
  if(water)art+=range(49,j=>wave(463*(j*.733%1),179+j*2.9,15+20*(j*.49%1)))
  if(i===0)art+=`<path d="M0 174Q155 129 480 222V320H0" fill="#afd156"/><path d="M260 321Q415 234 150 185Q482 244 381 321" fill="#f4db84"/>${group(56,14,3.19,mill)}`+range(32,j=>group((97*j)%480,40+(j*31)%256,.6+j%5*.18,'<path d="M0 0L-7 11M-8-4Q-5-11 6-5L0 0Z" fill="#fffdf1" stroke="#fffdf1" stroke-width="2"/>',j*36))
  if(i===1)art+=range(47,j=>group((103*j)%487-24,163+j*3,.5+.17*(j%4),flower))+'<path d="M44 320V233H79V320M373 320V227H410V320M-10 209H490V245H-10" fill="#ab522d"/><path d="M0 209H480" stroke="#ffce77" stroke-width="12"/>'+group(115,12,3.8,butterfly)+group(351,42,1.39,butterfly,29)
  if(i===2){
    art+='<g fill="#155784" opacity=".62"><path d="M0 165H279V202H251V231L223 282L195 231V213H175V246L126 285L86 241V224H46V253H24V194H0"/></g>'
    for(const [x,y,s] of [[22,182,.72],[81,202,1.28],[178,174,.84],[198,226,1.57],[264,161,1.15],[324,213,.83],[373,177,1.32],[98,251,1.2]]){
      art+=group(x,y,s,fish,-12)+wave(x-6,y+39*s,24*s)
    }
  }
  if(i===3)art+='<path d="M-10 313L227 199H312L196 335H0" fill="#fff0d6" stroke="#b6c8bb" stroke-width="9"/><path d="M192 214H300M146 238H277M86 268H252M28 294H222M92 320L264 201" fill="none" stroke="#d6bc9e" stroke-width="3"/>'+range(4,j=>group(46+j*106,39+(j%2)*46,2.2-j*.42,bird,-16))
  if(i===4){
    art+='<ellipse cx="229" cy="255" rx="146" ry="21" fill="#387659"/><path d="M131 263Q217 242 205 160L132 115L214 143L247 80L245 143L336 98L263 169Q230 229 326 263L231 251Z" fill="#693e32"/>'
    art+=range(34,j=>`<ellipse cx="${225+124*Math.sin(j*2.4)}" cy="${94+38*Math.cos(j*2.4)}" rx="56" ry="46" fill="${['#417746','#71a743','#91b752'][j%3]}"/>`)
    art+=range(84,j=>group(224+Math.sin(j*2.4)*Math.sqrt(j)*18,89+Math.cos(j*2.4)*Math.sqrt(j)*8,.27+.085*(j%4),flower,j*17))
    art+=range(41,j=>group(60+(j*37)%338,155+(j*43)%148,.09+.056*(j%4),flower,j*37))
  }
  if(night){
    art+='<g stroke="#473734" stroke-width="30" stroke-linecap="round" fill="none"><path d="M97 296Q124 209 89 31M104 170L235 68M104 179L-31 69M415 291L415-6M410 154L282 48"/></g>'
    art+=range(32,j=>`<circle cx="${(j*71)%523-20}" cy="${(41*j)%81-20}" r="${39+(j%3)*9}" fill="${['#0a3749','#18535c','#193f50'][j%3]}"/>`)
    art+=range(74,j=>lum((83*j)%480,140+59*Math.cos(j*.05)+j*37%92,j%4+1))
  }
  art+=`<path d="M0 320V262Q39 243 92 299Q42 250 132 316H480" fill="${night?'#122e38':'#377455'}"/><g transform="translate(421 253)">${sprig}</g>`
  return svg(art,'0 0 480 320')
}
export const postcard=(n:number)=>`<figure>${print(n)}<figcaption>${t(spots[n].name)}</figcaption></figure>`
