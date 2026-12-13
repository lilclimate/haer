import * as T from 'three'
import {V, spin, random, round, floret, Model, batch, put, refresh, avoidBlocking, type Site} from './scenery'
import {spots} from './places'
import {heightAt} from './world'

const {sin,cos,PI,abs,max,min}=Math
const {smoothstep:ease,lerp}=T.MathUtils
const tau=PI*2
const ground=(x:number,z:number,dy=0)=>V(x,heightAt(x,z)+dy,z)
const fogMaterial=(color:number,opacity:number)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false})

export const cabin:Site=g=>{
  const cabin=new Model(),cedar=new Model(),wood=0x82412d,cream=0xfff7de
  cabin.box(0x704635,V(0,-.12,0),4.85,.86,3.95)
  cabin.box(wood,V(0,1.56,0),4.6,2.94,3.7)
  for(let i=0;i<10;i++)cabin.link(i%2?0x984c2f:0xa35737,V(-2.49,.28+i*.29,1.83),V(2.49,.28+i*.29,1.83),.163)
  for(const k of [-1,1]){
    cabin.box(0x522f29,V(k*1.36,1.74,2),1.23,1.48,.14)
    for(const j of [-1,1])for(const h of [-1,1])cabin.box(0xffce62,V(k*1.36+j*.253,1.74+h*.307,2.1),.42,.52,.08)
    cabin.box(cream,V(k*1.36,1,2.17),1.46,.15,.41)
    const roof=spin(0,0,-k*.63)
    cabin.box(0x7b392d,V(k*1.46,3.81,0),3.7,.28,4.92,roof)
    cabin.box(0xe9fbff,V(k*1.46,4.05,0),3.72,.38,5,roof)
    for(let j=0;j<11;j++)cabin.ball(0xffffff,V(k*2.88,3.04,j*.45-2.25),.2,.3+.12*cos(j),.28)
    cabin.link(0x613022,V(0,4.94,2.26),V(k*2.87,2.77,2.26),.14)
  }
  cabin.box(0x276057,V(0,1.24,2.04),1.05,2.15,.18)
  cabin.ball(0xffc44b,V(.33,1.15,2.16),.088)
  cabin.box(0x91462d,V(-1.7,4.67,-.4),.76,2.68,.8)
  cabin.box(cream,V(-1.7,6.03,-.4),1,.23,1)
  cabin.add(new T.CylinderGeometry(2.18,2.18,3.7,3),wood,V(0,3.52,0),V(1.28,.99,.7),spin(PI/2))
  cabin.ball(0x572c28,V(0,3.78,1.95),.55,.55,.11)
  cabin.ball(0xffd463,V(0,3.78,2),.39,.39,.11)
  const house=cabin.build(g),base=ground(-46,-177)
  house.position.copy(base)
  const smoke=batch(g,round,8,fogMaterial(0xffffff,.38))
  const trunk=ground(-35,-177)
  cedar.link(0x6b3927,V(0,-.4,0),V(0,8.3,0),.52,.08)
  for(let i=0;i<4;i++){
    const y=1.86+1.49*i,r=2.59-i*.45
    cedar.add(new T.CylinderGeometry(.05,r,2.94,10),0x245e54,V(0,y+1.46,0))
    cedar.add(new T.CylinderGeometry(.05,.92*r,2.85,10),0xe6f6ff,V(0,y+1.89,0))
    for(let k=0;k<10;k++){
      const a=k*tau/10
      cedar.ball(0xf4feff,V(.83*r*cos(a),y+.52,.83*r*sin(a)),.32*r,.32,.32*r,spin(),round)
    }
  }
  const tree=cedar.build(g)
  tree.position.copy(trunk)
  const rng=random(654),flakes=batch(g,round,96,new T.MeshBasicMaterial({color:0xf4feff}))
  const drops=Array.from({length:96},()=>({a:rng()*tau,r:1+rng()*1.4,y:rng()*5+2,delay:rng()*1.32}))
  const trail=new Model()
  for(let i=0;i<21;i++){
    const z=-158-i*.7,x=-41.1+.88*sin(i*.24)+(i%2?.36:-.36)
    trail.ball(0x95b6c9,ground(x,z,.015),.14,.028,.24)
  }
  trail.build(g,false)
  const coat=0xc77239,dark=0x482623
  const animal=new Model(),head=new Model()
  animal.ball(coat,V(0,1.01,0),.43,.46,.86)
  animal.ball(cream,V(0,1.27,-.81),.17,.21,.24)
  animal.link(coat,V(0,1.08,.5),V(0,1.79,.72),.319,.24)
  animal.ball(cream,V(0,1.24,.709),.22,.43,.164,spin(.18))
  for(const k of [-1,1]){
    for(const end of [-1,1]){
      const h=V(.216*k,.08,.5*end)
      animal.link(coat,h,V(h.x,.94,h.z),.081,.127)
      animal.ball(dark,h,.1,.097,.13)
    }
    for(let i=0;i<5;i++)animal.ball(cream,V(.37*k,1.17+.05*(i%2),i*.19-.44),.045,.06,.058)
    head.ball(coat,V(.39*k,.32,.02),.16,.32,.11,spin(0,0,-k*.89))
    head.ball(0xffbd91,V(.408*k,.334,.105),.089,.22,.031,spin(0,0,-k*.89))
    head.link(0x8a4925,V(k*.14,.3,0),V(k*.29,.78,-.015),.048,.026)
    head.link(0x8a4925,V(k*.205,.48,0),V(k*.39,.59,.04),.038,.02)
    head.ball(dark,V(.207*k,.057,.302),.061,.076,.061)
    head.ball(0xffffff,V(.203*k,.102,.353),.022)
  }
  head.ball(coat,V(),.383,.398,.346)
  head.ball(cream,V(0,-.14,.31),.254,.178,.182)
  head.ball(dark,V(0,-.087,.46),.084,.059,.06)
  const fawn=animal.build(g),face=head.build(fawn)
  face.position.set(0,1.85,.735)
  return ({t,dt,elapsed,show,x,z})=>{
    avoidBlocking(house,abs(x+46)<3.3&&z<-177&&z>-193,dt)
    avoidBlocking(tree,abs(x+35)<2.4&&z<-177&&z>-194,dt)
    tree.rotation.z=.046*sin(elapsed*17)*show*(1-ease(elapsed,1.1,2.7))
    for(let i=0;i<8;i++){
      const v=(t*.27+i/8)%1
      put(smoke,i,base.clone().add(V(-1.7+v*v*1.95,6.1+v*3.4,-.4)),spin(0,i),(.13+.56*v)*(1-ease(v,.69,1)))
    }
    drops.forEach(({a,r,y,delay},i)=>{
      const u=max(0,elapsed-delay-.17),v=max(.035,y-3.3*u*u)
      put(flakes,i,trunk.clone().add(V(r*cos(a)+.16*sin(5*t+i),v,r*sin(a))),spin(),.115*show*ease(u,0,.33)*(1-ease(u,1.42,2.48)))
    })
    refresh(smoke,flakes)
    const emerge=show*ease(elapsed,.84,3.06)
    fawn.visible=emerge>.006
    const fx=-35+1.02*emerge,fz=-177.9+emerge*4.08
    fawn.position.copy(ground(fx,fz,.016))
    fawn.rotation.y=-.68
    fawn.scale.setScalar(1.32*ease(emerge,0,.43))
    face.rotation.set(.1*sin(t*1.65),-.25+.16*sin(t),.16*sin(1.43*t))
  }
}

