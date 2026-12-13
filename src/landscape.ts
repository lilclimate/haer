import * as T from 'three'
import { Model,V,spin,random,nut,round,avoidBlocking } from './scenery'

const {abs,cos,max,PI,sin}=Math
type Height=(x:number,z:number)=>number
type Sign={x:number,z:number,angle:number,colour:number}
const crags=[0x964f43,0xb76649,0xd77f56,0xe79766,0xf3b882]
const ice=[0x7093c0,0x7ab4d3,0xb1e6f6,0xdaf7ff,0xf3fdff]
const basalt=[0x5b6278,0x626f85,0x758993,0x9ba8a7]
const pillar=new T.CylinderGeometry(.86,1,1,8)
const spike=new T.ConeGeometry(1,1,6)

// One mesh per part that can hide the castle. Keep the stone feet of the
// arches opaque while the span overhead fades from the line of sight.
function glacier(scene:T.Scene,height:Height) {
  const rng=random(3109)
  const roof=new Model(),banks=new Model()
  for(const side of [-1,1]){
    for(let i=0;i<22;i++){
      const x=-40+side*(9.3+2*rng()),z=-189-i*1.8
      const y=height(-40+side*7,z),w=1.1+rng()*1.9,h=1.3+rng()*2.4
      banks.add(pillar,ice[i%3],V(x,y-1.8,z),V(w,h+2,w),spin(.14*rng(),i,side*.2))
      banks.ball(ice[4],V(x,y+h*.42-.8,z),w,.53,w,spin(),round)
    }
    for(let i=0;i<6;i++){
      const x=-40+side*(10.7+.6*sin(i)),z=-220+1.36*i
      banks.add(pillar,ice[i%3],V(x,19,z),V(1.98,16,1.9),spin(0,.17*i,-side*.06))
    }
    for(let j=0;j<3;j++){
      const x=-40+side*(5.1+j*.6),z=-186-j*1.3
      banks.add(spike,ice[j+1],V(x,height(x,z)+.8,z),V(.55,1.81+j*.61,.55),spin(0,1,side*.2))
    }
  }
  for(let i=-6;i<=6;i++){
    const x=-40+1.76*i,y=27.7-.013*i*i+.16*rng(),z=-215+.5*sin(i)
    roof.ball(ice[1],V(x,y,z),2.45,1.5,5.8,spin(0,.04*i),nut)
    roof.ball(ice[2],V(x,y+.44,z),2.61,1.15,6.03,spin(),round)
    roof.ball(ice[4],V(x,y+1,z),2.44,1.04,5.8,spin(),round)
    for(let j=0;j<4;j++){
      const h=.44+rng()*1.74
      roof.add(spike,ice[(i+6+j)%3+2],V(x+(j-2)*.45,y-.13-h*.43,z+4.87),V(.19+.29*rng(),h,.35),spin(0,i,PI))
    }
  }
  const edge=banks.build(scene),eaves=roof.build(scene)
  return (x:number,z:number,altitude:number,dt:number)=>{
    edge.visible=eaves.visible=abs(x+40)<109&&abs(z+211)<125
    if(!edge.visible)return
    const below=altitude<25
    avoidBlocking(eaves,below&&abs(x+40)<15&&z<-207&&z>-241,dt)
    avoidBlocking(edge,below&&abs(x+40)<17&&z<-229&&z>-246,dt)
  }
}

function channel(scene:T.Scene,reefs:number[][],buoys:number[][]){
  const rng=random(561)
  const stone=new Model(),crest=new Model()
  for(const [x,z,r] of reefs){
    const h=abs(z-151)<1?7.7:r*(.6+.62*rng())
    for(let i=0;i<4;i++){
      const p=V(x+.41*sin(i),h*(.24*i+.055)-.26,z)
      const w=r*(1-.11*i)
      stone.add(pillar,basalt[i],p,V(w,h*.4,w*.92),spin(.1,rng(),.08))
    }
    for(let i=0;i<17;i++){
      const a=i*PI*2/17
      stone.ball(0xc2fffc,V(x+r*.97*cos(a),.038,z+r*.93*sin(a)),.23+.31*rng(),.065,.2+.36*rng(),spin(),nut)
    }
    for(let i=0;i<5;i++){
      stone.ball(i%2?0x87ae51:0x548745,V(x+.68*cos(i),h*.93-.27,z+.81*sin(i)),.91,.53,.92,spin(),round)
    }
  }
  for(let i=-8;i<=8;i++){
    const x=284+i*1.16,y=10.4-.044*i*i,z=151+.56*sin(i*.76)
    crest.ball(basalt[(i+9)%3],V(x,y,z),2.24,1.91,2.12,spin(.1,.1,i*.09),nut)
    crest.ball(basalt[3],V(x,y+1,z),1.92,1.16,2.03,spin(0,i*.34),nut)
    crest.ball(i%2?0x7fa745:0xaac858,V(x,y+1.99,z),1.33,.5,1.44,spin(),round)
  }
  const base=stone.build(scene),arch=crest.build(scene)
  const floats=buoys.map(([x,z])=>{
    const m=new Model()
    m.ball(0xe4532a,V(0,.18,0),.38,.41,.38,spin(),round)
    m.link(0xfff3d8,V(0,.13,0),V(0,.29,0),.39)
    m.link(0x7f4325,V(0,.5,0),V(0,1.45,0),.043)
    m.add(spike,0xffb827,V(.31,1.19,0),V(.23,.7,.068),spin(0,0,-PI/2))
    const float=m.build(scene)
    float.position.set(x,0,z)
    return float
  })
  return (x:number,z:number,altitude:number,dt:number,t:number)=>{
    base.visible=arch.visible=abs(x-284)<110&&abs(z-145)<119
    if(!base.visible)return
    const close=abs(x-284)<23&&altitude<9
    avoidBlocking(arch,close&&z>129&&z<154,dt)
    avoidBlocking(base,close&&abs(x-284)>5&&z>101&&z<152,dt)
    for(const [i,b] of floats.entries()){
      b.position.y=.061*sin(1.8*t+i)
      b.rotation.z=.095*sin(1.55*t+i)
    }
  }
}

