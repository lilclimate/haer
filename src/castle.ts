import * as T from 'three'
import {Assembly,vec,pi,tau,ease,paint,stacks,reflection,makeShell,makeFace,makeVillage,makeAppendages,rivets} from './castleArt'
import {makeLegs,localHeight} from './castleLegs'
import {makeRotor,makePorch,makeBuoys} from './castleEquipment'
import {stepLength,type Journey} from './game'

// Each puff leaves the chimney in world coordinates. Neither a turn nor
// opening the album should drag an old cloud along with the castle.
function makeSmoke(scene:T.Scene,body:T.Group,chimneys:T.Bone[]){
  const puffs=Array.from({length:8},()=>({at:-10,origin:vec(),size:0,mouth:false}))
  const vapor=new T.MeshBasicMaterial({transparent:true,opacity:.65,depthWrite:false})
  // Soften the edge of each expanding lobe as it dissipates.
  vapor.onBeforeCompile=shader=>{
    shader.vertexShader='varying float density;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        density = abs((normalMatrix * normal).z);`)
    shader.fragmentShader='varying float density;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`diffuseColor.a *= smoothstep(.05,.94,density);
        #include <opaque_fragment>`)
  }
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),vapor,puffs.length*3)
  mesh.name='smoke'
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const dark=new T.Color(paint.smoke),light=new T.Color(paint.edge),color=new T.Color(),matrix=new T.Matrix4()
  let next=0,outlet=0,lastBeat=0,lastStop=-Infinity,nextThin=.64,breathing=false
  function puff(time:number,size:number,mouth=false){
    const cloud=puffs[next++%puffs.length]
    if(mouth)cloud.origin.set(0,.727,-2.29)
    else{
      const i=outlet++%stacks.length,{x,h,z}=stacks[i],shaft=chimneys[i]
      shaft.updateMatrix()
      cloud.origin.set(x,h+.04,z).sub(shaft.position).applyMatrix4(shaft.matrix)
    }
    cloud.origin.applyMatrix4(body.matrixWorld)
    cloud.at=time;cloud.size=size;cloud.mouth=mouth
  }
  return (g:Journey,walking:boolean,breath:number)=>{
    const {time,stoppedAt}=g,beat=Math.floor(g.stepDistance/stepLength)
    body.updateWorldMatrix(true,false)
    if(stoppedAt!==lastStop&&Number.isFinite(stoppedAt)&&!walking){
      puff(time,.348)
      nextThin=time+.86
    }else if(walking&&beat!==lastBeat){
      puff(time,.271)
      nextThin=time+.67
    }else if(!walking&&time>=nextThin){
      puff(time,.113)
      nextThin=time+.67
    }
    if(breath>.72&&!breathing)puff(time,.134,true)
    breathing=breath>.72
    lastStop=stoppedAt;lastBeat=beat
    let count=0
    for(const [i,{origin,at,size,mouth}] of puffs.entries()){
      const t=time-at,u=t/(mouth?1.2:2.63)
      if(u<0||u>=1)continue
      const r=size*(.42+1.12*ease(u,0,.54))*(1-ease(u,.51,1))
      const x=origin.x+t*(.43+.1*Math.sin(t+i)),z=origin.z+(mouth?-.84:.21)*t
      const y=origin.y+t*(mouth?.31:.823)
      color.copy(dark).lerp(light,ease(u,.06,.89))
      for(let j=0;j<3;j++){
        const d=j===0?r:r*.69
        matrix.makeScale(d,d*.921,d).setPosition(x+Math.sin(j*2.6)*r*1.24,y+.287*j*r,z+.292*j*r)
        mesh.setMatrixAt(count,matrix)
        mesh.setColorAt(count++,color)
      }
    }
    mesh.count=count;mesh.visible=count>0
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
}

