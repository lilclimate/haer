import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { heightAt } from './world'
import { spots } from './places'

const { sin, cos, PI, abs, max, min } = Math
const tau = PI * 2
const { lerp, smoothstep: ease } = T.MathUtils
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const up = V(0,1,0)
const spin = (x=0,y=0,z=0) => new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
function random(seed:number) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
}

// Merge small parts once, then share the result across each flock or flower bed.
const cube = new T.BoxGeometry()
const orb = new T.SphereGeometry(1,10,7)
const nut = new T.IcosahedronGeometry(1,0)
const round = new T.IcosahedronGeometry(1,1)
const floret = new T.OctahedronGeometry(1)
const post = new T.CylinderGeometry(1,1,1,7)
const paint = new T.Color()
class Model {
  parts:T.BufferGeometry[] = []
  add(g:T.BufferGeometry, c:number, p:T.Vector3, s=V(1,1,1), q=spin()) {
    const h = g.index ? g.toNonIndexed() : g.clone()
    h.applyMatrix4(new T.Matrix4().compose(p,q,s))
    h.deleteAttribute('uv')
    const col = new Float32Array(h.attributes.position.count*3)
    paint.setHex(c)
    for (let j=0; j<col.length; j+=3) paint.toArray(col,j)
    h.setAttribute('color', new T.BufferAttribute(col,3))
    this.parts.push(h)
  }
  ball(c:number,p:T.Vector3,x:number,y=x,z=x,q=spin(),shape:T.BufferGeometry=orb) {
    this.add(shape,c,p,V(x,y,z),q)
  }
  box(c:number,p:T.Vector3,x:number,y:number,z:number,q=spin()) {
    this.add(cube,c,p,V(x,y,z),q)
  }
  link(c:number,a:T.Vector3,b:T.Vector3,r:number,end=r) {
    const d=b.clone().sub(a)
    const shape=end===r ? post : new T.CylinderGeometry(end/r,1,1,8)
    this.add(shape,c,a.clone().lerp(b,.5),V(r,d.length(),r),new T.Quaternion().setFromUnitVectors(up,d.normalize()))
  }
  geometry() {return mergeGeometries(this.parts)}
  build(parent:T.Object3D, shadows=true) {
    const mesh=new T.Mesh(this.geometry(),new T.MeshLambertMaterial({vertexColors:true}))
    mesh.castShadow=mesh.receiveShadow=shadows
    parent.add(mesh)
    return mesh
  }
}
type Batch = T.InstancedMesh<T.BufferGeometry,T.Material>
function batch(parent:T.Group,geometry:T.BufferGeometry,n:number,material:T.Material = new T.MeshLambertMaterial({vertexColors:!!geometry.attributes.color})) {
  const b:Batch = new T.InstancedMesh(geometry,material,n)
  b.frustumCulled=false
  b.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(b)
  return b
}
const tmpMatrix = new T.Matrix4()
function put(mesh:Batch,i:number,p:T.Vector3,q:T.Quaternion,s:number | T.Vector3,c?:number) {
  tmpMatrix.compose(p,q,typeof s==='number' ? V(s,s,s) : s)
  mesh.setMatrixAt(i,tmpMatrix)
  if(c!==undefined) mesh.setColorAt(i,paint.setHex(c))
}
function refresh(...all:Batch[]) {for(const b of all) b.instanceMatrix.needsUpdate=true}
function avoidBlocking(mesh:T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>,behind:boolean,dt:number) {
  const m=mesh.material
  const opacity=behind?.035:1
  m.opacity=dt>0 ? T.MathUtils.damp(m.opacity,opacity,10,dt) : opacity
  if(m.transparent !== (m.opacity<.99)){
    m.transparent=m.opacity<.99
    m.depthWrite=!m.transparent
    m.needsUpdate=true
  }
}
type Frame = {t:number,dt:number,x:number,z:number,yaw:number,elapsed:number,show:number}
type Site = (group:T.Group) => (f:Frame)=>void

