import assert from 'node:assert/strict'
import {test} from 'node:test'
import {build} from 'esbuild'

const {outputFiles:[file]}=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export * from './src/world'
    export * from './src/places'
    export {route,clear} from './src/nav'
    export {Journey} from './src/game'
  `},platform:'node',format:'esm',bundle:true,write:false
})
const {bounds,beaches,spots,areas,start,regions,snowBase,takeoff,canTravel,
  heightAt,landingAt,flightHeight,route,clear,MAIN_ROAD,CROSS_ROAD,paths,Journey}=await import(
  'data:text/javascript;base64,'+Buffer.from(file.contents).toString('base64'))
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem(){}}})

function at({x,z}){
  assert.ok(canTravel('walk',x,z),`不可站立 ${x} ${z}`)
  const g=new Journey()
  g.x=x;g.z=z
  return g
}
function advance(g,seconds){
  for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60)
}
function go(g,{x,z}){
  const note=`${g.travel} (${g.x},${g.z}) → (${x},${z})`
  g.target({x,z})
  assert.deepEqual(g.destination,{x,z},note)
  for(let i=0;i<60*660&&g.destination;i++)g.tick(1/60)
  assert.ok(!g.destination && !g.invalid && Math.hypot(g.x-x,g.z-z)<1e-6,note)
}
function change(g,mode,expected=mode){
  g.switchTravel(mode)
  assert.equal(g.change?.to,expected,g.message)
  advance(g,2.5)
  assert.equal(g.travel,expected)
}
function observe(g,id){
  assert.equal(g.hint,id)
  g.toggle();advance(g,2)
  assert.equal(g.active,id)
  assert.deepEqual([...g.cards],id===-1?[]:[id])
  g.toggle();advance(g,2)
}
function walkTime(road){
  const [[x,z],...rest]=road,g=at({x,z})
  for(const [x,z] of rest)go(g,{x,z})
  return g.time
}

test('G01 飞行范围、东西路标与旧主路实际步行时长',()=>{
  const {minX,maxX,minZ,maxZ}=bounds
  assert.ok(Math.abs((maxX-minX)*(maxZ-minZ)-391200)<1e-7)
  assert.deepEqual([(minX+maxX)/2,(minZ+maxZ)/2],[10,-13.5])
  for(const x of [minX,maxX])for(const z of [minZ,maxZ]){
    assert.ok(canTravel('fly',x,z))
    assert.equal(canTravel('fly',x+Math.sign(x)*.01,z),false)
    assert.equal(canTravel('fly',x,z+Math.sign(z)*.01),false)
  }
  const old=walkTime(MAIN_ROAD),east=walkTime(CROSS_ROAD),west=walkTime([...CROSS_ROAD].reverse())
  console.log(`旧主路 ${old.toFixed(1)} 秒，向东 ${east.toFixed(1)} 秒，向西 ${west.toFixed(1)} 秒`)
  assert.ok(old>=120 && old<=180)
  for(const seconds of [east,west])assert.ok(seconds>=360 && seconds<=600)
})
test('G02 保留旧坐标、六区及出生点和九处步行景点的 90 条有向路线',()=>{
  assert.deepEqual([start,...spots.slice(0,6)].map(({x,z})=>[x,z]),[[0,32],[-5,21],[-94,20],[10,24],[105,20],[-39,-62],[63,-60]])
  assert.equal(areas.length,6)
  for(const [i,{x,z}] of spots.entries()){
    const w=regions(x,z)
    assert.equal(w.indexOf(Math.max(...w)),Math.floor(i/2))
  }
  const stops=[start,...spots.slice(0,6),spots[6],spots[8],spots[10]]
  for(const a of stops)for(const b of stops)if(a!==b){
    const g=at(a);go(g,b)
    assert.equal(g.cards.size,0)
    assert.equal(g.hint,spots.indexOf(b))
  }
  for(const id of [6,8,10])observe(at(spots[id]),id)
})
test('G03 冰檐覆盖整个平台，沿石纹爬到平台观景再原路返回',()=>{
  const g=at(spots[6]),peak=spots[7]
  go(g,snowBase)
  assert.deepEqual(route(g.pos,peak),[])
  change(g,'climb')
  go(g,{x:-40,z:-201})
  assert.equal(g.hint,-1)
  g.toggle();assert.equal(g.mode,'idle')
  go(g,peak)
  assert.equal(g.baseY,18)
  observe(g,7)
  change(g,'walk')
  assert.equal(g.landing,null)
  change(g,'climb')
  go(g,snowBase);change(g,'walk');go(g,spots[6])
  for(let x=-45;x<=-35;x++)for(let z=-220;z<=-212;z++)assert.equal(landingAt(x,z),null)
})
test('G04 海滩、海面和岛滩可往返，内湾不能起降，水上观景不发卡',()=>{
  const g=at(spots[8]),main=beaches[2],island=beaches[3]
  assert.deepEqual(route(g.pos,spots[9]),[])
  g.target(spots[9]);assert.match(g.message,/游泳/)
  go(g,main.land);change(g,'swim')
  assert.equal(g.landing,'swim')
  assert.equal(canTravel('swim',275,122),false)
  assert.deepEqual(route(main.water,beaches[0].water,'swim'),[])
  go(g,island.water)
  assert.equal(g.landing,null)
  observe(g,-1)
  change(g,'walk');go(g,spots[9])
  assert.equal(g.landing,null)
  observe(g,9)
  go(g,island.land);change(g,'swim')
  go(g,main.water);change(g,'walk');go(g,spots[8])
  for(let x=267;x<=301;x+=2)for(let z=157;z<=191;z+=2)
    if(canTravel('walk',x,z))assert.equal(landingAt(x,z),null)
})
test('G05 只有飞行能到达云台，飞过、悬停不收卡，降落后可以再起飞',()=>{
  const g=at(spots[10]),cloud=spots[11]
  go(g,takeoff)
  assert.deepEqual(route(takeoff,cloud),[])
  g.target(cloud);assert.match(g.message,/起飞/)
  assert.equal(canTravel('climb',cloud.x,cloud.z),false)
  change(g,'fly');go(g,cloud)
  assert.equal(g.hint,-1)
  assert.equal(g.cards.size,0)
  change(g,'fly','walk')
  observe(g,11)
  change(g,'fly');go(g,takeoff);change(g,'fly','walk');go(g,spots[10])
})
test('G06 每段道路双向畅通，远点改选与新旧区域交界处安全飞行',()=>{
  for(const p of paths)for(let i=1;i<p.length;i++){
    const [x,z]=p[i-1],b={x:p[i][0],z:p[i][1]}
    assert.ok(clear({x,z},b)&&clear(b,{x,z}),`道路受阻 ${p[i-1]} → ${p[i]}`)
  }
  const g=at(start)
  for(const p of [spots[10],spots[6],spots[8]]){
    g.target({x:p.x,z:p.z})
    advance(g,.5)
    assert.deepEqual(g.destination,{x:p.x,z:p.z})
  }
  g.press('ArrowDown');assert.equal(g.destination,undefined)
  for(const [x,z] of [[-111,23],[131,25],[-44,-96],[-40,-216],[-340,-25],[284,151],[277,92]]){
    assert.ok(canTravel('fly',x,z))
    assert.ok(flightHeight(x,z)>=heightAt(x,z)+4)
  }
})