// A soft curtain of light made of translucent strips, not a screen overlay.
// Its bottom edge, hue and tilt vary independently along the skyline.
export const snowPeak:Site=g=>{
  const {x,z}=spots[7],y=heightAt(x,z)
  const crystals=Array.from({length:11},(_,i)=>{
    const a=(i-5)*.324,dx=6.48*sin(a),dz=-5.88*cos(a)
    const cluster=new Model(),h=1.7+.69*cos(i*4.3)+.8*abs(sin(a))
    for(const k of [-1,0,1]){
      const scale=k?.56:1,tilt=spin(0,0,-.36*k-.12*sin(i))
      const column=new T.CylinderGeometry(.35*scale,.43*scale,h*scale,6)
      const apex=new T.ConeGeometry(.35*scale,.84*scale,6)
      const p=V(k*.33,-.17,0),center=(u:number)=>V(0,u*scale,0).applyQuaternion(tilt).add(p)
      cluster.add(column,k?0x79b4e8:0x6dc7ec,center(h/2),V(1,1,1),tilt)
      cluster.add(apex,0xc6faff,center(h+.42),V(1,1,1),tilt)
      cluster.link(0xf0fffc,center(.17).add(V(0,0,.4*scale)),center(h).add(V(0,0,.35*scale)),.026)
    }
    const mesh=cluster.build(g)
    mesh.position.copy(ground(x+dx,z+dz))
    mesh.material.flatShading=true
    const tint=new T.Color().setHSL(.46+i*.028,.93,.62)
    return {mesh,h,tint}
  })
  const sparks=batch(g,floret,55,new T.MeshBasicMaterial({color:0xffffed}))
  const n=100
  const curtain=new T.PlaneGeometry(1,1,n,1)
  const bands=new T.Mesh(curtain,new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{time:{value:0},strength:{value:0}},
    vertexShader:`varying vec2 at;
      void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 at;
      uniform float time, strength;
      void main(){
        float fall=sin(pow(at.y,.44)*3.14159);
        float ray=.88+.12*sin(at.x*372.+time);
        float fade=smoothstep(0.,.18,at.x)*smoothstep(0.,.18,1.-at.x);
        vec3 mint=vec3(.025,1.,.63), lilac=vec3(.48,.27,1.);
        gl_FragColor=vec4(mix(mint,lilac,smoothstep(.13,.96,at.y+.21*sin(at.x*12.+time))),fall*fade*ray*strength);
        #include <colorspace_fragment>
      }`
  }))
  bands.frustumCulled=false
  g.add(bands)
  return ({t,elapsed,show})=>{
    const brightness=show*ease(elapsed,1.68,4.27)
    bands.visible=brightness>.002
    bands.material.uniforms.strength.value=brightness
    bands.material.uniforms.time.value=t*.46
    const pos=curtain.attributes.position
    for(let i=0;i<=n;i++){
      const u=i/n,px=x+45*(u-.5),dy=5.45+1.24*sin(t*.59+u*11)+.84*sin(.38*t+u*16)
      const pz=z-12+1.7*cos(14*u+t*.67)
      pos.setXYZ(i,px+1.7,y+dy+5.7+sin(u*13+t*.45),pz)
      pos.setXYZ(i+n+1,px,y+dy,pz)
    }
    pos.needsUpdate=true
    crystals.forEach(({mesh,h,tint},i)=>{
      const intensity=show*ease(elapsed,.37*(5-abs(i-5)),.37*(5-abs(i-5))+.71)
      mesh.material.emissive.copy(tint).multiplyScalar(intensity*(.83+.12*sin(t*2+i)))
      for(let k=0;k<5;k++){
        const phase=(t*.36+i*.138+k*.2)%1
        const p=mesh.position.clone().add(V(.44*sin(4*phase+i+k),h+phase*2.45+.31,.41))
        put(sparks,i*5+k,p,spin(0,t),V(.07,.17,.07).multiplyScalar(intensity*sin(phase*PI)))
      }
    })
    refresh(sparks)
  }
}