const mill:Site = g=>{
  const ground=heightAt(-7,17)
  const origin=V(-7,ground,17)
  const cream=0xffedbd, timber=0x824129, beam=0x562e26, teal=0x338577, gold=0xf9ac32
  const rng=random(192)
  const building=new Model()
  function band(y:number,h:number,base:number,top:number,c:number) {
    building.add(new T.CylinderGeometry(top,base,h,24),c,V(0,y,0))
  }
  band(.02,.56,1.57,1.5,0x938077)
  band(2.42,4.34,1.5,.94,cream)
  for(let i=0;i<20;i++) {
    const a=i*tau/20
    building.box([0xc7a889,0xb49e86,0xd4bb9a][i%3],V(1.49*sin(a),.31,1.49*cos(a)),.45,.32,.15,spin(0,a))
  }
  // Half-timbering on the stucco, stone footings and casement windows.
  for(let i=0;i<10;i++) {
    const a=tau*(i+.5)/10
    building.link(timber,V(1.49*sin(a),.28,1.49*cos(a)),V(.94*sin(a),4.56,.94*cos(a)),.052)
    if(i%2===0) {
      const b=a+.314
      for(const y of [1.19,3.36]){
        const pos=(dx:number,dy:number,r:number)=>V((1.54-y*.13+r)*sin(b)+dx*cos(b),y+dy,(1.54-y*.13+r)*cos(b)-dx*sin(b))
        const q=spin(-.125,b)
        building.box(timber,pos(0,0,.01),.5,.76,.11,q)
        building.box(0xffce76,pos(0,0,.08),.36,.6,.08,q)
        building.box(beam,pos(0,0,.13),.04,.68,.04,q)
        building.box(beam,pos(0,0,.13),.39,.04,.04,q)
        for(const side of [-1,1]) building.box(teal,pos(.33*side,0,.05),.18,.71,.08,q)
        building.box(timber,pos(0,-.4,.11),.78,.11,.26,q)
        if(y<2)for(let k=0;k<9;k++){
          const p=pos((rng()-.5)*.65,-.23-rng()*.12,.21)
          building.ball(k%2?0xff6971:0x74ae39,p,.1,.12,.09,spin(),nut)
        }
      }
    }
  }
  building.box(beam,V(0,.8,1.44),.81,1.48,.17)
  building.ball(beam,V(0,1.49,1.44),.406,.402,.088)
  building.ball(teal,V(0,1.49,1.51),.338,.33,.07)
  for(let i=-2;i<=2;i++)building.box(i%2?teal:0x468f7f,V(i*.134,.92,1.525),.13,1.3,.091)
  building.ball(gold,V(.2,.93,1.61),.063)
  for(let i=0;i<3;i++)building.box(0xdac29e,V(0,.18-.1*i,1.62+.23*i),1.08,.17,.28)
  band(2.41,.14,1.5,1.5,beam)
  band(2.53,.1,1.55,1.53,timber)
  band(4.43,.2,1.03,1.02,timber)
  band(4.59,.17,1.37,1.4,0x482f2d)
  // Flared, overlapping red shingle courses.
  for(let j=0;j<5;j++){
    const r=(u:number)=>1.42*(1-u)**.74
    band(4.78+.255*j,.315,r(j/5),r((j+1)/5)-.025*(j<4?1:0),[0xaa3f2e,0xcb492b,0xde552e,0xe76534,0xe98546][j])
  }
  building.link(beam,V(0,5.8,0),V(0,6.55,0),.045)
  building.ball(gold,V(0,6.04,0),.15)
  building.add(new T.ConeGeometry(.18,.72,4),0x398a85,V(.35,6.355,0),V(1,1,.3),spin(0,0,-PI/2))
  building.ball(gold,V(0,6.58,0),.063)
  for(let j=0;j<24;j++){
    const a=tau*j/24
    building.link(beam,V(1.48*sin(a),2.49,1.48*cos(a)),V(1.48*sin(a),3.01,1.48*cos(a)),.029)
    building.link(timber,V(1.48*sin(a),3.01,1.48*cos(a)),V(1.48*sin(a+tau/24),3.01,1.48*cos(a+tau/24)),.047)
    if(j%2===0)building.link(timber,V(1.24*sin(a),1.97,1.24*cos(a)),V(1.47*sin(a),2.42,1.47*cos(a)),.055)
  }
  building.link(beam,V(0,4.36,0),V(0,4.36,1.64),.165)
  const base=building.build(g)
  base.position.copy(origin)
  base.rotation.y=.31
  const rotor=new Model()
  for(let i=0;i<4;i++){
    const a=i*PI/2
    const point=(u:number,v:number,w=0)=>V(u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),w)
    rotor.box(beam,point(0,1.38),.11,2.77,.12,spin(0,0,a))
    rotor.box(timber,point(-.65,1.74),.055,2.06,.061,spin(0,0,a))
    rotor.box(timber,point(-.22,1.74),.043,2.06,.04,spin(0,0,a))
    rotor.box(0xffedbe,point(-.447,1.73,.014),.41,1.99,.034,spin(0,0,a))
    for(let k=0;k<8;k++){
      rotor.box(k%7===0?beam:0xba7650,point(-.31,.73+k*.285,.04),.71,.045,.047,spin(0,0,a))
    }
    rotor.box(0xc34a32,point(-.448,2.57,.038),.38,.18,.04,spin(0,0,a))
  }
  rotor.ball(timber,V(),.33,.33,.16)
  rotor.ball(gold,V(0,0,.15),.19,.19,.12)
  const sails=rotor.build(g)
  sails.position.copy(V(0,4.36,1.67).applyQuaternion(base.quaternion).add(origin))
  sails.rotation.order='YXZ'
  sails.rotation.y=.31
  sails.rotation.z=.61

  const puff=new Model()
  puff.link(0x8ba53d,V(),V(0,.76,0),.018)
  puff.ball(0xfffcdb,V(0,.79,0),.14,.14,.14,spin(),round)
  for(let i=0;i<22;i++) {
    const a=i*2.4, h=2*i/22-1, r=Math.sqrt(1-h*h)
    puff.ball(0xfffef1,V(r*.14*sin(a),.79+h*.14,r*.14*cos(a)),.051,.057,.051,spin(),nut)
  }
  const stems=Array.from({length:32},(_,i)=>{
    const x=-5+(i%2?1:-1)*(1.45+rng()*2.3),z=18+rng()*5
    return {p:V(x,heightAt(x,z),z),size:.55+rng()*.84}
  })
  const dandelions=batch(g,puff.geometry(),stems.length)
  const fluffy=new Model()
  fluffy.link(0xcaaa68,V(0,-.13,0),V(),.012)
  for(let j=0;j<8;j++) fluffy.ball(0xfffce2,V(.05*sin(j*.785),.063,.05*cos(j*.785)),.071,.014,.03,spin(0,j*.785-PI/2,.56),nut)
  const seeds=batch(g,fluffy.geometry(),80,new T.MeshBasicMaterial({vertexColors:true}))
  return ({t,dt,x,z,show,elapsed})=>{
    const behind=z<17 && z>4 && abs(x+7)<2.6
    avoidBlocking(base,behind,dt)
    avoidBlocking(sails,behind,dt)
    sails.rotation.z-=dt*show*1.13
    stems.forEach(({p,size},i)=>put(dandelions,i,p,spin(0,0,-.15-.15*sin(2.5*t+i*.29)-.54*show),size))
    refresh(dandelions)
    seeds.visible=show>.002
    if(!seeds.visible) return
    for(let i=0;i<80;i++){
      const u=((elapsed-i*.039)/4.6)%1
      const p=stems[i%stems.length].p.clone()
      p.x+=u*14+sin(i+u*9)*u
      p.z+=u*(4*sin(i*3.12)+3)+.4*sin(u*15+i)
      p.y+=.75+6*Math.pow(max(0,u),.65)+.48*cos(10*u+i)
      put(seeds,i,p,spin(.4,i,sin(t*3+i)),show*ease(u,0,.04)*(1-ease(u,.76,1))*(.8+.35*sin(i)))
    }
    refresh(seeds)
  }
}

