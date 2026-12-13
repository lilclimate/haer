import * as T from 'three'
import {heightAt} from './world'
import type {Journey} from './game'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const pi = Math.PI, tau = pi * 2
const cream = 0xffdda0, ivory = 0xfff1c7, timber = 0x7f3d2e, oak = 0xc6773e
const red = 0xcf4226, rose = 0xee5927, wine = 0x8d281e, teal = 0x158288, blue = 0x13465b
const iron = 0x253748, copper = 0xc5632e, brass = 0xf5ac3d, sun = 0xffef85
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const up = vec(0, 1, 0)
const ease = (value: number, a: number, b: number) => T.MathUtils.smoothstep(value, a, b)
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .68, metalness: .08 })
// Brass and copper pick up a small moving reflection from the water below.
// Restrict it to their two vertex colours so the wooden houses stay matte.
const reflection={value:new T.Vector2()}
material.onBeforeCompile=shader=>{
  shader.uniforms.reflection=reflection
  shader.fragmentShader='uniform vec2 reflection;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float polished=1.-step(.017,min(distance(vColor.rgb,vec3(.913,.412,.047)),
        distance(vColor.rgb,vec3(.558,.125,.027))));
      roughnessFactor-=.31*polished;`)
    .replace('#include <opaque_fragment>',`float ripple=.5+.5*sin(5.*vViewPosition.y+3.*vViewPosition.x+reflection.x*2.3);
      outgoingLight+=polished*reflection.y*vec3(.08,.39,.45)*(.35+.65*ripple)*smoothstep(-.37,.67,-normal.y);
      #include <opaque_fragment>`)
}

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
  a.box(0xb96b3c,0,.60,.12,1.3,1.25,1.5,.055)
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
        roof.box(i%3===1?0xdd4d28:0xbe321e,dx,.113,z,.177,.013,.014)
      }
    }
    roof.box(brass,1.155*s,-.01,0,.046,.072,1.884)
    for(const z of [-.932,.932]) roof.box(wine,.579*s,0,z,1.165,.127,.055,.014)
    return roof.build(parent,0,1.902,.12)
  })
}

// Service hatches, cinch rings and riveted sheet-metal patches follow the
// curvature of the boiler. The front of the castle faces local -Z.
function makeBoiler(body:T.Group) {
  const a=new Assembly()
  const profile=[[0,-.59],[.78,-.59],[1.05,-.46],[1.24,-.22],[1.29,.05],[1.23,.32],[1.02,.555],[0,.555]]
  a.put(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32),0x485565,0,0,0)
  for(const [y,r] of [[-.51,.972],[-.23,1.256],[.31,1.246],[.508,1.114]]){
    a.drum(iron,0,y,0,r,.068,r,'y',32)
    a.drum(y<0?copper:brass,0,y,0,r+.012,.024,r+.012,'y',32)
  }
  for(let i=0;i<24;i++){
    const t=tau*i/24, x=Math.sin(t),z=Math.cos(t)
    if(i%4===2||i===15||i===22) {
      a.box(i===15?teal:0xad4d34,x*1.279,.04,z*1.279,.319,.385,.062,.024,0,t)
      for(const q of [-1,1])for(const h of [-.091,.175]){
        a.bead(brass,1.311*x+q*.101*z,h,1.311*z-q*.101*x,.022)
      }
    }else{
      a.box(iron,1.284*x,.051,1.284*z,.046,.541,.032,0,0,t)
      for(const h of [-.164,.268])a.bead(brass,1.293*x,h,1.293*z,.025)
    }
  }
  a.drum(iron,0,.052,-1.238,.478,.191,.474,'z',24)
  a.drum(copper,0,.052,-1.34,.425,.058,.425,'z',24)
  a.drum(blue,0,.052,-1.384,.336,.048,.335,'z',24)
  a.drum(sun,0,.052,-1.408,.275,.046,.275,'z',24)
  for(let i=-2;i<=2;i++){
    a.box(iron,.103*i,.052,-1.438,.049,.555-.039*i*i,.056)
  }
  for(let i=0;i<12;i++){
    const t=i*pi/6
    a.bead(brass,.382*Math.cos(t),.052+.382*Math.sin(t),-1.367,.026)
  }
  for(const s of [-1,1]){
    a.box(iron,s*.735,.521,0,1.525,.17,2,.073)
    a.box(oak,s*.735,.582,0,1.551,.095,2.031,.036)
    a.pipe(copper,.078,vec(s*.57,-.196,-1.09),vec(s*.626,-.093,-1.263),
      vec(s*.726,.401,-1.23),vec(s*1.14,.523,-.78))
    a.drum(brass,s*.65,.073,-1.257,.115,.064)
  }
  // A padded inspection ladder on the rear, kept clear of the gear train.
  for(const x of [.487,.893]){
    a.pipe(copper,.037,vec(x,-.409,.726),vec(x,-.363,1.235),vec(x,.761,1.241),vec(x,.8,.832))
  }
  for(let i=0;i<6;i++)a.drum(brass,.69,-.272+.18*i,1.251,.036,.438,.036,'x',10)
  a.build(body)
}

