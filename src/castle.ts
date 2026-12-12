import * as T from 'three'
import {heightAt} from './world'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const pi = Math.PI, tau = pi * 2
const cream = 0xffdda0, ivory = 0xfff1c7, timber = 0x7f3d2e, oak = 0xc6773e
const red = 0xe74924, rose = 0xff7130, wine = 0x8d281e, teal = 0x158288, blue = 0x13465b
const iron = 0x253748, copper = 0xc5632e, brass = 0xf5ac3d, sun = 0xffef85
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const up = vec(0, 1, 0)
const ease = (value: number, a: number, b: number) => T.MathUtils.smoothstep(value, a, b)
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .68, metalness: .08 })

// One coloured mesh per rigid assembly, including all the small fasteners and trim.
class Assembly {
  private pieces: T.BufferGeometry[] = []
  put(shape: T.BufferGeometry, tint: number, x: number, y: number, z: number, rx=0, ry=0, rz=0) {
    const g = shape.index ? shape.toNonIndexed() : shape
    const count = g.getAttribute('position').count
    const rgb = new Float32Array(count * 3)
    const c = new T.Color(tint)
    if (tint === sun) c.multiplyScalar(1.8)
    for (let i = 0; i < count; ++i) c.toArray(rgb, i * 3)
    g.deleteAttribute('uv')
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z)
    this.pieces.push(g)
  }
  box(tint: number,x: number,y: number,z: number,w: number,h: number,d: number,round=0,rz=0,ry=0) {
    const g = round ? new RoundedBoxGeometry(w,h,d,1,round) : new T.BoxGeometry(w,h,d)
    this.put(g,tint,x,y,z,0,ry,rz)
  }
  drum(tint: number,x: number,y: number,z: number,r: number,h: number,top=r,axis='y',n=16) {
    this.put(new T.CylinderGeometry(top,r,h,n), tint,x,y,z,axis==='z'?pi/2:0,0,axis==='x'?pi/2:0)
  }
  bead(tint: number,x: number,y: number,z: number,r: number) {
    this.put(new T.SphereGeometry(r,10,6),tint,x,y,z)
  }
  pipe(tint: number,r: number,...points: T.Vector3[]) {
    this.put(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*4,r,8),tint,0,0,0)
  }
  build(parent: T.Object3D,x=0,y=0,z=0) {
    const geometry = mergeGeometries(this.pieces)
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x,y,z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    this.pieces = []
    return mesh
  }
}

function cog(parent: T.Object3D, x: number, y: number, z: number, radius: number) {
  const a = new Assembly()
  a.put(new T.TorusGeometry(.75,.12,6,24),brass,0,0,0)
  for(let i=0;i<12;i++){
    const t = tau*i/12
    a.box(copper,Math.cos(t)*.89,Math.sin(t)*.89,0,.23,.23,.21,0,t)
    if(i<3) a.box(brass,0,0,0,.16,1.55,.14,0,i*pi/3)
  }
  a.drum(iron,0,0,0,.34,.27,.34,'z')
  a.drum(brass,0,0,0,.2,.35,.2,'z',6)
  const gear = a.build(parent,x,y,z)
  gear.scale.setScalar(radius)
  return gear
}

function roundTower(a: Assembly, x: number, z: number, r: number, h: number, color: number) {
  a.drum(color,x,h/2,z,r,h)
  for(const y of [.08, h-.5,h-.085]){
    a.drum(timber,x,y,z,r+.036,.08)
    a.drum(brass,x,y+.045,z,r+.045,.026)
  }
  for(let k=0;k<8;k++){
    const t = k*pi/4
    const panel = (c:number,y:number,depth:number,w:number,height:number) =>
      a.box(c,x+Math.sin(t)*(r+depth),y,z+Math.cos(t)*(r+depth),w,height,.035,0,0,t)
    panel(blue,h-.288,0,.185,.326)
    panel(sun,h-.28,.02,.125,.23)
    panel(timber,h-.26,.04,.14,.026)
    panel(cream,h-.428,.035,.225,.045)
    if(h>1.3) {
      panel(blue,h-.813,.002,.158,.33)
      panel(brass,h-.813,.018,.093,.26)
    }
  }
}

