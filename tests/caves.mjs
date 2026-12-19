import {build} from 'esbuild'
import assert from 'node:assert/strict'
const bundle=await build({stdin:{contents:`
export * from './src/caves'
export * from './src/game'
export * from './src/world'
export * from './src/places'
export * from './src/nav'`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm'})
const {Journey,caves,paths,canStand,near,route,clear,regionAt,side,gates,saveKey}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
let saved
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:key=>key===saveKey?saved:null,setItem:(key,data)=>{assert.equal(key,saveKey);saved=data}
}})
function game(x,z){
  saved=JSON.stringify({version:2,x,z,travel:'walk',cards:[3],moved:true,energy:40})
  const g=new Journey();g.resume();return g
}
function press(g,key){g.press(key);g.release(key)}
function tick(g,seconds){
  for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60)
}
function checkReturn(g,d){
  assert(!g.run&&!g.destination&&!g.held.size)
  assert.equal(g.mode,'idle')
  assert.equal(g.travel,'walk')
  assert(clear(d,{x:d.x-3*Math.sin(g.yaw),z:d.z-3*Math.cos(g.yaw)}))
  tick(g,.25)
  assert.deepEqual(g.pos,{x:d.x,z:d.z})
  assert.deepEqual([...g.cards],[3])
  assert.deepEqual(JSON.parse(saved).safe,{...g.pos,yaw:g.yaw})
  const copy=new Journey();copy.resume()
  assert.deepEqual(copy.pos,g.pos)
  assert.deepEqual([...copy.cards],[3])
}
const roads=paths.flat().map(([x,z])=>({x,z})).filter(p=>canStand(p.x,p.z))
const destinations=new Set()
function walkBack(g,d){
  const dist=p=>Math.hypot(p.x-d.x,p.z-d.z)
  const road=roads.filter(p=>dist(p)>2).sort((a,b)=>dist(a)-dist(b))[0]
  const way=route(g.pos,road)
  assert(way.length,JSON.stringify([d,road]))
  let prev=g.pos
  for(const p of way){assert(clear(prev,p));prev=p}
  g.target(road);tick(g,160)
  assert.deepEqual(g.pos,road)
  destinations.add(d.x+','+d.z)
}
function enter(c){
  const g=game(c.x,c.z)
  g.toggleBoost()
  press(g,'KeyE')
  assert(g.run&&g.run.cave===c&&g.run.hearts===3&&g.run.lane===0&&!g.boosting)
  return g
}
function until(g,at){
  assert(g.run)
  const r=g.run
  while(r.elapsed<at-1e-6&&g.run){
    const obs=r.obstacles[r.next]
    if(obs&&obs.at-r.elapsed<.55&&obs.at-r.elapsed>.52&&obs.lane===r.lane){
      press(g,obs.kind===2?'ArrowDown':obs.kind===1?'ArrowUp':r.lane===1?'ArrowLeft':'ArrowRight')
    }
    g.tick(1/60)
  }
  assert.equal(r.hearts,3)
}
assert.deepEqual(gates,[36,72,108])
assert.deepEqual(gates.map((_,i)=>side(i)),[-1,1,-1])
assert.equal(new Set(caves.map(c=>c.pattern)).size,5)
const blue=game(-320,-580);press(blue,'KeyE');assert(!blue.run)
for(const [i,c] of caves.entries()){
  for(const p of [c,...c.exits]){
    assert(canStand(p.x,p.z))
    assert.equal(near(p.x,p.z),-1)
    assert.equal(regionAt(p.x,p.z),[2,3,5,6,7][i])
  }
  const g=game(c.x,c.z+6)
  press(g,'KeyE');assert(!g.run)
  g.target({x:c.x,z:c.z});tick(g,6)
  assert(g.canEnter&&!g.run,c.name)
  g.toggle();tick(g,3);press(g,'KeyE');assert(!g.run)
  g.toggle();tick(g,3)
  g.press('ArrowUp');press(g,'KeyE')
  assert(g.run&&!g.held.size&&!g.destination)
  g.command('fast');g.toggleBoost();g.returnToStart();g.back()
  assert(g.run&&!g.boosting)
  for(const key of ['ArrowLeft','ArrowRight','ArrowRight','ArrowLeft'])press(g,key)
  assert.equal(g.run.lane,0)
  const layout=g.run.obstacles
  assert.equal(layout.length,24)
  assert(layout.every(o=>gates.every(t=>Math.abs(t-o.at)>=6)))
  // Passing a fork without the extra keypress must never choose that exit.
  for(const [index,time] of gates.entries()){
    const bypass=enter(c)
    until(bypass,time-4)
    const key=index===1?'ArrowRight':'ArrowLeft'
    while(bypass.run.lane!==side(index))press(bypass,key)
    tick(bypass,4.1)
    press(bypass,key)
    assert(bypass.run&&!bypass.run.ready)
  }
  // Force every obstacle type on every route, including jumps/slides on outer lanes.
  const actions=enter(c)
  for(const o of layout){
    until(actions,o.at-1.5)
    while(actions.run.lane!==o.lane)press(actions,actions.run.lane<o.lane?'ArrowRight':'ArrowLeft')
    tick(actions,.9)
    press(actions,o.kind===1?'ArrowUp':o.kind===2?'ArrowDown':o.lane===1?'ArrowLeft':'ArrowRight')
    tick(actions,.8)
    assert.equal(actions.run.hearts,3,c.name+' at '+o.at)
  }
  for(let n=0;n<2;n++){
    const trip=enter(c),r=trip.run
    assert.deepEqual(r.obstacles,layout)
    for(const [index,time] of gates.entries()){
      until(trip,time-5.5)
      assert.equal(r.gate,index)
      const key=index===1?'ArrowRight':'ArrowLeft'
      while(r.lane!==side(index))press(trip,key)
      press(trip,key);assert(trip.run)
      press(trip,index===1?'ArrowLeft':'ArrowRight')
      until(trip,time-1)
      trip.press(key)
      trip.press(key)
      assert(trip.run)
      until(trip,time+1.5)
      trip.release(key)
      assert(trip.run)
    }
    until(trip,143.95);assert(trip.run)
    tick(trip,.1);checkReturn(trip,c.exits[3])
    assert.equal(trip.message,'通关啦！')
    if(!n)walkBack(trip,c.exits[3])
  }
  for(const [index,time] of gates.entries()){
    const trip=enter(c)
    until(trip,time)
    const key=index===1?'ArrowRight':'ArrowLeft'
    while(trip.run.lane!==side(index))press(trip,key)
    assert(trip.run.ready)
    press(trip,key)
    checkReturn(trip,c.exits[index])
    assert.notEqual(trip.message,'通关啦！')
    walkBack(trip,c.exits[index])
  }
  console.log(c.name,'2 full runs, 3 branches, 4 walkable returns OK')
}
assert.equal(destinations.size,20)
const g=enter(caves[0])
tick(g,6.3);assert.equal(g.run.hearts,2)
tick(g,4.5);assert.equal(g.run.hearts,1)
assert(!('run' in JSON.parse(saved)))
const resumed=new Journey();resumed.resume()
checkReturn(resumed,caves[0])
tick(g,4.5);checkReturn(g,caves[0])
assert.equal(g.message,'生命耗尽，回到洞口')
press(g,'KeyE');assert.equal(g.run.hearts,3)
// Take the right lane and fall into the mine’s broken bridge without jumping.
const gap=enter(caves[2])
press(gap,'ArrowRight')
tick(gap,10.6)
assert.equal(gap.run.hearts,2)
assert.equal(gap.run.obstacles[1].kind,1)
tick(gap,.35)
assert.equal(gap.run.hearts,2)
saved='invalid save'
const temporary=new Journey()
assert.equal(temporary.entry,'error')
temporary.temporary()
temporary.target({x:14,z:-68})
tick(temporary,150)
press(temporary,'KeyE')
assert(temporary.run)
tick(temporary,18)
assert(!temporary.run)
assert.equal(saved,'invalid save')
console.log('P01–P09 model checks passed')
