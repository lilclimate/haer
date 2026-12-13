// Paper cut illustrations. The small silhouettes double as map pins.
const deer=`<g stroke="#884529" stroke-width="2" stroke-linejoin="round">
<path d="M26 19L17 10L18 3M17 11L10 9M38 19L47 10L46 3M47 11L54 9" fill="none" stroke-width="3" stroke-linecap="round"/>
<path d="M23 22Q12 9 3 17Q6 32 19 31M41 22Q50 9 61 17Q58 32 45 31" fill="#de9656"/>
<path d="M15 30Q15 15 32 15Q49 15 49 30Q49 53 32 57Q15 53 15 30Z" fill="#cb7036"/>
<path d="M18 26Q32 28 32 44Q32 28 46 26Q50 51 32 57Q14 51 18 26Z" fill="#fff1cb" stroke="none"/>
<g fill="#482630" stroke="none"><circle cx="23" cy="34" r="2.4"/><circle cx="41" cy="34" r="2.4"/><path d="M26 45Q32 41 38 45Q32 56 26 45Z"/></g></g>`
const crystal=`<g stroke="#357aa1" stroke-width="2" stroke-linejoin="round">
<path d="M25 58L7 36L7 21L20 27L33 52L44 26L56 19L57 35L41 58Z" fill="#65c9e5"/>
<path d="M20 23L33 3L44 23L39 58H25Z" fill="#b2f5fb"/>
<path d="M33 3L32 30L20 23M33 3L44 23L32 30L39 58H25L32 30" fill="#faffff" stroke-width="1.2"/></g>`
const lighthouse=`<path d="M18 58L24 21H40L46 58" stroke="#78372c" stroke-width="2.4" fill="#fff8de"/>
<path d="M23 29H41L43 39H21M19 49H45L46 57H18" fill="#e34431"/>
<path d="M19 21H45M25 20V10H39V20" fill="#ffda70" stroke="#30445c" stroke-width="3"/>
<path d="M20 10L32 2L44 10Z" fill="#c53d2e"/><path d="M28 59V51Q32 44 36 51V59M30 26H34V31H30M30 38H34V43H30" fill="#324554"/>`
const shell=`<path d="M31 57L5 34Q-1 22 10 21Q9 10 20 12Q26-1 36 8Q48 4 49 16Q63 15 59 30L41 55Z" fill="#ff9885" stroke="#a6483a" stroke-width="2.5"/>
<path d="M10 21L34 54L20 12M36 8L36 53L49 16M38 52L56 23" stroke="#ffedd0" stroke-width="3" fill="none"/>
<path d="M26 58L36 50L47 57Z" fill="#f27b63" stroke="#a6483a" stroke-width="2"/>`
const canyon=`<path d="M2 50L7 29L11 27L14 11L26 10L31 44L39 40L41 21L53 19L58 43L62 50Z" stroke="#8b4429" fill="#da6742" stroke-width="2.5"/>
<path d="M11 28H22L24 20M5 40H28M43 29H54" stroke="#ffc471" stroke-width="4" fill="none"/>
<ellipse cx="32" cy="48" rx="25" ry="7" stroke="#fffbde" fill="none" stroke-width="4"/>`
const spectrum=['#f76c60','#ffb53d','#ffe881','#61d3a0','#55b3f0','#9679da']
const rainbow=spectrum.map((c,i)=>`<path d="M${4+i*3.5} 45a${28-i*3.5} ${28-i*3.5} 0 0 1 ${56-i*7} 0" stroke="${c}" stroke-width="3.9" fill="none"/>`).join('')+
  '<path d="M2 51Q-1 41 7 42Q10 34 17 41Q26 39 24 51ZM40 51Q38 40 45 42Q51 33 57 41Q65 39 62 51Z" fill="#fffef5" stroke="#92c8dc" stroke-width="1.5"/>'
export const newMotifs=[deer,crystal,lighthouse,shell,canyon,rainbow]