// The original clock house sits among crooked, cantilevered timber rooms.
// Build the roof layers separately from the furnace and the folding balcony.
function makeRoom(parent:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,skew:number,wood:number){
  const room=new T.Group(),a=new Assembly()
  room.position.set(x,y,z);room.rotation.z=skew
  parent.add(room)
  a.box(wood,0,h*.5,0,w,h,d,.04)
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      a.box(timber,s*(w*.5-.026),h*.5,k*(d*.5-.026),.077,h,.077)
    }
    for(const j of [.02,h-.03])a.box(timber,0,j,s*d*.5,w+.111,.094,.071)
    for(const q of [-1,1]){
      const xx=w*.204*q,yy=h*.53,zz=s*(d*.5+.023)
      a.box(cream,xx,yy,zz,w*.287,h*.535,.057)
      a.box(sun,xx,yy,zz+s*.033,w*.212,h*.426,.036)
      a.box(timber,xx,yy,zz+s*.062,.031,h*.454,.031)
      a.box(timber,xx,yy,zz+s*.064,w*.271,.039,.032)
      a.box(oak,xx,yy-h*.265,zz+s*.047,w*.351,.054,.154)
    }
    a.box(cream,s*w*.5,h*.54,0,.055,h*.515,d*.57)
    a.box(sun,s*(w*.5+.039),h*.54,0,.034,h*.408,d*.48)
    a.box(blue,s*(w*.5+.055),h*.54,0,.043,h*.408,.048)
    a.box(oak,s*(w*.5+.055),h*.284,0,.128,.062,d*.66)
    a.box(timber,s*w*.21,-.131,0,.072,.483,d*.71,0,-s*.829)
  }
  const tri=new T.Shape()
  tri.moveTo(-w*.5,h);tri.lineTo(.04,h+.413*w);tri.lineTo(w*.5,h);tri.closePath()
  a.put(new T.ExtrudeGeometry(tri,{depth:d,bevelEnabled:false}),0xc07540,0,0,-d*.5)
  for(const s of [-1,1]){
    for(let n=0;n<4;n++){
      const u=n/4
      a.box([wine,red,rose,red][n],s*w*(.535-.594*u),h+w*(.413-.422*(.9-u)),0,w*.229,.081,d+.253,.012,-s*.627)
    }
    a.box(wine,s*w*.614,h-.03,0,.056,.093,d+.272)
  }
  a.drum(copper,0,h+.425*w,0,.047,d+.257,.047,'z')
  a.build(room)
}

