import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdirSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const file=new URL('../哈儿的移动城堡.html',import.meta.url).href
const ids={}
for(const [key,pair] of Object.entries(JSON.parse(readFileSync('src/voices.json')))){
  for(const [lang,clip] of Object.entries(pair))ids[createHash('sha256').update(Buffer.from(clip,'base64')).digest('hex')]=lang+key
}
mkdirSync('output/caves',{recursive:true})
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const p=await b.newPage({offline:true,locale:'zh-CN',viewport:{width:880,height:660}})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  await p.addInitScript(ids=>{
    if(location.protocol!=='file:')return
    window.requestAnimationFrame=()=>0
    window.events=[];if(sessionStorage.seed){localStorage['haer.travel.v1']=sessionStorage.seed;delete sessionStorage.seed}
    const names=new WeakMap(),decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start
    AudioContext.prototype.decodeAudioData=async function(bytes){
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
      const buffer=await decode.call(this,bytes)
      if(buffer.getChannelData(0).some(x=>Math.abs(x)>.02))names.set(buffer,ids[hash])
      return buffer
    }
    AudioBufferSourceNode.prototype.start=function(...args){
      const result=start.apply(this,args)
      if(names.has(this.buffer))events.push(names.get(this.buffer))
      return result
    }
  },ids)
  const step=ms=>p.evaluate(ms=>advanceTime(ms),ms)
  const state=()=>p.evaluate(()=>JSON.parse(render_game_to_text()))
  const press=k=>p.keyboard.press(k)
  const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
  const shot=name=>p.screenshot({path:'output/caves/'+name+'.jpg',quality:86})
  const hear=async id=>{
    try{await p.waitForFunction(id=>events.includes(id),id,{polling:50,timeout:6000})}
    catch{throw Error('Missing '+id+' '+JSON.stringify(await p.evaluate(()=>events)))}
  }
  async function load(seed,lang='zh'){
    if(seed)await p.evaluate(({seed,lang})=>{
      localStorage['haer.language.v1']=lang
      sessionStorage.seed=JSON.stringify({version:2,travel:'walk',moved:true,cards:[3],...seed})
    },{seed,lang})
    await p.reload()
    await press('Shift')
    await click('continue')
    await step(0)
  }
  async function moveTo(lane){
    let here=(await state()).run.lane
    while(here!==lane){
      await press(here<lane?'ArrowRight':'ArrowLeft')
      here+=Math.sign(lane-here)
    }
  }
  async function playTo(end){
    const r=(await state()).run
    let elapsed=r.elapsed
    for(const o of r.obstacles.slice(r.next)){
      if(o.at>end)break
      if(o.lane!==r.lane)continue
      await step((o.at-.5-elapsed)*1000)
      await press(o.kind===1?'ArrowUp':o.kind===2?'ArrowDown':r.lane===1?'ArrowLeft':'ArrowRight')
      if(!o.kind)r.lane+=r.lane===1?-1:1
      elapsed=o.at-.5
    }
    await step((end-elapsed)*1000)
  }
  await p.goto(file)
  const caves=(await state()).caves
  assert.equal(await p.locator('.cave-pin').count(),5)
  assert.equal(await p.locator('.map-spot').count(),0)
  const pin=await p.locator('.cave-pin circle').first().boundingBox()
  await p.mouse.click(pin.x+pin.width/2,pin.y+pin.height/2)
  await press('e');assert(!(await state()).run&&!(await state()).target)
  await shot('map')
  await load({x:14,z:-62})
  assert.equal(await p.locator('.cave-pin').count(),5)
  const point=(await state()).caves[0].screen
  await p.mouse.click(point.x,point.y);await step(5000)
  const arrived=await state()
  assert(!arrived.run&&Math.hypot(arrived.player.x-14,arrived.player.z+68)<4,JSON.stringify(arrived.player))
  console.log('P01 P02 map and click approach OK')
  for(let i=0;i<5;i++){
    const {x,z}=caves[i]
    await load({x,z,energy:60})
    assert((await p.innerText('#cave-door')).includes(caves[i].name))
    await shot('door-'+i)
    await press('e');await step(4250)
    assert.equal(await p.locator('#cave-hud i').evaluate(n=>n.offsetWidth/n.parentElement.offsetWidth<.04),true)
    const r=(await state()).run
    assert.equal(r.cave.name,caves[i].name)
    assert.equal(r.hearts,3);assert.equal(r.lane,0)
    assert(!await p.isVisible('#gear')&&!await p.isVisible('#refill'))
    await click('refill');await click('boost')
    assert.equal((await state()).boost.enabled,false)
    assert.equal((await state()).boost.percent,50)
    await shot('run-'+i)
    await p.mouse.click(410,480)
    for(const key of ['v','Escape','Space','w','1','ArrowLeft','ArrowRight'])await press(key)
    assert.equal((await state()).run.lane,0)
    assert(!await p.isVisible('#hud'))
    assert(!await p.isVisible('#coordinates'))
    await step(1250)
    const a=r.obstacles[0].kind===2?'ArrowDown':r.obstacles[0].kind===1?'ArrowUp':'ArrowLeft'
    await press(a);await step(540)
    assert.equal((await state()).run.hearts,3)
    await shot('action-'+i)
    await playTo(34.6)
    await moveTo(-1)
    await step(240)
    await shot('fork-'+i)
    await press('ArrowLeft');await step(0)
    const out=await state()
    assert(!out.run&&!out.target)
    const arrow=await p.getAttribute('#player-arrow','transform')
    assert(arrow.startsWith('translate('+out.player.x+' '+out.player.z+')'))
    assert(await p.isVisible('#minimap'))
    assert.equal(await p.textContent('#coordinates'),`X ${Math.round(out.player.x)}   Z ${Math.round(out.player.z)}`)
    assert.equal(out.player.x,r.cave.exits[0].x)
    assert.equal(out.player.z,r.cave.exits[0].z)
    assert.equal(out.boost.percent,50)
    await click('gear')
    assert(await p.isVisible('#refill'))
    await click('refill');await click('close-settings')
    assert.equal((await state()).boost.percent,100)
    console.log('K13',caves[i].name,'OK')
    await shot('return-'+i)
    console.log('P03 P06 P07 P08',caves[i].name,'OK')
  }
  for(const lang of ['zh','en']){
    const en=lang==='en',door={x:14,z:-68}
    await load(door,lang)
    await press('e');await step(6200)
    await hear(lang+'巨木洞穴')
    assert.equal((await state()).run.hearts,2)
    await step(4500)
    await p.goto('about:blank')
    await p.goto(file)
    await press('Shift')
    await click('continue')
    const after=await state()
    assert(!after.run&&after.player.x===14&&after.player.z===-68)
    assert.deepEqual(after.cards,[3])
    await press('e');await step(15100)
    await hear(lang+'生命耗尽，回到洞口')
    assert.equal((await state()).note,en?'Out of hearts. Back at the entrance.':'生命耗尽，回到洞口')
    await shot(lang+'-out')
    await load()
    await press('e')
    await playTo(32)
    await hear(lang+'左转，溪边树桩')
    await playTo(70.6);await moveTo(1);await step(220)
    await hear(lang+'右转，林间木桥北端')
    await shot(lang+'-right')
    await press('ArrowRight');await step(0)
    await load()
    assert.equal((await state()).player.x,96)
    await load(door,lang)
    await press('e');await playTo(144.2)
    await hear(lang+'通关啦！')
    assert.equal((await state()).note,en?'Trail complete!':'通关啦！')
    await shot(lang+'-finish')
    await load()
    assert.equal((await state()).player.x,-33)
    await load(door,lang)
    await click('sound')
    await p.evaluate(()=>events.length=0)
    await press('e');await playTo(106.5);await moveTo(-1);await step(250)
    const label=await p.innerText('#cave-hud aside')
    assert(label.includes(en?'Valley Meadow':'幽谷外草地')&&label.includes('←'))
    await shot(lang+'-mute')
    await press('ArrowLeft');await step(10)
    assert.equal((await state()).player.x,47)
    assert.deepEqual(await p.evaluate(()=>events),[])
    console.log('P04 P05 P09 P10',lang,'audio, silent, reload and finish OK')
  }
  assert.deepEqual(errors,[])
  console.log('Offline suite passed, no browser errors')
}finally{await b.close()}
