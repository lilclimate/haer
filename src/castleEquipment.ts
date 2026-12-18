import * as T from 'three'
import {Assembly,paint,vec,ease,pi,tau} from './castleArt'
import {stepLength,type Journey} from './game'

const {plate,iron,copper,wood,edge,rust,red,glow}=paint
const up=vec(0,1)
const axis=vec()
function link(part:T.Mesh,from:T.Vector3,to:T.Vector3){
  part.position.lerpVectors(from,to,.5)
  axis.subVectors(to,from)
  part.scale.y=axis.length()
  part.quaternion.setFromUnitVectors(up,axis.normalize())
}

export function makeRotor(body:T.Group,hull:Assembly){
  const a=new Assembly(),z=.699
  hull.drum(iron,0,2.247,z,.307,.645,.267)
  hull.drum(copper,0,2.556,z,.287,.082)
  a.drum(iron,0,.5,0,.087,1,.06)
  for(const y of [.071,.48,.89])a.drum(copper,0,y,0,.105,.08)
  const shaft=a.build(body,'mast',0,2.553,z)
  a.drum(copper,0,0,0,.155,.226,.126)
  a.drum(iron,0,.077,0,.173,.06)
  a.ball(copper,0,.108,0,.125,.093,.125)
  for(const s of [-1,1])a.drum(edge,.131*s,0,0,.071,.206,.071,'z',8)
  const hub=a.build(body,'rotor',0,2.69,z)
  const blades=[-1,1].map(s=>{
    const wing=new T.Shape()
    wing.moveTo(0,-.06)
    wing.bezierCurveTo(.75,-.073,2.72,-.412,3.265,-.164)
    wing.quadraticCurveTo(3.588,.005,3.265,.198)
    wing.bezierCurveTo(2.776,.346,1.129,.201,0,.079)
    a.put(new T.ExtrudeGeometry(wing,{depth:.049,bevelEnabled:false,curveSegments:8}),copper,0,.028,0,pi/2)
    a.box(iron,.362,0,0,.728,.096,.154,.029)
    a.box(wood,1.865,0,0,2.323,.071,.141,.029)
    for(const d of [.53,.751,2.87])a.box(edge,d,0,0,.078,.083,d>1?.438:.235,.019)
    a.box(red,3.017,0,0,.149,.084,.432,.022)
    const blade=a.build(hub,'blade'+s,s*.131,0,0)
    blade.rotation.order='YZX'
    blade.rotation.y=s>0?0:pi
    return blade
  })
  // Two short arcs follow the blade tips under low frame rates.
  const streaks=new Assembly()
  for(const angle of [0,pi])streaks.put(new T.RingGeometry(3.368,3.42,24,1,angle-1.4,1.375),edge,0,0,0,-pi/2)
  const blur=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
  const sweep=new T.Mesh(streaks.geometry(),blur)
  hub.add(sweep)
  let rotation=0,stop:number|undefined
  return (dt:number,g:Journey)=>{
    const c=g.change,landing=c?.from==='fly'
    const position=landing?1-c.progress:c?.to==='fly'?c.progress:g.travel==='fly'?1:0
    const mast=ease(position,0,.14)
    // Do not swing the hinges out until the blades clear the tallest roof.
    const spread=ease(position,.146,landing?.215:.254)
    const span=.61+.39*ease(g.airborne,.21,.87)
    shaft.visible=position>0
    shaft.scale.y=.137+1.968*mast
    hub.position.y=shaft.position.y+shaft.scale.y
    for(const wing of blades){
      wing.visible=position>0
      wing.rotation.z=-1.421*(1-spread)
      wing.rotation.x=.157*spread
      wing.scale.set(.109+(span-.109)*spread*spread,1,.46+.54*spread)
    }
    const speed=g.rotorSpeed
    if(landing&&position<=.34){
      stop??=rotation
      const end=Math.ceil((stop+1)/pi)*pi
      const u=T.MathUtils.clamp((.34-position)/.125,0,1)
      rotation=T.MathUtils.lerp(stop,end,1-speed)+10*c.duration*.125*u*(1-u)**2
    }else{
      stop=undefined
      rotation=position===0?0:(rotation+dt*speed*10)%tau
    }
    hub.rotation.y=rotation
    sweep.visible=speed>0
    sweep.scale.setScalar(span)
    blur.opacity=.47*speed
  }
}

