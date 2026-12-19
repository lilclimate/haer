import assert from 'node:assert/strict'
import { test, beforeEach, afterEach } from 'node:test'
import { build } from 'esbuild'

// Bundle the production state machine, map and navigation code in memory. Only
// the browser's persistent storage is replaced, never the save/load behaviour.
const {outputFiles:[bundle]} = await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export {Journey} from './src/game'
    export {regionAt,start, spots, saveKey} from './src/places'
    export {canStand,canTravel,surface,landingAt,flightHeight,heightAt,climbBases,summit,snowBase,beaches,MAIN_ROAD,NORTH_ROAD} from './src/world'
  `},
  platform:'node',format:'esm',bundle:true,write:false
})
const {Journey,regionAt,start,spots,saveKey,canStand,canTravel,surface,landingAt,flightHeight,heightAt,climbBases,summit,snowBase,beaches,MAIN_ROAD,NORTH_ROAD} = await import(
  'data:text/javascript;base64,'+Buffer.from(bundle.contents).toString('base64')
)
const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
let saved, failWrite, failRead, writes
beforeEach(()=>{
  saved=null
  writes=0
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
      writes++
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
function resume(){
  const game=new Journey()
  assert.equal(game.entry,'resume')
  game.resume()
  assert.equal(game.entry,'play')
  return game
}
function at(point,cards=[],extra={}) {
  saved=JSON.stringify({x:point.x,z:point.z,yaw:1.25,cards,...extra})
  return resume()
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

test('F02 每次交替承重都触发机械声与排烟，真正停步时只喘一次',()=>{
  for(const climbing of [false,true]){
    const g=climbing?at(climbBases[0]):new Journey()
    if(climbing)change(g,'climb')
    const cues=track(g),key='ArrowUp'
    g.press(key)
    advance(g,2.35)
    const beats=Math.floor(g.distance/1.1)
    assert.ok(beats>=3)
    assert.equal(cues(climbing?'grip':'step').length,beats)
    assert.equal(cues('steam').length,beats)
    assert.equal(cues('exhale').length,0)
    g.release(key)
    const atRest=g.time
    g.release(key);g.halt();advance(g,3)
    assert.equal(cues('exhale').length,1)
    assert.equal(g.stoppedAt,atRest)
    assert.equal(Object.hasOwn(JSON.parse(saved),'stoppedAt'),false)
    assert.equal(resume().stoppedAt,-Infinity)
  }
})

test('F03 水面划行和飞行停下时不会误播落脚和停步声',()=>{
  for(const mode of ['swim','fly']){
    const g=at(mode==='swim'?beaches[0].land:start)
    change(g,mode)
    const cues=track(g)
    g.press('ArrowRight');advance(g,1.5);g.release('ArrowRight')
    assert.ok(g.distance>1.1)
    for(const cue of ['grip','exhale','step','steam'])assert.deepEqual(cues(cue),[])
    assert.equal(cues('paddle').length,mode==='swim'?Math.floor(g.distance/1.1):0)
  }
})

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
  assert.deepEqual(resume().pos,stopped)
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
  const places=[start,...spots.slice(0,6)]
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
test('B03 二十处提示刚消失时均不触发，刚进入范围就能触发',()=>{
  assert.equal(spots.length,20)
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
  game.save()
  const interrupted=resume()
  assert.equal(interrupted.mode,'idle')
  assert.equal(interrupted.cards.size,0)
  assert.deepEqual(interrupted.pos,game.pos)
  toggle(interrupted)
  assert.equal(interrupted.cardTime,interrupted.time)
  const resumed=resume()
  assert.deepEqual([...resumed.cards],[0])
  assert.equal(resumed.mode,'viewing')
  assert.equal(resumed.openness,1)
  assert.equal(resumed.active,0)
  assert.ok(resumed.elapsed>0)
  assert.equal(resumed.newCard,-1)
  assert.equal(resumed.yaw,1.25)
  assert.equal(resumed.destination,undefined)
})
test('C03 二十张齐全仅庆祝一次，放大后保留所在页，重进仍能重复观景',()=>{
  let cards=[]
  for(const [id,spot] of spots.entries()){
    const game=at(spot,cards,{version:2}),cues=track(game)
    toggle(game)
    assert.equal(game.cards.size,id+1)
    assert.deepEqual(cues('card'),[id])
    assert.deepEqual(cues('all'),id===19?[19]:[])
    game.openAlbum()
    assert.equal(game.albumPage,id<6?1:id<12?2:id<16?3:4)
    game.back()
    toggle(game)
    cards=[...game.cards]
  }
  const again=resume(), replay=track(again)
  again.openAlbum();again.turnPage(2)
  again.detail=11;again.turnPage(1);again.back()
  assert.equal(again.albumPage,2)
  again.turnPage(1)
  assert.equal(again.albumPage,1)
  again.back()
  toggle(again)
  assert.equal(again.cards.size,20)
  assert.deepEqual(replay('spot'),[19])
  assert.deepEqual(replay('all'),[])
  assert.deepEqual(replay('card'),[])
})
test('C04 无效位置回到备用落脚点或岔路，保留有效卡，忽略重复、越界和损坏记录',()=>{
  const game=at({x:62,z:5},[1,5,1,7,-1,1.2,'2',null])
  assert.deepEqual(game.pos,start)
  assert.deepEqual([...game.cards],[1,5])
  go(game,{x:0,z:31})
  for(const safe of [{...summit,yaw:2},{x:62,z:5,yaw:2}]){
    const fallback=at({x:0,z:-999},[1,11],{version:2,travel:'swim',open:true,safe})
    assert.deepEqual(fallback.pos,safe.x===summit.x?summit:start)
    assert.equal(fallback.yaw,safe.x===summit.x?2:0)
    assert.match(fallback.message,/不安全/)
    fallback.save()
    checkRestore(fallback.pos,fallback.yaw,[1,11])
  }
})
test('C05 写入失败仍可玩，重试保存包含此前尚未写入的卡',()=>{
  const game=at(spots[0],[2])
  failWrite=true
  toggle(game)
  assert.equal(game.failed,true)
  assert.deepEqual([...game.cards],[2,0])
  assert.deepEqual([...resume().cards],[2])
  toggle(game)
  failWrite=false
  go(game,{x:-5,z:23})
  assert.equal(game.failed,false)
  assert.ok(game.savedUntil>game.time)
  const restored=resume()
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
function checkRestore(point,yaw,cards,travel='walk',open=false) {
  const loaded=resume()
  assert.deepEqual(loaded.pos,{x:point.x,z:point.z})
  assert.equal(loaded.yaw,yaw)
  assert.deepEqual([...loaded.cards],cards)
  assert.equal(loaded.travel,travel)
  assert.equal(loaded.mode,open?'viewing':'idle')
  assert.equal(loaded.openness,+open)
  assert.equal(loaded.destination,undefined)
  assert.equal(loaded.change,null)
  assert.equal(loaded.held.size,0)
  assert.equal(loaded.album,false)
  return loaded
}
test('A05 不自动换方式，远离山脚和湖边时说明下一步',()=>{
  const g=new Journey()
  for(const [p,action,phrase] of [[lake,'swim','先到水边的沙滩吧'],[slope,'climb','靠近山或粗柱再试试']]){
    g.target(spots[0])
    g.target(p)
    assert.deepEqual(g.destination,undefined)
    assert.ok(g.invalid)
    assert.match(g.message,action==='swim'?/游泳/:/攀爬/)
    g.switchTravel(action)
    assert.equal(g.message,phrase)
    assert.equal(g.travel,'walk')
    assert.equal(g.change,null)
  }
})
test('C06 两版旧档分别保留两张和六张卡，走进雪山区后可保存新增卡',()=>{
  for(const ids of [[1,2],[0,1,2,3,4,5]]){
    const g=at(spots[4],ids)
    checkRestore(spots[4],1.25,ids)
    go(g,spots[6]);toggle(g)
    checkRestore(spots[6],g.yaw,[...ids,6],'walk',true)
  }
})
test('C06、C09 沿两侧连续攀爬，坡面退出原地恢复，备用落脚点保留最后经过的平地',()=>{
  const g=at(climbBases[0],[2,4])
  checkRestore(climbBases[0],1.25,[2,4])
  g.press('Digit2')
  advance(g,.7);g.save()
  checkRestore(climbBases[0],1.25,[2,4])
  advance(g,.6)
  g.target(climbBases[1])
  advance(g,5);g.save()
  const foot=JSON.parse(saved).safe
  assert.ok(foot.x<climbBases[0].x&&foot.x>-22)
  assert.ok(foot.yaw>1.5)
  checkRestore(g.pos,g.yaw,[2,4],'climb')
  advance(g,15);g.save()
  const top=JSON.parse(saved).safe
  assert.ok(g.x<-49&&top.x<-44&&top.x>-45)
  checkRestore(g.pos,g.yaw,[2,4],'climb')
})
test('C07 山顶起飞、降至湖心和上岸过程中断，原地恢复，四脚站稳才更新备用位置',()=>{
  const g=at(summit,[0,5])
  change(g,'fly')
  go(g,lake)
  checkRestore(lake,g.yaw,[0,5],'fly')
  change(g,'fly','swim')
  checkRestore(lake,g.yaw,[0,5],'swim')
  toggle(g)
  checkRestore(lake,g.yaw,[0,5],'swim',true)
  assert.deepEqual(JSON.parse(saved).safe,{...summit,yaw:1.25})
  toggle(g)
  go(g,beaches[1].water)
  const before=g.yaw
  g.switchTravel('walk')
  advance(g,1.8);g.save()
  checkRestore(beaches[1].water,before,[0,5],'swim')
  advance(g,.3)
  checkRestore(beaches[1].land,g.yaw,[0,5])
  assert.deepEqual(JSON.parse(saved).safe,{...beaches[1].land,yaw:g.yaw})
})
test('C08 每五秒和关键动作保存，入口暂停且不写，静止时成功提示消失',()=>{
  const g=new Journey()
  assert.equal(g.entry,'play')
  g.target(spots[1]);advance(g,4.9)
  assert.equal(writes,0)
  advance(g,.1)
  assert.equal(writes,1)
  assert.equal(JSON.parse(saved).x,g.x)
  assert.ok(g.savedUntil>g.time)
  advance(g,5)
  assert.equal(writes,2)
  assert.equal(JSON.parse(saved).x,g.x)
  advance(g,.2);g.halt()
  assert.equal(writes,3)
  assert.equal(JSON.parse(saved).x,g.x)
  advance(g,6)
  assert.ok(g.savedUntil<g.time)
  const oldWrites=writes
  const waiting=new Journey()
  waiting.press('ArrowRight');waiting.toggle();waiting.openAlbum();waiting.switchTravel('fly')
  waiting.target(spots[2]);advance(waiting,12)
  waiting.save()
  assert.equal(waiting.time,0)
  assert.equal(waiting.album,false)
  assert.equal(waiting.change,null)
  assert.equal(waiting.destination,undefined)
  assert.equal(writes,oldWrites)
  waiting.resume();advance(waiting,1)
  assert.deepEqual(waiting.pos,g.pos)
  const startGame=at(start)
  startGame.switchTravel('fly')
  assert.equal(writes,oldWrites+1)
  advance(startGame,2.5)
  assert.equal(writes,oldWrites+2)
  checkRestore(start,startGame.yaw,[],'fly')
})
test('C09 步行、雪山半坡、海面和飞行中断后原地待命，高度和朝向一致，水上也可保持展开',()=>{
  for(const [from,mode,to] of [
    [start,'walk',spots[1]],[snowBase,'climb',spots[7]],
    [beaches[2].land,'swim',beaches[3].water],[start,'fly',summit]
  ]){
    const game=at(from,[0,3])
    if(mode!=='walk')change(game,mode)
    game.target(to);advance(game,6.25)
    assert.ok(game.destination)
    if(mode==='climb')assert.ok(!canStand(game.x,game.z))
    game.save()
    const restored=checkRestore(game.pos,game.yaw,[0,3],mode)
    assert.equal(JSON.parse(saved).y,game.baseY)
    assert.equal(restored.baseY,game.baseY)
    advance(restored,.5)
    assert.deepEqual(restored.pos,game.pos)
    if(mode==='swim'){
      toggle(restored)
      const floating=checkRestore(restored.pos,restored.yaw,[0,3],'swim',true)
      assert.equal(floating.active,-1)
      toggle(floating)
      go(floating,to)
      continue
    }
    go(restored,to)
    if(mode==='climb'){
      assert.equal(restored.hint,7)
      toggle(restored)
      const top=checkRestore(restored.pos,restored.yaw,[0,3,7],'climb',true)
      assert.equal(top.active,7)
      toggle(top);go(top,snowBase)
    }
  }
})
test('C10 起飞、降落、下水、收拢时只保存动作前的稳定状态，包括换岸转身前的方向',()=>{
  const g=at(beaches[0].land)
  function interrupt(action){
    const before={...g.pos,yaw:g.yaw,y:g.baseY,travel:g.travel,open:g.openness===1,active:g.active,cards:[...g.cards]}
    action()
    advance(g,1.2)
    assert.ok(g.busy)
    g.save()
    const loaded=checkRestore(before,before.yaw,before.cards,before.travel,before.open)
    assert.equal(loaded.active,before.active)
    assert.equal(loaded.baseY,before.y)
    assert.equal(loaded.newCard,-1)
    advance(g,1.3)
  }
  toggle(g)
  interrupt(()=>g.toggle())
  interrupt(()=>g.switchTravel('swim'))
  go(g,lake)
  interrupt(()=>g.switchTravel('fly'))
  interrupt(()=>g.switchTravel('fly'))
  assert.equal(g.travel,'swim')
})
test('C11 只读损坏档，临时游玩不覆盖，重试可继续，异常中断退到最后一次成功保存',()=>{
  for(const bad of ['{','null','[]','{}','']){
    saved=bad
    const unreadable=new Journey()
    assert.equal(unreadable.entry,'error')
    unreadable.retry();unreadable.save()
    assert.equal(unreadable.entry,'error')
    unreadable.temporary();go(unreadable,spots[0]);toggle(unreadable)
    assert.equal(unreadable.cards.size,1)
    unreadable.save()
    assert.equal(saved,bad)
  }
  assert.equal(writes,0)
  saved=JSON.stringify({...start,version:2,yaw:'bad',travel:'?',cards:[0,10,10,20,null]})
  failRead=true
  const game=new Journey()
  assert.equal(game.entry,'error')
  failRead=false;game.retry()
  assert.equal(game.entry,'resume')
  game.resume()
  assert.equal(game.yaw,0)
  assert.deepEqual([...game.cards],[0,10])
  game.target(spots[1]);advance(game,5)
  const snapshot=game.pos
  failWrite=true;advance(game,6)
  assert.equal(game.failed,true)
  assert.notDeepEqual(game.pos,snapshot)
  const interrupted=resume()
  assert.deepEqual(interrupted.pos,snapshot)
  assert.deepEqual([...interrupted.cards],[0,10])
})
test('C12 先保存第二十张和展开姿态，再飞卡与庆祝，续玩时没有重播',()=>{
  const full=spots.map((_,i)=>i)
  const game=at(spots[19],full.slice(0,19),{version:2})
  const cues=[]
  game.cue=(name)=>{
    if(name==='all'||name==='card'){
      assert.deepEqual(JSON.parse(saved).cards,full)
      assert.equal(JSON.parse(saved).open,true)
      cues.push(name)
    }
  }
  toggle(game)
  assert.deepEqual(cues,['card','all'])
  assert.equal(game.message,'二十处风景，都带回家啦')
  assert.equal(game.cardTime,game.time)
  const again=checkRestore(spots[19],game.yaw,full,'walk',true)
  assert.equal(again.newCard,-1)
  assert.equal(again.message,'')
  const replay=track(again)
  toggle(again);toggle(again)
  assert.deepEqual(replay('card'),[])
  assert.deepEqual(replay('all'),[])
  assert.equal(again.active,19)
})
test('C05、C12 最后一张写入失败时先标记待重试，恢复写入后不重复庆祝',()=>{
  const full=spots.map((_,i)=>i)
  const game=at(spots[19],full.slice(0,19),{version:2})
  const events=[]
  game.cue=name=>{
    if(name==='card'||name==='all'){
      assert.equal(game.failed,true)
      assert.equal(game.cards.size,20)
      assert.equal(JSON.parse(saved).cards.length,19)
      events.push(name)
    }
  }
  failWrite=true
  toggle(game)
  failWrite=false
  advance(game,3.1)
  assert.equal(game.failed,false)
  assert.deepEqual(events,['card','all'])
  const restored=checkRestore(spots[19],game.yaw,full,'walk',true)
  assert.equal(restored.newCard,-1)
  assert.equal(restored.message,'')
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
  for(const [i,b] of beaches.slice(0,2).entries()){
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
test('D06 鼠标路线可接管，相册同步暂停攀爬、游泳和飞行，关闭后无自动续走',()=>{
  for(const [from,mode,target] of [[climbBases[0],'climb',summit],[beaches[0].land,'swim',lake],[start,'fly',lake]]){
    const g=at(from)
    change(g,mode)
    g.target(target);advance(g,2)
    assert.ok(g.destination)
    const x=g.x,k=mode==='climb'?'KeyS':'KeyA'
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
  checkRestore(g.pos,g.yaw,[0],'walk',true)
})
test('D01–D04 各种方式遇到边界都能停下、反向离开',()=>{
  for(const [from,mode] of [[start,'walk'],[climbBases[0],'climb'],[beaches[0].land,'swim'],[start,'fly']]){
    const g=at(from)
    if(mode!=='walk')change(g,mode)
    g.press('ArrowLeft');advance(g,230)
    const edge=g.pos
    assert.ok(canTravel(mode,g.x,g.z))
    advance(g,.5);g.release('ArrowLeft')
    assert.deepEqual(g.pos,edge)
    g.press('ArrowRight');advance(g,.3);g.release('ArrowRight')
    assert.ok(g.x>edge.x)
  }
  for(const p of [tree,slope,spots[3],{x:105,z:-30}])assert.equal(landingAt(p.x,p.z),null)
})

test('J01–J04 only reachable walking targets can be picked; input never queues',()=>{
  const g=new Journey()
  const fruit=g.harvest.fruit
  assert.ok(fruit.every(p=>canStand(p.x,p.z)&&surface('walk',p.x,p.z)==='mainland'))
  assert.equal(new Set(fruit.map(p=>p.kind)).size,20)
  assert.deepEqual(g.harvest.counts,Array(64).fill(0))
  // Isolate fruit reachability from randomly placed birds above the start.
  g.harvest.wildlife=[]
  for(const mode of ['fly','climb','swim']){
    g.travel=mode;g.pickFruit();assert.equal(g.picking,undefined)
  }
  g.travel='walk'
  const p=g.nearby
  assert.ok(p)
  g.target(spots[0])
  g.pickFruit()
  g.press('ArrowLeft');g.switchTravel('fly');g.toggle();g.openAlbum();g.openBag()
  g.target(spots[1]);g.back()
  advance(g,1)
  g.pickFruit()
  assert.ok(Math.abs(g.picking.elapsed-1)<1e-7)
  assert.equal(g.paused,false)
  assert.equal(g.change,null)
  assert.equal(g.destination,undefined)
  advance(g,2)
  assert.deepEqual(g.pos,start)
  assert.equal(g.harvest.counts[p.kind],1)
  assert.equal(g.picking,undefined)
  g.openBag();const time=g.time;advance(g,2);assert.equal(g.time,time)
  g.back();assert.equal(g.bag,false)
})

test('J05–J07 legacy upgrade, interrupted pick, atomic replacement and reload',()=>{
  let g=at(start,[1,3])
  assert.ok(g.needsHarvestSave)
  const p=g.nearby
  g.harvest.counts[p.kind]=2
  const before=g.harvest
  g.pickFruit();advance(g,1);g.save()
  g=resume()
  assert.deepEqual(g.harvest,before)
  assert.deepEqual([...g.cards],[1,3])
  g.pickFruit();g.tick(1.999)
  assert.equal(g.harvest.counts[p.kind],2)
  g.tick(.001)
  assert.equal(g.harvest.counts[p.kind],3)
  assert.equal(g.harvest.fruit.length,before.fruit.length)
  assert.ok(g.harvest.fruit.every(q=>q.x!==p.x||q.z!==p.z))
  assert.deepEqual(resume().harvest,g.harvest)
  assert.deepEqual(resume().harvest,g.harvest)
})

test('J02–J03 distant clicks do nothing and the closest eligible fruit wins',()=>{
  const g=new Journey()
  const far={x:0,z:22,kind:0}
  g.harvest.fruit=[far]
  g.pickFruit()
  assert.equal(g.picking,undefined)
  const near={x:1,z:32,kind:1}
  g.harvest.fruit.push(near,{x:2,z:32,kind:2})
  g.openBag();g.pickFruit()
  assert.equal(g.picking,undefined)
  g.back();g.pickFruit()
  assert.equal(g.picking.target,near)
})

function closeTo(actual,expected){
  assert.ok(Math.abs(actual-expected)<1e-6,actual+' != '+expected)
}
function cruise(g,seconds){
  // Reverse every two seconds so the map boundary never interrupts long runs.
  for(let i=0;i<seconds;i+=2){
    const key=i%4?'ArrowLeft':'ArrowRight'
    g.press(key)
    advance(g,Math.min(2,seconds-i))
    g.release(key)
  }
}
test('K02 keyboard and routed movement scale in all four modes',()=>{
  for(const [travel,p,speed] of [['walk',start,1.75],['climb',climbBases[0],1.55],['swim',lake,3.8],['fly',start,7.5]]){
    for(const click of [false,true]){
      const g=at(p,[],{travel})
      const target={x:p.x-5,z:p.z}
      if(click)g.target(target)
      else g.press('ArrowLeft')
      for(const factor of [1,2,1]){
        const d=g.distance
        advance(g,.1)
        closeTo(g.distance-d,speed*.1*factor)
        if(click)assert.deepEqual(g.destination,target)
        g.toggleBoost()
      }
      if(click){
        advance(g,3)
        closeTo(g.x,target.x);assert.equal(g.destination,undefined)
      }
    }
  }
  const g=at(start)
  g.toggleBoost();g.target(lake)
  assert.ok(!g.destination)
  change(g,'fly')
  g.setMultiplier(5)
  g.target(tree)
  for(let i=0;i<60;i++){
    g.tick(1/60)
    assert.equal(g.baseY,flightHeight(g.x,g.z))
  }
  closeTo(g.x,tree.x)
})
test('K03 full charge duration and 300 second recovery',()=>{
  for(const m of [1.5,2,3,5]){
    const g=at(start,[],{travel:'fly'})
    g.setMultiplier(m);g.toggleBoost()
    cruise(g,120/m-1)
    closeTo(g.energy,m);assert.ok(g.boosting)
    cruise(g,1)
    assert.equal(g.energy,0);assert.ok(!g.boosting)
    closeTo(g.distance,900)
    cruise(g,299);closeTo(g.energy,119.6)
    cruise(g,1);closeTo(g.energy,120);closeTo(g.distance,3150)
  }
})
test('K04 any positive energy allows manual restart',()=>{
  const g=at(start,[],{energy:0})
  g.toggleBoost();assert.ok(!g.boosting)
  advance(g,5);assert.ok(!g.boosting)
  g.toggleBoost();cruise(g,1)
  closeTo(g.distance,3.5);assert.equal(g.energy,0)
  advance(g,1/60);g.toggleBoost();assert.ok(g.boosting)
})
test('K05 hover, arrival and automatic restart',()=>{
  const g=at(start,[],{travel:'fly'})
  g.setMultiplier(3);g.toggleBoost()
  cruise(g,20);closeTo(g.energy,60)
  advance(g,15);closeTo(g.energy,66);assert.ok(g.boosting)
  cruise(g,22);assert.equal(g.energy,0)
  const walk=at(start)
  walk.toggleBoost();go(walk,{x:3.5,z:32})
  const left=walk.energy
  advance(walk,.5);closeTo(walk.energy,left+.2)
  walk.press('ArrowLeft');advance(walk,.5);closeTo(walk.x,1.75)
})
test('K06 share switch and charge across takeoff and landing',()=>{
  const g=at(start,[],{energy:60})
  g.toggleBoost();cruise(g,.5)
  for(const mode of ['fly','swim']){
    const energy=g.energy
    g.switchTravel('fly')
    assert.equal(g.change.duration,2.4)
    advance(g,2.4)
    assert.equal(g.travel,mode);assert.ok(g.boosting)
    closeTo(g.energy,energy+.96)
    const d=g.distance
    cruise(g,.1);closeTo(g.distance-d,mode==='fly'?1.5:.76)
    if(mode==='fly')go(g,lake)
  }
})
test('K08 immediate rate change and 1x lockout',()=>{
  const g=at(start,[],{travel:'fly'})
  g.toggleBoost();cruise(g,15);closeTo(g.energy,90)
  g.setMultiplier(4);cruise(g,15);closeTo(g.energy,30)
  g.setMultiplier(1);g.toggleBoost();assert.ok(!g.boosting)
  cruise(g,1);closeTo(g.energy,30.4)
  g.setMultiplier(5);assert.ok(!g.boosting)
})

function holdClimb(g,key,seconds){
  g.press(key);advance(g,seconds);g.release(key)
}
test('D07 六座新山、原山及雪峰的多面入口和垂直岩壁',()=>{
  for(const [x,z,r,h] of [[-147,-179,20,19],[92,-189,21,21],[148,3,18,14],[14,-90,17,16],[243,43,16,12],[-185,-14,20,18]]){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      const base={x:x+(r+1)*Math.sin(a),z:z+(r+1)*Math.cos(a)}
      assert.ok(canStand(base.x,base.z),JSON.stringify(base))
      const g=at(base)
      change(g,'climb')
      holdClimb(g,'KeyW',16)
      assert.equal(g.baseY,h)
      go(g,base);change(g,'walk')
    }
  }
  for(const [x,z,top] of [[-40,-6,summit],[-40,20,summit],[-58,-216,spots[7]],[-22,-216,spots[7]],[-40,-234,spots[7]]]){
    assert.ok(canStand(x,z))
    const g=at({x,z})
    change(g,'climb');go(g,top);go(g,{x,z})
  }
  const g=at({x:-246,z:21})
  change(g,'climb');holdClimb(g,'KeyW',2)
  assert.ok(g.baseY>2&&g.baseY<5)
  assert.equal(g.travel,'climb')
  holdClimb(g,'KeyW',5)
  const y=g.baseY
  assert.ok(y>5&&y<22)
  holdClimb(g,'KeyA',2)
  assert.ok(g.x<-247&&Math.abs(g.baseY-y)<1)
  holdClimb(g,'KeyW',15)
  assert.equal(g.baseY,22)
})
test('D08 石、木、建筑柱可绕行，细柱拒绝',()=>{
  for(const [x,z] of [[-32,51],[1,-36.4],[-114,14.5]]){
    const g=at({x,z})
    change(g,'climb');holdClimb(g,'KeyW',5)
    const y=g.baseY
    assert.ok(y>4)
    holdClimb(g,'KeyD',1.6)
    assert.ok(g.x>x+1)
    assert.ok(Math.abs(y-g.baseY)<1)
    holdClimb(g,'KeyS',10);change(g,'walk')
  }
  const g=at({x:-14,z:48})
  assert.equal(g.reason('climb'),'这根柱子太细啦')
  g.switchTravel('climb');assert.equal(g.change,null)
})
test('D09 宽柱顶站稳、观景、起飞，空间不足保留站姿',()=>{
  for(const [x,z,fly] of [[-32,51,true],[198,40,false]]){
    const g=at({x,z})
    change(g,'climb');holdClimb(g,'KeyW',15)
    toggle(g);assert.equal(g.mode,'viewing')
    assert.equal(g.cards.size,0)
    toggle(g);change(g,'walk')
    if(fly)change(g,'fly')
    else assert.equal(g.reason('fly'),'换个空旷的地方吧')
  }
})
test('D10 柱顶过窄或受遮挡时保持抓附',()=>{
  for(const [x,z,h] of [[1,-36.4,13],[-114,14.5,10]]){
    const g=at({x,z})
    change(g,'climb');holdClimb(g,'KeyW',18)
    assert.ok(Math.abs(g.baseY-h)<.01)
    assert.ok(g.reason('fly')&&g.balconyReason)
    const pos=g.pos;advance(g,2);assert.deepEqual(g.pos,pos)
    holdClimb(g,'KeyS',16);change(g,'walk')
  }
})
test('D11 柱背、岩壁和展开的柱顶续玩',()=>{
  for(const [x,z,time] of [[-32,31,5],[-246,21,7],[-32,51,16]]){
    const g=at({x,z})
    change(g,'climb');holdClimb(g,'KeyW',time)
    if(time===16)toggle(g)
    g.save()
    const loaded=checkRestore(g.pos,g.yaw,[],'climb',time===16)
    assert.equal(loaded.baseY,g.baseY)
    if(time!==16){
      holdClimb(loaded,'KeyS',1)
      assert.ok(loaded.baseY<g.baseY)
    }
  }
})
test('D12 点击柱侧绕行不翻越柱顶，不跨空隙',()=>{
  const g=at({x:-32,z:51})
  g.target({x:-32,z:47})
  assert.match(g.message,/攀爬/)
  change(g,'climb');go(g,{x:-32,z:47})
  g.target({x:-32,z:35})
  for(let i=0;i<1800&&g.destination;i++){
    g.tick(1/60)
    assert.ok(g.baseY<12)
  }
  assert.ok(Math.abs(g.z-35)<.01)
  g.target({x:1,z:-39})
  assert.equal(g.destination,undefined)
  assert.ok(g.invalid)
})

test('L19-L20 repeat reward uses full capacity and preserves boost state',()=>{
  for(const [energy,percent,expected] of [[0,20,24],[72,20,96],[108,20,120],[120,20,120],[48,5,54],[48,100,120]]){
    const g=at(start,[],{energy})
    if(energy)g.toggleBoost()
    g.rewardRepeat(percent)
    closeTo(g.energy,expected)
    assert.equal(g.boosting,energy>0)
  }
})

test('M01–M04 all 44 species are reachable, captured once and replaced in their habitat',()=>{
  const g=new Journey()
  const all=g.harvest.wildlife
  assert.equal(new Set(all.map(p=>p.kind)).size,44)
  const fruits=g.harvest.fruit
  for(const kind of new Set(all.map(p=>p.kind))){
    const areas=[8,8,8,8,4,4,4,4,4,4,4,4,0,4,8,2,2,1,0,6,2,2,1,8,
      8,8,8,8,9,9,9,9,3,3,4,5,5,6,7,7,8,8,9,9]
    const expected=areas[kind<28?kind-4:kind-20]
    assert.ok(all.filter(p=>p.kind===kind).every(p=>regionAt(p.x,p.z)===expected))
    const target=g.harvest.wildlife.find(p=>p.kind===kind)
    const index=g.harvest.wildlife.indexOf(target)
    const mode=kind<16||kind>=44&&kind<52?'swim':'fly'
    assert.ok(canTravel(mode,target.x,target.z))
    g.x=target.x;g.z=target.z
    g.travel=mode
    assert.equal(g.nearby,target)
    g.pickFruit()
    g.openBag();g.openAlbum();g.switchTravel('walk');g.press('ArrowLeft')
    advance(g,1);g.pickFruit()
    assert.equal(g.picking.target,target)
    assert.equal(g.harvest.counts[kind],0)
    assert.equal(g.paused,false)
    advance(g,1)
    assert.equal(g.picking,undefined)
    assert.equal(g.harvest.counts[kind],1)
    const next=g.harvest.wildlife[index]
    assert.equal(next.kind,kind)
    assert.equal(regionAt(next.x,next.z),expected)
    assert.ok(canTravel(mode,next.x,next.z))
    assert.ok(Math.hypot(next.x-target.x,next.z-target.z)>8)
    assert.equal(g.harvest.wildlife.length,all.length)
    assert.equal(g.harvest.fruit,fruits)
  }
  assert.deepEqual(resume().harvest,g.harvest)
})

test('M02, M07–M08 sea only, separate flight layer, legacy inventory and interrupted catch',()=>{
  const g=at({x:320,z:195},[1],{version:2,travel:'swim',harvest:{counts:[1,2,3,4]}})
  assert.ok(g.needsHarvestSave)
  assert.deepEqual(g.harvest.counts.slice(0,4),[1,2,3,4])
  const lake=at(beaches[0].water,[],{version:2,travel:'swim',harvest:{wildlife:[{kind:4,...beaches[0].water}]}})
  assert.equal(lake.nearby,undefined)
  assert.ok(lake.harvest.wildlife.filter(p=>p.kind<16).every(p=>p.z>100))
  const fish={kind:8,x:324,z:195},bird={kind:17,x:320,z:195}
  g.harvest.wildlife=[fish,bird,...g.harvest.wildlife.filter(p=>p.kind!==8&&p.kind!==17&&Math.hypot(p.x-320,p.z-195)>14)]
  assert.equal(g.nearby,fish)
  g.travel='fly';assert.equal(g.nearby,bird)
  g.travel='climb';assert.equal(g.nearby,undefined)
  g.travel='swim';g.pickFruit();advance(g,1);g.save()
  const loaded=resume()
  assert.deepEqual(loaded.nearby,fish)
  assert.equal(loaded.picking,undefined)
  assert.equal(loaded.harvest.counts[8],0)
  assert.ok(loaded.cards.has(1))
  loaded.pickFruit();advance(loaded,2)
  const after=resume()
  assert.equal(after.harvest.counts[8],1)
  assert.deepEqual(after.harvest,loaded.harvest)
})

test('N06 每区两种水果，采集不改变各区物产数量',()=>{
  const groups=['西瓜 草莓','葡萄 梨','苹果 樱桃','蓝莓 蔓越莓','椰子 菠萝','无花果 石榴','椰枣 哈密瓜','火龙果 柿子','香蕉 芒果','云莓 越橘']
  const g=new Journey()
  const expected=[0,0,1,2,1,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9]
  const before=g.harvest.fruit.slice()
  for(const kind of new Set(before.map(p=>p.kind))){
    const i=before.findIndex(p=>p.kind===kind),p=before[i]
    const zone=expected[kind<4?kind:kind-24]
    assert.equal(regionAt(p.x,p.z),zone)
    g.x=p.x;g.z=p.z
    g.pickFruit();advance(g,2)
    assert.ok(groups[zone].split(' ').includes(g.message))
    const q=g.harvest.fruit[i]
    assert.equal(regionAt(q.x,q.z),zone)
    assert.ok(q.x!==p.x||q.z!==p.z)
  }
  assert.equal(g.harvest.fruit.length,before.length)
  assert.deepEqual(resume().harvest,g.harvest)
})

test('N08 完整旧档迁移，保留 240 个旧水果、包裹、坐标与 12 张卡，重开不重复迁移',()=>{
  const cards=Array.from({length:12},(_,i)=>i)
  const old={counts:[0,0,0,5,7],fruit:Array.from({length:240},(_,i)=>({kind:i%4,x:-40,z:-171})),wildlife:[{kind:4,x:320,z:195}]}
  const g=at(start,cards,{version:2,travel:'walk',energy:77,harvest:old})
  assert.equal(g.harvest.fruit.filter(p=>p.kind<4).length,240)
  assert.ok(g.harvest.fruit.filter(p=>p.kind===0).every(p=>regionAt(p.x,p.z)===0))
  assert.ok(g.harvest.wildlife.filter(p=>p.kind===4).every(p=>regionAt(p.x,p.z)===8))
  assert.deepEqual(g.harvest.counts.slice(0,5),old.counts)
  assert.deepEqual([...g.cards],cards)
  assert.deepEqual(g.pos,start)
  assert.equal(g.energy,77)
  g.save()
  const again=resume()
  assert.deepEqual(again.harvest,g.harvest)
  assert.equal(again.needsHarvestSave,false)
})