// The railing stays attached to the castle even if the player parked facing away.
function rail(f:Frame,side=1,offset=.34) {
  return V(side*2.46,1.05,offset).applyAxisAngle(up,f.yaw).add(V(f.x,heightAt(f.x,f.z),f.z))
}

const meadow:Site = g=>{
  const flower=new Model()
  flower.add(new T.CylinderGeometry(.016,.018,.46,3,1,true),0x578e33,V(0,.225,0))
  for(const side of [-1,1]) flower.ball(0x89bd44,V(.09*side,.17,0),.15,.034,.057,spin(0,0,.61*side),floret)
  const petals=new Model()
  for(let k=0;k<5;k++){
    const a=tau*k/5
    petals.ball(0xffffff,V(.085*sin(a),.45,.085*cos(a)),.084,.058,.103,spin(-.31,a),floret)
  }
  flower.ball(0xffca26,V(0,.49,0),.065,.05,.065,spin(),floret)
  const count=1080, rng=random(268)
  const flowers=batch(g,petals.geometry(),count)
  const greens=batch(g,flower.geometry(),count)
  const colors=[0xfe5162,0xff9665,0xffcf42,0xfffcd0,0xeb7dc0,0xc186ff,0x68d4f1]
  for(let i=0;i<count;i++){
    const row=i%7, side=i%2===0?1:-1
    const z=20+16*(rng()-.5), x=-94+1.14*sin(.53*z)+side*(1.55+row*.93+.87*rng())
    const p=V(x,heightAt(x,z)-.03,z), q=spin(0,rng()*tau,.32*rng()-.16), s=.57+rng()*.76
    put(flowers,i,p,q,s,colors[rng()<.93 ? row : Math.floor(rng()*7)])
    put(greens,i,p,q,s)
  }
  refresh(flowers,greens)
  const insect=new Model()
  insect.ball(0x453347,V(),.029,.03,.13,spin(),round)
  for(const a of [-1,1]) insect.link(0x5b334e,V(0,0,-.1),V(.063*a,.05,-.19),.008)
  const wing=new Model()
  for(const front of [true,false]){
    const u=front?.167:.123, w=front?-.072:.081
    const angle=spin(0,front?.47:-.41)
    wing.ball(0x433249,V(u,0,w),u*1.19,.026,u*.65,angle,round)
    wing.ball(0xffffff,V(u*.91,0,w*.9),u*.93,.038,u*.514,angle,round)
    for(const side of [-1,1])wing.ball(0xffffe2,V(u*1.33,.028*side,w*1.2),u*.23,.017,u*.19,angle,nut)
  }
  const n=21
  const wings=batch(g,wing.geometry(),2*n,new T.MeshBasicMaterial({vertexColors:true}))
  const bodies=batch(g,insect.geometry(),n)
  const hues=[0xffb819,0x50edff,0xff528a,0xff99fc,0xfffcab,0xff8c34]
  for(let i=0;i<n*2;i++)wings.setColorAt(i,paint.setHex(hues[Math.floor(i/2)%hues.length]))
  return f=>{
    const {t,x,z,elapsed,show}=f
    const landing=rail(f,cos(f.yaw)>=0?1:-1)
    const ground=heightAt(x,z)
    wings.count=show>0?2*n:2
    bodies.count=show>0?n:1
    for(let i=0;i<bodies.count;i++){
      const a=2.4*i, u=elapsed-.68-i*.1
      const progress=i===0 ? show*ease(elapsed,.08,1.62) : show*ease(u,0,1.8)
      const startX=-94+(i===0?1.87*sin(t*1.2):5.2*sin(a)), startZ=20+(i===0?1.14*cos(.9*t):5.8*cos(a))
      const p=V(startX,heightAt(startX,startZ)+(i===0?1.28+.38*sin(t*2.9):.35),startZ)
      const angle=a+u*(.47+.12*sin(i)), r=3.24+.5*sin(t+5*i)
      p.lerp(i===0 ? landing : V(x+r*sin(angle),ground+2.33+1.35*sin(u*1.8+i)+.42*cos(4*u+i),z+r*cos(angle)),progress)
      p.y+=sin(PI*progress)*1.45
      const facing=spin(.17,i===0?t*.27*(1-progress):angle-PI*.5)
      const size=i===0?1.69:show*ease(u,0,.38)*(1.12+.29*sin(i))
      put(bodies,i,p,facing,size)
      const flutter=.68+.59*sin(16*t+i)
      const flap=i===0?lerp(flutter,.87+.3*sin(t*4),progress):flutter
      for(let j=0;j<2;j++){
        const q=facing.clone().multiply(spin(0,0,j===0?flap:PI-flap))
        put(wings,i*2+j,p,q,size)
      }
    }
    refresh(wings,bodies)
  }
}

