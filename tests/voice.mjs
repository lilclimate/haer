import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const file=new URL('../哈儿的移动城堡.html',import.meta.url).href
const clips=JSON.parse(readFileSync('src/voices.json'))
for(const key of ['已保存','这次旅行还没保存好'])assert.ok(!Object.hasOwn(clips,key))
const ids={}
for(const [key,pair] of Object.entries(clips))for(const lang of ['zh','en']){
  const hash=createHash('sha256').update(Buffer.from(pair[lang],'base64')).digest('hex')
  assert.ok(!ids[hash])
  ids[hash]=lang+key
}
mkdirSync('output/voice',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const trip={version:2,x:0,z:32,cards:[],travel:'walk',moved:true}
const spot={...trip,x:-5,z:21}
const errors=[]
async function suite(lang){
  const p=await browser.newPage({offline:true,locale:lang==='zh'?'zh-CN':'en-US',viewport:{width:960,height:720}})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  // Observe actual MP3 bytes, native Web Audio decoding and source starts/stops.
  await p.addInitScript(ids=>{
    window.requestAnimationFrame=()=>0
    window.events=[]
    const names=new WeakMap()
    const connect=AudioNode.prototype.connect
    window.outputs=[]
    AudioNode.prototype.connect=function(...args){
      if(args[0]===this.context.destination){
        const meter=this.context.createAnalyser()
        connect.call(this,meter)
        outputs.push({meter,voice:this instanceof AudioBufferSourceNode})
      }
      return connect.apply(this,args)
    }
    window.audible=voice=>outputs.some(out=>{
      if(out.voice!==voice)return false
      const samples=new Float32Array(out.meter.fftSize)
      out.meter.getFloatTimeDomainData(samples)
      return samples.some(x=>Math.abs(x)>.0001)
    })
    const proto=AudioBufferSourceNode.prototype
    const decode=AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData=async function(bytes){
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
      const buffer=await decode.call(this,bytes)
      if(!ids[hash]||!buffer.getChannelData(0).some(x=>Math.abs(x)>.02))throw Error('silent or unknown clip')
      names.set(buffer,ids[hash])
      return buffer
    }
    for(const op of ['start','stop']){
      const original=proto[op]
      proto[op]=function(...args){
        const result=original.apply(this,args)
        if(names.has(this.buffer))events.push([op,names.get(this.buffer),args[1]??0,this.context.state])
        return result
      }
    }
    if(sessionStorage.fixture){
      localStorage['haer.travel.v1']=sessionStorage.fixture
      delete sessionStorage.fixture
    }
    if(sessionStorage.bad){
      const get=Storage.prototype.getItem
      Storage.prototype.getItem=function(k){if(k==='haer.travel.v1')throw Error();return get.call(this,k)}
    }
    if(sessionStorage.noGL)HTMLCanvasElement.prototype.getContext=()=>null
  },ids)
  const tick=n=>p.evaluate(n=>advanceTime(n),n)
  const state=()=>p.evaluate(()=>JSON.parse(render_game_to_text()))
  const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
  const press=k=>p.keyboard.press(k)
  const log=()=>p.evaluate(()=>events)
  const clear=()=>p.evaluate(()=>events.length=0)
  const other=lang==='zh'?'en':'zh'
  async function hear(key,l=lang){
    try{await p.waitForFunction(id=>events.some(e=>e[0]==='start'&&e[1]===id&&e[2]===0),l+key,{polling:40,timeout:8500})}
    catch{throw Error(l+key+' '+JSON.stringify(await log()))}
  }
  async function seed(data,flag=''){
    await p.evaluate(({data,flag,lang})=>{
      sessionStorage.clear()
      localStorage.clear()
      localStorage['haer.language.v1']=lang
      if(flag)sessionStorage[flag]='1'
      if(data)sessionStorage.fixture=JSON.stringify(data)
    },{data,flag,lang})
    await p.reload()
    await press('Shift')
    if(data){
      assert.equal((await state()).player.x,data.x)
      await p.mouse.click(...await p.locator('#continue').boundingBox().then(b=>[b.x+b.width/2,b.y+b.height/2]))
    }
  }
  const pass=id=>console.log(lang,id,'PASS')
  async function switchDuring(key){
    await hear(key)
    await p.waitForTimeout(120)
    await click('gear');await click('lang-'+other)
    await hear(key,other)
    assert.deepEqual((await log()).slice(-2).map(e=>e.slice(0,3)),[['stop',lang+key,0],['start',other+key,0]])
    await click('close-settings')
  }
  await p.goto(file)
  await press('Shift')
  await hear('用方向键移动，或点击目的地')
  await seed(spot)
  await p.evaluate(()=>{
    const write=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      if(window.blockSave&&key==='haer.travel.v1')throw new Error('Write blocked')
      return write.call(this,key,value)
    }
  })
  async function feedback(failed,from,to){
    const selector=failed?'#warning':'#saved'
    const labels=failed?{zh:'这次旅行还没保存好',en:'Couldn’t save this trip'}:{zh:'✓ 已保存',en:'✓ Saved'}
    assert.equal(await p.isVisible(selector),true)
    assert.equal(await p.textContent(selector),labels[from])
    await click('gear');await click('lang-'+to);await click('close-settings')
    assert.equal(await p.textContent(selector),labels[to])
  }
  const reward='阳台打开啦，收到一张新明信片'
  await press('Space');await tick(2200)
  await hear(reward)
  await clear()
  await feedback(false,lang,other)
  await hear(reward,other)
  // Force a failed periodic save and a successful retry during the same reward.
  await p.evaluate(()=>window.blockSave=true)
  await tick(2900)
  await feedback(true,other,lang)
  await hear(reward,lang)
  await p.evaluate(()=>window.blockSave=false)
  await tick(5000)
  await feedback(false,lang,other)
  assert.equal(await p.isVisible('#warning'),false)
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage['haer.travel.v1']).cards),[0])
  await p.waitForTimeout(4500)
  assert.deepEqual((await log()).filter(e=>e[0]==='start').map(e=>e[1]),
    [other+reward,lang+reward,other+reward])
  await p.reload();await press('Shift');await hear('继续上次的旅行吧',other)
  await seed(null,'bad');await hear('暂时读不到上次的旅行')
  await click('retry');await hear('还是读不到上次的旅行，请稍后再试')
  await seed(null,'noGL');await hear(Object.keys(clips).find(k=>k.startsWith('城堡暂时')))
  pass('I01')
  await seed(trip)
  async function action(k,key){
    await clear()
    await press(k);await press(k);await tick(3200)
    await hear(key)
    assert.equal((await log()).filter(e=>e[0]==='start'&&e[1]===lang+key).length,1)
  }
  await action('4','我们起飞啦')
  await clear();await press('Space');await hear('先降落，再打开阳台')
  assert.equal((await state()).openness,0)
  assert.deepEqual((await log()).filter(e=>e[0]==='start').map(e=>e[1]),[lang+'先降落，再打开阳台'])
  pass('I04')
  await action('4','已降落到地面')
  await action('Space','阳台打开啦')
  await action('Space','阳台收好啦')
  await clear()
  for(const k of ['ArrowUp','ArrowLeft']){await p.keyboard.down(k);await tick(500);await p.keyboard.up(k)}
  assert.ok((await log()).every(e=>e[0]!=='start'))
  await seed({...trip,x:-19,z:7})
  await action('2','开始攀爬啦');await action('1','开始行走啦')
  await seed({...trip,x:10,z:24})
  await action('3','开始游泳啦')
  pass('I02')
  await seed(spot)
  await hear('可以打开阳台看看啦');await tick(4000)
  assert.equal((await log()).filter(e=>e[0]==='start'&&e[1]===lang+'可以打开阳台看看啦').length,1)
  await action('Space','阳台打开啦，收到一张新明信片')
  await action('Space','阳台收好啦');await action('Space','阳台打开啦')
  assert.deepEqual((await state()).cards,[0])
  await press('ArrowUp');await tick(800)
  await switchDuring('先收起阳台，再出发')
  await tick(850)
  assert.equal((await state()).note,'')
  assert.equal((await state()).mode,'viewing')
  await seed({...spot,cards:Array.from({length:19},(_,i)=>i+1)})
  await press('Space');await tick(3100)
  await switchDuring('二十处风景，都带回家啦')
  await tick(2550)
  assert.equal((await state()).cards.length,20)
  assert.equal((await state()).note,'')
  pass('I03');pass('I05')
  await seed(spot);await hear('继续上次的旅行吧')
  await p.waitForFunction(()=>audible(true),null,{polling:20,timeout:4000})
  await click('sound')
  assert.equal((await log()).at(-1)[0],'stop')
  await p.waitForTimeout(600)
  assert.deepEqual(await p.evaluate(()=>[audible(true),audible(false)]),[false,false])
  await clear();await press('Space');await tick(2200)
  assert.deepEqual((await state()).cards,[0])
  assert.equal(await p.isVisible('#earned'),true)
  await p.screenshot({path:'output/voice/'+lang+'.png'})
  assert.deepEqual(await p.evaluate(()=>[audible(true),audible(false)]),[false,false])
  await click('sound');await p.waitForTimeout(250)
  assert.deepEqual(await log(),[])
  await action('Space','阳台收好啦')
  await p.waitForFunction(()=>audible(true)&&audible(false),null,{polling:20,timeout:4000})
  pass('I06')
  const apples={...trip,z:-52,harvest:{fruit:[{x:-5,z:-52,kind:3},{x:5,z:-52,kind:3}],counts:[0,0,0,0]}}
  const apple=lang==='zh'?'苹果':'Apple'
  await seed(apples)
  for(const count of [1,2]){
    await clear()
    await click('pick');await click('pick');await tick(1000)
    assert.notEqual((await state()).note,apple)
    assert.ok(!(await log()).some(e=>e[1]===lang+'苹果'))
    await tick(1000)
    assert.equal(await p.innerText('#message'),apple)
    assert.equal((await state()).counts[3],count)
    await hear('苹果')
    assert.equal((await log()).filter(e=>e[0]==='start'&&e[1]===lang+'苹果').length,1)
  }
  pass('J09')
  await switchDuring('苹果')
  assert.equal(await p.innerText('#message'),lang==='zh'?'Apple':'苹果')
  assert.equal((await state()).counts[3],2)
  await tick(1700)
  assert.equal(await p.isVisible('#message'),false)
  pass('J11')
  await seed(apples)
  await click('sound');await clear()
  await click('pick');await tick(2000)
  assert.equal(await p.innerText('#message'),apple)
  await click('sound');await p.waitForTimeout(250)
  assert.deepEqual(await log(),[])
  await click('pick');await tick(2000);await hear('苹果')
  pass('J10')
  await p.close()
}
try{
  for(const lang of ['zh','en'])await suite(lang)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
