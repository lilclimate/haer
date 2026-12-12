import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Coordinates are in metres. North is -Z. The road is a route through open
// country, not a boundary for the player or for the pathfinder.
type Point = [number, number]
export type Travel = 'walk'|'climb'|'swim'|'fly'
export const summit = {x:-40,z:7}
export const climbBases = [{x:-19,z:7},{x:-61,z:7}]
export const beaches = [
  {land:{x:10,z:24},water:{x:14,z:24}},
  {land:{x:115,z:11},water:{x:110,z:11}}
]
export const MAIN_ROAD: Point[] = [[-94,20],[-78,27],[-61,22],[-42,24],[-22,34],[0,32],[12,36],[29,45],[51,46],[73,46],[95,40],[112,35],[117,28],[116,20],[105,20]]
export const NORTH_ROAD: Point[] = [[116,20],[119,7],[118,-8],[112,-17],[105,-22],[105,-38],[96,-49],[82,-51],[63,-60],[47,-66],[22,-60],[2,-65],[-17,-61],[-39,-62],[-57,-56],[-70,-39],[-87,-27],[-92,-8],[-94,20]]
const roads: Point[][] = [
  MAIN_ROAD, NORTH_ROAD, [[0,32],[-3,26],[-5,21],[-7.5,21.66],[-11,21],[-12,16],[-20,3],[-20,-14],[-29,-36],[-39,-62]],
  [[0,32],[5,29],[10,24]], [[-5,21],[-7.5,21.66],[-21,21],[-42,24]],
  [[-20,-14],[-4,-25],[13,-31],[29,-38],[48,-40],[63,-60]],
  [[-87,-27],[-66,-16],[-46,-10],[-20,-14]]
]
const trails: Point[][] = [
  [[-21,21],[-20,13],[-19,7],[-20,3]],
  [[-61,22],[-62,15],[-61,7]],
  [[119,7],[117,11],[115,11]]
]
export const paths=[...roads,...trails]
export const pickSurfaces: T.Object3D[] = []
const {sin, cos, min, max, sqrt, abs, floor, exp, PI} = Math
const sq = (n:number) => n*n
const clamp = (v:number) => min(1,max(0,v))
function ease(v:number) {
  v = clamp(v)
  return v*v*(3-2*v)
}
function dice(seed:number) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296)
}
function margin(x:number,z:number) {
  return min(x+110,130-x,z+95,68-z)
}
// The long east and west faces meet the same level summit. The narrower
// north and south faces are cliffs, outside the two climbing trails.
function ridge(x:number,z:number) {
  const u=max(0,abs(x-summit.x)-6)/13
  const v=max(0,abs(z-summit.z)-4.5)/6.5
  return sqrt(u*u+v*v)
}
export function isMountain(x:number,z:number) {
  return abs(x-summit.x)<20 && abs(z-summit.z)<12 && ridge(x,z)<1.06
}
export function onSummit(x:number,z:number) {
  return abs(x-summit.x)<=4.8 && abs(z-summit.z)<=3.4
}
export function cliffView(x:number,z:number) {
  // Lift the camera before it crosses the ridge from the north.
  return ease((24-abs(x-summit.x))/12)*ease((z+29)/18)*ease((-z+.5)/5)
}
// The lake and the crescent bay overlap. The northern outlet continues under
// the wooden bridge. A positive distance means dry ground.
function shore(x:number,z:number,legacy=false) {
  if (x < -5 || z > 55 || z < -53) return 20
  const main = (sqrt(sq((x-62)/51.9)+sq((z-5)/35.5))-1)*39
  const bay = (sqrt(sq((x-33.7)/22.8)+sq((z-20.5)/18.7))-1)*21
  const side=abs(z+30-1.7*sin(.11*(x-105)))
  const outlet=legacy?(x>55?side-4.9:20):sqrt(sq(side)+sq(max(0,60-x,x-135)))-4.9
  return min(main,bay,outlet)
}
function landscape(x:number,z:number) {
  const d = shore(x,z)
  if (d<0) return max(-2.2, d*.29)
  const border = max(0,3-margin(x,z))
  const hills = .94+.52*sin(x*.11+z*.03)*cos(z*.12)+.39*sin(z*.065-x*.057)
    +.16*sin(z*.21+x*.14)+1.14*exp(-.011*(sq(x+7)+sq(z-17)))
  const y = .76*(1-exp(-d*.35))+ease(d/13)*hills + ease(d/8)*min(15-13.5*ease((z-52)/14),.085*border*border)*(.81+.21*sin(x*.37+z*.34))
  if(isMountain(x,z)){
    // Mostly even grade along each face, with soft shoulders at both ends.
    const t=clamp(1-ridge(x,z))
    return y+(12-y)*(.7*t+.3*ease(t))
  }
  // Flatten the ground beneath both ends of each deck.
  const ramp = max(ease((6-abs(z-20))/3)*ease((x-104)/4)*ease((120-x)/7),
    ease((7-abs(x-105))/4)*ease((15-abs(z+30))/7))
  return y+(min(.48,d*.22)-y)*ramp
}
function deck(x:number,z:number) {
  if (abs(x-105)<=2.85 && abs(z+30)<=8.4) return .63+.48*cos((z+30)*PI/16.8)
  if ((x>=102 && x<=108 && abs(z-20)<=3) || (x>=107 && x<=113 && abs(z-20)<=2.4)) return .55
  return -1
}
export function heightAt(x:number,z:number) {
  const h = deck(x,z)
  return h>=0 ? h : landscape(x,z)
}
export function isWater(x:number,z:number) {
  return shore(x,z)<0 && deck(x,z)<0
}
export function nearBank(x:number,z:number) {
  return shore(x,z)>-4.2
}
function dry(x:number,z:number) {
  if (!(margin(x,z)>=0)) return false
  if (isMountain(x,z)) return onSummit(x,z)
  if (abs(x-105)<=2.09 && abs(z+30)<8.35) return true
  if (x>=102.7 && x<113 && abs(z-20)<=(x<=107.3 ? 2.3 : 1.7)) return true
  return shore(x,z)>=.72
}
function roadDistance(x:number,z:number,network=paths) {
  let d2 = 1000
  for (const points of network) for(let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i]
    const dx=b[0]-a[0], dz=b[1]-a[1]
    const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))
    d2=min(d2, sq(x-a[0]-t*dx)+sq(z-a[1]-t*dz))
  }
  return sqrt(d2)
}
type Feature = {x:number,z:number,r:number,h:number,kind:number,angle:number}
const generated: Feature[] = []
const buckets = new Map<number,Feature[]>()
function cell(x:number,z:number) {return floor(x/8)+floor(z/8)*64}
function plant(x:number,z:number,r:number,h:number,kind:number,angle=0) {
  const feature={x,z,r,h,kind,angle}
  generated.push(feature)
  const key=cell(x,z)
  for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) {
    const k=key+a+64*b
    if (!buckets.has(k)) buckets.set(k,[])
    buckets.get(k)!.push(feature)
  }
}
export function canStand(x:number,z:number) {
  if (!dry(x,z)) return false
  const near=buckets.get(cell(x,z))
  if (near) for (let i=0;i<near.length;i++) {
    const p=near[i]
    if (sq(x-p.x)+sq(z-p.z)<sq(p.r+2.7)) return false
  }
  return true
}
// Leave space for both floats beside masonry, bridge legs and the bank.
function clearOfDecks(x:number,z:number,pad:number) {
  return !(abs(x-105)<2.85+pad && abs(z+30)<8.4+pad ||
           x>102-pad && x<113+pad && abs(z-20)<3+pad)
}
function openLake(x:number,z:number,pad:number) {
  // The stream beyond the bridge has no swimming connection to either beach.
  return margin(x,z)>=0 && !(x>105 && z<-20) && shore(x,z)<=-pad && clearOfDecks(x,z,pad+.25)
}
export function canTravel(travel:Travel,x:number,z:number) {
  switch(travel){
    case 'walk': return canStand(x,z)
    case 'climb': return abs(x-summit.x)<=23.5 && abs(z-summit.z)<=3.4
    case 'swim': return openLake(x,z,2.05)
    case 'fly': return margin(x,z)>=0
  }
}
export function shoreTransfer(travel:Travel,x:number,z:number) {
  if((travel!=='walk'&&travel!=='swim')||!canTravel(travel,x,z))return null
  for(const {land,water} of beaches){
    const from=travel==='walk'?land:water
    if(sq(x-from.x)+sq(z-from.z)<=25)return travel==='walk'?water:land
  }
  return null
}
// Kind -1 is a landmark assembled by the scenery module. Keep its trunk
// pickable without treating the sail tips or the canopy as obstacles.
function layout() {
  const rand=dice(691)
  plant(-7,17,1.5,5,-1)
  plant(-40,-67,2,8,-1)
  plant(-12.7,26.1,.49,5.9,0)
  plant(-15.8,24.5,.4,4.2,1)
  plant(-10.6,27.4,.96,.98,5)
  plant(2.5,14.1,.42,4.2,1)
  plant(4.4,14.8,.33,3.2,0)
  plant(6.8,16.2,.8,.73,5)
  plant(14.6,32.2,.72,.62,5)
  plant(-8.8,38.6,.48,6,0)
  plant(10.4,39.3,.41,4.5,1)
  for(let i=0;i<2850;i++){
    const x=-114+248*rand(), z=-99+171*rand()
    if (shore(x,z,true)<2 || roadDistance(x,z,roads)<4.85) continue
    if (x>-17 && x<18 && z>8 && z<42) continue
    if (sq(x+94)+sq(z-20)<95 || sq(x+40)+sq(z+65)<62 || sq(x-63)+sq(z+60)<47) continue
    if (min(abs(x-105)+abs(z+30),abs(x-108)+abs(z-20))<15) continue
    const forest=z<-35 || (z<-8 && x<5)
    const edge=margin(x,z)<2
    if (!forest && !edge && rand()>.22) continue
    if (buckets.get(cell(x,z))?.some(p=>sq(p.x-x)+sq(p.z-z)<sq(p.r+3.7))) continue
    const stone=rand()<(forest?.09:.25)
    const h=stone ? .6+1.5*rand() : (3.8+rand()*3.5)*(forest?1.24:1)
    const kind=stone ? 5 : forest ? (rand()>.36 ? 3 : 2) : rand()<.19 ? 4 : floor(rand()*2)
    plant(x,z,stone?h*.94:h*.077,h,kind,rand()*PI*2)
  }
}
layout()