const stacks=[
  {x:1.084,z:.857,h:2.557,r:.173},
  {x:-.888,z:.987,h:2.13,r:.122},
  {x:1.462,z:.716,h:2.024,r:.114},
  {x:.723,z:1.012,h:1.696,r:.105}
]
function makeDetails(parent:T.Group){
  const a = new Assembly()
  const port = new T.Group(),starboard=new T.Group()
  parent.add(port,starboard)
  const x=-1.074,z=-.426
  roundTower(a,x,z,.438,1.8,0xb86a3d)
  for(let i=0;i<7;i++){
    const f=(j:number)=>.051+.575*(1-j/7)**1.49
    const u=x-i*.013
    a.drum([red,0xc33f28,0xec592b][i%3],u,1.883+.135*i,z,f(i),.158,f(i+1))
    a.drum(wine,u,1.817+.135*i,z,f(i)+.018,.028)
  }
  a.bead(brass,x-.084,2.791,z,.096)
  a.drum(brass,x-.084,2.946,z,.019,.37)
  a.bead(brass,x-.084,3.137,z,.045)
  a.pipe(copper,.064,vec(-.625,.134,.968),vec(-1.383,.12,.924),vec(-1.647,.546,.316),vec(-1.093,.719,.163))
  a.build(port)
  makeRoom(port,-1.185,.125,.49,.885,.961,.873,.085,0x844228)
  makeRoom(starboard,1.142,.153,-.182,1.087,1.107,1.321,-.109,0x713225)
  makeRoom(starboard,.954,.022,-1.042,.88,.693,.617,.07,teal)
  for(const [i,{x,z,h,r}] of stacks.entries()){
    const tint=[copper,teal,0x935134,blue][i]
    a.drum(tint,x,h*.5,z,r*1.194,h,r)
    a.drum(iron,x,h-.21,z,r*1.063,.317,r*1.236)
    for(const y of [.35,.694,1.179,h-.336,h-.06]){
      a.drum(brass,x,y,z,r*1.323,.063,r*1.323)
    }
    a.drum(copper,x,h,z,r*1.32,.108,r*1.39)
    a.drum(iron,x,h+.058,z,r*1.014,.021)
  }
  a.pipe(brass,.067,vec(.44,.002,1.133),vec(.534,1.087,1.228),vec(1.034,1.223,1.248),vec(1.458,.698,.815))
  a.pipe(copper,.046,vec(-.348,0,1.069),vec(-.43,.557,1.141),vec(-.784,.845,1.15),vec(-.91,1.145,.981))
  a.build(parent)
  const flag = new Assembly(),shape = new T.Shape()
  shape.moveTo(0,.009); shape.lineTo(-.528,.064); shape.lineTo(-.399,-.062)
  shape.lineTo(-.555,-.168);shape.lineTo(0,-.225);shape.closePath()
  flag.put(new T.ExtrudeGeometry(shape,{depth:.023,bevelEnabled:false}),red,0,0,0)
  flag.box(sun,-.154,-.088,.01,.093,.093,.035,0,pi/4)
  return {flag:flag.build(port,x-.084,3.086,z),port,starboard}
}