// The clock house has two opening roof leaves. Each course has its own raised lip.
function makeHouse(parent:T.Group) {
  const a = new Assembly()
  a.box(cream,0,.60,.12,1.3,1.25,1.5,.055)
  const gable = new T.Shape()
  gable.moveTo(-.67,1.16)
  gable.lineTo(.67,1.16)
  gable.lineTo(0,1.91)
  gable.closePath()
  a.put(new T.ExtrudeGeometry(gable,{depth:1.52,bevelEnabled:false}),ivory,0,0,-.64)
  for(const s of [-1,1]){
    const z = .12+s*.76
    a.box(timber,0,1.115,z,1.38,.092,.092)
    a.box(timber,0,.127,z,1.39,.14,.102)
    a.box(timber,s*.607,.62,.12,.09,1.21,1.59)
    for(const q of [-1,1]){
      a.box(timber,q*.327,1.52,z,.092,1.09,.095,0,q*.737)
      const x = q*.399
      a.box(timber,x,.665,z,.292,.531,.081,.035)
      a.box(sun,x,.68,z+s*.052,.218,.406,.041)
      a.box(teal,x,.714,z+s*.081,.24,.034,.032)
      a.box(teal,x,.65,z+s*.081,.026,.447,.032)
      a.box(oak,x,.379,z+s*.058,.344,.069,.142,.02)
    }
    a.box(blue,0,.371,z,.361,.624,.089,.03)
    a.drum(blue,0,.688,z,.181,.083,.181,'z')
    a.drum(sun,0,.675,z+s*.055,.1,.048,.1,'z')
    a.bead(brass,.119,.399,z+s*.064,.039)
    a.drum(timber,0,1.283,z+s*.043,.315,.145,.315,'z',32)
    a.drum(brass,0,1.283,z+s*.127,.276,.051,.276,'z',32)
    a.drum(ivory,0,1.283,z+s*.157,.224,.028,.224,'z',32)
    for (let i=0;i<12;i++){
      const t = i*pi/6
      a.box(timber,.187*Math.cos(t),1.283+.187*Math.sin(t),z+s*.176,.042,.022,.019,0,t)
    }
    a.box(blue,.052,1.332,z+s*.184,.041,.157,.023,0,-.83)
    a.box(blue,-.062,1.309,z+s*.185,.042,.14,.026,0,1.16)
    a.bead(copper,0,1.283,z+s*.202,.038)
  }
  a.drum(red,0,1.937,.12,.079,1.94,.079,'z')
  a.bead(brass,0,1.94,1.073,.067)
  a.build(parent)
  return [-1,1].map(s=>{
    const roof = new Assembly()
    roof.box(wine,s*.578,0,0,1.17,.106,1.817,.022)
    for(let i=0;i<6;i++){
      const dx = s*(1.08-i*.188)
      roof.box([red,rose,0xe65320][i%3],dx,.068,0,.212,.084,1.85,.022)
      for(let j=0;j<7;j++){
        const z=(j-3)*.251+(i%2?.052:-.047)
        roof.box(i%3===1?0xef5b28:0xd13522,dx,.113,z,.177,.013,.014)
      }
    }
    roof.box(brass,1.155*s,-.01,0,.046,.072,1.884)
    for(const z of [-.932,.932]) roof.box(wine,.579*s,0,z,1.165,.127,.055,.014)
    return roof.build(parent,0,1.902,.12)
  })
}