// Water is opaque. The fish and their low-contrast shadows are drawn as two
// thin layers just above the lake so they read clearly even without reflection maps.
function rippleBatch(g:T.Group,n:number) {
  const geometry=new T.RingGeometry(.951,1,38).rotateX(-PI/2)
  return batch(g,geometry,n,new T.MeshBasicMaterial({color:0xd3fffe,transparent:true,opacity:.77,depthWrite:false}))
}
const lake:Site = g=>{
  const n=14, rng=random(566)
  const fish=new Model()
  fish.ball(0xffffff,V(),.129,.095,.29,spin(),round)
  fish.ball(0xfff3bd,V(0,.036,.08),.128,.073,.082,spin(),round)
  fish.ball(0xffefb8,V(0,.078,-.125),.053,.037,.065,spin(),nut)
  for(const s of [-1,1]){
    fish.ball(0xffcb5e,V(.068*s,0,.334),.127,.025,.071,spin(0,s*.62),nut)
    fish.ball(0xffb445,V(.152*s,0,.005),.085,.023,.047,spin(0,s*.54),nut)
    fish.ball(0x203b44,V(.073*s,.057,-.157),.025,.024,.025,spin(),nut)
  }
  const koi=batch(g,fish.geometry(),n,new T.MeshBasicMaterial({vertexColors:true}))
  const shade=batch(g,nut,n,new T.MeshBasicMaterial({color:0x186779,transparent:true,opacity:.38}))
  const waves=rippleBatch(g,n)
  const swarm=Array.from({length:n},(_,i)=>{
    koi.setColorAt(i,paint.setHex([0xff721b,0xffd548,0xff794a,0xffebbb][i%4]))
    return {start:V(17+rng()*6,.076,18+rng()*7),ang:i*2.4,size:.93+.59*rng(),speed:.64+rng()*.55}
  })
  const foam=new Model()
  foam.add(new T.TorusGeometry(1,.07,5,19),0xddfffa,V())
  foam.ball(0xffffff,V(-.38,.53,.23),.24,.128,.081,spin(0,0,.45),round)
  const foamBatch=batch(g,foam.geometry(),16,new T.MeshBasicMaterial({vertexColors:true}))
  const bubbles=batch(g,orb,16,new T.MeshBasicMaterial({color:0x92f9ff,transparent:true,opacity:.35,depthWrite:false}))
  const ripples=rippleBatch(g,3)
  const reflections=batch(g,round,26,new T.MeshBasicMaterial({transparent:true,opacity:.56,depthWrite:false}))
  for(let i=0;i<26;i++)reflections.setColorAt(i,paint.setHex(i<8?0x247587:i<17?0x487d85:0x9c7365))
  return ({t,show,elapsed,x,z})=>{
    for(let i=0;i<16;i++){
      const u=(t*.46+i*.1673)%1, a=i*2.39
      const p=V(12.34+.53*sin(a)+u*.27*cos(t+i),.13+1.37*u,22.85+1.09*cos(a)+.21*sin(t+i))
      const size=(.118+.065*sin(a))*ease(u,0,.12)*(1-ease(u,.7,1))*(1-show)
      put(foamBatch,i,p,spin(-.56),size)
      put(bubbles,i,p,spin(),size)
    }
    for(let i=0;i<3;i++)put(ripples,i,V(12.37,.032,22.95),spin(),.1+((t*.58+i*.333)%1)*.99)
    refresh(bubbles,foamBatch,ripples)
    koi.visible=shade.visible=waves.visible=reflections.visible=show>.002
    if(!koi.visible)return
    for(let i=0;i<26;i++){
      const u=i/26
      const px=11.76+u*2.53+.09*sin(i+t*2)
      const w=(1.54+.08*sin(t*2+i))*(1-ease(u,.63,1))*show
      put(reflections,i,V(px,.018,min(z,23.36)+.14*sin(t+i)),spin(),V(.114,.002,w))
    }
    const q=V(max(x+2.84,13.62),.074,min(z,23.26))
    swarm.forEach(({start,ang,size,speed},i)=>{
      const u=elapsed-(i===0?0:.8+i*.108)
      const a=ang+u*speed
      const r=1.42+.48*sin(i*2.44+t*.74)
      const p=start.clone().lerp(V(q.x+r*cos(a),.077+.018*sin(6*t+i),q.z+r*1.18*sin(a)),show*ease(u,0,2.4))
      // Arrive from the east, then follow the tangent of the swimming arc.
      const turn=PI/2-ang-2*speed
      const facing=spin(0,PI/2+(Math.atan2(sin(turn),cos(turn))+(2-u)*speed)*ease(u,1.55,2.4)+.18*sin(u*12+i))
      const s=show*size*ease(u,0,.37)
      put(koi,i,p,facing,s)
      put(shade,i,V(p.x+.07,.034,p.z+.08),facing,V(s*.16,.003,s*.4))
      const f=(t*.82+ang)%1
      const tail=V(0,0,.23*s).applyQuaternion(facing).add(p)
      tail.y=.046
      put(waves,i,tail,spin(),s*.46*f*(1-ease(f,.84,1)))
    })
    refresh(koi,shade,waves,reflections)
  }
}