// Foam stays on the water in world space, including around turns. Each
// paddle stroke leaves a pair of curved wavelets and a short spray.
function makeWake(scene:T.Scene){
  const up=vec(0,1)
  const wave=new T.RingGeometry(.88,1,20,1,.31,2.52).rotateX(pi/2)
  const foam=new T.MeshBasicMaterial({color:0xe1ffff,transparent:true,opacity:.81,side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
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
      ring.visible=g.travel==='swim'&&!moving&&!g.change&&marks.every(mark=>g.time-mark.at>=1.9)
      if(!ring.visible)return
      const u=(g.time/3+i*.5)%1
      ring.position.set(g.x,.025,g.z)
      ring.scale.setScalar(1.6+2.6*u)
      ring.material.opacity=.36*Math.sin(pi*u)
    })
    const beat=Math.floor(g.distance/(stepLength/2))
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
        place(s*(1.56+t*.63+swell),.043,1.63+t*.37)
        rotation.setFromAxisAngle(up,yaw+s*(.91+swell))
        scale.set((.32+t*.49+swell)*fade,1,(.52+t*.44)*fade)
        ripples.setMatrixAt(nr++,matrix.compose(point,rotation,scale))
        if(i%2||t>.48) continue
        for(let n=0;n<6;n++){
          const h=t*(2.82+n*.34-9.62*t)
          if(h<0) continue
          place(s*(1.24+t*(1+.65*Math.cos(n))),h,1.91+t*(1.5+.29*n))
          scale.setScalar(.094*(1-t/.48))
          drops.setMatrixAt(nd++,matrix.compose(point,rotation,scale))
        }
      }
    })
    ripples.count=nr;drops.count=nd
    ripples.instanceMatrix.needsUpdate=drops.instanceMatrix.needsUpdate=true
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
  const root=new T.Group(),body=new T.Group()
  body.name='body'
  root.add(body);scene.add(root)
  const a=new Assembly(), studs:T.Vector3[]=[]
  makeShell(a,studs)
  const jaw=makeFace(body,a,studs)
  const village=makeVillage(a,studs)
  const {fins,rudder,flaps,look}=makeAppendages(body)
  const rotor=makeRotor(body,a),porch=makePorch(body,a),buoys=makeBuoys(body)
  const smoke=makeSmoke(scene,body,village.chimneys),wake=makeWake(scene)
  rivets(body,studs)
  village.build(body)
  const legs=makeLegs(root,body)
  let gait=0,previousYaw=0,turn=0,upper=0,tip=0,cloth=0,wasWalking=false
  let recoil=0,settle=1
  function update(g:Journey,dt:number){
    const {time,distance,openness}=g,moving=!!g.run||g.mode==='walking'
    const {afloat,tucked,fold,grip}=equipment(g)
    reflection.value.set(time,afloat)
    const phase=tau*(g.stepDistance/(2*stepLength)%1)
    const walking=moving&&(g.travel==='walk'||g.travel==='climb')
    gait=T.MathUtils.damp(gait,walking?1:0,walking?13:19,dt)
    const walk=gait*(1-ease(openness,0,.138))
    const sway=Math.sin(phase)*walk
    const bounce=(.5-.5*Math.cos(phase*2))*walk
    const pitch=grip?Math.atan(localHeight(root,0,-.5)-localHeight(root,0,.5))*grip*.555:0
    const roll=grip?Math.atan(localHeight(root,.5,0)-localHeight(root,-.5,0))*grip*.555:0
    const bob=afloat*.043*Math.sin(time*2.27)+g.airborne*.076*Math.sin(time*2.79)
    const stop=walking?0:Math.sin(pi*ease(time-g.stoppedAt,0,.57))*(1-fold)
    body.position.set(.073*sway,2.45-1.909*fold+.128*tucked-.633*grip+.142*bounce-.067*walk-.122*stop+bob,0)
    // Filter only the extra walking motion. Terrain tilt and other travel
    // modes must stay aligned with the feet and retractable equipment.
    const grounded=g.travel==='walk'&&!g.change&&!g.run
    const striding=grounded&&walking
    const lean=grounded?-.104*sway:0
    const delta=g.yaw-previousYaw
    previousYaw=g.yaw
    if(!grounded){
      upper=tip=cloth=turn=recoil=0
      settle=1
    }else{
      if(wasWalking&&!striding){
        recoil=Math.abs(upper)>.025?upper:Math.sign(upper||1)*.044
        settle=0
      }
      if(striding)settle=1
      settle=Math.min(1,settle+dt/.61)
      const follow=T.MathUtils.damp
      const lag=striding&&wasWalking?Math.atan2(Math.sin(delta),Math.cos(delta)):0
      turn=follow(T.MathUtils.clamp(turn-lag,-.145,.145),0,11,dt)
      upper=follow(upper,lean,13,dt)
      tip=follow(tip,upper,12,dt)
      cloth=follow(cloth,tip,9,dt)
    }
    wasWalking=striding
    const spring=-recoil*Math.sin(pi*settle)**2
    // These rotations are relative to the already tilted hull.
    village.pose(1.35*upper-lean+spring,turn,1.55*tip-lean+spring,4*(cloth-lean)+2*spring,time)
    body.rotation.set(pitch+.035*walk*Math.sin(phase*2)-.022*stop,.03*walk*Math.cos(phase),roll+(grounded?lean:-.048*sway)+.012*afloat*Math.sin(time*1.62))
    body.updateMatrix()
    legs.update(g.stepDistance,walk,fold,grip,tucked,walking)
    const idle=g.mode==='idle'&&!g.change&&!tucked&&time-g.stoppedAt>1
    const breath=idle?Math.sin(pi*ease(time%7.8,5.3,6.2)):0
    const rattle=walk*Math.sin(phase*10)*Math.exp(-6*(g.stepDistance/stepLength%1))
    for(const [i,fin] of fins.entries())fin.rotation.z=(i*2-1)*(.252+.116*sway+1.1*g.airborne+.018*Math.sin(time*1.72))
    rudder.rotation.y=.133*sway+.033*Math.sin(time*1.68)
    flaps.rotation.x=.066*bounce+.094*rattle
    jaw.rotation.x=-.222*ease(openness,.13,.382)-.084*bounce-.109*breath
    look(time)
    porch(openness)
    rotor(dt,g)
    buoys(afloat,tucked,distance)
    smoke(g,walking,g.jumping>.48&&g.jumping<.78?1:breath)
    wake(g,moving&&g.travel==='swim')
    return {afloat,tucked,fold,grip}
  }
  return {root,update,feet:legs.feet}
}
