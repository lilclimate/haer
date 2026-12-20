import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
mkdirSync('output/repeat',{recursive:true})
const file=new URL('../哈儿的移动城堡.html',import.meta.url).href
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream']})
const errors=[]
try{
for(const lang of ['zh','en']){
  const p=await browser.newPage({offline:true,locale:lang==='zh'?'zh-CN':'en-US',viewport:{width:960,height:720}})
  p.setDefaultTimeout(8500)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))})
  await p.addInitScript(()=>{
    window.requestAnimationFrame=()=>0
    if(!localStorage['haer.travel.v1']||sessionStorage.reset){
      delete sessionStorage.reset
      localStorage['haer.travel.v1']=JSON.stringify({version:2,energy:72,x:0,z:-52,cards:[],travel:'walk',moved:true,
        harvest:{fruit:[{x:-5,z:-52,kind:3},{x:5,z:-52,kind:3}],counts:[0,0,0,0]}})
    }
    if(sessionStorage.wildlifeTrip){
      localStorage['haer.travel.v1']=sessionStorage.wildlifeTrip
      delete sessionStorage.wildlifeTrip
    }
    window.tracks=[]
    window.calls=0
    window.replies=[]
    navigator.mediaDevices.getUserMedia=async()=>{
      calls++
      if(window.errorName)throw new DOMException('',errorName)
      const ctx=window.sourceCtx??=new AudioContext()
      const dest=window.dest=ctx.createMediaStreamDestination()
      tracks.push(...dest.stream.getTracks())
      return dest.stream
    }
    window.feed=async b64=>{
      const src=sourceCtx.createBufferSource()
      src.buffer=await sourceCtx.decodeAudioData(Uint8Array.from(atob(b64),x=>x.charCodeAt(0)).buffer)
      src.connect(dest)
      await new Promise(resolve=>{src.onended=resolve;src.start(sourceCtx.currentTime+.14)})
    }
    const observe=new MutationObserver(()=>replies.push(document.querySelector('#repeat').dataset.state))
    addEventListener('DOMContentLoaded',()=>observe.observe(document.querySelector('#repeat'),{attributes:true,attributeFilter:['data-state']}))
  })
  const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
  const tick=()=>p.evaluate(()=>advanceTime(2100))
  const read=()=>p.evaluate(()=>JSON.parse(render_game_to_text()))
  const state=async s=>{
    try{await p.waitForFunction(s=>document.querySelector('#repeat[open]')?.dataset.state===s,s,{polling:50})}
    catch(e){console.log(await p.evaluate(()=>[replies,calls,document.querySelector('#repeat').innerText]));throw e}
  }
  async function checkGuide(key,ipa,english=lang==='en'){
    const guide=p.locator('#word-guide')
    assert.equal(await guide.isVisible(),english)
    if(english)assert.equal(await guide.textContent(),'/'+ipa+'/ '+key)
  }
  const stopped=async()=>assert.ok(await p.evaluate(()=>tracks.every(t=>!t.enabled||t.readyState==='ended')))
  const closed=async()=>assert.equal(await p.locator('#repeat').isVisible(),false)
  const open=async()=>{
    await p.evaluate(()=>sessionStorage.reset='1')
    await p.reload()
    await p.keyboard.press('Shift')
    await click('continue')
  }
  const pick=async()=>{await click('pick');await tick()}
  async function submit(k){
    if(k){
      const bytes=readFileSync('tests/audio/'+lang+k+'.mp3','base64')
      await p.evaluate(b=>feed(b),bytes)
      await p.waitForTimeout(210)
    }
    await state('listen')
    await p.evaluate(()=>{const b=document.querySelector('#answer');b.click();b.click()})
    await stopped()
    if(!k||k===4)await p.waitForTimeout(500)
  }
  // Use the shipped voice clips as a synthetic microphone, offline.
  const clips=JSON.parse(readFileSync('src/voices.json'))
  await p.goto(file)
  if(!process.argv.includes('--corrections')){
  for(const [travel,kind,key,english] of [['swim',4,'小丑鱼','Clownfish'],['fly',16,'麻雀','Sparrow']]){
    const wildlife=[{kind,x:3,z:kind===4?600:32}]
    await p.evaluate(trip=>sessionStorage.wildlifeTrip=JSON.stringify(trip),
      {version:2,x:0,z:kind===4?600:32,travel,energy:54,cards:[],moved:true,harvest:{wildlife}})
    await p.reload();await p.keyboard.press('Shift');await click('continue')
    assert.equal((await read()).nearby?.kind,kind)
    await pick();await state('listen')
    assert.equal(await p.textContent('#word'),lang==='zh'?key:english)
    await checkGuide(key,kind===4?'ˈklaʊn.fɪʃ':'ˈsper.oʊ')
    const before=(await read()).boost.percent
    await p.evaluate(b=>feed(b),clips[key][lang])
    await p.waitForTimeout(240)
    await p.evaluate(()=>{const b=document.querySelector('#answer');b.click();b.click()})
    await state('win')
    assert.equal((await read()).counts[kind],1)
    assert.ok(Math.abs((await read()).boost.percent-before-20)<1e-6)
    console.log(lang,travel,'M05 OK')
  }
  // Muting suppresses the exercise. Changing language during a name
  // starts one exercise in the new language; skipping gives no reward.
  const animals=[{kind:4,x:-4.2,z:600},{kind:5,x:4,z:600}]
  await p.evaluate(wildlife=>sessionStorage.wildlifeTrip=JSON.stringify({
    version:2,x:0,z:600,travel:'swim',moved:true,cards:[],energy:54,harvest:{wildlife}
  }),animals)
  await p.reload();await p.keyboard.press('Shift');await click('continue')
  await click('sound')
  const first=(await read()).nearby.kind
  await pick();await click('sound');await p.waitForTimeout(300);await closed()
  assert.equal((await read()).counts[first],1)
  assert.equal(await p.evaluate(()=>calls),0)
  const second=(await read()).nearby.kind
  await pick()
  await p.evaluate(other=>{
    for(const id of ['gear','lang-'+other,'close-settings'])document.getElementById(id).click()
  },lang==='zh'?'en':'zh')
  await state('listen')
  assert.equal(await p.textContent('#word'),lang==='zh'?'Clownfish':'小丑鱼')
  await checkGuide('小丑鱼','ˈklaʊn.fɪʃ',lang==='zh')
  const balance=(await read()).boost.percent
  await click('skip');await closed()
  assert.equal((await read()).counts[second],1)
  assert.equal((await read()).boost.percent,balance)
  assert.equal(await p.evaluate(()=>calls),1)
  await p.evaluate(()=>localStorage.removeItem('haer.language.v1'))
  console.log(lang,'M06 OK')
  }
  if(process.argv.includes('--wildlife')){await p.close();continue}
  await open()
  assert.ok(await p.isChecked('#repeat-enabled'))
  await pick()
  await state('listen')
  assert.equal(await p.textContent('#word'),lang==='zh'?'苹果':'Apple')
  assert.equal(await p.evaluate(()=>replies.join(',')),'ready,prompt,listen')
  await checkGuide('苹果','ˈæp.əl')
  if(process.argv.includes('--corrections')){
    const before=(await read()).boost.percent
    const feedWord=async k=>p.evaluate(b=>feed(b),readFileSync('tests/audio/'+lang+k+'.mp3','base64'))
    for(let round=0;round<4;round++){
      if(round===0)await feedWord(3)
      if(round===3)await feedWord(4)
      await p.waitForTimeout(550)
      await submit(round===3?3:4)
      if(round<3){
        await state('retry')
        assert.equal((await read()).boost.percent,before)
        await click('answer')
        await state('listen')
      }
    }
    await state('win')
    assert.ok(Math.abs((await read()).boost.percent-before-20)<1e-6)
    assert.equal((await read()).counts[3],1)
    console.log(lang,'L23/L25 last attempt, retries, single reward OK')
    await p.close()
    continue
  }
  await p.screenshot({path:'output/repeat/'+lang+'-listen.png'})
  const initial=(await read()).boost.percent
  await submit(3)
  await state('win')
  assert.ok(Math.abs((await read()).boost.percent-initial-20)<1e-6)
  assert.ok(Math.abs(await p.evaluate(()=>JSON.parse(localStorage['haer.travel.v1']).energy)-initial*1.2-24)<1e-6)
  assert.ok(await p.evaluate(()=>document.querySelector('#repeat').getAnimations({subtree:true}).length>=24))
  await p.waitForTimeout(350)
  await p.screenshot({path:'output/repeat/'+lang+'-win.png'})
  await p.waitForTimeout(1800)
  await closed()
  assert.deepEqual((await read()).counts.slice(0,4),[0,0,0,1])
  console.log(lang,'L02 OK')
  await pick();await state('listen');await submit(4)
  await state('retry')
  assert.ok(await p.isVisible('#replay'))
  await click('replay')
  assert.equal(await p.getAttribute('#replay','aria-pressed'),'true')
  await stopped()
  assert.equal(await p.textContent('#demo'),lang==='zh'?'听听正确读音':'Listen to the word')
  await click('demo')
  assert.equal(await p.getAttribute('#replay','aria-pressed'),'false')
  await p.waitForTimeout(1500)
  await state('retry');await stopped()
  await click('demo');await click('replay')
  await click('answer');await state('listen');await submit(3);await state('win')
  assert.equal((await read()).boost.percent,100)
  assert.deepEqual((await read()).counts.slice(0,4),[0,0,0,2])
  assert.equal(await p.evaluate(()=>calls),1)
  assert.equal(await p.isVisible('#replay'),false)
  assert.equal(await p.getAttribute('#replay','aria-pressed'),'false')
  console.log(lang,'L03 + reuse + replay OK')
  if(lang==='en'){await p.close();continue}
  await open()
  await click('gear');await click('repeat-enabled');await click('close-settings')
  await open();assert.equal(await p.isChecked('#repeat-enabled'),false)
  await pick();await p.waitForTimeout(1300);await closed()
  assert.equal(await p.evaluate(()=>calls),0)
  await click('gear');await click('repeat-enabled');await click('close-settings')
  await open();assert.ok(await p.isChecked('#repeat-enabled'))
  console.log('L01 OK')
  await pick();await state('listen');await submit(4);await state('retry');await click('skip')
  await closed();await stopped()
  await p.keyboard.down('ArrowUp');await tick();await p.keyboard.up('ArrowUp')
  assert.notEqual((await read()).player.z,-52)
  await p.reload();await click('continue');await closed()
  assert.equal((await read()).counts[3],1)
  console.log('L04 OK')
  await open();await pick();await state('listen');await submit();await state('retry')
  assert.match(await p.textContent('#repeat p'),/没听到声音/)
  assert.ok(await p.isVisible('#demo'))
  assert.ok(!await p.isVisible('#replay'))
  await click('demo')
  await click('answer');await state('listen');await submit();await state('retry');await click('skip')
  console.log('L05 OK')
  for(const name of ['NotFoundError','NotAllowedError']){
    await open();await p.evaluate(n=>window.errorName=n,name)
    for(let i=1;i<=2;i++){
      await pick();await p.waitForTimeout(1400);await closed()
      assert.equal((await read()).counts[3],i)
      if(name==='NotFoundError')assert.equal((await read()).note==='没有找到麦克风',i===1)
    }
    if(name==='NotAllowedError')assert.equal(await p.evaluate(()=>calls),1)
    assert.ok(await p.isChecked('#repeat-enabled'))
    console.log(name==='NotFoundError'?'L06 OK':'L07 OK')
  }
  await open();await pick();await state('listen')
  await p.evaluate(()=>{const slice=Float32Array.prototype.slice;Float32Array.prototype.slice=function(...args){
    if(this.length===128000){Float32Array.prototype.slice=slice;return {get length(){throw Error("fault")},fill(){}}}
    return slice.apply(this,args)
  }})
  await click('answer');await state('fault');await click('skip');await closed();await stopped()
  console.log('L08 OK')
  await open();await pick();await state('listen')
  await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')))
  await stopped();await closed()
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).sort()),['haer.repeat.v1','haer.travel.v1'])
  console.log('L09 OK')
  await open();await pick();await click('sound');await click('sound')
  await p.waitForTimeout(1200);await closed()
  await pick();await state('listen')
  const before=await read()
  await p.mouse.click(75,400);await p.keyboard.down('ArrowUp');await tick();await p.keyboard.up('ArrowUp')
  assert.deepEqual((await read()).player,before.player)
  await state('listen');await click('skip');await stopped()
  console.log('L10 OK')
  await open();await click('gear')
  const rate=p.locator('#reward-percent')
  assert.equal(await rate.inputValue(),'20')
  for(let value=5;value<=100;value+=5){
    await rate.fill(String(value))
    assert.equal(await p.textContent('#reward-rate output'),value+'%')
  }
  await rate.fill('35')
  await click('reward-enabled');await click('close-settings')
  await open()
  assert.ok(await rate.isDisabled())
  assert.equal(await rate.inputValue(),'35')
  await pick();await state('listen')
  const off=(await read()).boost.percent
  await submit(3);await state('win')
  assert.equal((await read()).boost.percent,off)
  await open();await click('gear');await click('reward-enabled')
  assert.equal(await rate.inputValue(),'35')
  await click('close-settings');await pick();await state('listen')
  const on=(await read()).boost.percent
  await submit(3);await state('win')
  assert.ok(Math.abs((await read()).boost.percent-on-35)<1e-6)
  console.log('L18-L21 reward and playback checks OK')
  await p.close()
}
assert.deepEqual(errors,[])
}finally{await browser.close()}