// Keep the v1.0 placement sequence. Carve out only the new trails and beaches
// afterwards so existing saves elsewhere never gain a tree under their feet.
const cleared=new Set(generated.filter(p=>
  abs(p.x-summit.x)<27 && abs(p.z-summit.z)<13 ||
  beaches.some(b=>sq(b.land.x-p.x)+sq(b.land.z-p.z)<49) ||
  roadDistance(p.x,p.z,trails)<4.85
))
const features=generated.filter(p=>!cleared.has(p))
for(const [key,nearby] of buckets)buckets.set(key,nearby.filter(p=>!cleared.has(p)))

// Take-off and landing need a wider footprint than walking. The tall
// landmarks have spinning sails or spreading branches beyond their trunks.
function radius(p:Feature) {
  if(p.kind===-1)return p.h===8?6:2.3
  return p.kind===5?p.r:.44*p.h
}
export function landingAt(x:number,z:number):'walk'|'swim'|null {
  if(margin(x,z)<2.7 || !clearOfDecks(x,z,3.4))return null
  const d=shore(x,z)
  if(d<0)return openLake(x,z,3.2)?'swim':null
  if(d<2.2 || !canStand(x,z))return null
  if(!onSummit(x,z) && ridge(x,z)<1.4)return null
  const near=buckets.get(cell(x,z))
  if(near?.some(p=>sq(x-p.x)+sq(z-p.z)<sq(radius(p)+2)))return null
  return 'walk'
}
// A smooth envelope around each obstacle starts the ascent well before
// reaching its crown. It also works in reverse and while changing direction.
const obstacles=features.map(p=>({
  x:p.x,z:p.z,r:radius(p)+2,
  top:landscape(p.x,p.z)+(p.kind===-1?p.h+3:p.h*1.06)+3.8
}))
export function flightHeight(x:number,z:number){
  const dx=max(0,abs(x-summit.x)-8),dz=max(0,abs(z-summit.z)-6.5)
  let y=8+8.5*ease(1-sqrt(dx*dx+dz*dz)/22)
  for(const p of obstacles){
    if(p.top<=y)continue
    const d2=sq(p.x-x)+sq(p.z-z)
    if(d2<sq(p.r+15))y=max(y,8+(p.top-8)*ease(1-(sqrt(d2)-p.r)/15))
  }
  return y
}

