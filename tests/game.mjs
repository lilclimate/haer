import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {verifyTravel} from './travel.mjs'
import {verifyExpansion} from './expansion.mjs'

const file=pathToFileURL(resolve('哈儿的移动城堡.html')).href
const dir='output/qa'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const faults=[]
try{
  const context=await browser.newContext({viewport:{width:1280,height:720},locale:'zh-CN',offline:true})
  const page=await context.newPage()
  page.on('pageerror',err=>faults.push(err.message))
  page.on('console',event=>{if(event.type()==='error')faults.push(event.text())})
  page.on('request',r=>{if(!r.url().startsWith('file:'))faults.push(r.url())})
  await page.addInitScript(()=>{
    const data=sessionStorage.getItem('fixture')
    if(data){localStorage.setItem('haer.travel.v1',data);sessionStorage.removeItem('fixture')}
    // Freeze the normal animation loop. The actual game tick and renderer are
    // driven below by advanceTime(), including intermediate transition frames.
    window.requestAnimationFrame=()=>0
    // Sample the master output without using a microphone or device volume.
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(...args){
      if(args[0]===this.context.destination){
        window.meter=this.context.createAnalyser()
        connect.call(this,window.meter)
      }
      return connect.apply(this,args)
    }
  })
  const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const advance=async ms=>{await page.evaluate(ms=>window.advanceTime(ms),ms);return state()}
  const click=async selector=>{
    const box=await page.locator(selector).boundingBox()
    assert.ok(box,'Missing '+selector)
    await page.mouse.click(box.x+box.width*.5,box.y+box.height*.5)
  }
  const snap=async name=>{
    await page.screenshot({path:dir+'/'+name+'.png',timeout:10000})
    const s=await state()
    await writeFile(dir+'/'+name+'.json',JSON.stringify(s,null,2))
    assert.deepEqual(faults,[])
    console.log(name,s.travel,s.mode,s.near,s.active,s.cards)
  }
  const seed=async p=>{
    await page.evaluate(p=>sessionStorage.setItem('fixture',JSON.stringify(p)),p)
    await page.reload()
    assert.equal((await state()).entry,'resume')
    await click('#continue')
    await advance(0)
  }
  await page.goto(file)
  assert.deepEqual(faults,[])
  const start=await advance(500)
  assert.equal(start.entry,'play')
  assert.equal(start.spots.length,20)
  assert.equal(start.help,true)
  const spots=start.spots
  const go=async i=>{
    const {x,y,visible}=(await state()).spots[i].screen
    assert.ok(visible)
    await page.mouse.click(x,y)
  }
  await snap('start')
  await go(0)
  assert.ok((await state()).target)
  await advance(1320)
  await snap('walking')
  await page.waitForFunction(()=>{
    const signal=new Float32Array(window.meter.fftSize)
    window.meter.getFloatTimeDomainData(signal)
    return signal.some(v=>Math.abs(v)>.0001)
  },null,{polling:30,timeout:4000})
  await click('#album')
  assert.equal((await state()).target,null)
  await click('#back')
  await go(0)
  await page.mouse.click(1160,370)
  assert.ok((await state()).invalid)
  await advance(90);await snap('rejected')
  await go(0)
  await advance(600)
  await page.keyboard.down('ArrowDown')
  assert.equal((await advance(150)).target,null)
  await page.keyboard.up('ArrowDown')
  await advance(550)
  await go(0)
  assert.equal((await advance(8500)).near,0)
  await snap('hint')
  await click('#local')
  assert.equal((await state()).target,null)
  await page.keyboard.down('Space')
  await click('#transform')
  assert.equal((await advance(1150)).mode,'opening')
  await snap('opening')
  await page.keyboard.up('Space')
  await page.reload()
  assert.equal((await state()).entry,'resume')
  await snap('continue')
  await click('#continue')
  const restored=await state()
  assert.equal(restored.mode,'idle')
  assert.equal(restored.near,0)
  assert.deepEqual(restored.cards,[])
  await click('#transform')
  assert.deepEqual((await advance(2000)).cards,[0])
  await advance(910)
  const rect=await page.locator('#earned').boundingBox()
  assert.ok(rect.x+rect.width<=1280)
  await snap('new-card')
  await page.reload()
  await click('#continue')
  assert.deepEqual((await state()).cards,[0])
  assert.equal((await state()).active,0)
  assert.equal(await page.locator('#earned').isVisible(),false)
  await advance(2100);await advance(4910)
  await snap('spot-0')
  const t=(await state()).elapsed
  await click('#album')
  await snap('part-album')
  await click('.card')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  assert.equal((await advance(5000)).elapsed,t)
  await page.keyboard.press('Escape')
  assert.equal((await state()).detail,-1)
  await page.keyboard.press('Escape')
  assert.equal((await state()).mode,'viewing')
  await page.keyboard.down('KeyD')
  await click('#transform')
  await advance(3000)
  assert.equal((await state()).mode,'idle')
  await page.keyboard.up('KeyD')
  await page.keyboard.down('KeyD');await advance(180);await page.keyboard.up('KeyD')
  assert.ok((await state()).player.distance>.15)
  await seed({x:0,z:32,cards:[]})
  await go(2)
  await advance(9000)
  assert.equal((await state()).near,2)
  await click('#sound')
  assert.equal((await state()).muted,true)
  await page.evaluate(()=>{window.nativeSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error('Quota')}})
  await page.keyboard.press('Space')
  assert.equal((await advance(2000)).saveFailed,true)
  assert.deepEqual((await state()).cards,[2])
  assert.equal(await page.locator('#warning').isVisible(),true)
  assert.equal(await page.locator('#earned').isVisible(),true)
  await advance(420);await snap('muted-retry')
  await page.evaluate(()=>{Storage.prototype.setItem=window.nativeSet})
  await page.keyboard.press('Space')
  assert.equal((await advance(2100)).saveFailed,false)
  await page.reload()
  await click('#continue')
  assert.deepEqual((await state()).cards,[2])
  await seed({x:-1980,z:305,cards:[0,2,77]})
  const bad=await state()
  assert.deepEqual(bad.cards,[0,2]);assert.equal(bad.player.z,32)
  await seed({x:105,z:-26,cards:[],moved:true})
  await page.keyboard.down('KeyW')
  await advance(1750)
  await snap('bridge')
  await advance(7200)
  await page.keyboard.up('KeyW')
  assert.ok((await state()).player.z < -39)
  // Skip the approach between scenes, but carry only cards that the previous
  // interaction actually wrote to the offline save.
  for(let i=0;i<spots.length;i++){
    const cards=i?await page.evaluate(()=>JSON.parse(localStorage.getItem('haer.travel.v1')).cards):[]
    assert.deepEqual(cards,Array.from({length:i},(_,n)=>n))
    await seed({version:2,x:spots[i].x,z:spots[i].z,cards,yaw:[0,.3,-.8,1.15,0,.32][i]??-.38})
    assert.equal((await state()).near,i)
    if(i>=6)await snap('before-'+i)
    await page.keyboard.press('Space')
    assert.equal((await advance(2000)).active,i)
    assert.equal((await state()).albumPage,i<6?1:i<12?2:i<16?3:4)
    if(i===19){
      assert.match((await state()).note,/二十处风景/)
      assert.equal(await page.locator('#discoveries [data-spot]').count(),20)
      await advance(390)
      await snap('last-card')
    }
    const s=await advance([0,5750,6410,3900,6800,7200,3840,4900,3840,4410,2200,5350][i]??4200)
    assert.equal(s.cards.length,i+1)
    await snap('spot-'+i)
    assert.equal(await page.locator('#discoveries [data-spot]').count(),i+1)
  }
  await click('#album')
  for(const n of [4,3]){
    assert.equal((await state()).albumPage,n)
    await snap('full-album-'+n)
    await click('#prev')
  }
  assert.equal((await state()).albumPage,2)
  await snap('full-album-2')
  await click('.card[data-id="9"]')
  await page.keyboard.press('Escape')
  assert.equal((await state()).albumPage,2)
  assert.equal((await state()).detail,-1)
  await click('#prev')
  assert.equal((await state()).albumPage,1)
  await snap('full-album')
  assert.ok(await page.evaluate(()=>{
    const k=document.querySelector('#transform kbd').getBoundingClientRect()
    return !!document.elementFromPoint(k.left+k.width/2,k.top+k.height/2)?.closest('#journal')
  }))
  await click('.card[data-id="2"]')
  await snap('detail')
  await click('#back');await click('#back')
  assert.equal((await state()).album,false)
  await page.reload()
  await click('#continue')
  assert.equal((await state()).cards.length,20)
  assert.equal((await state()).active,19)
  await page.keyboard.press('Space')
  await advance(2100)
  await page.keyboard.press('Space')
  assert.equal((await advance(2100)).note,'')
  assert.equal(await page.locator('#earned').isVisible(),false)
  await page.setViewportSize({width:1024,height:768})
  await seed({x:0,z:32,cards:[]})
  await snap('four-three')
  await verifyTravel({page,seed,advance,state,click,snap,go})
  await verifyExpansion({page,seed,advance,state,click,snap,go})
  assert.deepEqual(faults,[])
  console.log('Offline Chromium checks passed.')
}finally{await browser.close()}
