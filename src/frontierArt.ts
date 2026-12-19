// Each little paper cut is also used on the compass and the destination prompt.
const shapes=[
  '<path fill="#b86836" d="M4 54V22L13 7L21 12L15 22L22 31Q28 11 35 29Q47 8 51 34L60 39L51 40L52 57H45L42 43H25L21 57H15L16 39L10 35V54Z"/>',
  '<path fill="#ffc351" d="M2 49Q24 38 40 9Q41 33 62 47Q39 59 2 49Z"/><path fill="#d06724" d="M40 9Q18 48 55 50L62 47Q44 31 40 9"/>',
  '<g fill="#ac5d32"><circle cx="10" cy="31" r="9"/><circle cx="54" cy="31" r="9"/><circle cx="32" cy="30" r="24"/><path fill="#ffe6aa" d="M32 26Q9 7 14 40Q32 62 50 40Q55 7 32 26Z"/><path d="M20 32q4 4 8 0m8 0q4 4 8 0M27 40q5 6 10 0" fill="none"/></g>',
  '<path fill="#704457" d="M4 56L25 23H40L60 56Z"/><path fill="#ff692d" d="M25 23L18 37L30 32L38 45L36 32L48 37L40 23Z"/><path fill="#ffdb55" d="M32 2L36 9L44 12L36 15L32 21L28 15L20 12L28 9Z"/>',
  '<path fill="#36bdd4" d="M7 9H45L52 51H14Z"/><path stroke="#efffff" stroke-width="5" d="M18 10L24 49M33 10L39 49"/><ellipse fill="#a5ef78" cx="35" cy="50" rx="26" ry="9"/>',
  '<path fill="#a2d554" d="M9 31Q-1 1 24 14Q32-7 40 14Q63-1 55 31Q66 64 40 50L32 60L24 50Q-1 64 9 31Z"/><ellipse fill="#298465" cx="32" cy="33" rx="19" ry="22"/><path fill="#b2dd5d" d="M20 30L32 19L44 30L38 43H26Z"/>',
  '<path fill="#99e5ff" d="M1 54L12 16L34 4L56 20L62 54Z"/><path fill="#316baf" d="M14 54L23 29L38 20L50 54Z"/><circle fill="white" cx="31" cy="40" r="5"/>',
  '<path fill="#4298c1" d="M3 31Q14 11 36 26Q44 37 50 35L47 21L54 27L62 22Q61 56 26 55Q1 53 3 31Z"/><circle cx="15" cy="33" r="2"/><path fill="none" stroke="#49c4eb" stroke-width="4" d="M23 19Q19 1 11 9M24 19Q29 2 35 9"/>'
]
export const emblems=shapes.map(s=>'<g stroke="#573933" stroke-width="2.2" stroke-linejoin="round">'+s+'</g>')
export function printFrontier(id:number){
  const k=id-12,zone=Math.floor(k/2)
  const sky=['#ffbc66','#e77756','#65cfc9','#9bd9f2'][zone]
  const land=['#ffe59b','#614452','#25865b','#e9fbff'][zone]
  const sea=['#29bdb8','#ec9d48','#27afbd','#488dc0'][zone]
  const water=k!==1&&k!==6
  const rays=Array.from({length:23},(_,i)=>`<circle cx="${(i*117)%480}" cy="${32+i*37%183}" r="${2+i%4}" fill="#fffab2"/>`).join('')
  return `<rect width="480" height="320" fill="${sky}"/><circle cx="372" cy="82" r="48" fill="#fff5c4"/>
  <path d="M0 180L122 46L278 193L395 103L480 162V320H0Z" fill="${land}" opacity=".64"/>
  <path d="M0 146Q130 222 300 165T480 132V320H0Z" fill="${land}"/>${rays}
  <ellipse cx="210" cy="268" rx="292" ry="51" fill="${water?sea:sky}"/>
  <path d="M0 279Q80 245 161 279T321 279T481 279" fill="none" stroke="#fff7c5" stroke-width="6"/>
  <g transform="translate(130 54) scale(3.4)">${emblems[k]}</g>`
}