function makeDetails(parent:T.Group){
  const a = new Assembly()
  // Wooden, riveted hull on a flared engine bell.
  a.drum(iron,0,-.396,0,.52,.33,.91)
  a.drum(copper,0,-.399,0,.772,.095,.817)
  a.drum(brass,0,-.546,0,.594,.061)
  a.box(blue,0,-.228,0,2.55,.243,1.868,.11)
  a.box(copper,0,-.252,0,2.601,.077,1.904,.035)
  a.box(timber,0,-.046,0,2.712,.133,2.121,.052)
  for(let i=-6;i<=6;i++){
    a.box(i%2===0?oak:0xd58b4d,i*.202,.023,0,.197,.052,2.052,.011)
    for(const s of [-1,1]) a.drum(brass,i*.185,-.222,.956*s,.034,.035,.034,'z',8)
  }
  for(const s of [-1,1]){
    a.box(brass,0,-.058,1.071*s,2.52,.04,.031)
    a.box(blue,0,-.173,.971*s,.8,.385,.135,.064)
  }
  a.build(parent)
  // Turrets slide on short steel skids over the deck, ahead of the roof opening.
  const port = new T.Group(), starboard = new T.Group()
  parent.add(port,starboard)
  function skid(s:number){
    a.box(blue,.824*s,.064,0,1.007,.069,1.857,.023)
    for(const dz of [-.83,.83]) a.box(brass,.839*s,.103,dz,1.011,.037,.074)
  }
  skid(-1)
  const x=-.922,z=-.431
  roundTower(a,x,z,.465,1.788,cream)
  a.drum(wine,x,1.808,z,.621,.129,.577)
  // Overlapping shingles on a tapering, slightly curved spire.
  for(let i=0;i<7;i++){
    const f=(j:number)=>.044+.582*(1-j/7)**1.49
    a.drum([red,0xef5628,0xf65e25][i%3],x,1.936+.133*i,z,f(i),.152,f(i+1)-.027)
    a.drum(wine,x,1.866+.133*i,z,f(i),.025)
  }
  a.bead(brass,x,2.833,z,.098)
  a.drum(brass,x,3.014,z,.021,.403)
  a.bead(brass,x,3.222,z,.047)
  // Side boiler with a glowing porthole and copper elbows.
  a.drum(teal,-.949,.457,.437,.344,.775,.344,'z')
  for(const zz of [.143,.574,.789]) a.drum(brass,-.949,.457,zz,.366,.048,.366,'z')
  a.drum(blue,-.949,.457,.828,.294,.069,.294,'z')
  a.drum(copper,-.949,.457,.88,.212,.093,.212,'z')
  a.drum(sun,-.949,.457,.94,.141,.032,.141,'z')
  a.pipe(copper,.071,vec(-1.208,.48,.578),vec(-1.251,.823,.511),vec(-1.244,1.001,.276),vec(-1.1,.993,-.245))
  a.pipe(brass,.042,vec(-.904,.598,.64),vec(-.906,.961,.497),vec(-.862,1.037,-.223))
  a.build(port)
  skid(1)
  const domeX = 1.012
  roundTower(a,domeX,.478,.363,1.008,ivory)
  a.drum(blue,domeX,1.015,.478,.468,.124,.455)
  const profile=[[.46,0],[.479,.04],[.401,.1],[.371,.24],[.323,.328],[.126,.437],[.052,.57],[0,.58]]
  a.put(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),20),teal,domeX,1.06,.478)
  a.drum(brass,domeX,1.103,.478,.481,.035)
  a.bead(brass,domeX,1.658,.478,.088)
  a.drum(brass,domeX,1.731,.478,.019,.182)
  a.box(blue,.907,.504,-.373,.759,.922,.855,.085)
  for(let i=0;i<5;i++) a.box(brass,1.297,.24+i*.124,-.378,.059,.052,.587,.019)
  a.pipe(copper,.087,vec(1.2,.35,-.683),vec(1.374,.547,-.625),vec(1.361,1.066,-.496),vec(.998,1.249,-.444))
  for(const [cx,cz,top,r] of [[1.102,-.321,2.373,.155],[.833,-.716,1.955,.125]]){
    a.drum(copper,cx,(.5+top)/2,cz,r*1.34,top-.5,r)
    for(const y of [.97,1.357,top-.217,top-.061]){
      a.drum(y===top-.061?blue:brass,cx,y,cz,r*1.403,.096)
    }
    a.drum(brass,cx,top-.024,cz,r*1.474,.07)
    a.drum(iron,cx,top+.014,cz,r*1.095,.02)
  }
  a.pipe(brass,.064,vec(.674,.473,-.718),vec(.787,.63,-.895),vec(1.156,.584,-.828),vec(1.153,.438,-.572))
  a.build(starboard)
  const flag = new Assembly()
  const shape = new T.Shape()
  shape.moveTo(0,.009); shape.lineTo(-.528,.064); shape.lineTo(-.399,-.062)
  shape.lineTo(-.555,-.168); shape.lineTo(0,-.225); shape.closePath()
  flag.put(new T.ExtrudeGeometry(shape,{depth:.023,bevelEnabled:false}),red,0,0,0)
  flag.box(sun,-.154,-.088,.01,.093,.093,.035,0,pi/4)
  return {flag:flag.build(port,x,3.152,z),port,starboard}
}

