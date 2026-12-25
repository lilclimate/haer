import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Castle coordinates in metres. The front faces -Z, y=0 is the belly seam.
export const pi=Math.PI, tau=pi*2
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const ease=(x:number,a:number,b:number)=>T.MathUtils.smoothstep(x,a,b)
export const paint={
  plate:0x6e7f8c, iron:0x3e4a54, edge:0xa7b3ba, rust:0x9a4b32,
  copper:0xb07a3c, plaster:0xe9e1cf, wood:0x5a3a28, red:0xb5452f,
  blue:0x4d6e8a, tongue:0xa8322a, glow:0xffd27a, smoke:0x5b5b60
}
const {plate,iron,edge,rust,copper,plaster,wood,red,blue,tongue,glow}=paint
export const reflection={value:new T.Vector2()}
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.06})
// Work in linear RGB so only the old copper reflects the lake. The brass
// glints move with game time and freeze with the album.
metal.onBeforeCompile=shader=>{
  shader.uniforms.reflection=reflection
  shader.uniforms.oldCopper={value:new T.Color(copper)}
  shader.uniforms.lantern={value:new T.Color(glow)}
  shader.vertexShader='varying vec3 panelPosition;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\npanelPosition=position;')
  shader.fragmentShader='varying vec3 panelPosition; uniform vec2 reflection; uniform vec3 oldCopper, lantern;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float polished=1.-step(.005,distance(vColor.rgb,oldCopper));
      roughnessFactor-=.42*polished;`)
    .replace('#include <opaque_fragment>',`if(vColor.b>vColor.r) {
        vec3 p=panelPosition;
        float grain=sin(96.*p.x+138.*p.z+sin(p.y*9.))*sin(p.z*136.-p.x*74.);
        float streak=sin(31.*p.z+57.*p.x+sin(51.*p.x-25.*p.z))*.5+.5;
        float patina=smoothstep(.63,1.,streak)*smoothstep(.2,1.,sin(14.*p.y+grain*.6));
        outgoingLight*=vec3(.86,1.,1.27)*(.98+.035*grain);
        outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.42,.65,.44),patina*.49);
      }
      float ripple=.5+.5*sin(5.*vViewPosition.y+3.*vViewPosition.x+reflection.x*2.3);
      outgoingLight+=polished*reflection.y*vec3(.08,.39,.45)*(.35+.65*ripple)*smoothstep(-.37,.67,-normal.y);
      outgoingLight+=lantern*.79*(1.-step(.005,distance(vColor.rgb,lantern)));
      #include <opaque_fragment>`)
}

