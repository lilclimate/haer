import * as T from 'three'
import {Assembly,paint,vec,ease,pi,tau} from './castleArt'
import {heightAt} from './world'
import {stepLength} from './game'

const {iron,edge,copper,plate,rust}=paint
const up=vec(0,1)
// Sample the terrain relative to the castle's heading. One set of samples
// levels the cabin, while each claw can grip a different point on the slope.
export function localHeight(root:T.Group,x:number,z:number){
  if(root.userData.curvature)return -.5*x*x*root.userData.curvature
  const cos=Math.cos(root.rotation.y),sin=Math.sin(root.rotation.y)
  return heightAt(root.position.x+x*cos+z*sin,root.position.z+z*cos-x*sin)-root.position.y
}


// All four legs share the same geometry for each rigid link. The pose
// markers remain in root space for footprints and contact measurements.
function legMeshes(root:T.Group){
  const a=new Assembly()
  a.drum(iron,0,0,0,.08,1,.109)
  a.drum(plate,0,.218,0,.106,.451,.166)
  a.drum(copper,0,.296,0,.165,.107,.18)
  a.drum(iron,0,.006,0,.119,.068,.137)
  for(const x of [-.075,.075]){
    a.drum(edge,x,-.132,.072,.026,.621,.026,'y',7)
    a.drum(copper,x,-.057,.072,.048,.274,.048,'y',7)
  }
  const upper=a.batch(root,'thighs',4)
  a.drum(iron,0,0,0,.151,.269,.151,'x')
  a.drum(copper,0,0,0,.114,.313,.114,'x')
  a.drum(plate,0,0,0,.073,.347,.073,'x',8)
  a.drum(edge,0,0,0,.038,.36,.038,'x',6)
  const hock=a.batch(root,'hocks',4)
  a.drum(iron,0,0,0,.057,1,.081)
  a.drum(plate,0,-.226,0,.066,.217,.074)
  for(const h of [-.327,.19,.351])a.drum(copper,0,h,0,.085,.056,.085)
  a.drum(copper,0,.233,-.074,.033,.379,.038,'y',7)
  a.drum(edge,0,-.081,-.066,.019,.309,.019,'y',7)
  const lower=a.batch(root,'shins',4)
  a.ball(iron,0,.093,0,.132,.088,.144,9)
  a.drum(plate,0,.129,0,.098,.22,.098,'x',10)
  a.drum(copper,0,.129,0,.064,.253,.064,'x',8)
  const pads=a.batch(root,'pads',4)
  // +Y is the long axis of each tapered toe. Its very end is the contact.
  a.drum(plate,0,-.176,0,.061,.645,.047,'y',7)
  a.drum(copper,0,-.076,0,.055,.112,.054,'y',7)
  a.drum(iron,0,.115,0,.065,.135,.062,'y',7)
  a.drum(rust,0,.283,0,.053,.23,.042,'y',7)
  a.drum(edge,0,.431,0,.045,.138,.001,'y',7)
  const claws=a.batch(root,'toes',16)
  const meshes=[upper,hock,lower,pads,claws]
  for(const mesh of meshes){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
  }
  const matrix=new T.Matrix4(),mid=vec(),axis=vec(),rotation=new T.Quaternion(),scale=vec()
  function link(mesh:T.InstancedMesh,i:number,from:T.Vector3,to:T.Vector3){
    mid.lerpVectors(from,to,.5)
    axis.subVectors(to,from)
    scale.set(1,axis.length(),1)
    rotation.setFromUnitVectors(up,axis.normalize())
    mesh.setMatrixAt(i,matrix.compose(mid,rotation,scale))
  }
  return {upper,hock,lower,pads,claws,link,flush(){
    for(const mesh of meshes)mesh.instanceMatrix.needsUpdate=true
  }}
}