// A front veranda runs out of the recess below the furnace hatch. Its
// hinged struts support the leading edge while the side wings unfold.
function makePorch(body:T.Group){
  const a=new Assembly()
  for(let n=0;n<7;n++)a.box(n%2?oak:0xdb9151,0,-.408,.183*n,1.489,.09,.174,.012)
  a.box(timber,0,-.427,-.077,1.599,.14,.092,.015)
  a.box(brass,0,.008,-.096,1.596,.061,.077)
  for(let n=-3;n<=3;n++)a.drum(blue,n*.255,-.215,-.082,.027,.416)
  const deck=a.build(body)
  const arms=[-1,1].map(s=>{
    a.box(copper,0,0,0,.108,1,.083)
    a.box(brass,s*.037,0,0,.054,.758,.088)
    return {mesh:a.build(body),from:vec(s*.698,-.521,-.636),to:vec(s*.698,-.392,0)}
  })
  return (slide:number)=>{
    deck.position.z=-1.397-.891*slide
    for(const {mesh,from,to} of arms){to.z=deck.position.z;connect(mesh,from,to)}
  }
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

// The two blades hinge down along the tiles. Only extend the outer sections
// after the brass shaft has cleared the turret and its flagpole.
function makeRotor(body:T.Group){
  const a=new Assembly()
  const z=.24
  a.drum(blue,0,1.96,z,.204,.27,.156)
  a.drum(brass,0,2.067,z,.19,.067)
  for(const s of [-1,1]) a.pipe(copper,.039,vec(.28*s,1.694,z),vec(.239*s,1.978,z),vec(.114*s,2.039,z))
  a.build(body)
  a.drum(iron,0,.5,0,.092,1,.066)
  for(const y of [.08,.44,.8,.93]) a.drum(brass,0,y,0,.112,.052)
  const shaft=a.build(body,0,2.05,z)
  a.drum(copper,0,0,0,.156,.19)
  a.drum(brass,0,.083,0,.186,.058)
  a.bead(brass,0,.117,0,.114)
  a.drum(blue,0,-.073,0,.17,.053)
  for(const s of [-1,1]) a.drum(brass,s*.16,0,0,.086,.243,.086,'z',8)
  const hub=a.build(body,0,2.21,z)
  const blades=[-1,1].map(s=>{
    const blade=new T.Shape()
    blade.moveTo(0,-.07)
    blade.bezierCurveTo(.72,-.12,1.91,-.374,3.22,-.21)
    blade.quadraticCurveTo(3.76,0,3.22,.21)
    blade.bezierCurveTo(2.09,.315,1.09,.185,0,.07)
    a.put(new T.ExtrudeGeometry(blade,{depth:.045,bevelThickness:.013,bevelSize:.014,bevelSegments:1}),brass,0,.021,0,pi/2)
    a.box(blue,.43,0,0,.86,.085,.163,.03)
    a.box(oak,1.81,0,0,1.99,.078,.341,.032)
    a.box(cream,1.91,0,0,1.66,.082,.048,.012)
    for(const x of [.72,.92]) a.box(brass,x,0,0,.089,.106,.332,.02)
    a.box(ivory,2.955,0,0,.326,.084,.421,.02)
    a.box(red,3.096,0,0,.204,.092,.422,.025)
    const wing=a.build(hub,s*.16,0,0)
    wing.rotation.order='YZX'
    wing.rotation.y=s<0?pi:0
    return wing
  })
  // Partial rim sweeps keep the rotation legible even at low frame rates.
  const streaks=new T.Group()
  hub.add(streaks)
  const blur=new T.MeshBasicMaterial({color:ivory,transparent:true,depthWrite:false,side:T.DoubleSide})
  for(const side of [0,pi])for(const r of [3.21,3.58]){
    const arc=new T.Mesh(new T.RingGeometry(r-.042,r,24,1,side-1.7,1.69),blur)
    arc.rotation.x=-pi/2
    streaks.add(arc)
  }
  let rotation=0,stop:number|undefined
  return (dt:number,roof:number,g:Journey)=>{
    const c=g.change, landing=c?.from==='fly'
    const position=landing?1-c.progress:c?.to==='fly'?c.progress:g.travel==='fly'?1:0
    const mast=ease(position,0,.142)
    const spread=ease(position,.145,.254)
    // Extend the telescoping tips once the hub is clear of nearby roofs.
    const span=.58+.42*ease(g.airborne,.25,.9)
    shaft.scale.y=.16+mast*1.533
    hub.position.y=shaft.position.y+shaft.scale.y
    for(const blade of blades){
      blade.scale.set(.211+(span-.211)*spread,1,.47+.53*spread)
      blade.rotation.z=-roof*(1-spread)
      blade.rotation.x=.219*spread
    }
    const speed=g.rotorSpeed
    if(landing && position<=.34){
      // Coast to the nearest forward half-turn so both hinges line up.
      stop??=rotation
      const end=Math.ceil((stop+1)/pi)*pi
      const u=T.MathUtils.clamp((.34-position)/.125,0,1)
      const coast=10*c.duration*.125
      rotation=T.MathUtils.lerp(stop,end,1-speed)+coast*u*(1-u)**2
    }else{
      stop=undefined
      rotation=position===0?0:(rotation+dt*speed*10)%tau
    }
    hub.rotation.y=rotation
    streaks.visible=speed>0
    streaks.scale.setScalar(span)
    blur.opacity=.43*speed
  }
}

function makeFloats(body:T.Group,s:number){
  const a=new Assembly()
  a.drum(ivory,0,0,0,.367,2.634,.367,'z')
  for(const end of [-1,1]){
    const cap=new T.SphereGeometry(.368,16,10)
    a.put(cap.scale(1,1,1.29),teal,0,0,1.311*end)
    a.drum(red,0,0,1.177*end,.375,.141,.375,'z')
    for(const z of [.82,1.302]) a.drum(brass,0,0,z*end,.389,.093,.389,'z')
    a.box(blue,-s*.158,.309,end*.82,.41,.163,.236,.055)
    a.box(copper,-s*.377,.409,end*.82,.547,.093,.136,.025,-.41*s)
    a.bead(brass,s*.018,.391,end*.82,.086)
  }
  a.drum(iron,s*.345,0,1.017,.103,.598,.103,'x')
  const float=a.build(body)
  for(let i=0;i<6;i++){
    const angle=i*pi/3
    if(i<3) a.put(new T.BoxGeometry(.061,.72,.041),brass,0,0,0,angle)
    a.put(new T.BoxGeometry(.31,.069,.185),i%2?oak:red,0,.349*Math.cos(angle),.349*Math.sin(angle),angle)
  }
  for(const x of [-.098,.098]) a.put(new T.TorusGeometry(.265,.024,6,24),copper,x,0,0,0,pi/2)
  a.drum(blue,0,0,0,.143,.274,.143,'x')
  a.drum(brass,0,0,0,.085,.363,.085,'x',8)
  const wheel=a.build(float,s*.544,.039,1.017)
  // A hinged cover lifts clear before the pontoon slides out. The piston
  // keeps the pontoon down while the legs fold up, also in reverse ashore.
  a.box(blue,s*.047,-.26,0,.105,.544,1.822,.037)
  for(const z of [-.818,.818])a.box(brass,s*.048,-.22,z,.13,.466,.054)
  a.drum(copper,0,0,0,.075,1.934,.076,'z')
  const hatch=a.build(body,s*1.281,.409,0)
  a.drum(iron,0,0,0,.091,1)
  a.drum(brass,0,.174,0,.118,.47)
  const piston=a.build(body),from=vec(s*1.174,.019,-.386),to=vec()
  return (deploy:number,distance:number,tucked:number)=>{
    const stroke=ease(deploy,.16,1)
    hatch.rotation.z=s*ease(deploy,0,.41)*1.035
    float.visible=piston.visible=stroke>0
    float.scale.setScalar(stroke)
    float.position.set(s*(1+.59*stroke),-.21-(.661+1.55*(1-tucked))*stroke,0)
    wheel.rotation.x=-distance*pi/1.1
    to.copy(float.position);to.y+=.32*stroke;to.z-=.386*stroke
    connect(piston,from,to)
  }
}

// Foam stays on the water in world space, including around turns. Each
// paddle stroke leaves a pair of curved wavelets and a short spray.
function makeWake(scene:T.Scene){
  const wave=new T.RingGeometry(.88,1,20,1,.31,2.52).rotateX(pi/2)
  const foam=new T.MeshBasicMaterial({color:0xe1ffff,transparent:true,opacity:.81,side:T.DoubleSide,depthWrite:false})
  const ripples=new T.InstancedMesh(wave,foam,20)
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1),foam,60)
  const swell=new T.RingGeometry(.984,1,64).rotateX(-pi/2)
  const rings=[0,.5].map(()=>new T.Mesh(swell,foam.clone()))
  scene.add(ripples,drops,...rings)
  ripples.frustumCulled=drops.frustumCulled=false
  const marks=Array.from({length:10},()=>({x:0,z:0,yaw:0,at:-10}))
  const matrix=new T.Matrix4(),rotation=new T.Quaternion(),scale=vec(),point=vec()
  let last=0
  return (g:Journey,moving:boolean)=>{
    // The floats still displace a little water while the castle is at rest.
    rings.forEach((ring,i)=>{
      ring.visible=g.travel==='swim'&&!moving&&!g.change
      if(!ring.visible)return
      const u=(g.time/3+i*.5)%1
      ring.position.set(g.x,.025,g.z)
      ring.scale.setScalar(1.6+2.6*u)
      ring.material.opacity=.36*Math.sin(pi*u)
    })
    const beat=Math.floor(g.distance/.55)
    if(moving&&beat!==last){
      Object.assign(marks[beat%marks.length],g.pos,{yaw:g.yaw,at:g.time})
    }
    last=beat
    let nr=0,nd=0
    marks.forEach(({x,z,yaw,at},i)=>{
      const t=g.time-at
      if(t>=1.9)return
      for(const s of [-1,1]){
        const fade=1-ease(t,.26,1.9)
        const place=(dx:number,y:number,dz:number)=>{
          point.set(x+dx*Math.cos(yaw)+dz*Math.sin(yaw),y,z+dz*Math.cos(yaw)-dx*Math.sin(yaw))
        }
        const swell=.12*Math.sin(i*3.81+t*3+s)
        place(s*(1.56+t*.63+swell),.043,1.29+t*.37)
        rotation.setFromAxisAngle(up,yaw+s*(.91+swell))
        scale.set((.32+t*.49+swell)*fade,1,(.52+t*.44)*fade)
        ripples.setMatrixAt(nr++,matrix.compose(point,rotation,scale))
        if(i%2||t>.48) continue
        for(let n=0;n<6;n++){
          const h=t*(2.82+n*.34-9.62*t)
          if(h<0) continue
          place(s*(2.1+t*(1+.65*Math.cos(n))),h,.43+t*(1.5+.29*n))
          scale.setScalar(.094*(1-t/.48))
          drops.setMatrixAt(nd++,matrix.compose(point,rotation,scale))
        }
      }
    })
    ripples.count=nr;drops.count=nd
    ripples.instanceMatrix.needsUpdate=drops.instanceMatrix.needsUpdate=true
  }
}

