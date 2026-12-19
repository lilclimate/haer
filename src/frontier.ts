import * as T from 'three'
import {Model,V,spin,nut,round,type Site} from './scenery'
import {heightAt} from './world'
import {spots,smooth} from './places'

function palm(m:Model,x:number,z:number){
  m.link(0x995633,V(x,-2,z),V(x,8,z),.48,.21)
  for(let i=0;i<9;i++){
    const a=i*2*Math.PI/9
    m.ball(i%2?0x388244:0x94c643,V(x+1.8*Math.sin(a),8,z+1.8*Math.cos(a)),.85,.25,2.55,spin(.34,a),nut)
  }
  m.ball(0xbd7026,V(x,7.5,z+.44),.54)
}

function animal(k:number){
  const m=new Model()
  const body=[0xcb8237,0,0x86472c,0,0x99d74b,0x4ca867,0,0x5483ab][k]
  const whale=k===7,turtle=k===5,camel=k===0
  m.ball(body,V(),whale?2.6:1.25,whale?1.3:.72,1)
  if(camel){
    for(const x of [-.7,.7]){
      m.ball(body,V(x,.52,0),.52,.7,.65)
      for(const z of [-.41,.41])m.link(body,V(x,0,z),V(x,-1.91,z),.15)
    }
    m.link(body,V(1,0,0),V(1.5,1.6,0),.33)
  }
  if(turtle||whale)for(const side of [-1,1]){
    m.ball(body,V(.25,0,side),.74,.16,.78,spin(0,side*.68))
    if(whale)m.ball(body,V(-2.6,.91,.5*side),.97,.19,.54,spin(0,side*.54))
  }
  if(turtle)m.ball(0x376441,V(0,.4,0),1.23,.67,1,spin(),round)
  const x=camel?1.55:turtle?1.35:whale?1.67:0,y=camel?1.6:whale?.17:.6
  m.ball(body,V(x,y,0),.84,.78,.79)
  if(k===2){
    for(const side of [-1,1])m.ball(body,V(x+.81*side,y,0),.38)
    m.ball(0xffc689,V(x,y,.36),.73,.61,.64)
  }
  for(const side of [-1,1]){
    const a=x+.3*side
    m.ball(0xfffced,V(a,y+.19,.87),.18)
    m.ball(0x202138,V(a,y+.18,1.01),.108)
  }
  return m
}