function makeLeg(root:T.Group,body:T.Group,parts:ReturnType<typeof legMeshes>,index:number){
  const s=index%2?1:-1,t=index<2?-1:1
  const foot=new T.Object3D(),joint=vec()
  root.add(foot)
  const hip=vec(),heel=vec(),bend=vec(),segment=vec(),anchor=vec(),local=vec()
  // One leg at each corner. Spread the rear pair a little farther apart so
  // that both pairs are visible even in the fixed, north-facing game camera.
  const track=t<0?.696:1.066,reach=t<0?.952:.958
  let step=-1,soleYaw=0
  const tip=vec()
  const state={foot,planted:false,landed:false}
  function update(distance:number,walk:number,fold:number,grip:number,stow:number,walking:boolean){
    const beat=distance/(2*stepLength)+(s*t>0?.5:0)
    const p=beat%1,cycle=Math.floor(beat)
    const swing=ease(p,.5,.805)*(1-ease(p,.805,1))
    const stride=p<.5?(p-.25)*(2*stepLength):stepLength*(.5-ease(p,.5,1))
    let x=s*(track+.078*walk*swing-.12*grip)
    let z=t*reach+stride*walk
    // Lock position AND direction in world coordinates until lift-off. On
    // a pivot the next step also starts here, not at the new heading.
    const support=walking&&p<.5&&fold===0
    const heading=root.rotation.y,cos=Math.cos(heading),sin=Math.sin(heading)
    if(walk<.002||fold)step=-1
    let toeYaw=0
    if(cycle===step){
      const dx=anchor.x-root.position.x,dz=anchor.z-root.position.z
      const ax=dx*cos-dz*sin
      // On a vertical face the local fore-aft axis points up the wall.
      const pitch=root.rotation.x
      const az=(dx*sin+dz*cos)*Math.cos(pitch)-(anchor.y-root.position.y)*Math.sin(pitch)
      const hold=(1-ease(p,.5,.906))*(walking?1:walk)
      x=T.MathUtils.lerp(x,ax,hold)
      z=T.MathUtils.lerp(z,az,hold)
      toeYaw=(soleYaw-heading)*hold
    }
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
    if(state.landed){
      anchor.set(x,0,z).applyQuaternion(root.quaternion).add(root.position)
      soleYaw=heading;step=cycle
    }
    state.planted=support
    const tuck=ease(fold,.06,.98)
    x=T.MathUtils.lerp(x,s*.706,tuck)
    z=T.MathUtils.lerp(z,t*.612,tuck)
    const ground=localHeight(root,x,z)
    const offset=T.MathUtils.clamp(ground,-.36-1.37*grip,.36+1.37*grip)*(1-stow)
    const lift=(body.position.y-.255)*stow
    foot.position.set(x,offset+lift+walk*swing*(.506+.113*grip),z)
    const pitch=Math.atan2(localHeight(root,x,z-.196)-localHeight(root,x,z+.196),.392)
    const roll=Math.atan2(localHeight(root,x+.196,z)-localHeight(root,x-.196,z),.392)
    const angle=.35+.82*grip
    foot.rotation.set(T.MathUtils.clamp(pitch,-angle,angle)*(1-fold)-swing*walk*Math.cos(p*tau)*.35,
      toeYaw,T.MathUtils.clamp(roll,-angle,angle)*(1-fold),'YXZ')
    foot.updateMatrix()
    parts.pads.setMatrixAt(index,foot.matrix)
    heel.set(0,.129,0).applyMatrix4(foot.matrix)
    // Spread before touchdown. Sample each contact independently so that
    // all three front claws can bear weight across a change of slope.
    const spread=.61+.245*grip+.154*swing*walk-.29*tuck
    const liftToes=swing*walk*.157+tuck*.098
    const yaw=foot.rotation.y
    for(let i=0;i<4;i++){
      const angle=yaw+(i===3?pi:(i-1)*spread)
      const reach=(i===3?.281:i===1?.509:.43)*(1-.25*tuck)
      let dx=-Math.sin(angle)*reach,dz=-Math.cos(angle)*reach
      for(let k=0;k<6;k++){
        const diff=localHeight(root,x+dx,z+dz)-ground
        if(fold>.01||Math.abs(diff)<.15+.51*grip)break
        dx*=.74;dz*=.74
      }
      const incline=localHeight(root,x+dx,z+dz)-ground+T.MathUtils.clamp(ground-offset,-.03,.03)
      tip.set(x+dx,foot.position.y+incline*(1-fold)+.005+liftToes,z+dz)
      parts.link(parts.claws,index*4+i,heel,tip)
    }
    hip.set(s*.78,.137,t*.79).applyMatrix4(body.matrix)
    segment.subVectors(hip,heel).normalize()
    // Project the rearward bend onto the plane perpendicular to the leg.
    // Both pairs point towards the tail, including on the return descent.
    bend.set(s*.365,0,1)
    bend.addScaledVector(segment,-bend.dot(segment)).normalize()
    joint.lerpVectors(heel,hip,.565).addScaledVector(bend,.463+.124*grip+.115*swing*walk)
    local.set(s*.526,.203+lift+offset*.55,t*.57+.155)
    joint.lerp(local,tuck)
    parts.hock.setMatrixAt(index,jointMatrix.makeTranslation(joint.x,joint.y,joint.z))
    parts.link(parts.upper,index,joint,hip)
    parts.link(parts.lower,index,heel,joint)
  }
  const jointMatrix=new T.Matrix4()
  return {state,update}
}

export function makeLegs(root:T.Group,body:T.Group){
  const parts=legMeshes(root)
  const legs=Array.from({length:4},(_,i)=>makeLeg(root,body,parts,i))
  return {
    feet:legs.map(l=>l.state),
    update(distance:number,walk:number,fold:number,grip:number,tucked:number,walking:boolean){
      for(const leg of legs)leg.update(distance,walk,fold,grip,tucked,walking)
      parts.flush()
    }
  }
}