// Sample the terrain relative to the castle's heading. One set of samples
// levels the cabin, while each boot can grip a different point on the slope.
function localHeight(root:T.Group,x:number,z:number){
  const cos=Math.cos(root.rotation.y),sin=Math.sin(root.rotation.y)
  return heightAt(root.position.x+x*cos+z*sin,root.position.z+z*cos-x*sin)-root.position.y
}

function makeLeg(root:T.Group, body:T.Group, s:number,t:number) {
  const boot = new Assembly()
  boot.box(iron,0,.066,-.045,.507,.128,.778,.055)
  boot.box(copper,0,.137,-.045,.469,.114,.714,.047)
  boot.box(blue,0,.184,-.117,.415,.127,.521,.054)
  for(const x of [-.161,0,.161]) boot.box(brass,x,.171,-.325,.116,.087,.218,.028)
  boot.drum(iron,0,.201,0,.134,.486,.134,'x')
  boot.drum(brass,0,.201,0,.082,.517,.082,'x',8)
  const foot=boot.build(root)
  foot.scale.set(.864,.95,.731)
  const talons=[-1,1].map(end=>{
    const claw=new Assembly()
    claw.drum(blue,0,0,0,.108,.648,.108,'x')
    claw.drum(brass,0,0,0,.079,.731,.079,'x',8)
    for(const x of [-.235,.235]){
      claw.box(copper,x,.035,.207,.142,.132,.485,.031)
      claw.drum(brass,x,-.034,.411,.036,.26,.145,'y',6)
      claw.box(iron,x,.105,.178,.079,.047,.329,.022)
    }
    const part=claw.build(foot,0,.128,end*.321-.045)
    part.rotation.order='YXZ'
    part.rotation.y=end<0?pi:0
    return part
  })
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
  const hip=vec(),heel=vec(),bend=vec(),segment=vec(),anchor=vec(),local=vec()
  // One leg at each corner. Spread the rear pair a little farther apart so
  // that both pairs are visible even in the fixed, north-facing game camera.
  const track=t<0?.696:1.066,reach=t<0?.952:.958
  let planted=false,step=-1,soleYaw=0,carry=0
  const state={foot,planted:false,landed:false}
  function update(distance:number,walk:number,fold:number,grip:number,stow:number){
    const beat=distance/2.2+(s*t>0?.5:0)
    const p=beat%1,cycle=Math.floor(beat)
    const swing=p<.5?0:Math.sin((p-.5)*tau)
    const stride=p<.5?(p-.25)*2.2:.55-1.1*ease(p,.5,1)
    let x=s*(track+.078*walk*swing-.12*grip)
    let z=t*reach+stride*walk
    // Keep a supporting foot at its ground contact through small changes of
    // heading. Release it for a sharp about-face or an unreachable foothold.
    const support=walk>.02&&p<.5&&fold===0
    const heading=root.rotation.y,cos=Math.cos(heading),sin=Math.sin(heading)
    if(support&&planted&&cycle===step){
      const dx=anchor.x-root.position.x,dz=anchor.z-root.position.z
      const ax=dx*cos-dz*sin,az=dx*sin+dz*cos
      if(Math.abs(ax-x)<.306&&Math.abs(az-z)<.565){x=ax;z=az}
      else planted=false
    }
    // A short first step can end farther back than a regular stride. Carry
    // this difference into the swing, rather than snapping to the start.
    if(support)carry=z-t*reach-stride*walk
    else if(p>=.5)z+=carry*walk*(1-ease(p,.5,.81))
    if(!support)planted=false
    // On a narrow deck or near a lip, shorten the reach to find support on
    // this level. A climbing foot instead follows the real slope.
    if(grip<.05&&!stow){
      for(let i=0;i<7;i++){
        const h=localHeight(root,x,z)
        if(Math.abs(h)<.36&&Math.abs(localHeight(root,x*1.23,z*1.23)-h)<.31)break
        x*=.81;z*=.81
      }
    }
    state.landed=support&&step!==cycle
    if(support&&(!planted||step!==cycle)){
      anchor.set(root.position.x+x*cos+z*sin,0,root.position.z+z*cos-x*sin)
      soleYaw=heading;planted=true;step=cycle
    }
    state.planted=planted
    const tuck=ease(fold,.06,.98)
    x=T.MathUtils.lerp(x,s*.706,tuck)
    z=T.MathUtils.lerp(z,t*.612,tuck)
    const ground=localHeight(root,x,z)
    const offset=T.MathUtils.clamp(ground,-.36-1.37*grip,.36+1.37*grip)*(1-stow)
    const lift=(body.position.y-.599)*stow
    foot.position.set(x,offset+lift+walk*swing*(.395+.084*grip),z)
    const pitch=Math.atan2(localHeight(root,x,z-.196)-localHeight(root,x,z+.196),.392)
    const roll=Math.atan2(localHeight(root,x+.196,z)-localHeight(root,x-.196,z),.392)
    const angle=.35+.82*grip
    foot.rotation.set(T.MathUtils.clamp(pitch,-angle,angle)*(1-fold)-swing*walk*Math.cos(p*tau)*.35,
      planted?soleYaw-heading:0,T.MathUtils.clamp(roll,-angle,angle)*(1-fold),'YXZ')
    for(const part of talons){
      part.visible=grip>0
      part.scale.setScalar(grip)
      part.rotation.x=-(1-grip)*pi/2-.57*swing*walk
    }
    hip.set(s*.73,-.366,t*.635).applyMatrix4(body.matrix)
    heel.set(0,.201,0).applyQuaternion(foot.quaternion).add(foot.position)
    segment.subVectors(hip,heel)
    const length=1.117-.144*grip
    const flex=Math.sqrt(Math.max(.011,length*length-segment.lengthSq()/4))
    segment.normalize()
    bend.set(s*.682,0,t*.94)
    bend.addScaledVector(segment,-bend.dot(segment)).normalize()
    knee.position.lerpVectors(hip,heel,.5).addScaledVector(bend,flex)
    local.set(s*1.013,.245+lift+offset*.48,t*.858)
    knee.position.lerp(local,tuck)
    connect(upper,knee.position,hip)
    connect(lower,heel,knee.position)
  }
  return {state,update}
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
      const {x,z,h}=stacks[next%stacks.length]
      emit(x,h+.072,z,Math.sign(x),time)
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

// When crossing the shore the floats deploy first and retract last. On a
// flight over water the legs stay tucked throughout takeoff and landing.
function equipment(g:Journey){
  const from=g.change?.from??g.travel,to=g.change?.to??g.travel
  const p=g.change?.progress??1
  const flight=from==='fly'||to==='fly'
  function deploy(before:boolean,after:boolean,start:number,end:number,off=start,done=end){
    if(before===after)return before?1:0
    return after?ease(p,start,end):1-ease(p,off,done)
  }
  const wasSwimming=from==='swim',willSwim=to==='swim'
  const afloat=flight
    ? deploy(wasSwimming,willSwim,.28,.59,.43,.71)
    : deploy(wasSwimming,willSwim,.03,.29,.71,.97)
  const tucked=flight
    ? deploy(wasSwimming||from==='fly',willSwim||to==='fly',.43,.75,.26,.61)
    : deploy(wasSwimming,willSwim,.34,.66,.29,.66)
  const fold=Math.max(tucked,ease(g.openness,.025,.587))
  const grip=deploy(from==='climb',to==='climb',.08,.87)*(1-fold)
  return {afloat,tucked,fold,grip}
}

export function createCastle(scene:T.Scene){
  const root = new T.Group(),body=new T.Group(),houses=new T.Group()
  root.add(body);body.add(houses);scene.add(root)
  houses.position.y=.608
  makeBoiler(body)
  const {flag,port,starboard}=makeDetails(houses)
  const roof=makeHouse(houses)
  const gears=[cog(body,-.159,.015,1.307,.317),cog(body,-.63,-.064,1.217,.215)]
  const legs=[-1,1].flatMap(t=>[-1,1].map(s=>makeLeg(root,body,s,t)))
  const wings=[makeWing(body,-1),makeWing(body,1)]
  const porch=makePorch(body)
  const steam=makeSteam(scene,houses)
  const rotor=makeRotor(houses)
  const floats=[makeFloats(body,-1),makeFloats(body,1)]
  const wake=makeWake(scene)
  let gait=0, idleSpin=0
  function update(g:Journey,dt:number) {
    const {time,distance,openness}=g,moving=g.mode==='walking'
    const {afloat,tucked,fold,grip}=equipment(g)
    reflection.value.set(time,afloat)
    const slide=ease(openness,.401,.987)
    const phase=tau*(distance/2.2%1)
    const walking=moving&&(g.travel==='walk'||g.travel==='climb')
    gait=T.MathUtils.damp(gait,walking?1:0,walking?13:19,dt)
    const walk=gait*(1-ease(openness,0,.138))
    const sway=Math.sin(phase)*walk
    const bounce=(.5-.5*Math.cos(phase*2))*walk
    const pitch=grip?Math.atan(localHeight(root,0,-.5)-localHeight(root,0,.5))*grip*.555:0
    const roll=grip?Math.atan(localHeight(root,.5,0)-localHeight(root,-.5,0))*grip*.555:0
    const bob=afloat*.043*Math.sin(time*2.27)+g.airborne*.076*Math.sin(time*2.79)
    body.position.set(.066*sway,2.573-1.974*fold+.369*tucked-.633*grip+.085*bounce+bob,0)
    body.rotation.set(pitch+.012*walk*Math.sin(phase*2),.025*walk*Math.cos(phase),roll-.032*sway+.012*afloat*Math.sin(time*1.62))
    body.updateMatrix()
    for(const leg of legs)leg.update(distance,walk,fold,grip,tucked)
    for(const side of floats)side(afloat,distance,tucked)
    wake(g,moving&&g.travel==='swim')
    idleSpin+=dt*(.141+fold*.283)
    const spin=idleSpin+distance*1.814+openness*tau
    gears[0].rotation.z=spin
    gears[1].rotation.z=-spin*1.48+pi/12
    for(const wing of wings)wing(slide,spin)
    porch(slide)
    const outward=.354*ease(openness,.402,.808)
    port.position.x=-outward
    starboard.position.x=outward
    const angle=.779-.438*ease(openness,.541,.956)
    roof[0].rotation.z=angle
    roof[1].rotation.z=-angle
    rotor(dt,angle,g)
    flag.rotation.y=.28*Math.sin(time*3.6)+.104*Math.sin(time*6.43)+walk*.539
    flag.rotation.z=.074*Math.cos(time*4.324)
    steam(time,dt,distance,walking)
    return {afloat,tucked,fold,grip}
  }
  return {root,update,feet:legs.map(leg=>leg.state)}
}
