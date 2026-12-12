import assert from 'node:assert/strict'
import { test, beforeEach, afterEach } from 'node:test'
import { build } from 'esbuild'

// Bundle the production state machine, map and navigation code in memory. Only
// the browser's persistent storage is replaced, never the save/load behaviour.
const {outputFiles:[bundle]} = await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export {Journey} from './src/game'
    export {start, spots, saveKey} from './src/places'
    export {canStand,canTravel,landingAt,flightHeight,heightAt,climbBases,summit,beaches,MAIN_ROAD,NORTH_ROAD} from './src/world'
  `},
  platform:'node',format:'esm',bundle:true,write:false
})
const {Journey,start,spots,saveKey,canStand,canTravel,landingAt,flightHeight,heightAt,climbBases,summit,beaches,MAIN_ROAD,NORTH_ROAD} = await import(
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

const lake={x:62,z:5},slope={x:-28,z:7},tree={x:-12.7,z:26.1}
function change(game,action,expected=action) {
  game.switchTravel(action)
  assert.equal(game.change?.to,expected,game.message)
  advance(game,2.5)
  assert.equal(game.change,null)
  assert.equal(game.travel,expected)
  assert.equal(game.mode,'idle')
  assert.equal(game.destination,undefined)
}
function checkRestore(point,yaw,cards) {
  const loaded=new Journey()
  assert.deepEqual(loaded.pos,point)
  assert.equal(loaded.yaw,yaw)
  assert.deepEqual([...loaded.cards],cards)
  assert.equal(loaded.travel,'walk')
  assert.equal(loaded.mode,'idle')
  assert.equal(loaded.openness,0)
  assert.equal(loaded.destination,undefined)
}
test('A05 不自动换方式，远离山脚和湖边时说明下一步',()=>{
  const g=new Journey()
  for(const [p,action,phrase] of [[lake,'swim','先到湖边的沙滩吧'],[slope,'climb','先到山脚吧']]){
    g.target(spots[0])
    g.target(p)
    assert.deepEqual(g.destination,undefined)
    assert.ok(g.invalid)
    assert.match(g.message,action==='swim'?/游泳/:/爬山/)
    g.switchTravel(action)
    assert.equal(g.message,phrase)
    assert.equal(g.travel,'walk')
    assert.equal(g.change,null)
  }
})
test('C06 沿两侧连续攀爬，坡面退出恢复最后经过的平地，包含旧档朝向和卡片',()=>{
  const g=at(climbBases[0],[2,4])
  checkRestore(climbBases[0],1.25,[2,4])
  g.press('Digit2')
  advance(g,.7);g.save()
  checkRestore(climbBases[0],1.25,[2,4])
  advance(g,.6)
  g.press('ArrowLeft')
  advance(g,5);g.save()
  const foot=new Journey()
  assert.ok(foot.x<climbBases[0].x&&foot.x>-22)
  assert.ok(foot.yaw>1.5)
  checkRestore(foot.pos,foot.yaw,[2,4])
  advance(g,15);g.save()
  const top=new Journey()
  assert.ok(g.x<-49&&top.x<-44&&top.x>-45)
  checkRestore(top.pos,top.yaw,[2,4])
})
test('C07 山顶起飞、降至湖心和上岸过程中断，双脚站稳才更换存档位置',()=>{
  const g=at(summit,[0,5])
  change(g,'fly')
  go(g,lake)
  checkRestore(summit,1.25,[0,5])
  change(g,'fly','swim')
  toggle(g);g.save()
  checkRestore(summit,1.25,[0,5])
  toggle(g)
  go(g,beaches[1].water)
  g.switchTravel('walk')
  advance(g,1.8);g.save()
  checkRestore(summit,1.25,[0,5])
  advance(g,.3)
  checkRestore(beaches[1].land,g.yaw,[0,5])
})
test('D01 两侧山脚都能爬上平台再下山，坡上不能开阳台、起飞或收爪',()=>{
  for(const [i,base] of climbBases.entries()){
    const g=at(spots[0]),cues=track(g)
    go(g,base)
    change(g,'climb')
    go(g,{x:i?-52:-28,z:7})
    assert.ok(cues('grip').length)
    const stopped=g.pos
    g.toggle()
    assert.equal(g.message,'爬到平地再打开阳台吧')
    g.switchTravel('walk')
    assert.equal(g.message,'先爬到平地')
    advance(g,3)
    assert.deepEqual(g.pos,stopped)
    go(g,summit)
    g.switchTravel('fly')
    assert.equal(g.change,null)
    toggle(g)
    assert.equal(g.mode,'viewing')
    assert.equal(g.active,-1)
    toggle(g)
    assert.equal(g.travel,'climb')
    go(g,climbBases[1-i])
    change(g,'walk')
    go(g,spots[1])
  }
})
test('D02 双向渡湖，不能穿桥或码头；湖面收拢仍浮在原地，不触发风景',()=>{
  for(const [i,b] of beaches.entries()){
    const g=at(b.land),cues=track(g)
    change(g,'swim')
    assert.deepEqual(g.pos,b.water)
    assert.equal(g.hint,-1)
    assert.equal(g.baseY,0)
    go(g,lake)
    assert.ok(cues('paddle').length)
    g.switchTravel('walk')
    assert.equal(g.message,'先游到岸边')
    toggle(g)
    assert.equal(g.active,-1)
    assert.equal(g.mode,'viewing')
    assert.equal(g.cards.size,0)
    toggle(g)
    assert.equal(g.travel,'swim')
    assert.equal(cues('land').length,0)
    assert.deepEqual(g.pos,lake)
    for(const p of [spots[3],{x:105,z:-30},spots[1]]){
      g.target(p)
      assert.ok(g.invalid)
      assert.equal(g.destination,undefined)
    }
    go(g,{x:62,z:38})
    assert.equal(g.message,'沿岸找一找浅色沙滩')
    go(g,beaches[1-i].water)
    change(g,'walk')
    assert.deepEqual(g.pos,beaches[1-i].land)
    go(g,b.land)
  }
})
test('D03–D04 树冠、屋顶和坡面上方拒绝降落，越过山顶后可水陆往返',()=>{
  const g=new Journey()
  change(g,'fly')
  for(const p of [tree,{x:-7,z:17},slope,{x:-40,z:-67}]){
    go(g,p)
    assert.ok(g.baseY>heightAt(p.x,p.z)+3)
    assert.equal(g.landing,null)
    g.switchTravel('fly')
    assert.equal(g.message,'换个空旷的地方吧')
    g.toggle()
    assert.equal(g.message,'先降落，再打开阳台')
    g.switchTravel('swim')
    assert.match(g.message,/先降落/)
    assert.equal(g.change,null)
    assert.equal(g.travel,'fly')
    assert.equal(g.mode,'idle')
  }
  go(g,summit)
  assert.ok(g.baseY>flightHeight(lake.x,lake.z))
  change(g,'fly','walk')
  change(g,'fly')
  go(g,lake)
  change(g,'fly','swim')
  change(g,'fly')
  go(g,start)
  change(g,'fly','walk')
})
test('D05 当前方式重选保留路线，变形期间连按、长按、点击和相册都不排队',()=>{
  const g=new Journey()
  g.target(spots[0]);g.press('Digit1')
  assert.deepEqual(g.destination,spots[0])
  advance(g,.25)
  const here=g.pos
  g.press('Digit4')
  g.press('ArrowUp');g.press('Space')
  for(let i=0;i<100;i++){
    g.switchTravel('fly');g.openAlbum();g.target(lake);g.toggle()
    g.tick(1/60)
  }
  assert.ok(g.airborne>0&&g.airborne<1)
  assert.equal(g.album,false)
  advance(g,1)
  g.press('Digit4')
  advance(g,2.5)
  assert.equal(g.travel,'fly')
  assert.deepEqual(g.pos,here)
  g.release('ArrowUp');g.press('ArrowUp')
  advance(g,.1);g.release('ArrowUp')
  assert.ok(g.z<here.z)
  change(g,'fly','walk')
  toggle(g)
  g.switchTravel('fly')
  assert.equal(g.message,'先收起阳台，再出发')
  assert.equal(g.change,null)
})
test('D06 鼠标路线可接管，相册同步暂停爬山、游泳和飞行，关闭后无自动续走',()=>{
  for(const [from,mode,target] of [[climbBases[0],'climb',summit],[beaches[0].land,'swim',lake],[start,'fly',lake]]){
    const g=at(from)
    change(g,mode)
    g.target(target);advance(g,2)
    assert.ok(g.destination)
    const x=g.x,k=mode==='climb'?'KeyD':'KeyA'
    g.press(k);advance(g,.2);g.release(k)
    assert.equal(g.destination,undefined)
    assert.ok(mode==='climb'?g.x>x:g.x<x)
    g.target(target);advance(g,.4)
    const before=[g.pos,g.yaw,g.time,g.travel]
    g.openAlbum();g.press('Digit4');g.press('KeyD');g.toggle();advance(g,3)
    assert.deepEqual([g.pos,g.yaw,g.time,g.travel],before)
    g.back();advance(g,1)
    assert.deepEqual(g.pos,before[0])
    assert.equal(g.travel,mode)
    assert.equal(g.destination,undefined)
  }
})
test('E02 飞越风车不提示，落地开阳台才收卡，重进后仍只一张',()=>{
  const g=new Journey()
  change(g,'fly')
  go(g,spots[0])
  assert.equal(g.hint,-1)
  assert.equal(g.cards.size,0)
  change(g,'fly','walk')
  assert.equal(g.hint,0)
  toggle(g);toggle(g);toggle(g)
  checkRestore(g.pos,g.yaw,[0])
})
test('D01–D04 各种方式遇到边界都能停下、反向离开',()=>{
  for(const [from,mode] of [[start,'walk'],[climbBases[0],'climb'],[beaches[0].land,'swim'],[start,'fly']]){
    const g=at(from)
    if(mode!=='walk')change(g,mode)
    g.press('ArrowLeft');advance(g,100)
    const edge=g.pos
    assert.ok(canTravel(mode,g.x,g.z))
    advance(g,.5);g.release('ArrowLeft')
    assert.deepEqual(g.pos,edge)
    g.press('ArrowRight');advance(g,.3);g.release('ArrowRight')
    assert.ok(g.x>edge.x)
  }
  for(const p of [tree,slope,spots[3],{x:105,z:-30}])assert.equal(landingAt(p.x,p.z),null)
})
