import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

// Use a throwaway browser profile. Never touch a player's actual saves.
const file=pathToFileURL(resolve(process.argv[3]||'哈儿的移动城堡.html')).href
const dir=await mkdtemp(join(tmpdir(),'haer-reopen-'))
const channel=process.argv[2]||'chrome'
async function withBrowser(check,fixture) {
  const context=await chromium.launchPersistentContext(dir,{
    channel,headless:true,locale:'zh-CN',offline:true,viewport:{width:1152,height:720},
    args:['--enable-unsafe-swiftshader']
  })
  try{
    const page=context.pages()[0]??await context.newPage()
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    // Keep the last frame stationary between reading it and closing the tab.
    // Real tab lifecycle events and persistent storage are left intact.
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
    if(fixture)await page.addInitScript(data=>localStorage.setItem('haer.travel.v1',JSON.stringify(data)),fixture)
    await page.goto(file)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const advance=async ms=>{await page.evaluate(ms=>window.advanceTime(ms),ms);return read()}
    assert.deepEqual(errors,[])
    await check(page,read,advance)
    assert.deepEqual(errors,[])
    await Promise.all([page.waitForEvent('close'),page.close({runBeforeUnload:true})])
  }finally{await context.close()}
}
try{
  let expected
  const continueGame=async(page,read,advance)=>{
    const waiting=await read()
    assert.equal(waiting.entry,'resume')
    const raw=()=>page.evaluate(()=>localStorage.getItem('haer.travel.v1'))
    const original=await raw()
    await advance(12000)
    assert.equal(await raw(),original)
    const button=await page.locator('#continue').boundingBox()
    assert.ok(button)
    await page.mouse.click(button.x+button.width/2,button.y+button.height/2)
    const g=await read()
    assert.equal(g.entry,'play')
    assert.deepEqual(g.cards,expected.cards)
    assert.equal(g.travel,expected.travel)
    assert.equal(g.mode,expected.openness===1?'viewing':'idle')
    assert.equal(g.active,expected.active)
    assert.equal(g.openness,expected.openness)
    assert.equal(g.target,null)
    assert.equal(await page.locator('#earned').isVisible(),false)
    assert.equal(await page.locator('#discoveries [data-spot]').count(),expected.cards.length)
    for(const key of ['x','y','z','yaw'])assert.equal(g.player[key],expected.player[key])
    console.log(channel,'reopened',g.region,g.travel,g.mode,g.cards,g.player)
  }
  await withBrowser(async(page,read,advance)=>{
    const start=await read()
    assert.equal(start.entry,'play')
    assert.equal(start.cards.length,0)
    const {x,y}=start.spots[2].screen
    await page.mouse.click(x,y)
    expected=await advance(750)
    assert.equal(expected.mode,'walking')
  })
  await withBrowser(async(page,read,advance)=>{
    await continueGame(page,read,advance)
    const {x,y}=(await read()).spots[2].screen
    await page.mouse.click(x,y)
    expected=await advance(9000)
    assert.equal(expected.near,2)
    await page.keyboard.press('Space')
    assert.equal((await advance(1100)).mode,'opening')
  })
  await withBrowser(async(page,read,advance)=>{
    await continueGame(page,read,advance)
    await page.keyboard.press('Space')
    expected=await advance(2050)
    assert.equal(expected.active,2)
    assert.deepEqual(expected.cards,[2])
  })
  await withBrowser(async(page,read,advance)=>{
    await continueGame(page,read,advance)
    await page.keyboard.press('Space');await advance(2100)
    await page.keyboard.press('3')
    assert.equal((await advance(2100)).travel,'swim')
    await page.keyboard.down('ArrowRight')
    await advance(9500)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.press('Space')
    expected=await advance(2100)
    assert.equal(expected.mode,'viewing')
    assert.equal(expected.active,-1)
  })
  await withBrowser(async(page,read,advance)=>{
    await continueGame(page,read,advance)
    await page.keyboard.press('Space');await advance(2100)
    await page.keyboard.press('4')
    assert.equal((await advance(2600)).travel,'fly')
    // Leave during a short automatic route, between two periodic saves.
    await page.mouse.click(820,325)
    expected=await advance(550)
    assert.equal(expected.mode,'walking')
    assert.equal(expected.landing,'swim')
  })
  await withBrowser(async(page,read,advance)=>{
    await continueGame(page,read,advance)
    await page.keyboard.press('4')
    const midway=await advance(1300)
    assert.equal(midway.change.to,'swim')
    // A partial landing must restore the same hover as the previous visit.
    assert.ok(midway.player.y<expected.player.y)
  })
  await withBrowser(continueGame)

  // Close the browser on the back of a column, then on the open crown.
  for(const [x,z,seconds,view] of [[-32,31,5,false],[-246,21,6,false],[-32,51,16,true]]){
    await withBrowser(async(page,read,advance)=>{
      await page.locator('#continue').evaluate(b=>b.click())
      await page.keyboard.press('2')
      assert.equal((await advance(1500)).travel,'climb')
      await page.keyboard.down('w')
      await advance(seconds*1000)
      await page.keyboard.up('w')
      if(view)await page.keyboard.press('Space')
      expected=await advance(2200)
      assert.equal(expected.mode,view?'viewing':'idle')
      assert.ok(expected.player.y>4)
    },{x,z,cards:[2],moved:true})
    await withBrowser(continueGame)
  }

  // Begin a second trip just below the snow trail with the other eleven
  // cards. From this point through reopening at 12/20 only real input writes.
  await withBrowser(async(page,read,advance)=>{
    await page.locator('#continue').evaluate(b=>b.click())
    await page.keyboard.press('2')
    assert.equal((await advance(1450)).travel,'climb')
    await page.keyboard.down('ArrowUp')
    expected=await advance(10900)
    assert.equal(expected.mode,'walking')
    assert.equal(expected.actions.balcony,'爬到平地再打开阳台吧')
  },{x:-40,z:-184,version:2,travel:'walk',cards:[0,1,2,3,4,5,6,8,9,10,11]})
  await withBrowser(async(page,read,advance)=>{
    await continueGame(page,read,advance)
    await page.keyboard.down('ArrowUp')
    await advance(9750)
    await page.keyboard.up('ArrowUp')
    assert.equal((await read()).near,7)
    await page.keyboard.press('Space')
    expected=await advance(2110)
    assert.equal(expected.active,7)
    assert.equal(expected.cards.length,12)
    assert.ok(await page.locator('#earned').isVisible())
  })
  await withBrowser(async(page,read,advance)=>{
    await continueGame(page,read,advance)
    assert.equal((await read()).note,'')
    await page.keyboard.press('Space')
    assert.equal((await advance(920)).mode,'closing')
  })
  await withBrowser(continueGame)
  await withBrowser(async(page,read,advance)=>{
    await page.locator('#continue').evaluate(b=>b.click())
    await page.keyboard.press('3')
    assert.equal((await advance(2050)).travel,'swim')
    await page.keyboard.down('ArrowDown')
    expected=await advance(3100)
    assert.equal(expected.region,'东南海岸')
  },{x:284,z:107,cards:[1,5]})
  await withBrowser(continueGame)

  // Recover a damaged location, then interrupt both types of departure.
  // Reopen again without a fixture to verify the browser kept the stable pose.
  for(const bank of [true,false]){
    const safe=bank?{x:10,z:24,yaw:-1.2}:{x:1500,z:500,yaw:1}
    await withBrowser(async(page,read,advance)=>{
      const s=await read()
      assert.match(s.note,bank?/最近的落脚点/:/草坡岔路口/)
      assert.deepEqual(s.cards,[0,4])
      assert.equal(s.player.x,bank?10:0)
      assert.equal(s.player.z,bank?24:32)
      assert.equal(s.player.yaw,bank?-1.2:0)
      await page.locator('#continue').evaluate(b=>b.click())
      expected=await read()
      assert.equal(expected.travel,'walk')
      assert.equal(expected.mode,'idle')
      await page.keyboard.press(bank?'3':'4')
      assert.equal((await advance(1220)).change.to,bank?'swim':'fly')
    },{version:2,x:-1700,z:10,travel:'fly',open:true,cards:[0,4,58,null,4],safe})
    await withBrowser(continueGame)
  }

  // Migrate the two legacy collections in place, fly from the old crossroads
  // to the cabin using only controls and verify the added card after restart.
  for(const cards of [[1,3],[0,1,2,3,4,5]]){
    await withBrowser(async(page,read,advance)=>{
      const s=await read()
      assert.deepEqual(s.cards,cards)
      assert.equal(s.player.yaw,1.25)
      assert.equal(s.travel,'walk')
      assert.equal(s.openness,0)
      assert.ok((await page.textContent('#summary')).includes(cards.length+'/20'))
      await page.locator('#continue').evaluate(b=>b.click())
      await page.keyboard.press('4')
      assert.equal((await advance(2500)).travel,'fly')
      for(const [key,metres] of [['ArrowLeft',40],['ArrowUp',203]]){
        await page.keyboard.down(key)
        await advance(1000*metres/7.5)
        await page.keyboard.up(key)
      }
      await page.keyboard.press('4')
      assert.equal((await advance(2500)).near,6)
      await page.keyboard.press('Space')
      expected=await advance(2040)
      assert.deepEqual(expected.cards,[...cards,6])
    },{x:0,z:32,cards,yaw:1.25,moved:true})
    await withBrowser(continueGame)
  }
  console.log('Offline restart checks passed in',channel)
}finally{await rm(dir,{recursive:true,force:true})}
