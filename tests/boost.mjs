import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const file=new URL('../哈儿的移动城堡.html',import.meta.url).href
mkdirSync('output/boost',{recursive:true})
const profile=mkdtempSync(join(tmpdir(),'haer-boost-'))
const errors=[]
let context
async function launch(){
  context=await chromium.launchPersistentContext(profile,{
    offline:true,locale:'zh-CN',viewport:{width:960,height:720},args:['--enable-unsafe-swiftshader']
  })
  const p=context.pages()[0]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{
    window.requestAnimationFrame=()=>0
    const seed=sessionStorage.getItem('seed')
    if(seed){localStorage.setItem('haer.travel.v1',seed);sessionStorage.removeItem('seed')}
    window.voices=[]
    const decode=AudioContext.prototype.decodeAudioData, buffers=new WeakSet()
    AudioContext.prototype.decodeAudioData=async function(bytes){
      const b=await decode.call(this,bytes)
      if(!b.getChannelData(0).some(v=>Math.abs(v)>.01))throw Error('silent clip')
      buffers.add(b)
      return b
    }
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...a){
      if(buffers.has(this.buffer))voices.push(this.buffer.duration)
      return start.apply(this,a)
    }
  })
  await p.goto(file)
  return p
}
try{
  let p=await launch()
  const click=async id=>{
    const b=await p.locator('#'+id).boundingBox()
    assert.ok(b,id)
    await p.mouse.click(b.x+b.width/2,b.y+b.height/2)
  }
  const state=()=>p.evaluate(()=>JSON.parse(render_game_to_text()))
  const tick=async ms=>{await p.evaluate(t=>advanceTime(t),ms);return state()}
  const set=async value=>p.locator('#multiplier').evaluate((s,v)=>{
    s.value=v;s.dispatchEvent(new Event('input'))
  },value)
  const snap=async name=>p.screenshot({path:'output/boost/'+name+'.png'})
  const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y)
  const layout=async()=>assert.ok(await p.evaluate(()=>{
    const a=document.querySelector('#boost').getBoundingClientRect()
    return a.left>=0&&a.bottom<=innerHeight&&['travel','pick','transform'].every(id=>a.right<=document.getElementById(id).getBoundingClientRect().left)
  }))
  assert.deepEqual((await state()).boost,{enabled:false,multiplier:2,percent:100})
  await click('gear')
  await snap('settings')
  for(let m=1;m<=5;m+=.5){await set(m);assert.equal((await state()).boost.multiplier,m)}
  await set(3);await click('close-settings');await click('fly');await tick(2500)
  assert.equal((await state()).travel,'fly')
  assert.equal((await state()).boost.multiplier,3)
  console.log('K01 OK')
  await click('boost');await snap('ready')
  await p.keyboard.down('ArrowRight')
  await tick(12000);await p.keyboard.up('ArrowRight');await p.keyboard.down('ArrowLeft')
  near((await tick(12000)).boost.percent,40)
  await snap('active')
  await p.keyboard.up('ArrowLeft')
  await p.close()
  await context.close()
  await new Promise(resolve=>setTimeout(resolve,60000))
  p=await launch()
  await click('continue')
  const restored=await state()
  near(restored.boost.percent,40)
  assert.equal(restored.boost.multiplier,3);assert.equal(restored.boost.enabled,false)
  await p.keyboard.down('ArrowLeft')
  near((await tick(1000)).player.distance,7.5)
  await p.keyboard.up('ArrowLeft')
  console.log('K09 resume OK')
  await click('boost')
  for(const [open,close] of [['album','back'],['bag','bag-close']]){
    const before=await state()
    await click(open)
    const paused=await tick(15000)
    assert.ok(paused[open]);assert.deepEqual(paused.boost,before.boost)
    await click(close)
    assert.equal((await state()).mode,'idle')
    await p.keyboard.down('ArrowLeft')
    near((await tick(1000)).player.distance-before.player.distance,22.5)
    await p.keyboard.up('ArrowLeft')
  }
  console.log('K07 OK')
  for(const lang of ['zh','en']){
    await p.setViewportSize({width:lang==='zh'?960:1280,height:720})
    await click('gear');await click('lang-'+lang);await set(1);await click('close-settings')
    for(const width of [960,1280]){
      await p.setViewportSize({width,height:720})
      await layout()
    }
    if(lang==='zh')await p.setViewportSize({width:960,height:720})
    assert.match(await p.locator('#boost').getAttribute('aria-label'),lang==='zh'?/不可用/:/Unavailable/)
    await p.evaluate(()=>voices.length=0)
    await click('boost');await tick(100)
    assert.match((await state()).note,lang==='zh'?/1 倍/:/above/)
    await snap('disabled-'+lang)
    await p.waitForFunction(()=>voices.length===1,null,{polling:100,timeout:4000})
    await click('gear');await set(5);await click('close-settings')
    assert.equal((await state()).note,'')
    await snap('off-'+lang)
    await click('boost');await snap('ready-'+lang)
    await p.keyboard.down('ArrowLeft');await tick(1000);await snap('active-'+lang)
    const remaining=(await state()).boost.percent*240
    await tick(remaining/2)
    await p.keyboard.up('ArrowLeft')
    await p.keyboard.down('ArrowRight')
    await tick(remaining/2+50)
    const exhausted=await state()
    assert.equal(exhausted.boost.enabled,false,JSON.stringify([exhausted.boost,exhausted.player]))
    assert.match((await state()).note,lang==='zh'?/耗尽/:/Out of energy/)
    await p.waitForFunction(()=>voices.length===2,null,{polling:100,timeout:4000})
    await p.keyboard.up('ArrowRight')
    await click('sound');await tick(3000)
    await click('gear');await set(1);await click('close-settings');await click('boost')
    await tick(2500);assert.equal(await p.evaluate(()=>voices.length),2)
    await click('sound')
    await click('gear');await set(3);await click('close-settings')
    await tick(8000)
  }
  console.log('K10 OK')
  await p.evaluate(()=>{
    localStorage.removeItem('haer.boost.multiplier')
    sessionStorage.setItem('seed',JSON.stringify({x:1,z:32,cards:[2]}))
  })
  await p.reload();await click('continue')
  const old=await state()
  assert.equal(old.player.x,1);assert.deepEqual(old.cards,[2])
  assert.deepEqual(old.boost,{enabled:false,multiplier:2,percent:100})
  await p.evaluate(()=>sessionStorage.seed=JSON.stringify({version:2,travel:'walk',x:1,z:32,cards:[],energy:0}))
  await p.reload()
  await click('gear')
  assert(!await p.isVisible('#refill'))
  await click('close-settings');await click('continue')
  await click('gear');await set(3)
  near((await state()).boost.percent,0)
  for(let i=0;i<3;i++){
    await click('refill')
    assert.deepEqual((await state()).boost,{enabled:false,multiplier:3,percent:100})
  }
  await click('close-settings');await click('fly');await tick(2500)
  await click('boost');await p.keyboard.down('ArrowRight');await tick(10000);await p.keyboard.up('ArrowRight')
  near((await state()).boost.percent,75)
  await click('gear');await click('refill')
  assert.deepEqual((await state()).boost,{enabled:true,multiplier:3,percent:100})
  assert.equal(await p.innerText('#refill b'),'100%')
  console.log('K11 OK')
  await click('close-settings');await p.keyboard.down('ArrowLeft');await tick(1000);await p.keyboard.up('ArrowLeft')
  await click('gear');await set(1);await click('reward-enabled')
  assert(!await p.isChecked('#reward-enabled'))
  for(const [lang,name] of [['zh','一键补满助推能量'],['en','Refill boost energy']]){
    await click('lang-'+lang)
    assert(await p.getByRole('button',{name,exact:true}).isVisible())
  }
  assert((await state()).boost.percent<100)
  await click('refill')
  assert.deepEqual((await state()).boost,{enabled:false,multiplier:1,percent:100})
  await p.reload();await click('continue');await click('boost')
  assert.deepEqual((await state()).boost,{enabled:false,multiplier:1,percent:100})
  console.log('K12 OK')
  assert.deepEqual(errors,[])
  console.log('K09 legacy OK')
}finally{
  await context?.close()
  rmSync(profile,{recursive:true,force:true})
}