export function makePorch(body:T.Group,hull:Assembly){
  const a=new Assembly()
  // Deck runs on rails inside the chin. The folding handrail only rises
  // after its base has passed the end of the red step.
  hull.box(iron,0,.219,-1.331,1.872,.282,.756,.122)
  hull.box(rust,0,.174,-1.71,1.751,.096,.077)
  for(let i=0;i<10;i++)a.box(wood,0,0,.154*i,1.73,.078,.147,.012)
  for(const s of [-1,1]){
    a.box(iron,.835*s,-.021,.728,.07,.12,1.681)
    a.panel(iron,[[-.032,-.018],[1.49,-.018],[1.49,-.172],[.303,-.094]],.052,
      .718*s,-.026,0,0,-pi/2)
    for(let i=0;i<4;i++)a.drum(copper,.865*s,.028,.304*i,.029,.042,.029,'x',6)
  }
  a.box(iron,0,-.021,-.074,1.806,.106,.078)
  a.box(red,0,-.018,-.119,.649,.075,.018)
  const deck=a.build(body,'porch',0,.072,-1.35)
  a.drum(iron,0,.357,0,.024,1.798,.024,'x')
  for(let j=-4;j<=4;j++)a.drum(iron,j*.209,.173,0,.018,.362,.018,'y',6)
  for(const s of [-1,1])a.ball(copper,.841*s,.353,0,.049)
  const gate=a.build(deck,'rail',0,.04,-.082)
  // Side landings let the player see the porch deploy even when travelling north.
  const balconies=[-1,1].map(s=>{
    for(let i=0;i<10;i++)a.box(wood,-i*s*.157,0,0,.152,.07,1.653)
    for(const t of [-1,1]){
      a.box(iron,-s*.795,-.024,t*.821,1.722,.107,.07)
      a.box(iron,-s*.817,-.105,t*.818,1.625,.06,.071,0,.103*s)
      a.box(plate,-s*1.535,.001,t*.756,.236,.162,.128,.027)
    }
    a.box(iron,s*.045,.017,0,.09,.102,1.717)
    const base=a.build(body,'landing'+s,0,.037,-.057)
    a.drum(iron,0,.348,0,.027,1.732,.027,'z')
    for(let i=-3;i<=3;i++)a.drum(iron,0,.175,.269*i,.021,.367,.021,'y',6)
    for(const t of [-1,1]){
      a.drum(iron,0,.393,t*.745,.078,.171,.078,'y',6)
      a.drum(glow,0,.392,t*.745,.083,.124,.083,'y',6)
      a.drum(copper,0,.497,t*.745,.108,.07,.035,'y',6)
    }
    return {base,rail:a.build(base,'sideRail'+s,0,.018,0),s}
  })
  for(let i=0;i<10;i++){
    const t=i*tau/10
    a.box(copper,.142*Math.cos(t),.142*Math.sin(t),0,.073,.058,.075,0,t)
  }
  a.drum(copper,0,0,0,.138,.066,.138,'z',14)
  a.drum(iron,0,0,0,.076,.094,.076,'z',8)
  const gear=a.build(body,'winch',0,.295,-1.747)
  return (openness:number)=>{
    const slide=ease(openness,.401,.906)
    deck.visible=slide>0
    deck.position.z=-1.197-1.733*slide
    gate.scale.y=.041+.959*ease(openness,.88,.995)
    gear.rotation.z=-slide*tau
    for(const {base,rail,s} of balconies){
      base.visible=slide>0
      base.position.x=s*(1.12+1.276*slide)
      rail.scale.y=.021+.979*ease(openness,.791,.995)
    }
  }
}