function make(k:number):Site{
  return group=>{
    const {x,z}=spots[12+k],y=heightAt(x,z)
    group.position.set(x,y,z)
    const land=new Model()
    const water=k===2||k===5||k===7
    const level=water?-y:0
    if(k===0||k===5)for(const side of [-1,1])palm(land,side*6,-5)
    if(k===0)land.ball(0x2cbcca,V(0,.35,-10),6,.42,5)
    if(k===1||k===6){
      for(let i=0;i<=16;i++){
        const a=i*Math.PI/16
        land.ball(k===1?0xd47b38:0x72c8ee,V(9*Math.cos(a),9*Math.sin(a)-.6,-9),2.5,2.7,3,spin(a,a),nut)
      }
    }
    if(k===2||k===3){
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12
        land.ball(k===2?0xac7855:0x302b38,V(5*Math.cos(a),.17,4*Math.sin(a)-6),1,.52,.82,spin(a),nut)
      }
      land.ball(k===2?0x40dbc8:0xff6122,V(0,.23,-6),5,.34,4)
    }
    if(k===4){
      land.box(0x256a55,V(0,7,-14),24,18,5)
      for(let i=-5;i<=5;i++)land.box(i%2?0x82eae4:0xd1ffff,V(i,7,-11.25),1,17,.66)
      for(const a of [-1,1])palm(land,8*a,-9)
    }
    if(k===7)for(let i=-4;i<=4;i++)land.ball(0xc2efff,V(i*2,-1,-6),1.8,2.2,2,spin(i),nut)
    land.build(group)
    const spring=k===2?new T.Mesh(new T.CircleGeometry(15.9,48),new T.MeshBasicMaterial({color:0x47cdeb,transparent:true,opacity:.68})):null
    if(spring){spring.rotation.x=-Math.PI/2;spring.position.set(0,-y+.08,-20);group.add(spring)}
    const seal=new Model()
    if(k===7){
      seal.ball(0x657f9f,V(),1.6,.9,.85)
      seal.ball(0xb4c7d0,V(.96,.66,0),.85)
      for(const dx of [.65,1.27])seal.ball(0x191d29,V(dx,.87,.76),.105)
      seal.ball(0x272c41,V(.96,.55,.87),.14)
    }
    const pup=k===7?seal.build(group):null
    const actors=([0,2,4,5,7].includes(k)?Array.from({length:k===5||k===7?1:3},()=>animal(k).build(group)):[])
    const mist=new T.MeshBasicMaterial({color:k===3?0x655368:0xfaffff,transparent:true,opacity:.24,depthWrite:false})
    const steam=[0,2,3,4,7].includes(k)?Array.from({length:12},()=>{
      const p=new T.Mesh(round,mist);group.add(p);return p
    }):[]
    const glow=new T.MeshBasicMaterial({color:[0x91ffff,0xffed9a,0xffa32c,0xffcc39,0x96ff61,0xff7ea1,0xa7fcff,0xffffff][k]})
    const spark=Array.from({length:32},()=>{const m=new T.Mesh(nut,glow);group.add(m);return m})
    return ({t,elapsed,show})=>{
      const rise=smooth(elapsed/4)
      if(k===2)glow.color.setHSL(.54-.48*rise,.9,.65)
      if(spring)spring.material.color.setHSL(.55-.48*rise*show,.84,.57)
      if(pup){pup.scale.setScalar(show);pup.position.set(4,.57+.22*Math.sin(t*3),-5)}
      actors.forEach((a,i)=>{
        const u=t+i
        a.scale.setScalar(show*(k===4?.46:1))
        if(k===0)a.position.set(-15+rise*16-i*3.6,2+.14*Math.sin(u*5),-6-i)
        if(k===2||k===4)a.position.set((i-1)*3,.45+.36*Math.sin(u*3),k===2?-6:-9)
        if(k===5)a.position.set(5*Math.cos(t*.6),level+.4,-28+rise*4)
        if(k===7)a.position.set(7*Math.sin(t*.42),level+.6,-28)
        a.rotation.y=.2*Math.sin(u)
      })
      steam.forEach((m,i)=>{
        const f=(i/12+t*.23)%1
        const hot=k===2||k===3
        const s=hot?(1+f*1.8):show*.58
        m.scale.setScalar(s*(1-f*f))
        m.position.set(k===7?7*Math.sin(t*.42):3*Math.sin(i*7+t),k===7?level+f*15:hot?f*15:f*4,k===7?-28:k===4?-10:-7)
      })
      spark.forEach((m,i)=>{
        const a=i*Math.PI/16,f=(t*.33+i*.17)%1
        m.scale.setScalar((.06+.23*show)*(.8+.2*Math.sin(i+t*3)))
        if(k===1||k===3){
          const r=k===1?2+(elapsed*.8)%5:4
          m.position.set(r*Math.cos(a),.75+(k===3?show*f*10:0),-6+r*.62*Math.sin(a))
        }else if(k===6)m.position.set(7*Math.cos(a*.5),7*Math.sin(a*.5),-6-3*f)
        else if(k===5)m.position.set(10*Math.cos(a),level+.4+f,-18-4*Math.sin(a))
        else if(k===7)m.position.set(7*Math.sin(t*.42)+2*Math.cos(a)*f,level+show*18*f,-28+f)
        else m.position.set(4*Math.sin(i*5),.82+f*show*(k===4?13:3),k===4?-10:-6+2*Math.cos(i))
      })
    }
  }
}
export const frontier=Array.from({length:8},(_,i)=>make(i))
