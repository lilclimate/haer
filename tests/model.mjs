import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// Inspect the same procedural model from additional angles in a separate
// scene. The game itself keeps the fixed follow camera.
const dir='output/model'
await mkdir(dir,{recursive:true})
const inspect=await build({
  stdin:{loader:'ts',resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {createCastle} from './src/castle'
    import {paint} from './src/castleArt'
    import {heightAt} from './src/world'
    import {Journey} from './src/game'
    const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(800,760)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    document.body.appendChild(renderer.domElement)
    scene.background=new T.Color(0xc4e5e1)
    const key=new T.DirectionalLight(0xffe6bd,2.22)
    key.castShadow=true
    key.shadow.mapSize.set(1024,1024)
    key.shadow.normalBias=.012
    const floor=new T.Mesh(new T.PlaneGeometry(100,100,100,100),new T.MeshLambertMaterial({color:0xa9c59a}))
    floor.receiveShadow=true
    floor.rotation.x=-Math.PI/2
    scene.add(floor,key,key.target,new T.HemisphereLight(0xfff8ee,0xf3d3b8,1.6))
    const camera=new T.PerspectiveCamera(33,800/760,.1,180),castle=createCastle(scene)
    const game=new Journey(),part=name=>scene.getObjectByName(name)
    const body=part('body'),claws=part('toes')
    const matrix=new T.Matrix4()
    function pose(x:number,z:number,yaw:number,travel='walk',mode='idle',distance=0,open=0){
      // Skip past any wake and smoke when setting up a new timed sequence.
      const time=game.time>0?game.time+4:0
      Object.assign(game,{x,z,yaw,travel,mode,distance,openness:open,change:null,time,entry:'temporary',stoppedAt:-Infinity})
      update(1)
    }
    function update(dt:number){
      castle.root.position.set(game.x,game.baseY,game.z)
      castle.root.rotation.y=game.yaw
      const parts=castle.update(game,dt)
      castle.root.updateMatrixWorld()
      const feet=castle.feet.map(({foot,planted},i)=>{
        const point=foot.getWorldPosition(new T.Vector3())
        // Read the drawn geometry, independently from the terrain samples
        // used to animate it. The distal end of a toe is local y=0.5.
        const tips=Array.from({length:4},(_,j)=>{
          claws.getMatrixAt(i*4+j,matrix)
          const tip=new T.Vector3(0,.5,0).applyMatrix4(matrix).applyMatrix4(claws.matrixWorld)
          return {...tip,gap:tip.y-heightAt(tip.x,tip.z)}
        })
        return {...point,planted,tips,gap:point.y-heightAt(point.x,point.z)}
      })
      return {...parts,feet}
    }
    function dimensions(){
      const bounds=new T.Box3()
      body.traverseVisible(obj=>{
        if(!obj.isMesh)return
        if(obj.isInstancedMesh){
          obj.computeBoundingBox()
          bounds.union(obj.boundingBox.clone().applyMatrix4(obj.matrixWorld))
        }else{
          const positions=obj.geometry.attributes.position,v=new T.Vector3()
          for(let i=0;i<positions.count;i++)bounds.expandByPoint(v.fromBufferAttribute(positions,i).applyMatrix4(obj.matrixWorld))
        }
      })
      const {x:width,y:height,z:length}=bounds.getSize(new T.Vector3())
      return {width,height,length,standing:bounds.max.y-game.baseY,
        feet:castle.feet.map(({foot})=>[foot.position.x,foot.position.z])}
    }
    const angles={front:[0,.87,-12.8],side:[12.8,.85,0],back:[0,1.15,12.8],
      oblique:[-6.3,5.2,-10.7],corner:[7.65,3.2,10.3],face:[-1.44,.23,-6.68],leg:[6.3,.56,-3.27],
      flight:[6.15,5.94,12.88],deck:[-6.7,2.83,-9.37],shore:[8.92,3.83,11.43],
      wake:[-10.3,3.2,7.65],exhale:[-7.69,5.2,-12.42]}
    function draw(angle){
      const [dx,dy,dz]=angles[angle],{x,baseY:y,z}=game
      const focus=({face:3.95,leg:1.26,flight:3.24,shore:3.06,exhale:3.68})[angle]??
        (game.travel==='walk'&&game.openness===0?3.12:2.34)
      // Fit the display floor under the feet to the local slope.
      const pos=floor.geometry.attributes.position
      for(let i=0;i<pos.count;i++){
        const u=pos.getX(i),v=-pos.getY(i)
        const relief=game.travel==='walk'&&Math.abs(u)<4&&Math.abs(v)<4?heightAt(x+u,z+v)-y:0
        pos.setZ(i,relief)
      }
      pos.needsUpdate=true
      floor.material.color.set(game.travel==='swim'||game.change?.to==='swim'?0x72c4ca:0xa9c59a)
      floor.position.set(x,y-.009,z)
      key.position.set(x+3+dx*.68,y+9,z+1+dz*.61)
      key.target.position.set(x,y+2,z)
      camera.position.set(x+dx,y+focus+dy,z+dz)
      camera.lookAt(x,y+focus,z)
      renderer.render(scene,camera)
      const {calls,triangles}=renderer.info.render
      return {calls:calls-1,triangles:triangles-floor.geometry.index.count/3}
    }
    // Exclude shadows, highlights, background and ground from colour counts.
    const flat=new T.MeshBasicMaterial({vertexColors:true})
    function coverage(){
      const bg=scene.background
      floor.visible=false;scene.background=new T.Color(0)
      scene.overrideMaterial=flat
      renderer.render(scene,camera)
      const gl=renderer.getContext(),pixels=new Uint8Array(800*760*4)
      gl.readPixels(0,0,800,760,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let total=0,plate=0,iron=0
      for(let i=0;i<pixels.length;i+=4){
        const c=pixels[i]*65536+pixels[i+1]*256+pixels[i+2]
        if(!c)continue
        total++
        if(c===paint.plate)plate++
        if(c===paint.iron||c===paint.edge)iron++
      }
      floor.visible=true;scene.background=bg;scene.overrideMaterial=null
      return {plate:plate/total,metal:(plate+iron)/total}
    }
    function box(name){
      const obj=part(name)
      if(!obj.geometry.boundingBox)obj.geometry.computeBoundingBox()
      const local=new T.Matrix4().copy(body.matrixWorld).invert().multiply(obj.matrixWorld)
      return obj.geometry.boundingBox.clone().applyMatrix4(local)
    }
    // Bounds per rigid piece, transformed by its live joint, in hull space.
    const hull=part('hull'),{position,skinIndex}=hull.geometry.attributes
    const bounds=hull.skeleton.bones.map(()=>new T.Box3())
    for(let i=0;i<position.count;i++){
      const k=skinIndex.getX(i)
      if(k)bounds[k].expandByPoint(new T.Vector3().fromBufferAttribute(position,i))
    }
    function movingBounds(){
      const inverse=hull.matrixWorld.clone().invert()
      return bounds.slice(1).map((bound,i)=>bound.clone().applyMatrix4(
        inverse.clone().multiply(hull.skeleton.bones[i+1].matrixWorld).multiply(hull.skeleton.boneInverses[i+1])))
    }
    Object.assign(window,{pose,update,draw,game,dimensions,part,box,coverage,movingBounds})
  `},
  format:'iife',bundle:true,write:false,
})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:800,height:760},offline:true})
  const faults=[]
  page.on('pageerror',error=>faults.push(error.message))
  page.on('console',e=>{if(e.type()==='error')faults.push(e.text())})
  await page.setContent('<style>body{margin:0}</style><body></body>')
  await page.addScriptTag({content:inspect.outputFiles[0].text})
  await page.evaluate(()=>pose(0,32,0))
  const size=await page.evaluate(()=>dimensions())
  console.log('Standing dimensions (metres)',size)
  assert.ok(Math.abs(size.standing-6.36)<.04)
  assert.ok(size.height/size.standing>=.60&&size.height/size.standing<=.65)
  assert.ok(size.width>size.height&&Math.abs(size.width-4.1)<.14)
  assert.ok(size.length/size.height>=1.3&&size.length/size.height<=1.5)
  assert.deepEqual(size.feet,[[-.696,-.952],[.696,-.952],[-1.066,.958],[1.066,.958]])
  const peak={calls:0,triangles:0}
  async function snap(name,angle=name){
    const stats=await page.evaluate(angle=>draw(angle),angle)
    for(const key in peak)peak[key]=Math.max(peak[key],stats[key])
    await page.screenshot({path:dir+'/'+name+'.png'})
    assert.deepEqual(faults,[])
  }
  const colour=[]
  for(const angle of ['front','side','back','oblique','face','leg']){
    await snap(angle)
    if(colour.length<4)colour.push(await page.evaluate(()=>coverage()))
  }
  console.log('Unlit plate and iron coverage',colour)
  const ironShare=colour.reduce((sum,c)=>sum+c.metal,0)/colour.length
  assert.ok(ironShare>.52&&ironShare<.69)
  await page.evaluate(()=>pose(0,32,0,'walk','walking',.51))
  await snap('stride','corner')
  await page.evaluate(()=>pose(0,32,0,'walk','viewing',0,1))
  await snap('porch','deck')
  await page.evaluate(()=>pose(62,5,0,'swim','viewing',0,1))
  await snap('afloat','corner')
  await page.evaluate(()=>pose(62,5,0,'fly'))
  await snap('rotor','flight')
  const motion=await page.evaluate(()=>{
    pose(0,32,0)
    const smoke=part('smoke'),body=part('body'),jaw=part('jaw')
    const frame=()=>{game.tick(1/60);update(1/60)}
    const range={jaw:[],fin:[],tail:[],panel:[],heights:[]}
    game.press('ArrowUp')
    for(let i=0;i<76;i++){
      frame()
      range.jaw.push(jaw.rotation.x)
      range.fin.push(part('fin1').rotation.z)
      range.tail.push(part('tail').rotation.y)
      range.panel.push(part('vents').rotation.x)
      range.heights.push(body.position.y)
    }
    const walking=smoke.count
    game.release('ArrowUp')
    const settling=[]
    for(let i=0;i<42;i++){frame();settling.push(body.position.y)}
    const stopped=smoke.count
    const rest=body.position.y
    const spans=Object.fromEntries(Object.entries(range).map(([key,values])=>[key,Math.max(...values)-Math.min(...values)]))
    return {walking,stopped,rest,spans,jaw:jaw.rotation.x,dip:rest-Math.min(...settling),
      troughs:settling.filter((y,i)=>y<settling[i-1]&&y<settling[i+1]).length}
  })
  assert.equal(motion.walking,6) // two three-lobed puffs
  assert.equal(motion.stopped,9)
  assert.ok(motion.dip>.10&&motion.dip<.15&&Math.abs(motion.rest-2.45)<.001)
  assert.equal(motion.troughs,1)
  assert.ok(Math.abs(motion.jaw)<.001&&Object.values(motion.spans).every(v=>v>.05))
  console.log('Synchronized steps and single exhale passed.',motion)
  await snap('rest','exhale')

  // Drive the real transition clock in both directions. Check clearances in
  // body coordinates, including the rail just before it rises above the lip.
  const margins={}
  async function stage(action,frames,shots){
    await page.evaluate(action=>{
      if(action==='balcony')game.toggle()
      else if(action==='paddle')game.press('ArrowRight')
      else game.switchTravel(action)
    },action)
    let prev=0
    for(const frame of [...new Set([...Object.keys(shots).map(Number),frames])]){
      const {mins,busy}=await page.evaluate(n=>{
        const mins={}
        const check=(name,gap)=>mins[name]=Math.min(mins[name]??Infinity,gap)
        for(let i=0;i<n;i++){
          game.tick(1/60)
          const {afloat,tucked}=update(1/60)
          const c=game.change
          if(c&&c.from!=='fly'&&c.to!=='fly'&&tucked>0&&afloat<1)throw Error('Unsupported legs at shore')
          const village=movingBounds()
          const roof=Math.max(...village.map(b=>b.max.y))
          const sill=Math.min(...village.map(b=>b.min.y))
          if(game.rotorSpeed>0){
            for(const s of [-1,1]){
              const wing=part('blade'+s)
              if(!wing.visible||wing.rotation.z!==0)throw Error('Rotor turned while folded')
              check('rotor',box(wing.name).min.y-Math.max(roof,box('hull').max.y))
            }
          }
          for(const s of [-1,1]){
            const fin=box('fin'+s),tank=part('tank'+s)
            // Radius of the circular drum is independent of its roll.
            if(!tank.geometry.boundingBox)tank.geometry.computeBoundingBox()
            const radius=tank.scale.y*tank.geometry.boundingBox.max.y
            check('fin',fin.min.y-tank.position.y-radius)
            check('homes-tank',sill-tank.position.y-radius)
            if(!part('porch').visible)continue
            const deck=box('landing'+s),rail=box('sideRail'+s)
            check('homes-deck',sill-Math.max(deck.max.y,rail.max.y,box('porch').max.y))
            check('deck',box('jaw').min.y-box('porch').max.y)
            check('chin',Math.max(box('jaw').min.z-box('rail').max.z,box('jaw').min.y-box('rail').max.y))
            check('lamp',fin.min.y-rail.max.y)
            check('paddle',box('paddles').min.z-deck.max.z)
            if(afloat===1){
              const strut=part('strut'+s),vertices=strut.geometry.attributes.position
              const v=strut.position.clone()
              for(let j=0;j<vertices.count;j++){
                v.fromBufferAttribute(vertices,j).applyMatrix4(strut.matrix)
                check('piston',Math.max(deck.min.z-v.z,v.z-deck.max.z))
              }
            }
          }
        }
        return {mins,busy:game.busy}
      },frame-prev)
      for(const [key,gap] of Object.entries(mins))margins[key]=Math.min(margins[key]??Infinity,gap)
      if(action!=='paddle')assert.equal(busy,frame<frames,action+' at '+frame)
      if(shots[frame])await snap(...shots[frame])
      prev=frame
    }
  }
  await page.evaluate(()=>pose(0,32,0))
  await stage('fly',144,{19:['mast','flight'],31:['unfold','flight'],90:['rise','flight']})
  await stage('fly',144,{105:['coast','flight'],118:['fold','flight']})
  await stage('balcony',120,{47:['jaw','deck'],86:['extending','deck']})
  await stage('balcony',120,{54:['retracting','deck']})
  await page.evaluate(()=>pose(10,24,-Math.PI/2))
  await stage('swim',120,{37:['buoys','shore'],60:['tuck','shore']})
  await stage('walk',120,{72:['ashore','shore']})
  await page.evaluate(()=>pose(62,5,0,'fly'))
  await stage('fly',144,{85:['splash','flight']})
  await stage('paddle',61,{61:['paddling','wake']})
  await page.evaluate(()=>game.release('ArrowRight'))
  await stage('balcony',120,{120:['water-deck','wake']})
  await stage('balcony',120,{})
  await stage('fly',144,{})
  console.log('Equipment clearances (metres)',margins)
  for(const key of ['rotor','fin','deck','chin','lamp','paddle','piston','homes-tank','homes-deck'])assert.ok(margins[key]>0,key+' '+margins[key])
  console.log('Maximum model render cost, excluding ground',peak)
  assert.ok(peak.triangles<=60000&&peak.calls<=30)
  assert.deepEqual(faults,[])

  // Capture opposite strides with the same camera and the same terrain.
  await page.evaluate(()=>pose(0,32,0))
  for(const [start,name] of [[0,'lean-right'],[60,'lean-left']]){
    await page.evaluate(start=>{
      game.mode='walking'
      for(let i=start;i<start+(start?40:60);i++){
        game.distance=(i+1)*1.65/60
        update(1/60)
      }
    },start)
    await snap(name,'oblique')
  }
  const layers=await page.evaluate(()=>{
    pose(0,32,0)
    const body=part('body'),house=part('attic'),shaft=part('stack1'),cloth=part('laundry')
    const base=house.position.clone(),rest=house.quaternion.clone()
    const rolls=[],turns=[],stop=[]
    const frame=()=>{
      update(1/60)
      if(!house.position.equals(base))throw Error('Foundation slipped')
      return [body.rotation.z,body.rotation.z+house.quaternion.clone().multiply(rest.clone().invert()).z*2,
        body.rotation.z+shaft.rotation.z,cloth.rotation.x]
    }
    game.mode='walking'
    for(let i=0;i<125;i++){
      game.distance=i/60*1.65
      rolls.push(frame())
    }
    for(let i=0;i<35;i++){
      game.yaw+=.028
      frame()
      turns.push(house.rotation.y)
    }
    game.mode='idle'
    for(let i=0;i<90;i++)stop.push(frame())
    const peaks=[0,1,2].map(k=>{
      const cycle=rolls.slice(80,120).map(row=>-row[k])
      return cycle.indexOf(Math.max(...cycle))
    })
    const residual=house.quaternion.angleTo(rest)
    const other=[]
    for(const travel of ['climb','fly','swim']){
      pose(0,32,0,travel,'walking',.5)
      other.push(house.quaternion.angleTo(rest),shaft.rotation.z,cloth.rotation.x)
    }
    return {peaks,lean:Math.max(...rolls.map(row=>row[0])),turn:turns.at(-1)+.296,
      swing:Math.max(...rolls.map(row=>Math.abs(row[3]))),residual,other,
      rebound:stop[18][1]*stop[0][1],end:stop.at(-1)}
  })
  console.log('Layered gait at 60 fps',layers)
  const [lower,upper,chimney]=layers.peaks
  assert.ok(lower<upper&&upper<chimney&&layers.lean>.09&&layers.swing>.1)
  assert.ok(layers.turn<-.05&&layers.rebound<0&&layers.residual<.001)
  assert.ok([...layers.end,...layers.other].every(x=>Math.abs(x)<.001))

  const checks=await page.evaluate(()=>{
    let maxGap=0,maxSlide=0,maxToeGap=0,maxToeSlide=0,pairs=0,swaps=0,turnPairs=0
    const routes=[
      [0,32,0,'walk'],[105,-27,0,'walk'],[109,20,Math.PI/2,'walk'],
      [-26,7,Math.PI/2,'climb'],[-30,7,-Math.PI/2,'climb'],
      [0,32,0,'walk','curve'],[-40,7,0,'walk','pivot']
    ]
    for(const [x,z,initialYaw,mode,turn] of routes){
      let yaw=initialYaw
      pose(x,z,yaw,mode)
      let previous=update(.2).feet,lastPair=0
      const pivot=turn==='pivot'
      for(let i=1;i<=(pivot?180:132);i++){
        if(pivot){
          if(i===1)game.press('ArrowUp')
          if(i===63){game.press('ArrowLeft');game.release('ArrowUp')}
          if(i===126){game.press('ArrowRight');game.release('ArrowLeft')}
          game.tick(1/60)
        }else{
          if(turn)yaw+=.0026
          Object.assign(game,{mode:'walking',distance:i/60,yaw,x:game.x-Math.sin(yaw)/60,z:game.z-Math.cos(yaw)/60})
        }
        const {feet}=update(1/60)
        for(const [j,foot] of feet.entries()){
          if(!foot.planted)continue
          const old=previous[j]
          if(old.planted)maxSlide=Math.max(maxSlide,Math.hypot(foot.x-old.x,foot.z-old.z))
          maxGap=Math.max(maxGap,Math.abs(foot.gap))
          foot.tips.forEach((tip,k)=>{
            maxToeGap=Math.max(maxToeGap,Math.abs(tip.gap))
            if(old.planted)maxToeSlide=Math.max(maxToeSlide,Math.hypot(tip.x-old.tips[k].x,tip.z-old.tips[k].z))
          })
        }
        // Feet are front-left, front-right, rear-left, rear-right.
        const mask=feet.reduce((bits,f,j)=>bits|(Number(f.planted)<<j),0)
        if(mask===0b1001||mask===0b0110)turn?turnPairs++:pairs++
        if(!turn&&lastPair&&mask!==lastPair)swaps++
        lastPair=mask
        previous=feet
      }
      if(pivot){
        if(Math.abs(Math.cos(game.yaw))>.03)throw Error('Incomplete about-face')
        game.release('ArrowRight')
      }
      else game.mode='idle'
      for(const foot of update(.6).feet){
        maxGap=Math.max(maxGap,Math.abs(foot.gap))
        for(const tip of foot.tips)maxToeGap=Math.max(maxToeGap,Math.abs(tip.gap))
      }
    }
    return {maxGap,maxSlide,maxToeGap,maxToeSlide,pairs,swaps,turnPairs}
  })
  assert.ok(checks.maxGap<.02,JSON.stringify(checks))
  assert.ok(checks.maxSlide<.02,JSON.stringify(checks))
  assert.equal(checks.pairs,660)
  assert.equal(checks.swaps,10)
  assert.equal(checks.turnPairs,132+180)
  assert.ok(checks.maxToeGap<.02&&checks.maxToeSlide<.02,JSON.stringify(checks))
  assert.deepEqual(faults,[])
  console.log('Castle views, foot contact and diagonal gait passed.',checks)

}finally{
  await browser.close()
}