const x0=-142, z0=-128, width=312, depth=232
function meadowTexture() {
  const rand=dice(535)
  const canvas=document.createElement('canvas')
  const scale=10
  canvas.width=width*scale
  canvas.height=depth*scale
  const g=canvas.getContext('2d')!
  g.scale(scale,scale)
  g.translate(-x0,-z0)
  const base=g.createLinearGradient(0,-82,0,46)
  base.addColorStop(0,'#458372')
  base.addColorStop(.33,'#669d65')
  base.addColorStop(.62,'#94cd66')
  base.addColorStop(1,'#a9db6a')
  g.fillStyle=base
  g.fillRect(x0,z0,width,depth)
  function daub(x:number,z:number,rx:number,rz:number,colour:string,angle=0) {
    g.fillStyle=colour
    g.beginPath()
    g.ellipse(x,z,rx,rz,angle,0,2*PI)
    g.fill()
  }
  function wash(x:number,z:number,r:number,c:string) {
    const v=g.createRadialGradient(x,z,r*.2,x,z,r)
    v.addColorStop(0,c);v.addColorStop(1,'rgba(40,81,87,0)')
    g.fillStyle=v
    g.fillRect(x-r,z-r,2*r,2*r)
  }
  wash(63,-60,32,'#224c55')
  wash(-35,-71,23,'#93bd73')
  wash(-8,19,24,'#c8db64')
  const tints=['#40783822','#f6ec8124','#67875027','#ffeea631','#648b4922']
  for(let i=0;i<13200;i++){
    const size=rand()**2*4.7+.2
    daub(-121+rand()*264,-102+rand()*184,size,size*(.31+.53*rand()),tints[floor(rand()*tints.length)],rand()*1.4-.7)
  }
  function banks(extra:number,c:string) {
    daub(62,5,51.9+extra,35.5+extra,c)
    daub(33.7,20.5,22.8+extra,18.7+extra,c)
    g.beginPath()
    for(let i=60;i<=135;i++) g.lineTo(i,-30+1.7*sin(.11*(i-105)))
    g.lineCap='round'
    g.lineWidth=9.8+2*extra;g.strokeStyle=c;g.stroke()
  }
  banks(1.6,'#ebd99255')
  banks(.84,'#dfce87c2')
  banks(.43,'#ffdfaa')
  banks(.2,'#faefd1')
  for(const {land,water} of beaches){
    const x=(water.x+land.x)*.5,z=land.z
    daub(x,z,6.1,6.6,'#e7d082a6')
    daub(x,z,5.5,6,'#ffdfa2')
    daub(x,z,4,5.4,'#fff1c6')
    for(let i=0;i<180;i++){
      const a=rand()*2*PI,r=sqrt(rand())
      daub(x+5.5*cos(a)*r,z+6*sin(a)*r,.08+.2*rand(),.08,i%3?'#cc8e4730':'#fff8d0c2')
    }
  }
  g.lineCap='round'
  g.lineJoin='round'
  // Several translucent strokes soften the verge without hiding the
  // junctions. The road and the hills use the same mesh at every elevation.
  for (const [index,p] of paths.entries()) {
    const w=index<2 ? 2.85 : index<4 ? 2.55 : 1.85
    g.beginPath()
    g.moveTo(...p[0])
    for(let i=1;i<p.length-1;i++) {
      const prev=p[i-1],cur=p[i],next=p[i+1]
      g.lineTo(.87*cur[0]+.13*prev[0],.87*cur[1]+.13*prev[1])
      g.quadraticCurveTo(...cur,.87*cur[0]+.13*next[0],.87*cur[1]+.13*next[1])
    }
    g.lineTo(...p[p.length-1])
    for(const [size,c] of [[1.6,'#9b995334'],[1.2,'#bf9e5b83'],[1,'#deb577'],[.88,'#f2ce8e'],[.64,'#f5d59a']] as const) {
      g.lineWidth=w*size;g.strokeStyle=c;g.stroke()
    }
    for(let i=1;i<p.length;i++) {
      const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])
      for(let j=0;j<l*15;j++){
        const t=rand(), u=(rand()-.5)*w*1.36
        const x=a[0]+(b[0]-a[0])*t+(b[1]-a[1])/l*u
        const z=a[1]+(b[1]-a[1])*t-(b[0]-a[0])/l*u
        const s=rand()**2*.18+.035
        daub(x,z,s,s*.57,rand()>.38?'#fff2c586':'#ab6c3b52',rand()*PI)
      }
    }
  }
  // Painted wave motifs sit on dry sand, leaving the transfer path clear.
  for(const {land} of beaches)for(const side of [-1,1]){
    const x=land.x+(land.x<62?-1:1)*.58,z=land.z+side*3.62
    daub(x,z,1.67,1.16,'#cb995a')
    daub(x,z,1.64,1.04,'#fff4cf')
    for(let j=-1;j<=1;j++){
      g.strokeStyle='#39929a';g.lineWidth=.19
      g.beginPath()
      for(let k=0;k<=24;k++)g.lineTo(x+(k-12)*.093,z+j*.41+.13*sin(k*PI/6))
      g.stroke()
    }
  }
  // The two climbable sides are broken into rows of pale rock. The darker
  // cliff faces follow the exact rounded profile used by the height field.
  g.save()
  g.translate(summit.x,summit.z)
  for(const [r,c] of [[1.02,'#9f995f'],[.98,'#8d795e'],[.88,'#b8a17d'],
    [.73,'#94856c'],[.65,'#9d9075'],[.45,'#c5ae84'],[.32,'#a29070'],[.12,'#7f993c']] as const){
    const u=13*r,v=6.5*r
    g.fillStyle=c;g.beginPath()
    g.roundRect(-6-u,-4.5-v,12+2*u,9+2*v,{x:u,y:v});g.fill()
  }
  for(let i=0;i<1050;i++){
    const x=rand()*38-19,z=rand()*22-11,r=ridge(summit.x+x,summit.z+z)
    if(r>.98||r<.1)continue
    const w=.25+rand()*.85
    daub(x,z,w,.12+rand()*.23,i%3?'#ffe7af35':'#543e3339',.2*rand()-.1)
  }
  for(const side of [-1,1]){
    for(let i=0;i<10;i++){
      const x=side*(6.9+1.33*i)
      for(let j=-3;j<=3;j++){
        const z=j*1.22+rand()*.25-.13,w=.49+rand()*.13
        daub(x,z,.79,.75,'#896c53')
        daub(x-side*.06,z,.66,.68,'#a88464')
        daub(x-side*.15,z,w,.61,['#dfc295','#e6cb9f','#cfb28a'][(j+i+3)%3])
        daub(x-side*.48,z,.13,.44,'#f5deae')
        for(let chip=0;chip<6;chip++)daub(x+rand()*.63-.4,z+rand()*.84-.42,.07,.1,chip%3?'#8351394f':'#ffebbc82')
      }
    }
  }
  daub(0,0,6.3,5,'#93bb54')
  daub(0,0,5.4,4.45,'#b4d467')
  for(let i=0;i<130;i++){
    const a=rand()*2*PI,r=sqrt(rand())
    daub(cos(a)*5.7*r,sin(a)*4.5*r,.16+rand()*.38,.14,i%2?'#fff59242':'#68983539')
  }
  g.restore()
  // Contact shadows stay visible on machines without shadow maps.
  for (const f of features) {
    wash(f.x+.32,f.z+.1,f.kind===5?f.r*1.7:f.h*.55,'#233e3c67')
    wash(f.x,f.z,f.r*1.9,'#25392ca1')
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function terrain(scene:T.Scene) {
  const mat=new T.MeshLambertMaterial({map:meadowTexture(),vertexColors:true})
  for(let x=x0;x<x0+width;x+=24) for(let z=z0;z<z0+depth;z+=24){
    const n=32
    const g=new T.PlaneGeometry(24,24,n,n)
    g.rotateX(-PI/2)
    const pos=g.getAttribute('position'),uv=g.getAttribute('uv')
    const colors=[]
    for(let k=0;k<pos.count;k++) {
      const a=x+12+pos.getX(k), b=z+12+pos.getZ(k)
      const y=landscape(a,b)
      pos.setXYZ(k,a,y,b)
      uv.setXY(k,(a-x0)/width,1-(b-z0)/depth)
      const light=.98+.046*sin(.67*a-.3*b)+.046*cos(.19*a+.21*b)
      const ridge=ease((1-margin(a,b))/10)
      colors.push(light*(1-.2*ridge),light*(1-.29*ridge),light*(1+.35*ridge))
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.computeVertexNormals()
    const land=new T.Mesh(g,mat)
    land.receiveShadow=true
    scene.add(land);pickSurfaces.push(land)
  }
}
function water(scene:T.Scene) {
  const clock={value:0}
  const geo=new T.PlaneGeometry(156,98,78,49)
  geo.rotateX(-PI/2).translate(88,0,4)

  const mat=new T.ShaderMaterial({
    fog:true, uniforms:{ ...T.UniformsUtils.clone(T.UniformsLib.fog), clock },
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec2 vLake;
      void main(){
        vLake = position.xz;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform float clock;
      #include <fog_pars_fragment>
      varying vec2 vLake;
      void main(){
        vec2 p=vLake.xy;
        float t=clock*.57;
        float ripples=sin(p.x*1.75+p.y*7.1+t*1.45+sin(p.x*2.5-t))+
          sin(p.x*.93-p.y*8.6+t*.9)+cos(p.x*1.6+p.y*1.8+t);
        float swell=.12*sin(p.x*.64+t)*sin(p.y*1.2-t);
        float broad=(1.-length((p-vec2(62.,5.))/vec2(51.9,35.5)))*39.;
        float bay=(1.-length((p-vec2(33.7,20.5))/vec2(22.8,18.7)))*21.;
        float stream=4.9-length(vec2(p.y+30.-1.7*sin(.11*(p.x-105.)),p.x-clamp(p.x,60.,135.)));
        float d=max(.0,max(broad,max(bay,stream))+swell+.046*ripples);
        vec3 c=mix(vec3(.29,.78,.66),vec3(.048,.49,.64),smoothstep(.0,4.6,d));
        c=mix(c,vec3(.065,.285,.55),smoothstep(4.,19.,d));
        c+=.019*ripples+vec3(.024,.04,.032)*sin(.28*p.x+.42*p.y+t);
        float edge=1.-smoothstep(.10,.19,d);
        float foam=(1.-smoothstep(.025,.071,abs(fract(d*.87-.27*clock)-.6)))*(1.-smoothstep(.2,1.9,d));
        float beach=1.-smoothstep(3.2,6.,min(distance(p,vec2(12.,24.)),distance(p,vec2(112.5,11.))));
        c=mix(c,vec3(.32,.91,.76),beach*.68);
        foam+=beach*(1.-smoothstep(.04,.15,abs(fract(d*.62+.16*clock)-.6)))*.9;
        float sun=smoothstep(2.34,2.67,ripples);
        c=mix(c,vec3(.89,1.,.96),.72*edge+.42*foam+.88*sun);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  const lake=new T.Mesh(geo,mat)
  scene.add(lake);pickSurfaces.push(lake)
  return (t:number)=>clock.value=t
}

const pebble=new T.IcosahedronGeometry(1)
const leaf=new T.IcosahedronGeometry(1,1)
const timber=new T.CylinderGeometry(.72,1,1,8)
const cube=new T.BoxGeometry()
const pine=new T.CylinderGeometry(.08,1,1,9)
const twig=new T.CylinderGeometry(.58,1,1,5)
const head=new T.OctahedronGeometry(1)
const wood=new T.MeshLambertMaterial({vertexColors:true})
class Shape {
  parts:T.BufferGeometry[]=[]
  add(g:T.BufferGeometry,colour:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0) {
    const geom=g.index ? g.toNonIndexed() : g.clone()
    geom.deleteAttribute('uv')
    geom.scale(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z)
    const c=new T.Color(colour)
    const colours=new Float32Array(3*geom.getAttribute('position').count)
    for(let i=0;i<colours.length;i+=3) c.toArray(colours,i)
    geom.setAttribute('color',new T.BufferAttribute(colours,3))
    this.parts.push(geom)
  }
  finish() {
    const g=mergeGeometries(this.parts)
    this.parts.length=0
    return g
  }
}
function mountain(scene:T.Scene) {
  const s=new Shape(),rand=dice(710)
  for(const side of [-1,1]){
    // Broken ledges on each non-climbable face and a mossy lip at the top.
    for(let row=0;row<3;row++){
      for(let j=-8;j<=8;j++){
        const x=summit.x+j*1.88+.46*rand(),z=summit.z+side*(5.43+row*1.79+rand()*.98)
        if(ridge(x,z)>.89)continue
        const y=landscape(x,z)-.41,r=1.09+.87*rand(),h=1.06+.74*rand()
        s.add(pebble,[0xb5a385,0xc1ae91,0x97816b,0xcfb89e][floor(rand()*4)],x,y,z,r,h,1.18,.1,.37*rand())
        if(row===0||rand()<.29)s.add(leaf,rand()<.5?0x96b849:0x82a043,x,y+h*.74,z,r*.78,.26,.83)
      }
    }
    // Paired pennants frame the summit from either side of the pass.
    const x=summit.x+5.9*side,z=summit.z-4.56,y=landscape(x,z)
    s.add(timber,0x85452e,x,y+.98,z,.07,2.41,.07)
    s.add(leaf,0xffcc5d,x,y+2.2,z,.14,.14,.14)
    s.add(pine,0xd44932,x+side*.64,y+1.74,z,.44,1.29,.14,0,0,-side*PI/2)
    s.add(cube,0xffcf66,x+side*.2,y+1.74,z,.11,.73,.29)
  }
  const rocks=new T.Mesh(s.finish(),wood)
  rocks.castShadow=rocks.receiveShadow=true
  rocks.userData.blocked=true
  scene.add(rocks);pickSurfaces.push(rocks)
}
function crossings(scene:T.Scene) {
  const s=new Shape()
  const build=()=>{
    const mesh=new T.Mesh(s.finish(),wood)
    mesh.receiveShadow=mesh.castShadow=true
    scene.add(mesh);pickSurfaces.push(mesh)
  }
  // A low, unrailed edge lets the balcony pass over the water.
  s.add(cube,0xaf977b,105,.1,20,5.95,.69,5.95)
  s.add(cube,0xd3b996,110.4,.1,20,5.2,.69,4.73)
  for(let i=0;i<11;i++) for(let j=0;j<5;j++){
    const shoreEnd=i>=6
    const d=shoreEnd?.96:1.2
    s.add(cube,[0xfff7e7,0xffedca,0xfff5dc,0xf7e7d1][(i*3+j)%4],
      102.5+i,.47,20+(j-2)*d,.98,.16,d-.023)
  }
  for(const side of [-1,1]){
    s.add(cube,0xf0ce86,105,.52,20+side*2.92,6,.15,.15)
    for(const x of [102.25,107.75]) {
      s.add(timber,0xb17e57,x,.15,20+side*2.92,.17,1.28,.17)
      s.add(timber,0x755046,x,.76,20+side*2.92,.2,.09,.2)
    }
  }
  build()
  const planks=[0xb86941,0xc57b49,0xd98f55,0xe5a461,0xc98452]
  for(let i=0;i<28;i++){
    const z=-38.1+.6*i,y=deck(105,z)
    const tilt=.09*sin((z+30)*PI/16.8)
    s.add(cube,planks[(2*i+3)%5],105,y-.104,z,5.7,.21,.585,tilt)
    for(const side of [-1,1]){
      s.add(cube,0x714137,105+side*2.55,y-.22,z,.28,.41,.62,tilt)
      s.add(timber,0x674536,105+side*2.35,y,z,.049,.023,.049)
      if(i%5===1) {
        s.add(timber,0x845135,105+side*2.82,y-.68,z,.15,1.83,.15)
        s.add(timber,0xe8b95c,105+side*2.82,y+.16,z,.17,.1,.17)
      }
    }
  }
  build()
}
function featureModel(kind:number,variant:number) {
  const s=new Shape()
  const rand=dice(5353+kind*100+variant)
  if(kind===5) {
    s.add(leaf,[0xb8aba3,0x9b9988,0xc7be9f][variant],0,.23,0,.94,.76,.74,.1,.18,.12)
    s.add(pebble,0xc9c0a0,.45,.1,.39,.52,.43,.48)
    s.add(leaf,0x90ad52,-.12,.88,.01,.62,.165,.51,0,0,.12)
    return s.finish()
  }
  s.add(timber,0x704635,0,.22,0,.071,.49,.071)
  s.add(timber,0x935d3b,0,.03,0,.1,.15,.095)
  const colours=[
    [0x3c853c,0x6fab32,0x9bc840,0xb2d44e],
    [0x246d4c,0x3c9b4b,0x61b74d,0x85bf4f],
    [0x1c5344,0x337459,0x4e9b5c,0x70b361],
    [0x144748,0x1b6455,0x2c8465,0x4c9e6b],
    [0xab4c37,0xe67a3f,0xfaac45,0xffc64c]
  ][kind]
  if(kind===3) {
    for(let i=0;i<4;i++){
      const r=.26-i*.046+rand()*.028
      s.add(pine,colours[i],0,.39+i*.143,0,r,.42,r,.01,.14*i,.04*(rand()-.5))
      s.add(pine,colours[min(3,i+1)],0,.436+i*.143,0,r*.85,.36,r*.85,.01,.14*i+.1)
    }
  } else {
    for(const side of [-1,1]) s.add(twig,0x825037,.087*side,.38,0,.029,.29,.033,0,0,side*-.7)
    s.add(leaf,colours[0],0,.59,0,.33,.279,.32,0,0,.08)
    for(let i=0;i<6;i++){
      const a=i*PI/3, r=.161+rand()*.063
      s.add(leaf,colours[i%2+1],.21*cos(a),.61+.106*rand(),.187*sin(a),r,r*1.03,r,.04,a,.11)
    }
    s.add(leaf,colours[2],.012,.802,0,.25,.21,.236,.02,.15,.14)
    s.add(leaf,colours[3],-.079,.883,.035,.153,.122,.16)
    for(let i=0;i<11;i++){
      const a=2*PI*rand(), r=rand()*.046+.026
      s.add(pebble,colours[3],.26*cos(a),.77+rand()*.065,.24*sin(a),r,r*.66,r,.15,a,.1)
    }
  }
  return s.finish()
}
function woodland(scene:T.Scene) {
  const rand=dice(8724)
  const shapes=Array.from({length:6},(_,i)=>[0,1,2].map(v=>featureModel(i,v)))
  const trees:{mesh:T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>,h:number,fade:number}[]=[]
  // The ray test ignores foliage, so a click beneath a leaf can reach the
  // path. Trunks and boulders themselves are solid.
  const cylinder=new T.CylinderGeometry(.92,1,1,9)
  for(const f of features){
    const y=landscape(f.x,f.z)
    if (f.kind!==5) {
      const pick=new T.Mesh(cylinder,wood)
      const h=f.kind<0?f.h:f.h*.56
      pick.userData.blocked=true
      pick.scale.set(f.r,h,f.r);pick.position.set(f.x,y+h/2,f.z)
      pick.updateMatrixWorld(true);pickSurfaces.push(pick)
    }
    if(f.kind<0) continue
    const stone=f.kind===5
    const mesh=new T.Mesh(shapes[f.kind][floor(rand()*3)],wood)
    mesh.position.set(f.x,y-.025,f.z)
    mesh.scale.set(stone?f.r:f.h,f.h,stone?f.r:f.h)
    mesh.rotation.y=f.angle
    mesh.castShadow=mesh.receiveShadow=true
    if(stone){mesh.userData.blocked=true;pickSurfaces.push(mesh)}
    else trees.push({mesh,h:f.h,fade:1})
    scene.add(mesh)
  }
  return (x:number,z:number,camera:T.Camera,dt:number) => {
    const y=heightAt(x,z)
    const slope=(camera.position.y-y-1.8)/max(1,camera.position.z-z)
    // The summit panorama sees a wider swath of woodland. Keep the extra
    // trees within the fog line so white silhouettes never cut into the sky.
    const panorama=camera.position.z-z>38
    for(const tree of trees) {
      const {mesh,h}=tree, p=mesh.position
      const dz=p.z-z
      mesh.visible=panorama ? dz<66 && dz>-90 && abs(p.x-camera.position.x)<126 : dz<24 && dz>-70 && abs(p.x-x)<65
      if(!mesh.visible) continue
      const blocking=dz>0 && dz<17 && abs(p.x-x)<h*.355+1.3 && p.y+h-y>dz*slope-.25
      if (!blocking && tree.fade===1) continue
      if (mesh.material===wood) mesh.material=wood.clone()
      const mat=mesh.material
      tree.fade=T.MathUtils.damp(tree.fade,blocking?.024:1,12,dt || 1)
      if(tree.fade>.994 && !blocking) tree.fade=1
      mat.opacity=tree.fade
      mat.transparent=mat.opacity<1
      mat.depthWrite=!mat.transparent
    }
  }
}

// Small clumps are shared meshes. Batch them per patch of countryside so
// grass on the far side of the world costs no draw calls.
function sprig(flowers:boolean,forest=false) {
  const pos:number[]=[],rgb:number[]=[]
  const rand=dice(forest?217:flowers?446:137)
  const c=new T.Color()
  function tri(col:number,...values:number[]) {
    const n=pos.length
    pos.push(...values)
    c.setHex(col)
    for(let j=0;j<9;j+=3) c.toArray(rgb,n+j)
  }
  const palette=forest?[0x256548,0x408849,0x66a052]:[0x638f39,0x89b83a,0xc6d84d]
  for(let i=0;i<8;i++) {
    const a=PI*rand()*2, x=.2*cos(a),z=.2*sin(a)
    const h=.11+.19*rand(),w=.035
    tri(palette[i%3],x-w,-.045,z+w,x+w,-.045,z-w,x*1.5,h,z*1.5)
  }
  if(flowers) {
    for(let j=0;j<3;j++) {
      const x=(j-1)*.255,z=.22*sin(2*j),h=.28+rand()*.24
      tri(0x67933a,x-.019,-.04,z,x+.019,-.04,z,x,h,z)
      const color=forest ? [0x83dae6,0xd7d4fe,0xfab5cc][j] : [0xfff9db,0xffae38,0xffffea][j]
      for(let i=0;i<5;i++) {
        const a=PI*.4*i
        const u=.102*cos(a),v=.1*sin(a)
        tri(color,x,h,z,x+u-.4*v,h-v*.65,z+v*.78,x+u+.4*v,h-v*.65+.03,z+v*.78)
      }
      tri(0xff8a22,x-.045,h,z+.034,x+.045,h,z+.034,x,h+.056,z)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  return g
}
function detailing(scene:T.Scene) {
  const rand=dice(35871)
  const s=new Shape()
  for(let i=0;i<5;i++){
    const x=rand()-.5,z=rand()-.5,r=.28+rand()*.44
    s.add(pebble,[0x93b943,0x7fa537,0x5c9b3e,0xa6c54a][i%4],x,.1,z,r,r*.73,r)
    if(i%2===0) s.add(head,0xffdf6b,x,r*.71+.16,z,.078,.09,.08)
  }
  const bush=s.finish()
  for(let i=0;i<3;i++){
    const r=.14+.3*rand()
    s.add(pebble,[0xc3b292,0xd4c6a8,0x9da4a1,0x9b9083,0xedd4ae][i],rand()-.5,-.023,rand()-.5,r,r*.67,r)
  }
  const rocks=s.finish()
  for(let i=0;i<4;i++){
    const x=rand()*.65-.32,z=rand()*.44-.22,h=.55+rand()*.52
    s.add(twig,0x7c9839,x,h*.45,z,.024,h,.024)
    s.add(twig,0x9cae43,x,.24,z,.048,.54,.033,0,0,x*1.7)
    if(i%2===0) s.add(timber,0x94653a,x,h*.94,z,.051,.24,.048)
  }
  const reeds=s.finish()
  for (let i=0;i<4;i++){
    const x=rand()*1.5-.75,z=rand()-.5
    const r=.18+.18*rand()
    s.add(timber,0x529854,x,.024,z,r,.025,r)
    if (i===0) {
      s.add(leaf,0xffe5d7,x,.081,z,.098,.08,.098)
      s.add(head,0xffbf54,x,.155,z,.045,.04,.046)
    }
  }
  const pads=s.finish()
  const m=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const breeze={value:new T.Vector3()}
  m.onBeforeCompile=shader=>{
    shader.uniforms.breeze=breeze
    shader.vertexShader='uniform vec3 breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 ground=instanceMatrix[3].xz;
      vec2 delta=ground-breeze.xz;
      float press=1.-smoothstep(.55,1.5,length(delta));
      float tip=max(0.,position.y);
      transformed.x += tip * .145 * sin(ground.x*.91+ground.y*.64-breeze.y*1.65);
      transformed.xz += delta * press * tip;
      transformed.y -= tip * .78 * press;
    `)
  }
  const models=[sprig(false),sprig(true),sprig(false,true),sprig(true,true),bush,rocks,reeds,pads]
  const groups=new Map<number,{kind:number,positions:T.Matrix4[]}>()
  const q=new T.Quaternion(),v=new T.Vector3(),up=new T.Vector3(0,1,0)
  function place(kind:number,x:number,z:number,size:number,y=landscape(x,z)){
    const key=floor(x/24)*1000+floor(z/24)*10+kind
    let group=groups.get(key)
    if (!group) groups.set(key,group={kind,positions:[]})
    q.setFromAxisAngle(up,rand()*2*PI)
    const transform=new T.Matrix4().makeRotationFromQuaternion(q)
    group.positions.push(transform.scale(v.setScalar(size)).setPosition(x,y,z))
  }
  for(let i=0;i<36700;i++){
    const local=i>=35200
    const x=local?rand()*38-19:-116+rand()*252
    const z=local?rand()*34+10:-99+rand()*170
    if (sq(x+94)+sq(z-20)<45 || (abs(x-105)<4 && abs(z+30)<10) ||
        isMountain(x,z) && !onSummit(x,z) ||
        beaches.some(b=>sq(b.land.x-x)+sq(b.land.z-z)<35) ||
        (x>99 && x<114 && abs(z-20)<5)) continue
    const d=shore(x,z)
    if (d<1.5) {
      if(sq(x-13)+sq(z-22.7)<23) continue
      if(d>-.2) {
        place(rand()>.6?6:5,x,z,.44+rand()*.96)
      } else if(d>-3.5 && rand()<.14) place(7,x,z,.6+rand()*.6,0)
      continue
    }
    const road=roadDistance(x,z)
    if(road<1.33) continue
    const forest=z<-34 || z<-12 && x<0
    const stripe=sin(x*.76+z*.26)+sin(z*.58-x*.18)
    if (rand()<.13 && road>2.25 && !local && !onSummit(x,z)) {
      place(rand()>.27?4:5,x,z,.52+rand()*.71)
    } else {
      const flower=rand()<(stripe>.68?.36:.046)
      const kind=(forest?2:0)+(flower?1:0)
      place(kind,x,z,.49+rand()*(flower?.78:.61))
      if(flower && stripe>1.28) {
        place(kind,x+.37,z-.34,.73+rand()*.51)
        place(kind,x-.28,z+.26,.64+rand()*.53)
      }
    }
  }
  for(const {x,z,r,kind} of features){
    if(kind<0) continue
    for(let j=0;j<3;j++) {
      const a=rand()*PI*2
      place(j===1?5:4,x+r*cos(a),z+r*sin(a),.7+rand()*.89)
    }
  }
  const patches:T.InstancedMesh[]=[]
  for(const {kind,positions} of groups.values()){
    const b=new T.InstancedMesh(models[kind],kind<4?m:wood,positions.length)
    positions.forEach((p,i)=>b.setMatrixAt(i,p))
    b.receiveShadow=true
    b.computeBoundingSphere()
    scene.add(b)
    patches.push(b)
  }
  return (x:number,z:number,time:number)=>{
    breeze.value.set(x,time,z)
    for(const b of patches){
      const center=b.boundingSphere!.center
      const d2=sq(x-center.x)+sq(z-center.z)
      // Seeded instance order keeps each thinned-out patch evenly scattered.
      b.visible=d2<40*40
      if(b.visible) b.count=Math.ceil(b.instanceMatrix.count * ease((40*40-d2)/1250))
    }
  }
}
export function createWorld(scene:T.Scene) {
  pickSurfaces.length=0
  terrain(scene)
  mountain(scene)
  const tickWater=water(scene)
  crossings(scene)
  const tickTrees=woodland(scene)
  const tickDetail=detailing(scene)
  return {
    update(time:number,dt:number,x:number,z:number,camera:T.Camera) {
      tickWater(time)
      tickDetail(x,z,time)
      tickTrees(x,z,camera,dt)
    }
  }
}