export const lighthouse:Site=g=>{
  const base=ground(277,92),tower=new Model(),red=0xc53624,cream=0xfff3d6,dark=0x2d424b
  const band=(a:number,b:number,r:number,r2:number,c:number)=>{
    tower.add(new T.CylinderGeometry(r2,r,b-a,20),c,V(0,(a+b)/2,0))
  }
  band(-.52,.54,2.63,2.34,0xa4856a)
  for(let i=0;i<5;i++){
    band(.54+1.91*i,.54+1.91*(i+1),2.3-i*.19,2.11-i*.19,i%2?red:cream)
    if(i<1)continue
    const a=(i-2)*.61,r=2.3-(i+.5)*.19
    tower.box(dark,V(r*sin(a),1.49+1.91*i,r*cos(a)),.46,.81,.16,spin(-.1,a))
    tower.box(0xffca6a,V((r+.1)*sin(a),1.49+1.91*i,(r+.1)*cos(a)),.28,.63,.06,spin(-.1,a))
  }
  tower.box(dark,V(0,1.51,2.16),1.33,2.2,.34)
  tower.box(0x2b7370,V(0,1.53,2.36),1.1,2,.07)
  tower.ball(0xffcf3f,V(.34,1.44,2.44),.078)
  for(let i=0;i<4;i++)tower.box(0xc8b79c,V(0,.49-.15*i,2.53+.41*i),2.53,.39,.54)
  band(10.09,10.46,1.34,1.93,dark)
  band(10.46,10.62,1.97,1.97,0x993e22)
  band(10.62,12.55,1.17,1.17,0x376476)
  for(let i=0;i<16;i++){
    const a=i*PI/8
    const at=(r:number,y:number,b=a)=>V(r*sin(b),y,r*cos(b))
    tower.link(dark,at(1.85,10.59),at(1.85,11.46),.049)
    tower.link(dark,at(1.85,11.46),at(1.85,11.46,a+PI/8),.071)
    if(i%2===0)tower.link(dark,at(1.28,10.63),at(1.28,12.6),.071)
  }
  band(12.55,12.72,1.56,1.56,dark)
  band(12.72,13.84,1.54,.09,red)
  tower.ball(0xf6b432,V(0,13.87,0),.15)
  const building=tower.build(g)
  building.position.copy(base)
  const light=new T.Mesh(new T.CylinderGeometry(1.21,1.21,1.86,24),new T.MeshBasicMaterial({color:0xffef9b}))
  light.position.copy(base).y+=11.61;g.add(light)
  const beam=new T.Mesh(new T.ConeGeometry(3.6,19,40,1,true),fogMaterial(0xfff294,.19))
  beam.geometry.translate(0,-9.5,0)
  beam.position.copy(light.position);g.add(beam)
  const rail=new Model(),white=0xfff5db
  const railY=heightAt(289,92.5)+1.62
  for(let i=0;i<5;i++){
    const x=286+i*1.63
    rail.link(white,ground(x,92.5,-.26),V(x,railY,92.5),.147)
    rail.ball(0xce4332,V(x,railY,92.5),.18)
  }
  for(const dy of [0,-.69])rail.link(white,V(286,railY+dy,92.5),V(292.5,railY+dy,92.5),.108)
  rail.build(g)
  const gull=new Model(),wing=new Model()
  gull.ball(0xfbffff,V(),.173,.186,.39)
  gull.ball(0xf7fff9,V(0,.21,-.31),.155)
  gull.link(0xff9c2c,V(0,.21,-.42),V(0,.19,-.67),.063,.014)
  gull.ball(0xdddfe8,V(0,.08,.39),.16,.05,.24,spin(-.23))
  for(const s of [-1,1]){
    gull.ball(0x292c43,V(s*.118,.24,-.395),.025)
    gull.link(0xe5892d,V(s*.07,0,0),V(s*.07,-.238,0),.022)
  }
  wing.ball(0xf3fdff,V(.32,0,0),.378,.046,.161)
  wing.ball(0x586b88,V(.71,-.05,.084),.295,.031,.119,spin(0,-.27,-.24))
  const n=5,birds=batch(g,gull.geometry(),n),wings=batch(g,wing.geometry(),n*2)
  return ({t,dt,elapsed,show,x,z})=>{
    const hidden=abs(x-277)<3.6&&z<92&&z>69
    avoidBlocking(building,hidden,dt)
    light.visible=beam.visible=show>.005&&!hidden
    light.scale.set(1,show,1)
    beam.material.opacity=.17*show
    const theta=elapsed*.75
    beam.quaternion.setFromUnitVectors(V(0,-1,0),V(cos(theta),-.54,sin(theta)).normalize())
    for(let i=0;i<n;i++){
      const u=elapsed-i*.2,lift=show*ease(u,.12,2.6)
      const a=u*.75-i*.61,r=6.7+.94*cos(i)
      const p=V(286.06+i*1.58,railY+.46,92.5)
      p.lerp(V(x+r*cos(a),heightAt(x,z)+6.9+sin(t+i)*.75,z+5*sin(a)),lift)
      p.y+=1.2*sin(lift*PI)
      const q=spin(0,lerp(2.8+.37*cos(i),PI-a,lift),.21*lift)
      put(birds,i,p,q,1.52)
      for(const k of [0,1]){
        const flap=.16+.58*sin(8*t+i*2)
        const angle=k===0?flap:PI-flap
        put(wings,i*2+k,p.clone().add(V(0,.08,0)),q.clone().multiply(spin(0,0,angle)),V(1.52*lift,1.52,1.52))
      }
    }
    refresh(birds,wings)
  }
}