const pier:Site = g=>{
  const bird=new Model(), n=9
  bird.ball(0xf9fffb,V(),.178,.165,.372)
  bird.ball(0xc6e4ec,V(0,-.058,.153),.157,.104,.255)
  bird.ball(0xfbffff,V(0,.066,.307),.126,.059,.202,spin(-.37))
  bird.link(0xf4fcff,V(0,0,-.152),V(0,.268,-.296),.109,.078)
  bird.ball(0xfffdf5,V(0,.28,-.321),.123,.119,.139)
  bird.link(0xff9039,V(0,.264,-.415),V(0,.24,-.607),.063,.006)
  for(const side of [-1,1])bird.ball(0x272733,V(.101*side,.311,-.38),.022)
  const wing=new Model()
  wing.ball(0xfcfffc,V(.37,0,0),.362,.062,.196)
  for(let i=0;i<6;i++){
    const a=.1+i*.186
    wing.ball(i===0?0xc5e3ee:0xfffdf7,V(.726-i*.045,.058,-.089+.04*i),.236,.03,.056,spin(0,-a,.24))
  }
  const bodies=batch(g,bird.geometry(),n), wings=batch(g,wing.geometry(),n*2)
  const shadows=batch(g,round,n,new T.MeshBasicMaterial({color:0x145e73,opacity:.27,transparent:true,depthWrite:false}))
  const waves=rippleBatch(g,n)
  const feather=new Model()
  feather.link(0xf3d69f,V(-.4,0,0),V(.44,.119,0),.012,.007)
  for(let i=0;i<11;i++){
    const s=i/11, w=.138*sin(PI*s)
    for(const j of [-1,1])feather.ball(0xfffef9,V(-.23+.62*s,.116*s,w*.51*j),.13,.019,w*.51,spin(0,-j*.68,.148),round)
  }
  const plume=batch(g,feather.geometry(),3)
  return ({t,show,elapsed,x,z})=>{
    for(let i=0;i<3;i++) put(plume,i,V(101.26+.11*cos(t+i),.083+.019*sin(3*t+i),18.1+1.45*i+.1*sin(t*.7)),spin(0,i*1.7+sin(t*.63)*.31),i===1?1.29:.84)
    refresh(plume)
    for(let i=0;i<n;i++){
      const u=elapsed-.285*i
      const start=V(99.4-.68*(i%4)+.47*sin(.67*t+i),.109+.035*sin(2.58*t+i),15+1.15*i+.46*cos(t*.66+i))
      const wingSpread=ease(u,0,.52)*show
      const lift=show*ease(u,.18,2.68), sweep=show*ease(u,2.6,7.88)
      const angle=i*.53-2.1
      // Climb above the deck, line up in a gentle arc, then circle out over the water.
      const fly=V(x+4.72*sin(-angle*.72),6.34+cos(angle)*.72,z-2.42*cos(angle))
      const a=(u-7.88)*.48-i*.24+PI/2
      const circle=V(94+3.75*cos(a),3.36+cos(angle)+.64*sin(t*1.7+i),13+4.6*sin(a))
      const p=start.clone().lerp(fly,lift).lerp(circle,sweep)
      p.x+=.73*sin(PI*lift)
      p.y+=.088*sin(t*8+i)*wingSpread
      const yaw=lerp(lerp(-1.28,-PI/2,wingSpread),-4.17,ease(u,2.26,4.38)*show)
      const q=spin(.24*sin(PI*lift),lerp(yaw,-PI-a,ease(u,6.1,7.88)))
      const size=1.13+.155*cos(i)
      put(bodies,i,p,q,size)
      for(let j=0;j<2;j++){
        const flap=.094+.682*sin(u*8.8)
        const angle=flap*wingSpread+.11*(1-wingSpread)
        const q2=q.clone().multiply(spin(0,0,j===0?angle:PI-angle))
        const s=lerp(.17,1,wingSpread)
        put(wings,2*i+j,p.clone().add(V(0,.052,0)),q2,V(size*s,size*s,size))
      }
      const onWater=p.x<101.65
      const s=onWater ? 1-ease(p.y,.24,4) : 0
      put(shadows,i,V(p.x,.034,p.z),spin(0,yaw),V(.25*s,.01,.49*s))
      const radius=((t*.76+i*.32)%1)*.79
      put(waves,i,V(p.x,.047,p.z),spin(),radius*s)
    }
    refresh(wings,bodies,shadows,waves)
  }
}