const crab=`<g stroke="#b6382f" stroke-width="3" stroke-linecap="round" fill="none">
<path d="M20 35L7 42L4 51M19 40L12 49M45 35L57 42L60 51M46 40L52 49M14 34L6 25M50 34L58 25"/>
<path d="M10 28Q-4 29 3 11L9 18L16 13Q21 23 10 28M54 28Q68 29 61 11L55 18L48 13Q43 23 54 28" fill="#fa5534"/>
<ellipse cx="32" cy="35" rx="20" ry="12" fill="#fa6238"/>
<circle cx="23" cy="24" r="5" fill="white"/><circle cx="41" cy="24" r="5" fill="white"/>
<path d="M29 36Q32 40 36 36M24 24h.1M40 24h.1" stroke="#4a2534" stroke-width="2.5"/></g>`
const puff=`<path d="M0 0Q-9-32 27-29C30-73 97-82 110-31Q159-46 160 0Z" fill="#fff9e7"/>`
const gull=`<path d="M-50-18Q-28-27 0-7Q22-28 46-16L15 2L35 8Q5 14-22 6L-32 3L-22-1L-45-12Z" fill="#fffff6" stroke="#567497" stroke-width="2.5"/><path d="M-22-1L-38 4L-21 6" fill="#f69628"/>`
const many=(n:number,art:(i:number)=>string)=>Array.from({length:n},(_,i)=>art(i)).join('')
const at=(obj:string,x:number,y:number,s=1,r=0)=>`<g transform="translate(${x} ${y}) scale(${s}) rotate(${r})">${obj}</g>`
let serial=0
export function newPrint(i:number){
  const id='paper'+serial++
  const [sky,horizon]=[['#6daecf','#ffe9bc'],['#102650','#796bbb'],['#3da8cc','#ffe8ad'],['#66cde0','#fff4b5'],['#ea8560','#ffdda0'],['#599cdb','#fbdcc5']][i-6]
  let art=`<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".75" stop-color="${horizon}"/></linearGradient></defs>
    <rect width="480" height="320" fill="url(#${id})"/>`
  if(i!==7)art+=`<circle cx="350" cy="75" r="40" fill="#fff4bf"/>${at(puff,32,72,.52)}${at(puff,305,109,.82)}`
  if(i===6){
    art+=`<path d="M-10 215L40 115L100 151L215 54L390 214L490 155V320H-10" fill="#83adc3"/>
      <path d="M147 111L215 54L269 103L227 92L209 114L202 91Z" fill="#fff9ee"/>
      <path d="M0 203Q135 145 295 196L486 161V320H0" fill="#e2f3fa"/>
      <path d="M320 149H420V203H320Z" fill="#ae5037"/><path d="M303 155L370 110L435 155Z" fill="#62404a" stroke="#fff9ee" stroke-width="10"/><path d="M343 165H364V184H343ZM379 165H399V184H379Z" fill="#ffde68"/>`
    for(const [x,y,s] of [[48,285,1.32],[140,212,.74],[454,260,1.01],[280,208,.56]]){
      art+=at(many(3,k=>`<path d="M0 ${k*45-200}L-61 ${k*45-91}Q0 ${k*45-60} 61 ${k*45-91}Z" fill="#225e62"/><path d="M0 ${k*45-205}L-52 ${k*45-115}L-18 ${k*45-133}L0 ${k*45-111}L52 ${k*45-115}Z" fill="#fffdfa"/>`),x,y,s)
    }
    art+='<path d="M0 266Q146 238 480 262V320H0Z" fill="#fffdf3"/><ellipse cx="243" cy="280" rx="105" ry="15" fill="#c3e1f1"/><path d="M160 281V228H180L170 281M216 281V218H230L227 281M268 280V204H283L278 280" fill="#83442a"/><ellipse cx="219" cy="215" rx="73" ry="36" fill="#bb6433"/><path d="M234 211L248 159L291 155L292 218" fill="#bf6832"/>'
    art+=at(deer,210,63,1.97,-5)+many(8,j=>`<circle cx="${162+17*(j%4)}" cy="${207+12*(j>>2)+6*Math.cos(j)}" r="4" fill="#ffe3aa"/>`)
    art+=many(51,j=>`<circle cx="${j*83%480}" cy="${j*73%313}" r="${j%3+1}" fill="#fff"/>`)
  }
  if(i===7){
    art+=many(24,k=>`<path d="M-10 ${90-k*4}C100 ${189-k*6} 185 ${5+k*2} 290 ${90-k*3}S460 ${52-k*2} 510 60" stroke="${k<11?'#6affd2':'#65abed'}" fill="none" stroke-width="7" opacity="${.69-k*.026}"/>`)
    art+=many(64,j=>`<circle cx="${j*83%480}" cy="${j*43%170}" r="${j%3*.75+.6}" fill="#e4ffff"/>`)
    art+='<path d="M0 181L85 106L125 155L175 132L264 210L370 119L405 152L480 79V320H0" fill="#293b72"/><path d="M0 228L183 192L480 234V320H0" fill="#74b3d7"/><path d="M0 262Q271 206 480 287V320H0" fill="#c9f7ff"/>'
    for(const [x,y,s,r] of [[9,187,1.19,-12],[320,161,1.72,8],[135,73,3,0],[124,197,1.56,11],[250,231,1.23,-9]])art+=at(crystal,x,y,s,r)
  }
  if(i===8||i===9){
    art+='<path d="M0 153H480V320H0" fill="#249abe"/><path d="M0 192Q210 139 480 201V320H0" fill="#35bbbf"/>'
    art+=many(29,j=>`<path d="M${j*109%467} ${161+j*4}q11 6 24 0" fill="none" stroke="#d5fff9" stroke-width="3"/>`)
    if(i===8){
      art+='<path d="M0 224L137 208L220 225L311 321H0" fill="#795956"/><path d="M0 219L149 205L216 223L280 286L81 246L0 252" fill="#9cb252"/>'
      art+=at(lighthouse,22,13,3.65)+at(gull,350,173,1.89,-7)+at(gull,266,99,.87,17)+at(gull,416,47,.55,-11)
    }else{
      art+='<path d="M0 157L137 135L198 153L272 139L480 107V154H0" fill="#448884"/><path d="M0 175Q114 231 480 185V320H0" fill="#ffdc92" stroke="#fff8cc" stroke-width="11"/>'
      art+=at(shell,14,145,2.3,-9)+at(shell,369,217,1.5,13)+at(crab,160,148,2.8)+at(crab,325,167,1.3)+at(shell,101,262,1.02,7)
    }
  }
  if(i===10){
    art+='<path d="M0 128L75 81L259 171L440 95L480 132V320H0" fill="#db7451"/><path d="M0 217L205 172L480 205V320H0" fill="#ffa868"/><path d="M185 321Q397 255 195 234Q106 207 309 197Q180 217 278 231Q466 250 290 320" fill="#74b2b4"/>'
    art+=at('<path d="M0 241L18 35L63 4L107 38L127 129L148 174L156 241" fill="#943e3b"/><path d="M14 83L103 54M24 160L136 141M5 189L90 172" stroke="#c4593c" stroke-width="14"/>',-17,37,1.27)
    art+=at(canyon,317,72,3.4)+many(3,j=>`<ellipse cx="${220+j*28}" cy="${163-j*53}" rx="${45+j*15}" ry="${12+j*2}" stroke="#fff4d8" fill="none" stroke-width="${10-j}" transform="rotate(-8)" opacity="${1-j*.16}"/>`)
    art+='<path d="M0 320V273L160 242L189 320M480 320V258L419 272L379 320" fill="#743539"/>'
  }
  if(i===11){
    art+=at(rainbow,8,-27,7.3)+many(7,k=>at(puff,k*87-68,248+37*Math.sin(k*4),1.13))
    art+='<path d="M99 241L206 209L307 215L362 254L318 320H161Z" fill="#ab6d56"/><ellipse cx="233" cy="240" rx="130" ry="31" fill="#a5be68"/><ellipse cx="233" cy="239" rx="88" ry="20" fill="none" stroke="#fff3cc" stroke-width="10"/>'
    art+=at(puff,-46,326,1.5)+at(puff,302,327,1.6)
  }
  return art
}