export const island:Site=g=>{
  const {x,z}=spots[9]
  // Each fan pivots along its back edge to reveal a pearl.
  const fans=Array.from({length:9},(_,i)=>{
    const a=(i-4)*.45,px=x+7.4*sin(a),pz=z-6.6*cos(a)
    const hinges=new T.Group()
    hinges.position.copy(ground(px,pz,.16))
    hinges.rotation.y=-a*.52
    g.add(hinges)
    const shell=new Model(),tints=[0xff9a76,0xf2b25b,0xc587bb,0xfb876d]
    for(let j=-4;j<=4;j++){
      const angle=j*.216
      shell.ball(j%2?tints[i%4]:0xffd6b2,V(.66*sin(angle),0,.66*cos(angle)),.152,.134,.7,spin(0,angle))
    }
    const top=shell.build(hinges),bottom=top.clone()
    hinges.add(bottom)
    const pearl=new Model()
    pearl.ball(0xfffdea,V(0,.265,.62),.223)
    const bead=pearl.build(hinges)
    const size=.82+.28*(i%2)
    hinges.scale.setScalar(size)
    return {top,bead}
  })
  const sand=new Model()
  for(let i=0;i<42;i++){
    const a=i*2.4,r=8+(i%7)*.82
    const pos=ground(x+cos(a)*r,z+sin(a)*r,.063)
    if(i%3){
      sand.ball(i%2?0xffedcc:0xe9a882,pos,.24,.13,.18,spin(0,a),round)
    }else for(let j=0;j<5;j++){
      const b=j*.4*PI
      sand.link(0xee8650,pos,pos.clone().add(V(.39*cos(b),0,.39*sin(b))),.118,.016)
    }
  }
  sand.build(g)
  const crab=new Model(),pincer=new Model(),leg=new Model()
  crab.ball(0xe4441f,V(0,.29,0),.454,.272,.32)
  crab.ball(0xff9950,V(0,.217,.06),.392,.171,.31)
  for(const s of [-1,1]){
    const eye=V(.174*s,.593,.149)
    crab.link(0xe4441f,V(s*.14,.35,.14),eye,.068)
    crab.ball(0xfff8dd,eye,.115)
    crab.ball(0x282638,eye.clone().add(V(.012,.015,.086)),.065)
    crab.link(0xc43a21,V(.26*s,.25,.06),V(.57*s,.295,.11),.068)
  }
  pincer.link(0xd23d1b,V(0,0,0),V(.1,.21,.11),.072)
  pincer.ball(0xf34b25,V(.1,.236,.15),.161,.146,.143)
  pincer.link(0xfd632a,V(.18,.3,.15),V(.18,.513,.14),.091,.016)
  pincer.link(0xfd632a,V(.02,.3,.15),V(-.03,.47,.14),.086,.009)
  leg.link(0xbe361e,V(0,0,0),V(.2,.08,.024),.052)
  leg.link(0xfd5b2b,V(.2,.08,.024),V(.39,-.19,.077),.054,.014)
  const n=6,crabs=batch(g,crab.geometry(),n),claws=batch(g,pincer.geometry(),n*2),feet=batch(g,leg.geometry(),n*6)
  const shadow=batch(g,round,n,fogMaterial(0x944f2f,.26))
  return ({t,elapsed,show})=>{
    fans.forEach(({top,bead},i)=>{
      const open=show*ease(elapsed,i*.18,i*.18+.69)
      top.rotation.x=-1.29*open-.025*(1+sin(t*2+i))
      bead.scale.setScalar(open)
    })
    for(let i=0;i<n;i++){
      const u=elapsed-i*.27,v=show*ease(u,.62,1.45)
      const dx=(i<3?-1:1)*(3.72+1.66*(i%3))+.58*sin(2*t)
      const pos=ground(x+dx,z-2.68+.45*cos(t+i),.04-.77*(1-v))
      const q=spin(.02,.07*sin(t+i),.045*sin(12*t+i))
      const size=1.25*v
      put(crabs,i,pos,q,size)
      put(shadow,i,ground(pos.x,pos.z,.024),spin(),V(.73,.012,.39).multiplyScalar(size))
      for(let j=0;j<2;j++){
        const side=j?1:-1
        const limb=pos.clone().add(V(side*.55,.295,.11).multiplyScalar(size))
        put(claws,i*2+j,limb,spin(0,j?0:PI,.34*sin(t*5+i+j*3)),size)
        for(let k=0;k<3;k++){
          const base=pos.clone().add(V(.27*side,.2,.18*(k-1)).multiplyScalar(size))
          put(feet,i*6+j*3+k,base,spin(0,(j?0:PI)+.29*(1-k),.31*sin(t*13+k*PI+j)),size)
        }
      }
    }
    refresh(crabs,claws,feet,shadow)
  }
}

