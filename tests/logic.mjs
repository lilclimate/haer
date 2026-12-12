import assert from 'node:assert/strict'
import { test, beforeEach, afterEach } from 'node:test'
import { build } from 'esbuild'

// Bundle the production state machine, map and navigation code in memory. Only
// the browser's persistent storage is replaced, never the save/load behaviour.
const {outputFiles:[bundle]} = await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export {Journey} from './src/game'
    export {start, spots, saveKey} from './src/places'
    export {canStand, MAIN_ROAD, NORTH_ROAD} from './src/world'
  `},
  platform:'node',format:'esm',bundle:true,write:false
})
const {Journey,start,spots,saveKey,canStand,MAIN_ROAD,NORTH_ROAD} = await import(
  'data:text/javascript;base64,'+Buffer.from(bundle.contents).toString('base64')
)
const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
let saved, failWrite, failRead
beforeEach(()=>{
  saved=null
  failWrite=false
  failRead=false
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem(key){
      assert.equal(key,saveKey)
      if(failRead) throw new Error('storage disabled')
      return saved
    },
    setItem(key,data){
      assert.equal(key,saveKey)
      if(failWrite) throw new Error('quota exceeded')
      saved=data
    }
  }})
})
afterEach(()=>{
  if(original) Object.defineProperty(globalThis,'localStorage',original)
  else delete globalThis.localStorage
})
function advance(game,seconds) {
  for(let i=0;i<Math.round(seconds*60);i++) game.tick(1/60)
}
function track(game) {
  const cues=[]
  game.cue=(name,id)=>cues.push([name,id])
  return name=>cues.filter(([cue])=>cue===name).map(([,id])=>id)
}
function at(point,cards=[]) {
  saved=JSON.stringify({x:point.x,z:point.z,yaw:1.25,cards})
  return new Journey()
}
function go(game,point){
  const target={x:point.x,z:point.z}
  game.target(target)
  assert.deepEqual(game.destination,target)
  for(let i=0;game.destination&&i<60*180;i++) game.tick(1/60)
  assert.equal(game.mode,'idle')
  assert.equal(game.destination,undefined)
  assert.ok(Math.hypot(game.x-target.x,game.z-target.z)<1e-6,
    `目标 (${target.x}, ${target.z})，实际停在 (${game.x}, ${game.z})`)
}
function toggle(game) {
  game.toggle()
  advance(game,2)
}

test('A02–A03 键盘斜走等速，按键接管鼠标路线，松开不恢复',()=>{
  const game=new Journey()
  assert.deepEqual(game.pos,start)
  assert.equal(game.help,true)
  assert.equal(game.cards.size,0)
  game.target({x:0,z:30})
  game.target({x:3,z:32})
  assert.deepEqual(game.destination,{x:3,z:32})
  advance(game,.4)
  assert.ok(game.x>0)
  assert.equal(game.help,false)
  game.press('KeyA')
  game.press('ArrowUp')
  assert.equal(game.destination,undefined)
  game.target({x:0,z:30})
  assert.equal(game.destination,undefined)
  const here=game.pos
  advance(game,1)
  assert.ok(game.x<here.x&&game.z<here.z)
  assert.ok(Math.abs(Math.hypot(game.x-here.x,game.z-here.z)-game.speed)<1e-6)
  game.release('KeyA')
  game.release('ArrowUp')
  const stopped=game.pos
  advance(game,1)
  assert.deepEqual(game.pos,stopped)
  assert.deepEqual(new Journey().pos,stopped)
})
test('A03 同时按住相反方向也不记住鼠标目标',()=>{
  const game=new Journey()
  game.press('KeyW')
  game.press('KeyS')
  game.target({x:0,z:30})
  game.release('KeyW')
  game.release('KeyS')
  advance(game,1)
  assert.equal(game.destination,undefined)
  assert.deepEqual(game.pos,start)
})
test('A04 正反两向走完草坡、湖畔、木桥与森林，路过不发卡',()=>{
  const loop=[...MAIN_ROAD,...NORTH_ROAD]
  for(const points of [loop,[...loop].reverse()]){
    const [x,z]=points[0]
    const game=at({x,z})
    for(const [x,z] of points.slice(1))go(game,{x,z})
    assert.equal(game.cards.size,0)
  }
})
test('A05 点击湖心或障碍物停止旧路线，仍可绕过树干',()=>{
  const game=new Journey()
  game.target(spots[0])
  advance(game,1)
  const here=game.pos
  game.target({x:62,z:5})
  assert.ok(game.invalid)
  assert.equal(game.destination,undefined)
  advance(game,1)
  assert.deepEqual(game.pos,here)
  assert.equal(game.invalid,null)
  game.target({x:0,z:30},true)
  assert.ok(game.invalid)
  go(game,{x:-16,z:28})
  assert.equal(game.invalid,null)
})
test('A05 出生点和六处风景两两可达，自动绕行不会卡在树旁或码头边缘',()=>{
  const places=[start,...spots]
  for(const from of places) for(const to of places){
    if(from===to)continue
    go(at(from),to)
  }
})
test('B01–B02 变形不排队，不移动，不自动恢复路线，方向键需松开再按',()=>{
  const game=new Journey(), cues=track(game)
  game.target(spots[0])
  advance(game,.5)
  const pos=game.pos, yaw=game.yaw
  game.press('Space')
  for(let i=0;i<120;i++){
    game.press('Space')
    game.toggle()
    game.openAlbum()
    game.target(start)
    game.tick(1/60)
  }
  game.press('Space')
  assert.equal(game.mode,'viewing')
  assert.deepEqual(cues('open'),[-1])
  assert.deepEqual(cues('spot'),[])
  assert.equal(game.cards.size,0)
  assert.equal(game.album,false)
  game.release('Space')
  game.press('KeyW')
  assert.equal(game.message,'先收起阳台，再出发')
  game.toggle()
  game.press('ArrowRight')
  advance(game,3)
  assert.equal(game.openness,0)
  assert.equal(game.mode,'idle')
  assert.deepEqual(game.pos,pos)
  assert.equal(game.yaw,yaw)
  assert.equal(game.destination,undefined)
  game.release('KeyW')
  game.press('KeyW')
  advance(game,.3)
  assert.ok(game.z<pos.z)
  assert.equal(game.x,pos.x)
})
test('B03 六处提示刚消失时均不触发，刚进入范围就能触发',()=>{
  for(const [id,spot] of spots.entries()){
    let edge
    for(let i=0;i<24;i++){
      const t=Math.PI*i/12
      const point=r=>({x:spot.x+r*Math.cos(t),z:spot.z+r*Math.sin(t)})
      const inside=point(spot.r-.05),outside=point(spot.r+.05)
      if(canStand(inside.x,inside.z)&&canStand(outside.x,outside.z)){
        edge={inside,outside}
        break
      }
    }
    assert.ok(edge,spot.name)
    const game=at(edge.inside)
    assert.equal(game.hint,id)
    go(game,edge.outside)
    assert.equal(game.hint,-1)
    toggle(game)
    assert.equal(game.active,-1)
    assert.equal(game.cards.size,0)
    toggle(game)
    go(game,edge.inside)
    assert.equal(game.hint,id)
    toggle(game)
    assert.equal(game.active,id)
    assert.deepEqual([...game.cards],[id])
  }
})
test('B04、C01 展开只演一次，打开相册暂停，逐层返回，重看不重复收卡',()=>{
  const game=at(spots[2]), cues=track(game)
  toggle(game)
  advance(game,9)
  assert.deepEqual(cues('spot'),[2])
  const elapsed=game.elapsed,time=game.time
  game.openAlbum()
  game.detail=2
  game.press('Space')
  game.press('ArrowUp')
  game.target(start)
  advance(game,4)
  game.back()
  assert.equal(game.detail,-1)
  assert.equal(game.album,true)
  game.back()
  assert.equal(game.time,time)
  assert.equal(game.elapsed,elapsed)
  assert.equal(game.mode,'viewing')
  advance(game,1)
  assert.ok(game.elapsed>elapsed)
  toggle(game)
  toggle(game)
  assert.deepEqual(cues('spot'),[2,2])
  assert.deepEqual(cues('card'),[2])
  assert.deepEqual([...game.cards],[2])
})
test('C01 行走中打开相册，旧路线和相册内的输入不回放',()=>{
  const game=new Journey()
  game.target(spots[2])
  advance(game,.5)
  game.openAlbum()
  const here=game.pos
  game.press('KeyD')
  game.press('Space')
  game.target(spots[0])
  game.back()
  advance(game,1)
  assert.equal(game.mode,'idle')
  assert.deepEqual(game.pos,here)
  assert.equal(game.destination,undefined)
})
test('C02 展开中断不发卡，阳台就位即使立刻关游戏也保存新卡和朝向',()=>{
  const game=at(spots[0])
  game.toggle()
  advance(game,1.95)
  const interrupted=new Journey()
  assert.equal(interrupted.mode,'idle')
  assert.equal(interrupted.cards.size,0)
  assert.deepEqual(interrupted.pos,game.pos)
  toggle(interrupted)
  assert.equal(interrupted.cardTime,interrupted.time)
  const resumed=new Journey()
  assert.deepEqual([...resumed.cards],[0])
  assert.equal(resumed.mode,'idle')
  assert.equal(resumed.newCard,-1)
  assert.equal(resumed.yaw,1.25)
  assert.equal(resumed.destination,undefined)
})
test('C03 六张齐全仅庆祝一次，重进仍能重复观景',()=>{
  const game=new Journey(), cues=track(game)
  for(const [id,spot] of spots.entries()){
    go(game,spot)
    toggle(game)
    assert.equal(game.cards.size,id+1)
    toggle(game)
  }
  assert.deepEqual(cues('card'),[0,1,2,3,4,5])
  assert.deepEqual(cues('all'),[5])
  const again=new Journey(), replay=track(again)
  toggle(again)
  assert.equal(again.cards.size,6)
  assert.deepEqual(replay('spot'),[5])
  assert.deepEqual(replay('all'),[])
  assert.deepEqual(replay('card'),[])
})
test('C04 无效位置回到岔路，保留有效卡，忽略重复、越界和损坏记录',()=>{
  const game=at({x:62,z:5},[1,5,1,7,-1,1.2,'2',null])
  assert.deepEqual(game.pos,start)
  assert.deepEqual([...game.cards],[1,5])
  go(game,{x:0,z:31})
  saved='{'
  assert.deepEqual(new Journey().pos,start)
  failRead=true
  assert.equal(new Journey().failed,true)
})
test('C05 写入失败仍可玩，重试保存包含此前尚未写入的卡',()=>{
  const game=at(spots[0],[2])
  failWrite=true
  toggle(game)
  assert.equal(game.failed,true)
  assert.deepEqual([...game.cards],[2,0])
  assert.deepEqual([...new Journey().cards],[2])
  toggle(game)
  failWrite=false
  go(game,{x:-5,z:23})
  assert.equal(game.failed,false)
  const restored=new Journey()
  assert.deepEqual(restored.pos,game.pos)
  assert.deepEqual([...restored.cards],[2,0])
})