// Bake all fixed pieces (including tilted cottages) into one vertex-coloured mesh.
export class Assembly {
  private pieces:T.BufferGeometry[]=[]
  put(shape:T.BufferGeometry,tint:number,x:number,y:number,z:number,rx=0,ry=0,rz=0){
    const g=shape.index?shape.toNonIndexed():shape
    const count=g.attributes.position.count,rgb=new Float32Array(count*3)
    const c=new T.Color(tint)
    for(let i=0;i<count;i++)c.toArray(rgb,i*3)
    g.deleteAttribute('uv')
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    this.pieces.push(g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z))
  }
  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=0,rz=0,ry=0){
    this.put(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z,0,ry,rz)
  }
  drum(c:number,x:number,y:number,z:number,r:number,h:number,top=r,axis='y',n=12){
    this.put(new T.CylinderGeometry(top,r,h,n),c,x,y,z,axis==='z'?pi/2:0,0,axis==='x'?pi/2:0)
  }
  ball(c:number,x:number,y:number,z:number,w:number,h=w,d=w,n=12){
    this.put(new T.SphereGeometry(1,n,Math.ceil(n*.58)).scale(w,h,d),c,x,y,z)
  }
  pipe(c:number,r:number,...points:T.Vector3[]){
    this.put(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*3,r,7),c,0,0,0)
  }
  rod(c:number,r:number,start:T.Vector3,end:T.Vector3,tip=r,n=8){
    const axis=vec().subVectors(end,start)
    const tube=new T.CylinderGeometry(tip,r,axis.length(),n)
    tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1),axis.normalize()))
    this.put(tube,c,(start.x+end.x)/2,(start.y+end.y)/2,(start.z+end.z)/2)
  }
  panel(c:number,points:number[][],depth:number,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    const shape=new T.Shape(points.map(([u,v])=>new T.Vector2(u,v)))
    this.put(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),c,x,y,z,rx,ry,rz)
  }
  join(part:Assembly,x:number,y:number,z:number,ry=0,rz=0,rx=0){
    this.pieces.push(part.geometry().rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z))
  }
  geometry(){
    const g=mergeGeometries(this.pieces)
    this.pieces=[]
    return g
  }
  build(parent:T.Object3D,name:string,x=0,y=0,z=0){
    const mesh=new T.Mesh(this.geometry(),metal)
    mesh.name=name
    mesh.position.set(x,y,z)
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  batch(parent:T.Object3D,name:string,count:number){
    const mesh=new T.InstancedMesh(this.geometry(),metal,count)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
}

// Each row describes a curved strip of sheet metal. Thin gaps and rolled
// edges follow the same profile, so the seams still read from the follow camera.
type Row=[height:number,radius:number]
function shell(a:Assembly,x:number,y:number,z:number,rx:number,rz:number,rows:Row[],colors:number[],studs?:T.Vector3[]){
  const strip=(c:number,section:Row[],start=0,sweep=tau,n=24)=>{
    const path=section.map(([h,r])=>new T.Vector2(r,h))
    a.put(new T.LatheGeometry(path,n,start,sweep).scale(rx,1,rz),c,x,y,z)
  }
  strip(iron,rows)
  for(let i=1;i<rows.length;i++){
    const [y0,r0]=rows[i-1],[y1,r1]=rows[i]
    const c=colors[(i-1)%colors.length]
    if(!r0||!r1||y1-y0<.16){
      strip(c,[[y0,r0*1.006],[y1,r1*1.006]])
      continue
    }
    const parts=rx>1?10:7
    const seam=.015/(y1-y0)
    const lo=r0+(r1-r0)*seam+.014,hi=r1+(r0-r1)*seam+.014
    for(let j=0;j<parts;j++){
      const start=(j+i*.37)*tau/parts, span=tau/parts-.016
      let tint=c
      if((i*7+j*13)%31===2)tint=rust
      else if((i*5+j*7)%17===0)tint=iron
      strip(tint,[[y0+.015,lo],[y1-.015,hi]],start,span,4)
      if(studs)for(const h of (i%2?[.15,.85]:[.81])){
        const r=T.MathUtils.lerp(lo,hi,h)
        const angle=start+.047
        studs.push(vec(x+rx*r*Math.sin(angle),y+T.MathUtils.lerp(y0,y1,h),z+rz*r*Math.cos(angle)))
      }
    }
  }
}
export function makeShell(a:Assembly,studs:T.Vector3[]){
  shell(a,0,0,.05,1.54,1.58,[[.01,0],[.01,.52],[.15,.72],[.41,.88],[.84,.98],
    [.93,1],[1.51,1],[1.94,.89],[2.14,.74],[2.36,.44],[2.45,0]],
    [iron,iron,plate,plate,iron,plate,plate,plate,blue],studs)
  // Broad, staggered domes form a single forward-leaning silhouette.
  shell(a,.28,1.72,-.53,1.12,1.11,[[0,.5],[.35,.91],[.73,1],[.86,1.04],
    [1.17,.99],[1.52,.82],[1.79,.53],[1.92,.24],[1.95,0]],
    [iron,plate,iron,plate,plate,plate,plate,iron],studs)
  shell(a,-.87,1.1,-.22,.94,1.09,[[0,.55],[.42,.92],[.94,1],[1.05,1.04],
    [1.41,.95],[1.72,.74],[1.92,.34],[1.95,0]],[iron,plate,iron,plate,plate,plate,iron],studs)
  shell(a,.29,.57,1.04,1.19,.87,[[0,.64],[.42,.98],[.84,1],[1.19,.95],[1.3,1],[1.53,.83],[1.57,0]],
    [iron,plate,plate,iron,plate,plate],studs)
  for(const s of [-1,1]){
    shell(a,s*1.04,.52,-.58,.74,.87,[[0,.43],[.19,.71],[.69,.99],[.78,1],[1.11,.9],[1.33,.61],[1.38,0]],
      [iron,plate,iron,plate,plate,iron],studs)
    for(const t of [-1,1]){
      a.drum(iron,s*.78,.167,t*.79,.308,.25,.36)
      a.drum(copper,s*.78,.105,t*.79,.272,.056,.31)
    }
  }
  // The forward cheeks cradle the dark recess behind the moving lip.
  a.ball(iron,0,1.08,-1.24,1.21,.91,.825,20)
  a.box(iron,0,1.34,-1.485,2.04,.92,1.08,.32)
  a.box(iron,.12,.55,-.65,2.28,.53,1.63,.22,.038)
  a.box(plate,-.26,1.09,.41,2.1,1.19,2.53,.29,-.063,.096)
}

export function rivets(body:T.Group,points:T.Vector3[]){
  const a=new Assembly()
  a.put(new T.OctahedronGeometry(.033),edge,0,0,0)
  const bolts=a.batch(body,'rivets',points.length)
  const m=new T.Matrix4()
  points.forEach((p,i)=>bolts.setMatrixAt(i,m.makeTranslation(p.x,p.y,p.z)))
}

function eye(a:Assembly,s:number){
  const pod=new Assembly()
  pod.ball(plate,0,.055,.05,.598,.599,.549,18)
  pod.drum(iron,0,-.121,.015,.594,.147,.616,'y',20)
  pod.drum(plate,0,-.08,.015,.621,.096,.616,'y',20)
  pod.drum(copper,0,-.178,.015,.586,.029,.585,'y',20)
  for(let i=-3;i<=3;i++){
    const t=i*.361
    pod.ball(edge,.613*Math.sin(t),-.081,.015-.613*Math.cos(t),.026,.026,.026,6)
  }
  pod.put(new T.TorusGeometry(.548,.019,5,24),iron,0,.303,.024,pi/2)
  // Deep circular window with a rolled metal surround and a small glint.
  pod.drum(iron,0,.059,-.447,.335,.218,.37,'z',20)
  pod.drum(copper,0,.059,-.563,.303,.056,.316,'z',20)
  pod.drum(iron,0,.059,-.604,.245,.042,.257,'z',20)
  pod.drum(iron,0,.059,-.634,.187,.031,.219,'z',20)
  pod.drum(copper,0,.059,-.654,.135,.018,.137,'z',20)
  pod.drum(iron,0,.059,-.675,.113,.04,.12,'z',20)
  pod.ball(glow,-.061,.126,-.703,.044,.044,.019,8)
  for(let i=0;i<8;i++){
    const t=tau*i/8
    pod.ball(edge,Math.sin(t)*.28,.059+Math.cos(t)*.28,-.59,.02,.02,.019,6)
  }
  a.join(pod,s*.703,2.003+s*.075,-1.48,-s*.14,-s*.075)
}
export function makeFace(body:T.Group,a:Assembly,studs:T.Vector3[]){
  for(const s of [-1,1]){
    eye(a,s)
    a.pipe(copper,.086,vec(1.02*s,.58,-1.22),vec(1.23*s,.96,-1.475),vec(1.08*s,1.54,-1.721),vec(.84*s,1.71,-1.65))
    a.drum(iron,s*1.042,.886,-1.415,.221,.25,.221,'x')
    a.drum(rust,s*1.169,.886,-1.415,.161,.048,.161,'x')
    a.drum(edge,s*1.205,.886,-1.415,.075,.045,.075,'x',6)
  }
  a.ball(plate,0,1.448,-1.754,.816,.552,.504,20)
  a.box(plate,0,1.119,-1.901,1.775,.32,.55,.154)
  a.box(iron,0,1.016,-1.986,1.624,.112,.398,.054)
  a.box(rust,0,1.455,-2.18,.777,.47,.51,.092)
  a.panel(wood,[[-.391,0],[0,.254],[.391,0]],.443,0,1.601,-2.435)
  a.box(iron,0,1.461,-2.437,.62,.183,.03)
  a.box(glow,0,1.46,-2.457,.538,.115,.022)
  for(let i=-1;i<=1;i++)a.box(wood,i*.146,1.46,-2.471,.039,.161,.014)
  a.box(copper,0,1.332,-2.412,.743,.041,.105)
  for(const s of [-1,1]){
    a.box(iron,s*.21,1.735,-2.254,.557,.066,.522,0,-s*.527)
    a.box(copper,s*.21,1.735,-2.514,.557,.049,.025,0,-s*.527)
    for(let j=0;j<4;j++)studs.push(vec(s*(.226+.152*j),1.096,-2.175))
  }
  a.box(wood,0,.834,-1.95,1.554,.498,.252,.113)
  a.box(glow,0,.772,-2.092,1.088,.273,.043,.02)
  for(let j=-3;j<=3;j++)a.box(iron,j*.148,.812,-2.124,.054,.372,.059)
  for(let j=-4;j<=4;j++){
    const h=.12+.055*Math.cos(j*1.59)
    a.box(edge,j*.168,.99-h*.5,-2.204+.006*j*j,.148,h,.122,.022,.04*Math.sin(j))
  }
  const jaw=new Assembly()
  jaw.box(iron,0,-.264,-.405,1.779,.34,1.064,.157)
  jaw.box(plate,0,-.251,-.525,1.854,.269,.898,.123)
  jaw.box(iron,0,-.136,-.773,1.714,.119,.47,.053)
  jaw.box(tongue,0,-.075,-.872,.627,.086,.485,.039)
  for(let j=-4;j<=4;j++){
    const x=j*.18
    jaw.ball(edge,x,-.258,-.966,.028,.028,.028,7)
    if(Math.abs(j)>1)jaw.box(plate,x,-.065,-.876,.136,.078,.132,.012)
  }
  for(const s of [-1,1])jaw.box(iron,s*.903,-.105,-.205,.19,.33,.558,.089)
  return jaw.build(body,'jaw',0,.847,-1.302)
}

// Timber rooms sit partly inside the iron shell. Their local front is -Z.
function cottage(width:number,height:number,tiles:number,entry=false){
  const a=new Assembly(),w=width/2,h=height,ridge=w*.71
  a.box(plaster,0,h/2,0,width,h,.705)
  a.panel(plaster,[[-w,h],[0,h+ridge],[w,h]],.71,0,0,-.355)
  for(const y of [0,h])a.box(wood,0,y,0,width+.067,.065,.772)
  for(const s of [-1,1]){
    for(const t of [-1,1])a.box(wood,s*w,h/2,t*.342,.057,h,.057)
    a.box(wood,s*w/2,h+ridge/2,-.377,w*1.24,.057,.058,0,-s*.62)
    a.box(wood,s*w/2,h+ridge/2,.377,w*1.24,.057,.058,0,-s*.62)
    a.box(wood,s*w*.79,-.109,-.065,.065,.296,.5,0,s*.528)
    a.box(wood,s*(w+.008),h*.51,0,.047,h*.57,.378)
    a.box(glow,s*(w+.037),h*.51,0,.023,h*.414,.264)
    a.box(wood,s*(w+.054),h*.51,0,.028,h*.44,.036)
    for(let k=0;k<5;k++){
      const u=(k+.5)/5,x=(w+.108)*(1-u)
      a.box(tiles,s*x,h+ridge+.057-.70*x,0,(w+.114)*.29,.061,.922,0,-s*.61)
      a.box(k===0?wood:tiles,s*(x+.044),h+ridge+.056-.70*x,0,.027,.058,.928,0,-s*.61)
    }
    for(const t of [-1,1])a.box(wood,s*(w+.09)/2,h+ridge/2,t*.458,w*1.23+.149,.051,.041,0,-s*.61)
  }
  a.drum(tiles,0,h+ridge+.058,0,.054,.971,.054,'z',8)
  a.box(wood,0,h*.5,-.36,.037,h,.052)
  a.box(wood,0,h+ridge*.457,-.361,.057,ridge,.051)
  a.box(wood,0,-.048,-.395,width+.171,.075,.279)
  for(const s of [-1,1]){
    const x=s*w*.493
    if(s>0&&entry){
      a.box(wood,x,h*.427,-.383,w*.874,h*.873,.052)
      a.drum(iron,x,h*.585,-.423,.134,.056,.134,'z',16)
      for(const [i,c] of [red,plate,blue,glow].entries()){
        a.put(new T.CircleGeometry(.104,5,i*pi/2,pi/2),c,x,h*.585,-.454,pi)
      }
      a.drum(copper,x-.069,h*.218,-.421,.033,.04,.033,'z',8)
    }else{
      a.box(wood,x,h*.535,-.364,w*.732,h*.69,.062)
      a.box(glow,x,h*.535,-.407,w*.542,h*.519,.036)
      a.box(wood,x,h*.535,-.43,.034,h*.563,.027)
      a.box(wood,x,h*.577,-.43,w*.558,.032,.027)
      a.box(wood,x,h*.215,-.415,w*.788,.044,.138)
    }
  }
  if(!entry){
    a.drum(iron,0,.139,-.516,.018,width+.136,.018,'x',6)
    for(let i=-3;i<=3;i++)a.drum(iron,i*width/6,.056,-.516,.014,.18,.014,'y',5)
  }
  return a
}

export const stacks=[
  {x:-1.27,z:.669,h:3.17,r:.126,lean:-.2},
  {x:-.884,z:1.226,h:3.789,r:.167,lean:-.14},
  {x:-.322,z:1.213,h:3.295,r:.132,lean:.048},
  {x:.846,z:.908,h:3.53,r:.138,lean:.22},
  {x:1.294,z:.448,h:2.969,r:.11,lean:.161}
]
// Keep each foundation fixed while its upper storey follows the stride.
export function makeVillage(a:Assembly,studs:T.Vector3[]){
  // One rigid bone per moving piece. Bake the rest pose into hull space
  // so the whole village shares the hull draw call and casts one shadow.
  const base=new T.Bone()
  const bones=[base],pieces:T.BufferGeometry[]=[]
  function joint(part:Assembly,name:string,x:number,y:number,z:number,parent=base){
    const bone=new T.Bone()
    bone.name=name
    bone.position.set(x,y,z)
    parent.add(bone)
    bones.push(bone)
    pieces.push(part.geometry())
    return bone
  }
  function build(body:T.Group){
    pieces.unshift(a.geometry())
    base.updateMatrixWorld(true)
    pieces.forEach((geometry,i)=>{
      geometry.applyMatrix4(bones[i].matrixWorld)
      const count=geometry.attributes.position.count
      const indices=new Uint16Array(count*4),weights=new Float32Array(count*4)
      for(let j=0;j<count;j++){
        indices[j*4]=i
        weights[j*4]=1
      }
      geometry.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
      geometry.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
    })
    const hull=new T.SkinnedMesh(mergeGeometries(pieces),metal)
    pieces.length=0
    hull.name='hull'
    hull.castShadow=hull.receiveShadow=true
    hull.add(base)
    hull.bind(new T.Skeleton(bones))
    body.add(hull)
  }
  const attic=cottage(1.09,.651,red)
  attic.box(wood,.305,.871,0,.36,.055,.36,0,-.61)
  attic.box(blue,.328,.901,0,.28,.047,.29,0,-.61)
  attic.box(copper,.35,.928,0,.029,.025,.3,0,-.61)
  const mill=new Assembly()
  attic.drum(wood,0,.81,-.51,.046,.32,.046,'z')
  for(let i=0;i<4;i++){
    const sail=new Assembly()
    sail.box(wood,0,.162,0,.028,.31,.033)
    sail.box(plaster,.04,.21,0,.089,.19,.021)
    mill.join(sail,0,0,0,0,i*pi/2)
  }
  mill.drum(copper,0,0,-.03,.063,.06,.063,'z')
  const balcony=cottage(1.095,.577,blue)
  for(const x of [-.27,.27]){
    for(const side of [-1,1])balcony.box(red,x+side*.13,.313,-.45,.054,.311,.027,0,side*.11)
    balcony.drum(rust,x,.139,-.56,.062,.124,.096)
    for(const side of [-1,1]){
      balcony.ball(0x558244,x+side*.046,.225,-.56,.066,.06,.052)
      balcony.ball(0xffbd44,x+side*.05,.285,-.56,.04)
    }
  }
  const homes=[
    joint(attic,'attic',.817,2.759,-.98),
    joint(cottage(.903,.645,blue,true),'doorHouse',-1.349,1.84,-1.027),
    joint(cottage(1.04,.405,red),'lowHouse',-1.194,1.19,1.137),
    joint(balcony,'balconyHouse',.551,1.425,1.477)
  ]
  const windmill=joint(mill,'windmill',0,.81,-.682,homes[0])
  const angles=[[-.296,-.042],[.397,.076],[2.342,-.112],[-2.864,.064]]
  // A stepped timber walk wraps around the rear service ladder.
  for(let i=0;i<10;i++){
    const x=-1.4+i*.145,y=1.14+Math.min(5,Math.max(0,i-1))*.086
    a.box(wood,x,y,2.06,.139,.079,.38)
    if(i%3===0){
      a.drum(iron,x,y+.134,2.23,.023,.32)
      a.ball(copper,x,y+.30,2.23,.04)
      if(i<9)a.rod(iron,.035,vec(x,y,2.18),vec(x,y-.37,1.57))
    }
  }
  a.pipe(copper,.022,vec(-1.4,1.44,2.23),vec(-.965,1.612,2.23),vec(-.53,1.87,2.23),vec(-.095,1.87,2.23))
  a.box(wood,-1.37,1.14,1.823,.37,.07,.48)
  a.box(wood,.08,1.48,1.94,.24,.079,.34)
  for(const side of [-1,1]){
    const x=side*1.76
    a.box(plate,x*.94,1.14,-.14,.36,.72,.79,.07)
    a.drum(iron,x,1.14,-.14,.316,.22,.316,'x')
    a.pipe(copper,.045,vec(x,1.55,-.62),vec(x,1.65,-.19),vec(x,1.58,.34),vec(x*.84,1.23,.58))
    const gear=new Assembly()
    gear.put(new T.TorusGeometry(.217,.043,6,20),copper,0,0,0)
    for(let i=0;i<12;i++){
      const t=i*tau/12
      gear.box(copper,-.265*Math.sin(t),.265*Math.cos(t),0,.067,.078,.074,0,t)
      if(i%4===0)gear.box(rust,0,0,0,.039,.412,.053,0,t)
    }
    gear.drum(edge,0,0,0,.066,.135,.066,'z')
    a.join(gear,side*1.902,1.14,-.14,side*pi/2)
  }
  const chimneys:T.Bone[]=[]
  // A crooked skylight, gutters and roof vents interrupt the large main dome.
  a.drum(iron,-.052,3.531,-.663,.352,.144,.325)
  a.drum(plate,-.052,3.66,-.663,.278,.194,.267)
  a.drum(copper,-.052,3.752,-.663,.3,.041)
  a.ball(plate,-.052,3.774,-.663,.29,.138,.29,16)
  for(let i=0;i<9;i++){
    const t=i*tau/9
    a.box(glow,-.052+Math.sin(t)*.274,3.662,-.663+Math.cos(t)*.274,.085,.094,.025,0,0,t)
  }
  for(const [i,{x,z,h,r,lean}] of stacks.entries()){
    const elbow=vec(x-lean,1.93,z-.248)
    const top=vec(x,h,z),dir=vec().subVectors(top,elbow).normalize()
    const at=(d:number)=>top.clone().addScaledVector(dir,-d)
    a.pipe(iron,r*1.26,vec(.7*x,1.049,z-.18),vec(x-lean,1.43,z-.09),elbow,at(h-2.109))
    const shaft=new Assembly()
    shaft.rod(i===1?rust:plate,r*1.14,elbow,top,r,14)
    for(const d of [.035,.254,.702,h-1.973]){
      shaft.rod(iron,r*1.34,at(d+.078),at(d),r*1.31,12)
      shaft.rod(copper,r*1.35,at(d+.034),at(d+.013),r*1.35,12)
    }
    shaft.rod(plate,r*1.07,at(.259),at(.07),r*1.351,14)
    shaft.rod(iron,r,at(.024),top,r,14)
    shaft.put(new T.TorusGeometry(r*1.17,r*.163,6,16),plate,x,h-.014,z,pi/2)
    const stack=joint(shaft,'stack'+i,elbow.x,elbow.y,elbow.z)
    pieces[pieces.length-1].translate(-elbow.x,-elbow.y,-elbow.z)
    chimneys.push(stack)
  }
  for(const s of [-1,1]){
    // Angled observation turrets, with movable vents below the gallery.
    const x=s*1.352,y=s>0?1.935:2.676,z=s>0?-.271:.104
    a.drum(iron,x,y,z,.39,.55,.34)
    a.drum(plate,x,y+.226,z,.404,.154,.404)
    a.ball(plate,x,y+.304,z,.381,.289,.381,14)
    a.drum(copper,x,y+.173,z,.416,.046)
    for(let k=0;k<7;k++){
      const angle=k*.49
      a.box(glow,x+s*.372*Math.sin(angle),y-.016,z+.372*Math.cos(angle),.055,.107,.028,0,0,s*angle)
    }
    a.pipe(copper,.076,vec(s*1.138,.487,-1.012),vec(s*1.702,.833,-.977),
      vec(s*1.787,1.432,-.632),vec(s*1.564,1.595,-.35))
    for(const [h,d] of [[.915,-.926],[1.272,-.752]]){
      a.put(new T.CylinderGeometry(.114,.114,.117,10),iron,1.769*s,h,d,.466)
    }
    a.pipe(iron,.1,vec(s*.735,.488,.994),vec(s*1.391,.581,1.096),
      vec(s*1.411,1.239,.72),vec(s*1.056,1.471,.513))
    a.drum(rust,s*1.405,.793,.996,.137,.086)
  }
  // Service ladder, a clothes line and two mismatched tin repairs.
  for(const x of [-.592,-.284]){
    a.pipe(iron,.026,vec(x,.432,1.337),vec(x,.745,1.872),vec(x,1.948,1.901),vec(x,2.193,1.51))
  }
  for(let i=0;i<8;i++)a.drum(copper,-.438,.771+i*.189,1.936,.018,.371,.018,'x',6)
  a.pipe(wood,.012,vec(-1.394,2.126,1.504),vec(-.76,2.016,1.952),vec(.098,2.22,1.769))
  const linen=new Assembly()
  for(let i=0;i<3;i++)linen.box([plaster,blue,rust][i],(i-1)*.177,-.117,(i-1)*.078,.141,.246,.022,0,.117-i*.109,-.458)
  const laundry=joint(linen,'laundry',-.925,2.023,1.902)
  for(const [x,y,z,angle] of [[.054,2.864,-1.648,.19],[-1.734,2.314,.249,1.96],[1.572,1.362,.567,-1.782]]){
    a.box(rust,x,y,z,.321,.247,.042,0,.126,angle)
    for(const s of [-1,1])for(const t of [-1,1]){
      studs.push(vec(s*.113,t*.089,-.025).applyAxisAngle(vec(0,1),angle).add(vec(x,y,z)))
    }
  }
  const lateral=vec(0,0,1)
  function pose(roll:number,turn:number,tip:number,flutter:number,time:number){
    // Use the hull's axis even for cottages facing backwards.
    homes.forEach((home,i)=>{
      home.rotation.set(0,angles[i][0]+turn,angles[i][1],'YZX')
      home.rotateOnWorldAxis(lateral,roll)
    })
    for(const stack of chimneys)stack.rotation.z=tip
    laundry.rotation.x=flutter
    windmill.rotation.z=time*.86
  }
  pose(0,0,0,0,0)
  return {build,chimneys,pose}
}

export function makeAppendages(body:T.Group){
  // Three small brass-rimmed viewing ports occasionally look around.
  // One draw covers all three, with separate pivots on the round turrets.
  const lens=new Assembly()
  lens.drum(iron,0,0,-.414,.116,.345,.084,'z')
  lens.drum(plate,0,0,-.396,.139,.124,.118,'z')
  lens.drum(copper,0,0,-.568,.107,.048,.114,'z')
  lens.drum(iron,0,0,-.606,.125,.062,.125,'z')
  lens.drum(blue,0,0,-.64,.091,.011,.091,'z')
  lens.ball(edge,.026,.037,-.649,.017,.017,.014,6)
  const ports=lens.batch(body,'ports',3)
  const matrix=new T.Matrix4(),angle=new T.Euler(),size=vec()
  const axes=[[-1.352,2.731,.104,1.231,.201,1.042],[1.352,1.991,-.271,-1.681,.246,1.041],
    [-.052,3.673,-.663,.594,.132,.842]]
  function look(time:number){
    axes.forEach(([x,y,z,heading,tilt,scale],i)=>{
      const t=(time+3*i)%11
      const pan=ease(t,3,4)-ease(t,5.3,6.2)
      angle.set(tilt+.061*pan,heading+.238*pan,0,'YXZ')
      matrix.makeRotationFromEuler(angle).scale(size.setScalar(scale)).setPosition(x,y,z)
      ports.setMatrixAt(i,matrix)
    })
    ports.instanceMatrix.needsUpdate=true
  }
  ports.frustumCulled=false
  const fins=[-1,1].map(s=>{
    const fin=new Assembly()
    // Three fluted, overlapping segments on a common shoulder pivot.
    for(let i=0;i<3;i++){
      const y=-.286*i,z=.184*i,x=i*.026*s
      fin.panel(i===1?blue:plate,[[-.58,0],[.46,.143],[1.112,.31],[.896,.079],[.829,-.151],[-.427,-.268]],
        .084,x+.042,y,z,0,-pi/2)
      fin.rod(copper,.032,vec(x,y,-.58+z),vec(x,y+.31,1.112+z),.019)
      for(let j=0;j<4;j++)fin.ball(edge,x+.046*s,y-.071+.05*j,z-.29+.342*j,.03,.03,.03,6)
    }
    fin.drum(iron,0,0,-.5,.13,.226,.137,'x')
    fin.drum(copper,.131*s,0,-.5,.088,.053,.088,'x')
    return fin.build(body,'fin'+s,1.789*s,1.646,.127)
  })
  const tail=new Assembly()
  for(let i=0;i<4;i++){
    const y=i*.131+i*i*.023,z=i*.256
    tail.put(new RoundedBoxGeometry(1.045-i*.18,.213,.48,1,.073),i%2?plate:iron,0,y,z,-.437-i*.088)
    for(const s of [-1,1])tail.ball(copper,s*(.45-i*.09),y+.031,z+.067,.049,.049,.049,8)
  }
  tail.drum(iron,0,.96,.809,.027,.937)
  tail.ball(edge,0,1.439,.809,.063)
  tail.panel(blue,[[0,0],[-.386,.054],[-.263,-.063],[-.345,-.132],[0,-.162]],.022,0,1.388,.799)
  tail.rod(copper,.019,vec(-.337,1.144,.81),vec(.34,1.144,.81))
  tail.panel(copper,[[.361,1.143],[.216,1.214],[.218,1.078]],.03,0,0,.804)
  for(const s of [-1,1]){
    tail.pipe(iron,.015,vec(.19*s,.471,.611),vec(s*.281,.167,.726),vec(s*.315,-.097,.75))
    tail.drum(iron,.315*s,-.182,.75,.101,.251,.116)
    tail.drum(s>0?glow:rust,.315*s,-.167,.75,.107,.153,.12)
    tail.drum(copper,.315*s,-.052,.75,.154,.095,.058)
  }
  const rudder=tail.build(body,'tail',0,.821,1.648)
  const panels=new Assembly()
  for(const s of [-1,1]){
    panels.box(plate,1.542*s,0,0,.091,.343,.585,.041,.091*s,s*.368)
    for(const h of [-.083,0,.083])panels.box(iron,1.592*s,h,0,.054,.04,.382,0,0,s*.368)
  }
  const flaps=panels.build(body,'vents',0,.79,-.934)
  return {fins,rudder,flaps,look}
}
