import {horizon} from './sky'
import * as T from 'three'
import {cliffView,createWorld,heightAt,onSummit,pickSurfaces,summit,type Travel} from './world'
import {createCastle} from './castle'
import {createSpots} from './spots'
import type {Journey} from './game'
import {smooth,clamp} from './places'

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
  const sky=horizon(scene),world=createWorld(scene),sites=createSpots(scene),castle=createCastle(scene)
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
    c.fillStyle='#734428'
    for(const y of [-88,-53,-18,17,65]){
      c.beginPath();c.roundRect(-54,y,108,27,8);c.fill()
    }
  })
  const trail=Array.from({length:6},()=>({mesh:decal(sole,1.01),at:-10}))
  let lastStep=0
  function tracks(){
    const step=Math.floor(g.distance/1.1)
    if(step!==lastStep&&g.travel==='walk'&&!g.change){
      const mark=trail[step%trail.length]
      const side=step%2?.704:-.704,cos=Math.cos(g.yaw),sin=Math.sin(g.yaw)
      lay(mark.mesh,g.x+side*cos-.55*sin,g.z-side*sin-.55*cos,.033,g.yaw)
      mark.at=g.time
    }
    lastStep=step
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
    return {x,z,blocked:!!hit.object.userData.blocked}
  }
  function project(x:number,z:number){
    const p=new T.Vector3(x,Math.max(0,heightAt(x,z)),z).project(camera)
    return {x:Math.round((1+p.x)*innerWidth/2),y:Math.round((1-p.y)*innerHeight/2),visible:Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z<1}
  }
  let followX=g.x,followZ=g.z,followY=g.baseY
  let lastTime=-1
  function draw(force=false){
    const dt=Math.max(0,g.time-(lastTime<0?g.time:lastTime))
    if(g.album&&!force&&lastTime>=0)return
    lastTime=g.time
    const {x,z,time:t,baseY:y,airborne:air}=g
    const k=dt===0?1:1-Math.exp(-dt*6)
    followX+=(x-followX)*k;followZ+=(z-followZ)*k;followY+=(y-followY)*k
    const blend=(mode:Travel)=>g.change
      ? (g.change.to===mode?smooth(g.change.progress):g.change.from===mode?1-smooth(g.change.progress):0)
      : Number(g.travel===mode)
    const open=smooth(g.openness),climb=blend('climb'),swim=blend('swim')*(1-air)
    // Show the ascent on either side without hiding it under the map.
    // At the top, first let the player see the balcony unfold up close,
    // then ease back to frame both shores. Closing reverses the current view.
    const dx=Math.abs(x-summit.x),dz=Math.abs(z-summit.z)
    const base=smooth((30-dx)/10)*smooth((9-dz)/5)*smooth((dx-8)/11)*(1-air)
    const viewing=g.mode==='viewing'||g.mode==='closing'
    const vista=onSummit(x,z)&&viewing?smooth(g.elapsed/3.8)*open:0
    const panorama=5.25*vista*Math.max(1,1.78/camera.aspect)
    const zoom=Math.max(1,1.56/camera.aspect)*(1+.14*open+.17*swim+.65*base)+panorama
    const cliff=cliffView(x,z)*(1-air)
    const pan=followX+(29-followX)*vista-Math.sign(x-summit.x)*base*5.6
    const lift=9.25+6*Math.max(climb,vista)+5*base+8.75*cliff+13*air
    camera.position.set(pan,followY+lift*zoom,followZ+(16.1-10*cliff+4.4*air)*zoom)
    const focus=2.68+.75*open*smooth((14-Math.hypot(x+39,z+62))/9)-.56*swim
    camera.lookAt(pan,followY+focus-air*(1.6+followY*.47),followZ-2.25+air*1.8)
    camera.updateMatrixWorld()
    const shade=smooth((21-Math.hypot(x-63,z+60))/14)*(1-air)
    sky(x,z,shade,vista)
    hemi.intensity=1.58-shade*.87;sun.intensity=2.17-shade*1.84
    fog.color.set(0xd6eff6).lerp(new T.Color(0x508084),shade)
    const pullback=panorama*25
    fog.near=29-shade*10+pullback;fog.far=83-shade*24+pullback
    sun.position.set(x-17,y+31,z+11);sun.target.position.set(x,y,z-4)
    castle.root.position.set(x,y,z);castle.root.rotation.y=g.yaw
    castle.update(g,dt)
    world.update(t,dt,x,z,camera)
    sites.update(t,dt,x,z,g.yaw,g.active,g.elapsed)
    tracks()
    contact.scale.x=4.5+open*2;contact.material.opacity=1-.72*air;lay(contact,x,z,.044)
    ring.visible=g.hint>=0
    if(ring.visible){ring.material.opacity=.91+.09*Math.sin(t*4);lay(ring,x,z,.071)}
    const target=g.destination
    for(const [name,mark] of targets)mark.visible=!!target&&name===g.travel
    if(target)lay(targets.get(g.travel)!,target.x,target.z,.094)
    no.visible=!!g.invalid
    if(g.invalid){
      no.material.map=rejected.get(g.travel)!
      no.position.copy(hitPoint);no.material.opacity=clamp((g.invalid.until-t)*4)
    }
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