function makeWing(body:T.Group,s:number){
  const a=new Assembly()
  // Planks stow flat in a slot below the cabin. The handrail rides on the outer plank.
  for(let i=0;i<7;i++){
    a.box(i%2?0xde9653:0xc3773d,-s*(.091+i*.169),-.094,0,.165,.087,2.01,.012)
  }
  a.box(timber,0,-.053,0,.084,.187,2.012,.024)
  a.box(brass,0,.421,0,.075,.064,2.032,.019)
  a.box(blue,0,.177,0,.041,.039,2.04)
  for(let i=-3;i<=3;i++){
    const z=i*.327
    a.drum(blue,0,.204,z,.029,.415)
    a.drum(brass,0,.04,z,.051,.096)
    if(Math.abs(i)===3){
      // Inset corner lanterns keep the entire balcony inside the obstacle clearance.
      const lx=-s*.107
      a.drum(blue,lx,.502,z,.085,.177,.109,'y',6)
      a.drum(sun,lx,.529,z,.103,.113,.101,'y',6)
      a.drum(copper,lx,.627,z,.136,.103,.029,'y',6)
      a.bead(brass,lx,.69,z,.038)
    }
  }
  const wing=a.build(body)
  const railing=new Assembly()
  for(const z of [-1,1]){
    railing.box(brass,s*.5,.421,z,1,.066,.072,.019)
    railing.box(blue,s*.5,.177,z,1,.036,.048)
    railing.box(timber,s*.5,-.102,z,1,.123,.071)
    for(let i=0;i<3;i++) railing.drum(blue,s*(.038+i*.326),.164,z,.026,.504)
    // Two diagonals run out with the balcony.
    railing.box(copper,.51*s,-.227,z,1.044,.052,.055,0,s*.21)
    railing.box(brass,.5*s,-.223,z,1.025,.04,.046,0,-s*.22)
  }
  const rails = railing.build(body,s*1.313,0,0)
  const crank = cog(body,s*1.028,-.148,1.021,.189)
  const arm = new Assembly()
  arm.box(blue,0,0,0,.082,1,.064,.012)
  arm.box(brass,0,0,.033,.037,.917,.028)
  const rod=arm.build(body)
  const start=vec(),end=vec()
  return (slide:number,rotation:number)=>{
    wing.position.x = s*(1.447+1.013*slide)
    rails.scale.x = Math.abs(wing.position.x)-1.313
    crank.rotation.z = -rotation*s
    start.set(crank.position.x+Math.sin(rotation)*.141*s,crank.position.y+Math.cos(rotation)*.141,1.087)
    end.set(wing.position.x,-.083,1.087)
    connect(rod,start,end)
  }
}

const axis = vec()
function connect(part:T.Mesh, from:T.Vector3, to:T.Vector3) {
  part.position.lerpVectors(from,to,.5)
  axis.subVectors(to,from)
  part.scale.y=axis.length()
  part.quaternion.setFromUnitVectors(up,axis.normalize())
}

