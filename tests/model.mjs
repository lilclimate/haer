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
    const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshLambertMaterial({color:0xa9c59a}))
    floor.receiveShadow=true
    floor.rotation.x=-Math.PI/2
    scene.add(floor,key,key.target,new T.HemisphereLight(0xfff8ee,0xf3d3b8,1.6))
    const camera=new T.PerspectiveCamera(33,800/760,.1,180),castle=createCastle(scene)
    const game=new Journey()
    function pose(x:number,z:number,yaw:number,travel='walk',mode='idle',distance=0,open=0){
      Object.assign(game,{x,z,yaw,travel,mode,distance,openness:open,change:null,time:0})
      update(1)
    }
    function update(dt:number){
      castle.root.position.set(game.x,game.baseY,game.z)
      castle.root.rotation.y=game.yaw
      const parts=castle.update(game,dt)
      castle.root.updateMatrixWorld()
      const feet=castle.feet.map(({foot,planted})=>{
        const point=foot.getWorldPosition(new T.Vector3())
        return {...point,planted,gap:point.y-heightAt(point.x,point.z)}
      })
      return {...parts,feet}
    }
    const angles={front:[0,1.15,-12.4],side:[12.4,1.15,0],back:[0,1.15,12.4],oblique:[0,5.2,11.8],corner:[7.65,3.2,10.3]}
    function draw(angle){
      const [dx,dy,dz]=angles[angle],{x,baseY:y,z}=game
      const focus=game.travel==='walk'&&game.openness===0?3.05:2.34
      floor.position.set(x,y-.016,z)
      key.position.set(x+3+dx*.68,y+9,z+1+dz*.61)
      key.target.position.set(x,y+2,z)
      camera.position.set(x+dx,y+focus+dy,z+dz)
      camera.lookAt(x,y+focus,z)
      renderer.render(scene,camera)
    }
    Object.assign(window,{pose,update,draw,game})
  `},
  format:'iife',bundle:true,write:false,
})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:800,height:760},offline:true})
  const faults=[]
  page.on('pageerror',error=>faults.push(error.message))
  await page.setContent('<style>body{margin:0}</style><body></body>')
  await page.addScriptTag({content:inspect.outputFiles[0].text})
  await page.evaluate(()=>pose(0,32,0))
  async function snap(name,angle=name){
    await page.evaluate(angle=>draw(angle),angle)
    await page.screenshot({path:dir+'/'+name+'.png'})
    assert.deepEqual(faults,[])
  }
  for(const angle of ['front','side','back','oblique'])await snap(angle)
  await page.evaluate(()=>pose(0,32,0,'walk','walking',.51))
  await snap('stride','corner')
  await page.evaluate(()=>pose(0,32,0,'walk','viewing',0,1))
  await snap('porch','front')
  await page.evaluate(()=>pose(62,5,0,'swim','viewing',0,1))
  await snap('afloat','corner')
  await page.evaluate(()=>pose(62,5,0,'fly'))
  await snap('rotor','corner')
  const checks=await page.evaluate(()=>{
    let maxGap=0,maxSlide=0,pairs=0,swaps=0
    for(const [x,z,yaw,mode] of [[0,32,0,'walk'],[105,-27,0,'walk'],[109,20,Math.PI/2,'walk'],[-26,7,Math.PI/2,'climb'],[-30,7,-Math.PI/2,'climb']]){
      pose(x,z,yaw,mode)
      let previous=update(.2).feet,lastPair=0
      for(let i=1;i<=132;i++){
        const distance=i/60
        Object.assign(game,{mode:'walking',distance,x:x-Math.sin(yaw)*distance,z:z-Math.cos(yaw)*distance})
        const {feet}=update(1/60)
        for(const [j,foot] of feet.entries()){
          if(!foot.planted)continue
          const old=previous[j]
          if(old.planted)maxSlide=Math.max(maxSlide,Math.hypot(foot.x-old.x,foot.z-old.z))
          maxGap=Math.max(maxGap,Math.abs(foot.gap))
        }
        // Feet are front-left, front-right, rear-left, rear-right.
        const mask=feet.reduce((bits,f,j)=>bits|(Number(f.planted)<<j),0)
        if(mask===0b1001||mask===0b0110)pairs++
        if(lastPair&&mask!==lastPair)swaps++
        lastPair=mask
        previous=feet
      }
      game.mode='idle'
      for(const foot of update(.6).feet)maxGap=Math.max(maxGap,Math.abs(foot.gap))
    }
    return {maxGap,maxSlide,pairs,swaps}
  })
  assert.ok(checks.maxGap<.02,JSON.stringify(checks))
  assert.ok(checks.maxSlide<.02,JSON.stringify(checks))
  assert.equal(checks.pairs,660)
  assert.equal(checks.swaps,10)
  assert.deepEqual(faults,[])
  console.log('Castle views, foot contact and diagonal gait passed.',checks)
}finally{
  await browser.close()
}