export function makeBuoys(body:T.Group){
  const a=new Assembly()
  const tanks=[-1,1].map(s=>{
    a.drum(plate,0,0,0,.316,2.362,.316,'z',16)
    for(const t of [-1,1]){
      a.ball(plate,0,0,1.181*t,.315,.315,.267)
      a.drum(iron,0,0,1.192*t,.353,.117,.353,'z',16)
      a.drum(copper,0,0,1.383*t,.19,.087,.162,'z')
      for(const z of [.586,1.13])a.drum(iron,0,0,t*z,.341,.072,.341,'z',16)
      for(let i=0;i<6;i++){
        const angle=pi*i/5
        a.put(new T.OctahedronGeometry(.03),edge,s*.352*Math.sin(angle),.351*Math.cos(angle),.591*t)
      }
    }
    a.drum(rust,0,0,0,.331,.173,.331,'z',16)
    const tank=a.build(body,'tank'+s)
    // The pistons straddle the landing instead of passing through its deck.
    for(const z of [-1.16,1.16]){
      a.drum(iron,0,0,z,.069,1)
      a.drum(copper,0,.194,z,.107,.451)
    }
    return {tank,piston:a.build(body,'strut'+s),s,anchor:vec(s*1.055,.638,.049)}
  })
  a.drum(iron,0,0,0,.077,2.558,.077,'x')
  for(const s of [-1,1]){
    a.rod(plate,.068,vec(s*.926,0,0),vec(s*.691,.833,-.747),.093)
    a.rod(iron,.057,vec(s*.927,0,0),vec(s*.816,.87,-.805),.073)
    a.drum(plate,s*.926,0,0,.131,.142,.131,'x')
    a.drum(copper,s*1.006,0,0,.117,.138,.117,'x')
  }
  const carriage=a.build(body,'carriage')
  for(const s of [-1,1]){
    const x=s*1.226
    a.drum(iron,x,0,0,.115,.457,.115,'x')
    a.drum(copper,x,0,0,.072,.504,.072,'x',8)
    for(let i=0;i<6;i++){
      const angle=i*pi/3
      if(i<3)a.put(new T.BoxGeometry(.057,.615,.042),copper,x,0,0,angle)
      a.put(new T.BoxGeometry(.405,.059,.194),i%2?wood:rust,x,.311*Math.cos(angle),.311*Math.sin(angle),angle)
    }
    for(const d of [-.149,.149])a.put(new T.TorusGeometry(.261,.018,5,18),plate,x+d,0,0,0,pi/2)
  }
  const wheels=a.build(body,'paddles')
  return (afloat:number,tucked:number,distance:number)=>{
    const stroke=ease(afloat,0,.64)
    const down=ease(afloat,.325,1)
    // Clear the sand while the feet still carry the load. As they curl
    // under the hull the drums settle about 23 cm into the water.
    const extension=T.MathUtils.lerp(2.036,.523,tucked)
    for(const {tank,piston,s,anchor} of tanks){
      tank.scale.set(.908+.15*stroke,.908+.15*stroke,.704+.296*stroke)
      tank.position.set(s*(1.346+.321*stroke),.407-(.407+extension)*down,.049)
      tank.rotation.z=-s*stroke*pi*.506
      piston.scale.z=tank.scale.z
      link(piston,anchor,tank.position)
    }
    carriage.position.set(0,.367-(extension+.367)*ease(afloat,.176,1),1.093+.716*stroke)
    carriage.scale.setScalar(.49+.51*stroke)
    wheels.scale.copy(carriage.scale)
    wheels.position.copy(carriage.position)
    carriage.scale.y+=(1-tucked)*down*2.14
    wheels.rotation.x=-distance*pi/stepLength
  }
}