function canyon(scene:T.Scene,height:Height,picks:T.Object3D[]){
  const rng=random(2383)
  const bridge=new Model(),cliff=new Model(),landing=new Model()
  for(let k=0;k<22;k++){
    const angle=PI*(k+.5)/22,x=-306+11.6*cos(angle)
    const bottom=-1+5.2*sin(angle),h=5.88-bottom
    bridge.add(pillar,crags[k%2+1],V(x,5.72-h*.55,6),V(1,h*1.18,4.26),spin(0,.06*cos(k)))
    bridge.ball(crags[k%3+2],V(x,bottom+.12,6),1.31,.62,4.51,spin(0,0,.18*cos(angle)),nut)
  }
  bridge.box(0xd8905d,V(-306,5.68,6),24,.58,8)
  bridge.box(0xf6cf8a,V(-306,5.968,6),24,.063,3.34)
  for(let side of [-1,1]) for(let i=0;i<26;i++){
    const x=-318+.965*i,z=6+side*(3.51+.42*rng())
    bridge.ball(crags[i%3+2],V(x,5.84,z),.89,.19+.36*rng(),.83,spin(),nut)
  }
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const x=-340+side*(9.8+1.32*rng()),z=-25+(i-3.5)*1.97
      const u=1.8+rng()*1.17
      cliff.add(pillar,crags[1+i%3],V(x,8,z),V(u,22,u),spin(0,.21*i,side*.06))
      cliff.ball(crags[3],V(x,19.33,z),u*1.15,1.13,u,spin(),nut)
    }
  }
  for(let i=0;i<38;i++){
    const a=PI*i/19,r=12+.41*sin(i)
    for(let j=0;j<3;j++){
      const w=1.34+rng()*.66
      cliff.add(pillar,crags[1+j],V(-340+r*cos(a),9+4.15*j,-25+r*sin(a)),V(w,5.42,w),spin(0,a*.19))
    }
    cliff.ball(0xffdeb0,V(-340+11.6*cos(a),20.21,-25+11.6*sin(a)),1.25,.76,1.25,spin(),round)
  }
  // Flush inlaid runway marks point at the white stone circle across the gap.
  for(let j=0;j<3;j++){
    for(const k of [-1,1]){
      const x=-323-.82*j+.54*k,z=6-1.43*j
      landing.box(0xfff6c0,V(x,height(x,z)+.046,z),1.4,.06,.31,spin(0,-k*.48))
    }
  }
  const span=bridge.build(scene),towers=cliff.build(scene)
  picks.push(span)
  landing.build(scene)
  return (x:number,z:number,altitude:number,dt:number)=>{
    towers.visible=span.visible=abs(x+323)<133&&abs(z+10)<125
    if(!span.visible)return
    avoidBlocking(span,altitude<5&&abs(x+306)<13&&z<4&&z>-14,dt)
    avoidBlocking(towers,altitude<16&&abs(x+340)<16&&z<-36&&z>-59,dt)
  }
}
function waymarks(scene:T.Scene,height:Height,signs:Sign[]) {
  for(const {x,z,angle,colour} of signs){
    const m=new Model()
    m.link(0x78402d,V(0,-.33,0),V(0,2.63,0),.108,.082)
    m.ball(0xffcf53,V(0,2.68,0),.167,.167,.167,spin(),round)
    m.box(0x6e3929,V(.22,1.97,0),1.78,.77,.18)
    m.box(colour,V(.22,1.97,0),1.63,.62,.21)
    m.box(0xfff2bb,V(.15,1.97,0),.94,.115,.24)
    for(const side of [-1,1]){
      m.box(0xfff2bb,V(.56,1.97+side*.107,0),.41,.125,.24,spin(0,0,-side*.62))
    }
    m.ball(0xb29978,V(0,-.054,0),.58,.35,.51,spin(),nut)
    const sign=m.build(scene)
    sign.position.set(x,height(x,z),z)
    sign.rotation.y=angle
  }
}
export function createLandscape(scene:T.Scene,height:Height,reefs:number[][],buoys:number[][],signs:Sign[],picks:T.Object3D[]){
  const snow=glacier(scene,height),sea=channel(scene,reefs,buoys),red=canyon(scene,height,picks)
  waymarks(scene,height,signs)
  return (x:number,z:number,y:number,dt:number,t:number)=>{
    snow(x,z,y,dt)
    red(x,z,y,dt)
    sea(x,z,y,dt,t)
  }
}