function makeLeg(root:T.Group, body:T.Group, s:number) {
  const boot = new Assembly()
  boot.box(iron,0,.066,-.045,.507,.128,.778,.055)
  boot.box(copper,0,.137,-.045,.469,.114,.714,.047)
  boot.box(blue,0,.184,-.117,.415,.127,.521,.054)
  for(const x of [-.161,0,.161]) boot.box(brass,x,.171,-.325,.116,.087,.218,.028)
  boot.drum(iron,0,.201,0,.134,.486,.134,'x')
  boot.drum(brass,0,.201,0,.082,.517,.082,'x',8)
  const foot=boot.build(root)
  const joint=new Assembly()
  joint.drum(blue,0,0,0,.177,.343,.177,'x')
  joint.drum(copper,0,0,0,.143,.39,.143,'x')
  joint.drum(brass,0,0,0,.091,.426,.091,'x',8)
  joint.drum(iron,0,0,0,.044,.441,.044,'x',6)
  const knee=joint.build(root)
  const femur = new Assembly()
  femur.drum(iron,0,0,0,.091,1)
  femur.drum(copper,0,.095,0,.131,.557,.151)
  for(const y of [-.176,.265]) femur.drum(brass,0,y,0,.159,.084)
  for(const x of [-.116,.116]) femur.drum(blue,x,.062,0,.042,.828)
  const upper=femur.build(root)
  const shin = new Assembly()
  shin.box(iron,0,0,0,.171,.993,.126,.029)
  for(const x of [-.094,.094]){
    shin.drum(brass,x,0,0,.034,.891)
    shin.drum(copper,x,.125,0,.063,.419)
  }
  shin.drum(blue,0,-.23,0,.133,.139)
  shin.drum(brass,0,-.275,0,.145,.044)
  const lower=shin.build(root)
  const hip=vec(), heel=vec(), bend=vec(), segment=vec()
  // The stance foot moves opposite to the hull at exactly the world speed.
  // The other foot clears the ground, swings forwards, then settles heel first.
  return (cycle:number,walk:number,fold:number)=>{
    const p=(cycle+(s>0?.5:0))%1
    const swing=p<.5 ? 0 : Math.sin((p-.5)*tau)
    const z=walk*(p<.5 ? (p-.25)*2.2 : .55-1.1*ease(p,.5,1))
    const x=s*(.704+.195*fold+.064*walk*swing)
    const cos=Math.cos(root.rotation.y), sin=Math.sin(root.rotation.y)
    const ground=heightAt(root.position.x+x*cos+z*sin,root.position.z+z*cos-x*sin)
    const offset=T.MathUtils.clamp(ground-root.position.y,-.138,.148)
    foot.position.set(x,offset+walk*swing*.328,z)
    foot.rotation.x=-swing*walk*Math.cos(p*tau)*.341
    hip.set(s*.702,-.287,-.061).applyMatrix4(body.matrix)
    heel.copy(foot.position)
    heel.y+=.201
    segment.subVectors(hip,heel)
    const flex=Math.sqrt(Math.max(.01,.841*.841-segment.lengthSq()/4))
    segment.normalize()
    bend.set(s*.637,0,1)
    bend.addScaledVector(segment,-bend.dot(segment)).normalize()
    knee.position.lerpVectors(hip,heel,.5).addScaledVector(bend,flex)
    // Tuck the knee horizontally into the underside recess during the final descent.
    const tuck=ease(fold,.66,.98)
    knee.position.y=T.MathUtils.lerp(knee.position.y,.231+offset*.5,tuck)
    knee.position.x=T.MathUtils.lerp(knee.position.x,s*1.037,tuck)
    knee.position.z=T.MathUtils.lerp(knee.position.z,.746,tuck)
    connect(upper,knee.position,hip)
    connect(lower,heel,knee.position)
  }
}