export const echo:Site=g=>{
  const {x,z}=spots[10]
  const red=[0x99463b,0xbc5a3a,0xe18955,0xe99d63,0xf8c883]
  const rng=random(742)
  const columns=[-1,1].map(side=>{
    const wall=new Model()
    for(let i=0;i<6;i++){
      const dx=side*(9.8+i*.38),pz=z-3.76+sin(i)*.8,h=5+rng()*8
      for(let j=0;j<5;j++){
        const r=(1.61+rng()*.61)*(1-j*.115)
        wall.add(new T.CylinderGeometry(r*.95,r,h*.23,7),red[j],ground(x+dx,pz,h*.2*j),V(1,1,1),spin(.012,i,.03))
      }
    }
    return {mesh:wall.build(g),center:x+side*10.75}
  })
  const circle=new Model()
  for(let i=0;i<28;i++){
    const a=tau*i/28
    circle.ball(i%3?0xf3c989:0xef995f,ground(x+4.4*cos(a),z+4.4*sin(a),.025),.37,.038,.14,spin(0,-a),round)
  }
  circle.build(g)
  const rings=[0,.85,1.65].map(delay=>{
    const mesh=new T.Mesh(new T.TorusGeometry(1,.055,6,48),fogMaterial(0xfff9e1,.84))
    mesh.rotation.x=PI/2;g.add(mesh)
    return {mesh,delay}
  })
  const dust=batch(g,round,72,fogMaterial(0xffc487,.51))
  const mist=batch(g,round,45,fogMaterial(0xfff8e9,.53))
  return ({x:cx,z:cz,elapsed,show,t,dt})=>{
    // The valley lies in front of the elevated road in the fixed camera.
    // Fade just the stack between the camera and the traveller on the bridge.
    for(const {mesh,center} of columns){
      avoidBlocking(mesh,abs(cx-center)<5.6&&cz<z-3&&cz>z-24,dt)
      mesh.visible=mesh.material.opacity>.04
    }
    rings.forEach(({mesh,delay},index)=>{
      const u=max(0,elapsed-delay),r=.36+u*1.84
      const dx=index?(index===1?-1:1)*min(u*5,8):.23
      mesh.position.set(cx+dx,heightAt(cx,cz)+5.62+u*1.21-.6*index,cz-u*1.93)
      mesh.visible=show>0&&u>0&&u<3
      mesh.scale.setScalar(r)
      mesh.material.opacity=(1-ease(u,1.15,3))*ease(u,0,.16)*min(show*6,1)*.88
      for(let i=0;i<15;i++){
        const a=tau*i/15
        put(mist,index*15+i,mesh.position.clone().add(V(r*sin(a),.073*sin(i),r*cos(a))),spin(),mesh.material.opacity*(.26+.35*u))
      }
    })
    for(let i=0;i<72;i++){
      const side=i%2===0?-1:1
      const u=max(0,elapsed-(side<0?.85:1.65)-(i%5)*.095)
      const size=ease(u,0,.63)*(1-ease(u,1.4,4.3))
      const dx=side*(8.12+.83*sin(i*1.55)-.86*u)
      const p=V(x+dx,heightAt(x,z)+1.3+u*.96+1.28*sin(i*7.3),z-2.7+cos(i*5)+.45*u)
      put(dust,i,p,spin(0,i+t*.12),size*show*(.48+.25*cos(i)))
    }
    refresh(dust,mist)
  }
}