const garden:Site = g=>{
  const rng=random(122)
  const heart=V(-40,heightAt(-40,-67),-67)
  const tree=new Model()
  const wood=[0x9c6445,0x845038,0xb0744e,0x744439]
  const foliage=[0x397c58,0x609d54,0x86be51,0x99bc56,0x297563]
  // Substantial twisting buttress roots and many outward growing trunks.
  tree.link(wood[3],V(0,-.39,0),V(-.19,4.86,-.15),1.52,.61)
  const blossoms:{p:T.Vector3,scale:number,q:T.Quaternion}[]=[]
  for(let j=0;j<12;j++) {
    const a=tau*j/12
    const point=(r:number,y:number,b=0)=>V(r*sin(a+b),y,r*cos(a+b))
    const lower=point(1.16,.28)
    const root=point(3.29,-.14,.36)
    root.y+=heightAt(heart.x+root.x,heart.z+root.z)-heart.y
    tree.link(wood[j%4],lower,root,.45,.09)
    const bend=point(.69,2.42,.41)
    tree.link(wood[j%4],lower,bend,.56,.4)
    const fork=point(1.09,3.35+rng()*1.24,.92)
    tree.link(wood[j%4],bend,fork,.43,.34)
    const tip=point(3.41+rng(),4.98+rng()*1.6,1.23)
    const elbow=fork.clone().lerp(tip,.54)
    elbow.y-=.39
    tree.link(wood[j%4],fork,elbow,.37,.253)
    tree.link(wood[j%4],elbow,tip,.251,.14)
    for(let i=0;i<6;i++) {
      const v=tip.clone().add(V(1.64*(rng()-.5),1.14*rng(),1.64*(rng()-.5)))
      tree.ball(foliage[(j+i)%5],v,1.23,.91,1.22,spin(0,i),round)
    }
    for(let k=0;k<2;k++){
      const end=tip.clone().add(V(1.56*(rng()-.5),-1.65-rng()*1.65,1.56*(rng()-.5)))
      if(end.z>1.8 && abs(end.x)<2.1) end.y=max(end.y,4.18)
      tree.link(0x638645,tip,end,.023)
      for(let i=1;i<=7;i++){
        const p=tip.clone().lerp(end,i/7)
        tree.ball(0x79ae48,p,.18,.08,.072,spin(0,i,i%2?.74:-.75),nut)
        if(i%2)blossoms.push({p,scale:.79+.44*rng(),q:spin(.71*rng(),rng()*1.18-.59,i)})
      }
    }
  }
  for(let j=0;j<42;j++) {
    const a=tau*j/42, r=rng()*3.4
    const y=8.36-.137*r*r+1.05*(rng()-.5)
    tree.ball(foliage[1+j%3],V(r*sin(a),y,r*cos(a)),1.86,1.14,1.94,spin(0,a),round)
  }
  for(let j=0;j<171;j++){
    const a=tau*rng(), y=6.25+3.51*rng(), r=y<7.58?5.39:Math.sqrt(max(0,9.82-y))*3.63
    blossoms.push({p:V(r*sin(a),y,r*cos(a)),scale:.91+1.04*rng(),q:spin(-.58,a,j)})
  }
  const bough=tree.build(g)
  bough.position.copy(heart)
  const flower=new Model()
  for(let i=0;i<5;i++){
    const a=tau*i/5
    flower.ball(0xffffff,V(.122*sin(a),.122*cos(a),0),.108,.153,.068,spin(.3,0,-a),nut)
  }
  flower.ball(0xffd244,V(0,0,.056),.104,.104,.074,spin(),nut)
  const blooms=batch(g,flower.geometry(),blossoms.length)
  const buds=batch(g,nut,blossoms.length)
  const colors=[0xff94aa,0xffd1c5,0xffc7cf,0xfff1d3,0xff719b]
  blossoms.forEach((_,i)=>{
    blooms.setColorAt(i,paint.setHex(colors[i%5]))
    buds.setColorAt(i,paint.setHex(0xec8496))
  })
  const petals=batch(g,round,59)
  for(let i=0;i<59;i++)petals.setColorAt(i,paint.setHex(colors[i%5]))
  return f=>{
    const {x,z,dt,show,t,elapsed}=f
    const behind=z< -67 && z> -87 && abs(x+40)<6.5
    avoidBlocking(bough,behind,dt)
    blooms.visible=show>0
    for(let i=0;i<blossoms.length;i++){
      const {p,q,scale}=blossoms[i]
      const h=heart.clone().add(p), delay=max(0,(p.y-.98)*.43)
      const a=show*ease(elapsed,delay,delay+.76), s=behind?.16:1
      put(buds,i,h,q,V(.091,.16,.091).multiplyScalar((1-a)*s))
      if(blooms.visible)put(blooms,i,h,q,s*scale*a*(1+.036*sin(t*1.24+i)))
    }
    refresh(blooms,buds)
    petals.visible=show>.001 && !behind
    if(!petals.visible)return
    for(let i=0;i<59;i++) {
      const u=((elapsed-1.13-i*.1)/5.64)%1, a=2.4*i
      const p=heart.clone().add(V(4.77*sin(a),7.44+.89*sin(i),3.1*cos(a)))
      const target=i<4 ? rail(f,i%2?1:-1,sin(i*4)*.77) : V(x+4.3*sin(a*.75),heightAt(x,z),z+5*cos(a*.61))
      const progress=i<4 ? ease(elapsed,1.1+.53*i,6.6+.53*i) : max(0,u)
      p.lerp(target,progress)
      p.x+=sin(PI*progress)*1.02*sin(t*2+i)
      p.z+=sin(PI*progress)*.81*cos(t*1.64+i)
      const s=show*ease(progress,0,.09)*(i<4?1:1-ease(progress,.83,1))
      put(petals,i,p,spin(3.67*t*(1-progress),i+t,2*t*(1-progress)),V(.118,.023,.068).multiplyScalar(s))
    }
    refresh(petals)
  }
}

