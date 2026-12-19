import {portals,runnerView} from './caveView'
import {topRadius,grippable,wallTilt,hills,columnAt,high,inner,outer,polar,pose,wall,type Column} from './climbing'
import {schoolView} from './schoolView'
import {fruitView} from './fruitView'
import {horizon} from './sky'
import * as T from 'three'
import {beaches,cliffView,createWorld,heightAt,onSummit,pickSurfaces,summit,type Travel} from './world'
import {createCastle} from './castle'
import {createSpots} from './spots'
import type {Journey} from './game'
import {smooth,clamp,spots,regions} from './places'

function discMap(paint:(ctx:CanvasRenderingContext2D)=>void) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')!
  ctx.translate(128,128);paint(ctx)
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
  return tex
}
const round=(c:CanvasRenderingContext2D,r:number)=>{c.beginPath();c.arc(0,0,r,0,2*Math.PI)}
function prints(c:CanvasRenderingContext2D,travel:Travel,invalid=false){
  if(travel==='fly'){
    for(const r of [97,68,15]){
      round(c,r);c.lineWidth=17;c.strokeStyle=invalid?'#ad382d':'#92491d99';c.stroke()
      c.lineWidth=10;c.strokeStyle='#fff59d';c.stroke()
    }
    if(invalid){c.lineWidth=18;c.strokeStyle='#ad382d';c.beginPath();c.moveTo(68,-68);c.lineTo(-68,68);c.stroke()}
    return
  }
  round(c,105);c.fillStyle=invalid?'#ad382d':'#204c41';c.fill()
  c.lineWidth=10;c.strokeStyle='#fff5d2';c.stroke()
  c.fillStyle='#fff3ba';c.lineCap='round'
  if(travel==='climb'){
    c.beginPath();c.ellipse(0,33,43,30,0,0,Math.PI*2);c.fill()
    for(const x of [-48,0,48]){
      const y=x?-9:-31
      c.beginPath();c.moveTo(x-17,y);c.quadraticCurveTo(x,y-74,x+17,y)
      c.arc(x,y,17,0,Math.PI);c.fill()
    }
  }else if(travel==='swim'){
    for(const y of [-32,5,42]){
      c.beginPath();c.moveTo(-64,y)
      for(let x=-64;x<64;x+=32)c.quadraticCurveTo(x+16,y+(x%64?19:-19),x+32,y)
      c.stroke()
    }
  }else for(let i=0;i<2;i++){
    c.save();c.translate(i?28:-28,i?-15:16)
    c.rotate(i?.24:-.24);c.fillStyle='#fff3ba'
    c.beginPath();c.ellipse(0,-12,19,32,0,0,Math.PI*2);c.fill()
    c.beginPath();c.ellipse(0,31,16,8,0,0,Math.PI*2);c.fill()
    c.restore()
  }
  if(invalid){c.lineWidth=15;c.beginPath();c.moveTo(65,-65);c.lineTo(-65,65);c.stroke()}
}
export function createView(g:Journey,host:HTMLElement){
  const canvas=document.createElement('canvas');canvas.id='world';host.append(canvas)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.22,330)
  const fog=new T.Fog(0xd3eef1,31,85)
  scene.fog=fog;scene.background=fog.color
  const hemi=new T.HemisphereLight(0xfff8ee,0xf3d3b8,1.62)
  const sun=new T.DirectionalLight(0xffeed0,2.04)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:1,far:80})
  sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00035;sun.shadow.normalBias=.026
  sun.shadow.camera.updateProjectionMatrix()
  scene.add(hemi,sun,sun.target,new T.DirectionalLight(0xd7edff,.29))
  const drawSchool=schoolView(scene,renderer)
  const drawFruit=fruitView(scene)
  const sky=horizon(scene),world=createWorld(scene),sites=createSpots(scene),castle=createCastle(scene)
  const doors=portals(scene),drawRun=runnerView(renderer,castle.root)
  const plane=new T.PlaneGeometry(1,1,16,16)
  function decal(map:T.Texture,scale:number){
    const m=new T.Mesh(plane.clone(),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
    m.rotation.x=-Math.PI/2;m.scale.set(scale,scale,1);m.renderOrder=3;scene.add(m);return m
  }
  function lay(m:ReturnType<typeof decal>,x:number,z:number,offset:number,angle=0){
    m.position.set(x,0,z)
    m.rotation.z=angle
    const p=m.geometry.attributes.position
    const cos=Math.cos(angle),sin=Math.sin(angle)
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*m.scale.x,b=-p.getY(i)*m.scale.y
      const h=heightAt(x+a*cos+b*sin,z+b*cos-a*sin)
      p.setZ(i,Math.max(h,0)+offset)
    }
    p.needsUpdate=true
  }
  const contact=decal(discMap(c=>{
    const a=c.createRadialGradient(0,0,0,0,0,126)
    a.addColorStop(0,'#39252db0');a.addColorStop(.47,'#3827286a');a.addColorStop(1,'#3a2d2f00')
    c.fillStyle=a;c.fillRect(-128,-128,256,256)
  }),4.5)
  const ring=decal(discMap(c=>{
    const a=c.createRadialGradient(0,0,56,0,0,128)
    a.addColorStop(0,'#ffde5100');a.addColorStop(.55,'#ffda5abc');a.addColorStop(1,'#ffea8b00')
    c.fillStyle=a;c.fillRect(-128,-128,256,256)
    round(c,96);c.strokeStyle='#ffffd7';c.lineWidth=3;c.stroke()
    round(c,103);c.lineWidth=1.6;c.stroke()
  }),5.1)
  const marks={walk:1.58,climb:1.85,swim:2.1,fly:3.6}
  const targets=new Map<Travel,ReturnType<typeof decal>>()
  const rejected=new Map<Travel,T.Texture>()
  for(const name of Object.keys(marks) as Travel[]){
    const mark=decal(discMap(c=>prints(c,name)),marks[name])
    mark.visible=false
    targets.set(name,mark);rejected.set(name,discMap(c=>prints(c,name,true)))
  }
  // A flight target must remain visible above the trees it points to.
  const beacon=targets.get('fly')!
  beacon.material.depthTest=false;beacon.renderOrder=8
  const sole=discMap(c=>{
    c.strokeStyle='#734428';c.lineCap='round'
    for(const [x,y] of [[-76,-61],[0,-98],[76,-61],[0,66]]){
      c.lineWidth=19
      c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.stroke()
    }
    c.fillStyle='#734428';round(c,26);c.fill()
  })
  const trail=Array.from({length:12},()=>({mesh:decal(sole,1.08),at:-10}))
  const imprint=new T.Vector3()
  let nextPrint=0
  function tracks(){
    for(const {foot,landed} of castle.feet){
      if(!landed||g.travel!=='walk'||g.change)continue
      const mark=trail[nextPrint++%trail.length]
      foot.getWorldPosition(imprint)
      lay(mark.mesh,imprint.x,imprint.z,.033,g.yaw+foot.rotation.y)
      mark.at=g.time
    }
    for(const {mesh,at} of trail){
      mesh.visible=g.time-at<3.4
      if(mesh.visible)mesh.material.opacity=.36*(1-smooth((g.time-at)/3.4))
    }
  }
  // Keep a rejected click visible even when the clicked trunk hides the ground.
  const no=new T.Sprite(new T.SpriteMaterial({map:rejected.get('walk'),depthTest:false,depthWrite:false,sizeAttenuation:false}))
  no.renderOrder=10;no.scale.setScalar(.054);scene.add(no)
  const hitPoint=new T.Vector3()
  const aim=new T.Raycaster()
  function pick(clientX:number,clientY:number){
    const r=canvas.getBoundingClientRect()
    aim.setFromCamera(new T.Vector2(2*(clientX-r.left)/r.width-1,1-2*(clientY-r.top)/r.height),camera)
    const hit=aim.intersectObjects(pickSurfaces,false)[0]
    if(!hit)return null
    hitPoint.copy(hit.point)
    const {x,z}=hit.point
    const col:Column|undefined=hit.object.userData.column
    if(col&&grippable(col)){
      const {angle:a,d}=wall(col,x,z)
      if(topRadius(col)&&hit.point.y>=col.h-.01)
        return {...polar(col,Math.min(d,topRadius(col)-.01),a),blocked:false}
      const base=polar(col,outer(col),a)
      const floor=heightAt(base.x,base.z)
      const t=clamp((hit.point.y-floor)/(high(col)-floor))
      if(t===1&&topRadius(col))return {...polar(col,topRadius(col)-.01,a),blocked:false}
      return {...polar(col,outer(col)+(inner(col)-outer(col))*t,a),blocked:false}
    }
    return {x,z,blocked:!!hit.object.userData.blocked}
  }
  function project(x:number,z:number){
    const p=new T.Vector3(x,Math.max(0,heightAt(x,z)),z).project(camera)
    return {x:Math.round((1+p.x)*innerWidth/2),y:Math.round((1-p.y)*innerHeight/2),visible:Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z<1}
  }
  let followX=g.x,followZ=g.z,followY=g.baseY
  let lastTime=-1
  const forestMist=new T.Color(0x508084),duskMist=new T.Color(0xa99bde)
  function draw(force=false){
    const dt=Math.max(0,g.time-(lastTime<0?g.time:lastTime))
    if(g.paused&&!force&&lastTime>=0)return
    lastTime=g.time
    const {x,z,time:t,baseY:y,airborne:air}=g
    if(g.run){
      castle.update(g,dt)
      drawRun(g.run,camera.aspect)
      return
    }
    const returned=castle.root.parent!==scene
    if(returned){scene.add(castle.root);castle.root.scale.setScalar(1)}
    for(const door of doors)door.visible=Math.hypot(door.position.x-x,door.position.z-z)<75
    const k=returned||dt===0?1:1-Math.exp(-dt*6)
    followX+=(x-followX)*k;followZ+=(z-followZ)*k;followY+=(y-followY)*k
    const blend=(mode:Travel)=>g.change
      ? (g.change.to===mode?smooth(g.change.progress):g.change.from===mode?1-smooth(g.change.progress):0)
      : Number(g.travel===mode)
    const open=smooth(g.openness),climb=blend('climb'),swim=blend('swim')*(1-air)
    // Show the ascent on either side without hiding it under the map.
    // At the top, first let the player see the balcony unfold up close,
    // then ease back to frame both shores. Closing reverses the current view.
    const distance=(i:number)=>Math.hypot(x-spots[i].x,z-spots[i].z)
    const dx=Math.abs(x-summit.x),dz=Math.abs(z-summit.z)
    const base=smooth((30-dx)/10)*smooth((9-dz)/5)*smooth((dx-8)/11)*(1-air)
    const viewing=g.mode==='viewing'||g.mode==='closing'
    const vista=onSummit(x,z)&&viewing?smooth(g.elapsed/3.8)*open:0
    const panorama=5.25*vista*Math.max(1,1.78/camera.aspect)
    // Frame the stone trail above the player, and both the takeoff point
    // and cloud terrace across the gap. Do not rotate with the castle.
    const glacier=spots[7],cloud=spots[11]
    const glacierTrail=smooth((12-Math.abs(x-glacier.x))/8)*smooth((z-glacier.z-7)/20)*
      smooth((43-(z-glacier.z))/10)*(1-air)
    const approach=air*smooth((55-distance(11))/14)*smooth((distance(11)-5)/16)*smooth((z-cloud.z+8)/16)
    const bank=Math.min(...beaches.map(b=>Math.hypot(x-b.water.x,z-b.water.z)))
    const wideWater=swim*smooth((bank-4)/22)
    const lookout=viewing?smooth(g.elapsed/1.85)*open:0
    const dusk=lookout*smooth((7-distance(7))/4)
    const rainbow=lookout*smooth((7-distance(11))/4)
    const lighthouse=smooth((21-distance(8))/13)*(1-air)
    const zoom=Math.max(1,1.56/camera.aspect)*(1.053+.14*open+.17*swim+.65*base+
      .55*wideWater+.56*lighthouse+.11*(dusk+rainbow))+panorama
    // Avoid crossing the far side of a vertical rock wall when walking
    // around the back of a mountain or around the isolated plateau.
    const behind=(id:number,halfWidth:number,edge:number)=>{
      const gap=spots[id].z-edge-z
      return smooth((halfWidth+8-Math.abs(spots[id].x-x))/8)*smooth((30-gap)/19)*smooth((gap+4)/5)
    }
    const col=columnAt(x,z)
    const attached=col&&climb?wall(col,x,z):null
    const grip=attached&&col?wallTilt(col,attached.t):0
    const rock=hills.reduce((v,h)=>Math.max(v,
      smooth((h.r+6-Math.abs(x-h.x))/7)*smooth((h.z-z)/6)*smooth((h.r+20+z-h.z)/14)),0)
    const cliff=Math.max(rock,cliffView(x,z),behind(7,14,15),behind(11,12,14))*(1-air)
    const pan=followX+(29-followX)*vista-Math.sign(x-summit.x)*base*5.6
    const polarView=lookout*smooth((11-distance(19))/7)
    const skyView=dusk+rainbow
    const lift=9.25+6*Math.max(climb,vista)*(1-skyView)+5*base+14*cliff+13*air+
      11.5*approach+glacierTrail*(17-6*climb)-2*skyView
    const depth=16.1-13*cliff+4.4*air+15*approach+18*glacierTrail+3*skyView
    camera.position.set(pan,followY+lift*zoom+polarView*28,followZ+depth*zoom-polarView*16)
    const focus=2.46+.75*open*smooth((14-distance(4))/9)-.56*swim+2.86*glacierTrail+
      2.87*lighthouse+1.65*skyView
    const altitude=clamp(followY-Math.max(0,heightAt(followX,followZ)),0,21)
    camera.lookAt(pan,followY+focus-grip*2.3-air*(1.6+altitude*.47)*(1-approach),
      followZ-2.25-5*polarView+grip*3.2+air*1.8-4*glacierTrail-11*approach)
    camera.updateMatrixWorld()
    const shade=smooth((21-distance(5))/14)*(1-air)
    const [,,forest,snow,,red,sand,volcano,rain,ice]=regions(x,z)
    const tint=new T.Color(0xffffff)
    for(const [weight,color] of [[forest,0x9acaaf],[snow,0xc0deff],[red,0xffbb82],[sand,0xffedbd],[volcano,0xff8966],[rain,0x95eed9],[ice,0xffefd3]]){
      if(weight)tint.lerp(new T.Color(color),weight)
    }
    sky(x,z,shade,vista,dusk,tint,y)
    sun.color.set(0xffeed0).multiply(tint)
    hemi.color.set(0xfff8ee).lerp(duskMist,dusk)
    hemi.intensity=1.58-shade*.87;sun.intensity=2.17-shade*1.84-dusk*.67
    fog.color.set(0xd6eff6).lerp(forestMist,shade).lerp(duskMist,dusk).multiply(tint)
    const pullback=40*polarView+panorama*25+28*approach+18*glacierTrail+12*wideWater
    fog.near=29-shade*10+pullback;fog.far=83-shade*24+pullback-rain*14-forest*9
    sun.position.set(x-17,y+31,z+11);sun.target.position.set(x,y,z-4)
    const phase=1-g.jumping
    const hop=g.jumping?Math.max(0,Math.sin((phase-.22)*Math.PI/.7)):0
    castle.root.scale.y=1-(phase<.22?.17*Math.sin(phase*Math.PI/.22):0)
    castle.root.position.set(x,y+hop*2,z);castle.root.rotation.set(0,g.yaw,0,'YXZ')
    castle.root.userData.curvature=0
    if(col&&grip)pose(castle.root,col,x,z)
    castle.update(g,dt)
    world.update(t,dt,x,z,camera,y)
    sites.update(t,dt,x,z,g.yaw,g.active,g.elapsed)
    tracks()
    contact.visible=!col||y>=col.h||y<3
    contact.scale.x=4.5+open*2;contact.material.opacity=1-.72*air;lay(contact,x,z,.044)
    ring.visible=g.hint>=0
    if(ring.visible){ring.material.opacity=.91+.09*Math.sin(t*4);lay(ring,x,z,.071)}
    const target=g.destination
    for(const [name,mark] of targets)mark.visible=!!target&&name===g.travel
    if(target){
      const mark=targets.get(g.travel)!
      const pillar=g.travel==='climb'&&columnAt(target.x,target.z)
      const face=pillar&&wall(pillar,target.x,target.z)
      if(pillar&&face&&face.t>0&&face.t<=1){
        const point=polar(pillar,pillar.r+.14,face.angle)
        mark.position.set(point.x,heightAt(target.x,target.z),point.z)
        mark.rotation.set(0,face.angle,0)
        const vertices=mark.geometry.attributes.position
        for(let i=0;i<vertices.count;i++)vertices.setZ(i,0)
        vertices.needsUpdate=true
      }else{
        mark.rotation.set(-Math.PI/2,0,0)
        lay(mark,target.x,target.z,.094)
      }
    }
    no.visible=!!g.invalid
    if(g.invalid){
      no.material.map=rejected.get(g.travel)!
      no.position.copy(hitPoint);no.material.opacity=clamp((g.invalid.until-t)*4)
    }
    drawFruit(g);drawSchool(g)
    renderer.render(scene,camera)
  }
  function resize(){
    renderer.setPixelRatio(Math.min(1.65,devicePixelRatio,Math.sqrt(3150000/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight)
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();draw(true)
  }
  resize()
  return {canvas,draw,resize,pick,project,stats:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})}
}