// Emit in world coordinates so a wisp stays behind when the castle turns.
function makeSteam(scene:T.Scene,body:T.Group) {
  const capacity=16
  const clouds = new T.InstancedMesh(
    new T.IcosahedronGeometry(1,1),
    new T.MeshBasicMaterial({color:0xfff9e9,transparent:true,opacity:.57,depthWrite:false}),capacity)
  scene.add(clouds)
  clouds.frustumCulled=false
  const particles=Array.from({length:capacity},()=>({center:vec(),age:10,side:0,seed:0}))
  const matrix=new T.Matrix4()
  let next=0, lastStep=0, delay=.105
  function emit(x:number,y:number,z:number,side:number,time:number){
    const p=particles[next]
    p.center.set(x,y,z).applyMatrix4(body.matrixWorld)
    p.age=0
    p.side=side
    p.seed=time*42+next
    next=(next+1)%capacity
  }
  return (time:number,dt:number,distance:number,moving:boolean)=>{
    delay-=dt
    const step=Math.floor(distance/1.1)
    if(delay<=0 || step!==lastStep){
      body.updateWorldMatrix(true,false)
      emit(1.102,2.412,-.321,1,time)
      if(step!==lastStep || !moving) emit(.833,2.004,-.716,-1,time)
      lastStep=step
      delay=moving ? .234 : .674
    }
    let used=0
    for(const p of particles){
      p.age+=dt
      const t=p.age/1.52
      if(t>=1) continue
      const radius=(.051+.196*ease(t,0,.67))*(1-ease(t,.57,1))
      const c=p.center
      matrix.makeScale(radius,radius*.904,radius)
      matrix.setPosition(c.x+t*(.739+.182*Math.sin(p.seed)),c.y+t*1.421,c.z+t*(.195*p.side+.15*Math.cos(p.seed)))
      clouds.setMatrixAt(used++,matrix)
    }
    clouds.count=used
    clouds.instanceMatrix.needsUpdate=true
  }
}

export function createCastle(scene:T.Scene){
  const root = new T.Group()
  const body = new T.Group()
  root.add(body)
  scene.add(root)
  const {flag,port,starboard}=makeDetails(body)
  const roof=makeHouse(body)
  const gears=[cog(body,0,-.169,1.067,.254),cog(body,-.376,-.161,1.069,.151),cog(body,0,-.17,-1.062,.25)]
  const legs=[makeLeg(root,body,-1),makeLeg(root,body,1)]
  const wings=[makeWing(body,-1),makeWing(body,1)]
  const steam=makeSteam(scene,starboard)
  let gait=0, idleSpin=0
  function update(time:number,dt:number,distance:number,moving:boolean,openness:number) {
    const fold=ease(openness,.025,.587)
    const slide=ease(openness,.401,.987)
    const cycle=(distance/2.2)%1, phase=tau*cycle
    gait=T.MathUtils.damp(gait,moving?1:0,moving?13:19,dt)
    const walk=gait*(1-ease(openness,0,.138))
    const sway=Math.sin(phase)*walk
    const bounce=(.5-.5*Math.cos(phase*2))*walk
    body.position.set(.081*sway,1.848-1.249*fold+.084*bounce,0)
    body.rotation.set(.012*walk*Math.sin(phase*2),.043*walk*Math.cos(phase),-.043*sway)
    body.updateMatrix()
    for(const leg of legs) leg(cycle,walk,fold)
    idleSpin+=dt*(.141+fold*.283)
    const spin=idleSpin+distance*1.814+openness*tau
    gears[0].rotation.z=spin
    gears[1].rotation.z=-spin*1.666+pi/12
    gears[2].rotation.z=-spin
    for(const wing of wings) wing(slide,spin)
    const outward=.54*ease(openness,.438,.878)
    port.position.x=-outward
    starboard.position.x=outward
    const angle=.779-.438*ease(openness,.541,.956)
    roof[0].rotation.z=angle
    roof[1].rotation.z=-angle
    flag.rotation.y=.28*Math.sin(time*3.6)+.104*Math.sin(time*6.43)+walk*.539
    flag.rotation.z=.074*Math.cos(time*4.324)
    steam(time,dt,distance,moving)
  }
  return {root,update}
}