const hollow:Site = g=>{
  const rng=random(492)
  // Two low, mossy banks of mushrooms frame the path through the glade.
  const bank=new Model()
  for(let j=0;j<54;j++){
    const a=tau*rng(), r=4.45+rng()*3.6
    const x=63+sin(a)*r, z=-60+cos(a)*r
    if(abs(z+60-(x-63)*.43)<1.94)continue
    const p=V(x,heightAt(x,z),z)
    bank.ball([0x196a61,0x488954,0x277158][j%3],p,.58,.23,.38,spin(0,a),round)
    for(let k=0;k<3;k++){
      const s=(.24+rng()*.39)
      const base=p.clone().add(V(.82*(rng()-.5),.12,.46*(rng()-.5)))
      const cap=base.clone().add(V(.12*s,s,0))
      bank.link(0xb3daba,base,cap,.13*s,.06*s)
      bank.ball([0x7bd5ce,0x88a5fb,0xa798e7][k],cap,.45*s,.28*s,.45*s,spin(0,0,-.13),round)
      for(let i=0;i<4;i++) bank.ball(0xd8fff4,cap.clone().add(V(.24*s*sin(i*1.57),.21*s,.24*s*cos(i*1.57))),.051*s,.056*s,.051*s,spin(),nut)
    }
  }
  bank.build(g,false)
  const n=176
  const bugs=batch(g,nut,n,new T.MeshBasicMaterial())
  // A radial alpha profile produces a small luminous core with a soft halo.
  const side=48, data=new Uint8Array(4*side*side)
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const r=Math.hypot(x+.5-side/2,y+.5-side/2)/(side/2)
    data.set([255,255,255,Math.round(255*max(0,1-r)**3)],4*(y*side+x))
  }
  const halo=new T.DataTexture(data,side,side)
  halo.needsUpdate=true
  halo.magFilter=T.LinearFilter
  const glow=batch(g,new T.PlaneGeometry(2,2),n,new T.MeshBasicMaterial({
    map:halo,transparent:true,opacity:.87,depthWrite:false,blending:T.AdditiveBlending
  }))
  const swarm=Array.from({length:n},(_,i)=>{
    const a=rng()*tau, r=i<2?1.38:2.56+10*rng()
    const x=63+sin(a)*r, z=-60+cos(a)*r
    bugs.setColorAt(i,paint.setHex(i%5===0 ? 0xacffff : 0xfffbb0))
    glow.setColorAt(i,paint.setHex(i%5===0 ? 0x51faff : 0xefff36))
    return {x,z,h:heightAt(x,z)+.48+rng()*(i<2?1.6:4.8),r}
  })
  const facing=spin(-.57)
  return ({t,x,z,elapsed,show})=>{
    bugs.count=glow.count=show>0?n:2
    const baseHeight=heightAt(x,z)
    for(let i=0;i<bugs.count;i++){
      const b=swarm[i]
      const phase=t*.81+i*2.38
      const u=elapsed-b.r*.23+1
      const lift=i<2?1:show*ease(u,0,2.48)
      const p=V(x+.74*sin(i*2.38),baseHeight+.126,z+.74*cos(i*2.38))
      p.lerp(V(b.x+.68*sin(phase),b.h+.39*cos(phase*1.66),b.z+.73*cos(phase)),lift)
      if(i>=2)p.y+=1.24*sin(PI*lift)
      const k=(i<2?1.16:ease(u,.25,.91)*show)*(.66+.34*cos(phase*2.44))
      put(bugs,i,p,facing,(i<2?.11:.068)*k)
      put(glow,i,p,facing,(i<2?1.24:.94)*k)
    }
    refresh(bugs,glow)
  }
}

export function createSpots(scene:T.Scene) {
  const sites=[mill,meadow,lake,pier,garden,hollow]
  const stops=sites.map((make,index)=>{
    const group=new T.Group()
    group.name=spots[index].name
    scene.add(group)
    const draw=make(group)
    let lastElapsed=0, closeTime=2
    return (t:number,dt:number,x:number,z:number,yaw:number,active:number,elapsed:number)=>{
      const {x:cx,z:cz}=spots[index], on=active===index
      group.visible=(x-cx)**2+(z-cz)**2<(index===0||index===4?65:38)**2
      if(!group.visible)return
      if(on){
        lastElapsed=elapsed
        closeTime=0
      }else closeTime=min(2,closeTime+dt)
      const show=ease(lastElapsed,0,1.16)*(1-ease(closeTime,0,1.72))
      draw({t,dt,x,z,yaw,elapsed:lastElapsed+closeTime,show})
    }
  })
  return {
    update(t:number,dt:number,x:number,z:number,yaw:number,active:number,elapsed:number){
      for(const draw of stops)draw(t,dt,x,z,yaw,active,elapsed)
    }
  }
}
