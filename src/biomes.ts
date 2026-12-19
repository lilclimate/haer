import * as T from 'three'
import {Model,V,spin,nut,round,batch,put,refresh} from './scenery'
import {regions} from './places'

type Tree={x:number,z:number,h:number,zone:number}
function specimen(zone:number){
  const m=new Model()
  if(zone===6){
    m.link(0x499449,V(),V(0,1,0),.118)
    for(const side of [-1,1]){
      const y=.48+.14*side
      m.link(0x37874e,V(0,y,0),V(side*.26,y+.06,0),.08)
      m.link(0x62a846,V(side*.26,y,0),V(side*.26,y+.36,0),.08)
    }
    m.ball(0xff6949,V(0,1,0),.09,.08,.09,spin(),nut)
  }else if(zone===9||zone===5){
    for(let j=-1;j<=1;j++)m.ball(zone===9?0x93def9:0xc25d36,V(j*.26,.32,0),.26,.76-.23*Math.abs(j),.28,spin(0,0,-j*.24),nut)
  }else if(zone===3){
    for(let j=0;j<3;j++){
      const r=.39-.07*j
      m.add(new T.ConeGeometry(r,.55,7),0x235452,V(0,.35+j*.23,0))
      m.add(new T.ConeGeometry(r*.89,.5,7),0xf4ffff,V(0,.44+j*.23,0))
    }
  }else{
    m.link(0x87492c,V(),V(0,.87,0),.09,.048)
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4
      const leaf=zone===8||zone===4
      const c=zone===7?(j%2?0xe94420:0xff9a34):j%2?0x209150:0x72c439
      m.ball(c,V(.23*Math.sin(a),.83+.08*(j%2),.23*Math.cos(a)),.16,leaf?.055:.23,leaf?.4:.26,spin(.32,a),nut)
      if(zone===8&&j%2)m.link(0x427630,V(.34*Math.sin(a),.8,.34*Math.cos(a)),V(.34*Math.sin(a),.2,.34*Math.cos(a)),.012)
    }
    if(zone===7)m.ball(0xffda49,V(.17,.07,0),.21,.13,.16,spin(),nut)
  }
  return m.geometry()
}

export function groves(scene:T.Scene,trees:Tree[],height:(x:number,z:number)=>number){
  const group=new T.Group();scene.add(group)
  const meshes=Array.from({length:10},(_,i)=>batch(group,specimen(i),300))
  const plants=trees.map(p=>({...p,y:height(p.x,p.z)}))
  const flakes=batch(group,round,160,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false}))
  return (x:number,z:number,t:number,y:number)=>{
    for(const m of meshes)m.count=0
    for(const p of plants){
      if(Math.abs(p.x-x)>90||p.z-z>26||p.z-z< -95)continue
      const m=meshes[p.zone]
      const fade=p.z>z&&Math.abs(p.x-x)<4&&p.z-z<18?.12:1
      put(m,m.count++,V(p.x,p.y,p.z),spin(0,p.x),p.h*fade)
    }
    refresh(...meshes)
    const [,,forest,snow,,,sand,lava,rain]=regions(x,z)
    const shower=rain*(.52+.48*Math.sin(t*.21))
    flakes.count=Math.floor(155*(forest*.47+snow+shower+lava*.3+sand*.21))
    const color=forest>.4?0xeaff79:lava>.4?0xffbc74:sand>.4?0xffe0a1:0xf2ffff
    for(let i=0;i<flakes.count;i++){
      const h=(i*7.3+t*(snow*2+shower*10-forest-lava-1))%21
      put(flakes,i,V(x+16*Math.cos(i*4)+Math.sin(t+i),y+19-(h+21)%21,z-4-i*17.13%29),spin(0,0,.12),V(.04,.04+shower*.27,.04),color)
    }
    if(flakes.instanceColor)flakes.instanceColor.needsUpdate=true
    refresh(flakes)
  }
}