export const cloudDeck:Site=g=>{
  const {x,z}=spots[11],y=heightAt(x,z)
  const circle=new Model()
  for(let i=0;i<40;i++){
    const a=i*PI/20,r=4.7
    circle.box(i%5?0xfff7dd:0xffb840,V(x+r*sin(a),y+.028,z+r*cos(a)),.708,.084,i%5?.76:1.32,spin(0,a))
  }
  circle.build(g)
  const rainbow=[0xff615b,0xffad42,0xffe459,0x64d991,0x5abafe,0x9b7cec].map((color,i)=>{
    // One band of quads lets the arch grow along its length from the rim.
    const radius=10.42-.519*i
    const geo=new T.RingGeometry(radius-.266,radius+.266,82,1,0,PI)
    const arc=new T.Mesh(geo,fogMaterial(color,0))
    arc.position.set(x,y-1.2,z-10)
    g.add(arc)
    return arc
  })
  const clouds=batch(g,round,78,fogMaterial(0xfff9fc,.72))
  return ({t,show,elapsed})=>{
    const split=ease(elapsed,.14,3.23)*show
    rainbow.forEach((arc,i)=>{
      const amount=show*ease(elapsed,1.15+i*.13,3.36+i*.13)
      arc.visible=amount>.001
      arc.material.opacity=amount*.91
      arc.geometry.setDrawRange(0,Math.floor(82*amount)*6)
    })
    for(let i=0;i<78;i++){
      const a=tau*i/48+.09*sin(t*.27),rim=i<48,side=i%2===0?-1:1
      const dx=rim?16.42*sin(a):side*(.48+(i%9)*.96+split*7.56)
      const dz=rim?16.42*cos(a):-5.7+2.14*sin(i*3.13)
      const p=V(x+dx,y+(rim?-2.68:1.03)+.55*sin(i)+.25*sin(.57*t+i),z+dz)
      put(clouds,i,p,spin(0,i),rim?V(4.12,2.32,4.67):V(2.02,1.04+.41*cos(i),1.83))
    }
    refresh(clouds)
  }
}
