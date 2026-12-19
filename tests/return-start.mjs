import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'

const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,locale:'zh-CN',viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    window.requestAnimationFrame=()=>0
    if(sessionStorage.seed){
      localStorage['haer.travel.v1']=sessionStorage.seed
      delete sessionStorage.seed
    }
  })
  const state=()=>p.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const advance=ms=>p.evaluate(ms=>window.advanceTime(ms),ms)
  const read=()=>p.evaluate(()=>JSON.parse(localStorage['haer.travel.v1']))
  const click=async sel=>{
    const box=await p.locator(sel).boundingBox()
    assert.ok(box,sel)
    await p.mouse.click(box.x+box.width/2,box.y+box.height/2)
  }
  const seed=async data=>{
    await p.evaluate(s=>sessionStorage.seed=s,JSON.stringify(data))
    await p.reload()
  }
  const hidden=async()=>{
    await click('#gear')
    assert.ok(await p.isVisible('#settings'))
    assert.ok(!await p.isVisible('#return-start'))
    await click('#close-settings')
  }
  await p.goto(pathToFileURL('哈儿的移动城堡.html').href)
  const baseline=await state(),trip=await read()
  const screen=baseline.spots[0].screen
  const home=async()=>{
    await click('#gear')
    await click('#return-start')
    assert.ok(!await p.isVisible('#settings'))
    const s=await state()
    assert.deepEqual([s.player.x,s.player.z,s.travel,s.mode,s.openness,s.target,s.locked,s.change],
      [0,32,'walk','idle',0,null,-1,null])
    assert.deepEqual(s.spots[0].screen,screen)
    assert.equal(await p.getAttribute('#player-arrow','transform'),'translate(0 32) rotate(0) scale(1.9)')
  }
  await click('#gear')
  assert.equal(await p.textContent('#return-start'),'回到中心点')
  await click('#lang-en')
  assert.equal(await p.textContent('#return-start'),'Return to Start')
  await click('#close-settings')
  trip.cards=[0,2];trip.energy=64;trip.harvest.counts[0]=3
  trip.school.learned.bear={stage:1,due:trip.school.day+2}
  await seed(trip)
  await hidden()
  await click('#continue')
  await click('#album')
  await hidden()
  await click('.card[data-id="2"]')
  await hidden()
  await seed('bad save')
  assert.equal((await state()).entry,'error')
  await hidden()
  console.log('C13 passed')
  await click('#temporary')
  const autoWalk=async()=>{
    await p.mouse.click(screen.x,screen.y)
    await advance(900)
    assert.ok((await state()).target)
    await home()
    await advance(800)
    assert.equal((await state()).player.z,32)
  }
  await autoWalk()
  assert.equal(await read(),'bad save')
  await seed(trip)
  await click('#continue')
  await autoWalk()
  for(const [travel,x,z,open] of [['swim',62,5,false],['fly',62,5,false],
    ['walk',10,24,true],['swim',62,5,true],['climb',-25,7,false]]){
    await seed({...trip,x,z,travel,open,safe:{x:10,z:24,yaw:1}})
    await click('#continue')
    const before=await state()
    assert.deepEqual([before.travel,before.openness],[travel,Number(open)])
    if(!open){
      await p.keyboard.down('a')
      await advance(300)
      assert.equal((await state()).mode,'walking',travel)
    }
    const energy=(await state()).boost.percent*1.2
    await home()
    const saved=await read()
    assert.deepEqual(saved.safe,{x:0,z:32,yaw:0})
    assert.deepEqual([saved.x,saved.z,saved.travel,saved.open],[0,32,'walk',false])
    for(const key of ['school','harvest','cards'])assert.deepEqual(saved[key],trip[key])
    assert.ok(Math.abs(saved.energy-energy)<1e-6)
    // Reload the last case before idle regeneration changes the landing energy.
    if(travel!=='climb')await advance(400)
    assert.equal((await state()).player.x,0)
    await p.keyboard.up('a')
  }
  console.log('C14 passed')
  const saved=await read()
  await p.reload()
  assert.equal((await state()).entry,'resume')
  await click('#continue')
  const s=await state()
  assert.deepEqual([s.player.x,s.player.z,s.travel,s.mode,s.language],[0,32,'walk','idle','en'])
  assert.deepEqual(s.cards,trip.cards)
  assert.equal(s.counts[0],3)
  assert.ok(Math.abs(saved.energy-s.boost.percent*1.2)<1e-6)
  assert.deepEqual((await read()).school.learned,trip.school.learned)
  assert.deepEqual(errors,[])
  console.log('C15 passed')
}finally{await browser.close()}
