// Offline real game with synthetic mic. No inference server or page network.
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
const file=new URL('../哈儿的移动城堡.html',import.meta.url).href
const clips=JSON.parse(readFileSync('src/lessons.json')).clips
const mic=(lang,n)=>readFileSync('tests/audio/'+lang+n+'.mp3','base64')
const kid=process.argv.includes('--kid')
const model=kid?'kid':'sense'
const provider=kid?'儿童版 Whisper':'SenseVoiceSmall'
const dir=kid?'output/voice122':'output/voice121'
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({offline:true,locale:'en-US',viewport:{width:960,height:720}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
await p.addInitScript(()=>{
  window.requestAnimationFrame=()=>0
  localStorage['haer.travel.v1']=sessionStorage.seed||JSON.stringify({version:2,x:0,z:-52,cards:[],travel:'walk',energy:46,moved:true,
    harvest:{fruit:[{x:-5,z:-52,kind:3}],counts:[0,0,0,0]}})
  navigator.mediaDevices.getUserMedia=async()=>{
    window.ctx=new AudioContext()
    window.dest=ctx.createMediaStreamDestination()
    return dest.stream
  }
  window.roundLogs=[]
  const print=console.info
  console.info=(tag,row,...more)=>{
    if(tag==='[语音识别]')roundLogs.push(structuredClone(row))
    print(tag,row,...more)
  }
  window.loadedModels=[]
  window.inferences=0
  window.decodes=[]
  const send=Worker.prototype.postMessage
  Worker.prototype.postMessage=function(data,...args){
    if(data?.source)loadedModels.push(data.kid?'儿童版 Whisper':'SenseVoiceSmall')
    if(data instanceof Float32Array){
      window.inferences++
      this.addEventListener('message',e=>{if(typeof e.data==='string'){window.lastSyntheticResult=e.data;decodes.push(e.data)}},{once:true})
      if(window.fail)throw Error('simulated inference failure')
    }
    return send.call(this,data,...args)
  }
})
const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
const wait=async state=>{
  await p.waitForFunction(s=>document.querySelector('#repeat').dataset.state===s,state,{polling:60,timeout:36000})
}
const feed=async bytes=>{
  await p.evaluate(async b=>{
    const src=ctx.createBufferSource()
    src.buffer=await ctx.decodeAudioData(Uint8Array.from(atob(b),x=>x.charCodeAt(0)).buffer)
    src.connect(dest)
    await new Promise(done=>{src.onended=done;src.start(ctx.currentTime+.15)})
  },bytes)
  await p.waitForTimeout(230)
}
const submit=async(bytes,state)=>{
  await wait('listen')
  assert.equal(await p.isVisible('#heard-word'),false)
  await feed(bytes)
  await click('answer')
  await wait(state)
}
const shot=name=>p.screenshot({path:dir+'/'+name+'.png'})
const choose=async value=>{
  await click('gear')
  await p.evaluate(value=>{
    const select=document.querySelector('#recognizer')
    select.value=value;select.dispatchEvent(new Event('change'))
  },value)
  await click('close-settings')
}
const open=async()=>{
  await p.keyboard.press('Shift')
  await click('continue')
}
const pick=async()=>{await click('pick');await p.evaluate(()=>advanceTime(2050));await wait('listen')}
const read=()=>p.evaluate(()=>JSON.parse(render_game_to_text()))
const heard=()=>p.textContent('#heard-word')
const logs=()=>p.evaluate(()=>roundLogs)
const checkPair=async(scene,provider,status,matched)=>{
  const entries=await logs()
  assert.equal(entries.length%2,0)
  const [start,end]=entries.slice(-2)
  assert.equal(start.status,'开始识别')
  assert.equal(start.id,end.id)
  assert.equal(end.scene,scene)
  assert.equal(end.provider,provider)
  assert.equal(start.provider,provider)
  assert.equal(start.scene,scene)
  assert.equal(end.status,status)
  assert.equal(end.matched,matched)
  assert(Number.isFinite(end.durationMs)&&end.durationMs>=0)
  if(scene.endsWith('口令'))assert.equal(end.target,null)
  return end
}
function synthetic(word){
  const wav=dir+'/sentence-'+process.pid+'.aiff'
  execFileSync('say',['-v','Samantha','-r','155','-o',wav,word])
  return execFileSync('ffmpeg',['-loglevel','error','-i',wav,'-ar','16000','-f','wav','pipe:1']).toString('base64')
}
async function corrections(){
 await open();await choose(model);await pick()
 const before=(await read()).boost.percent
 for(const [first,last] of [[3,4],[4,3]]){
   const offset=await p.evaluate(()=>decodes.length)
   const count=(await logs()).length
   await feed(mic('en',first))
   await p.waitForTimeout(520)
   await submit(mic('en',last),last===3?'win':'retry')
   const row=await checkPair('水果跟读',provider,'识别完成',last===3)
   assert.equal((await logs()).length,count+2)
   const outputs=await p.evaluate(i=>decodes.slice(i),offset)
   assert.equal(outputs.length,kid&&last===3?3:2)
   assert.equal(row.recognized,outputs[0].trim())
   console.log('full audio, last attempt:',outputs)
   if(last===4){
     assert.equal(await heard(),'I heard '+row.recognized)
     assert.equal((await read()).boost.percent,before)
     await p.waitForTimeout(510);await click('answer');await wait('listen')
   }else assert(Math.abs((await read()).boost.percent-before-20)<.01)
 }
}
async function blockedJump(){
 await p.evaluate(()=>{
   sessionStorage.seed=JSON.stringify({version:2,x:0,z:600,travel:'swim',energy:40,moved:true,cards:[]})
 })
 await p.reload();await open()
 for(const scheme of ['native',model]){
   await choose(scheme)
   for(const bytes of [null,clips.jump]){
     const count=(await logs()).length
     await p.keyboard.down('v');await p.waitForTimeout(430)
     if(bytes)await feed(bytes)
     await p.keyboard.up('v')
     await p.waitForFunction(n=>roundLogs.length>=n+2,count,{polling:50,timeout:20000})
     const row=await checkPair('主地图口令',scheme!=='native'?provider:'Native',bytes?'识别完成':'预筛过滤',bytes?true:null)
     assert.equal(row.recognized?.toLowerCase()??null,bytes?'jump':null)
     assert.equal((await read()).travel,'swim')
     if(bytes)assert.match((await read()).note,/ground|land|地面|地上/i)
   }
   console.log(scheme,'swimming: silence filtered and jump matched but blocked')
 }
}
async function controlledResponses(){
 await p.evaluate(()=>{
   const send=Worker.prototype.postMessage
   Worker.prototype.postMessage=function(x,...rest){
     if(x instanceof Float32Array&&typeof window.mockText==='string'){
       const value=window.mockText
       if(window.followUp!==undefined){window.mockText=window.followUp;delete window.followUp}
       setTimeout(()=>this.dispatchEvent(new MessageEvent('message',{data:value})),5)
       return
     }
     return send.call(this,x,...rest)
   }
 })
}
async function fullText(){
 await open()
 await p.evaluate(()=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'KeyV'}))})
 await choose(model)
 await pick()
 assert.equal((await logs()).length,0)
 const energy=(await read()).boost.percent
 await p.evaluate(()=>{const a=document.querySelector('#answer');a.click();a.click()})
 await wait('retry')
 await checkPair('水果跟读',provider,'预筛过滤',null)
 assert.equal((await logs()).length,2)
 assert.equal(await p.evaluate(()=>inferences),0)
 const retry=async()=>{
   await p.waitForTimeout(500);await click('answer');await wait('listen')
   assert.equal(await heard(),'')
 }
 await retry()
 for(const phrase of ['Computer','I like Apple']){
   const offset=await p.evaluate(()=>decodes.length)
   await submit(synthetic(phrase),'retry')
   const row=await checkPair('水果跟读',provider,'识别完成',false)
   console.log('real model',row)
   assert.equal(row.recognized,await p.evaluate(i=>decodes[i].trim(),offset))
   assert.equal((await heard()),'I heard '+row.recognized)
   assert.equal((await read()).boost.percent,energy)
   await shot(phrase.replaceAll(' ','-'))
   const n=(await logs()).length
   await click('replay');await click('demo')
   assert.equal((await logs()).length,n)
   await retry()
 }
 // Inject controlled model responses for cases that speech synthesis cannot
 // reliably force, while keeping the real UI, microphone and worker plumbing.
 const long='测试 Hello <b>world</b>! '.repeat(60).trim()
 await controlledResponses()
 for(const value of ['<|en|>  '+long+'  ','<|nospeech|> ...！？']){
   await p.evaluate(v=>window.mockText=v,value)
   await submit(mic('en',4),'retry')
   if(value.includes('world')){
     const r=await checkPair('水果跟读',provider,'识别完成',false)
     assert.equal(r.recognized,long)
     assert.equal(await heard(),'I heard '+long)
     assert(await p.evaluate(()=>{const e=document.querySelector('#heard-word');return !e.childElementCount&&e.scrollHeight>e.clientHeight}))
     await shot('long')
     await retry()
   }else{
     const r=await checkPair('水果跟读',provider,'无有效结果',false)
     assert.equal(r.recognized,null)
     assert.equal(await heard(),'')
   }
 }
 await click('skip')
 assert(!await p.evaluate(()=>[localStorage,sessionStorage].some(store=>JSON.stringify(store).includes('world</b>'))))
 const n=(await logs()).length
 await choose('native')
 await p.evaluate(()=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'KeyV'}))})
 assert.equal((await logs()).length,n)
 await p.keyboard.down('v');await p.waitForTimeout(400);await feed(clips.fast);await p.keyboard.up('v')
 await checkPair('主地图口令','Native','识别完成',true)
 console.log('L31-L34 silence, double confirm, replay, long text, tags, empty result, native map OK')
}
async function commands(){
 const results=[]
 for(const lang of ['zh','en']){
   const caveProvider=lang==='zh'?'SenseVoiceSmall':provider
   await p.evaluate(({lang,model})=>{
     sessionStorage.seed=JSON.stringify({version:2,x:14,z:-68,travel:'walk',cards:[],moved:true})
     localStorage['haer.language.v1']=lang
     localStorage['haer.recognizer.v1']=model
   },{lang,model})
   await p.reload();await open()
   const tick=ms=>p.evaluate(ms=>advanceTime(ms),ms)
   const speak=async bytes=>{
     const start=(await logs()).length
     await p.keyboard.down('v');await p.waitForTimeout(410);await feed(bytes);await p.keyboard.up('v')
     await p.waitForFunction(start=>roundLogs.length===start+2,start,{polling:60,timeout:36000})
     await tick(0)
     return (await read()).run
   }
   if(lang==='zh'){
     await p.evaluate(()=>{const append=document.head.append.bind(document.head)
       document.head.append=(s,...rest)=>s.src?.endsWith('sensevoice/runtime.js')?s.onerror():append(s,...rest)})
     await speak(clips.fast)
     await checkPair('主地图口令',provider,'加载失败',null)
     assert(await p.isVisible('#command-fault'))
     assert.equal((await read()).boost.enabled,false)
     await p.evaluate(()=>document.querySelector('#command-fault button').click())
     assert.equal((await read()).recognition,model)
     await speak(clips.fast)
     await p.evaluate(()=>document.querySelector('#command-fault button:last-child').click())
     assert.equal((await read()).recognition,'native')
     await p.reload();await open();await choose(model)
     console.log('map load fault, retry and manual switch OK')
   }
   await speak(clips.fast)
   await checkPair('主地图口令',provider,'识别完成',true)
   assert((await read()).boost.enabled)
   await p.keyboard.press('e');await tick(0)
   const terms=lang==='zh'?['Left','左','右','跳','下滑']:['左','Left','Right','Jump','Down']
   for(const [i,word] of terms.entries()){
     const wav=dir+'/command.aiff'
     execFileSync('say',['-v',/^[a-z]/i.test(word)?'Samantha':'Tingting','-r','155','-o',wav,word])
     const bytes=execFileSync('ffmpeg',['-loglevel','error','-i',wav,'-ar','16000','-f','wav','pipe:1']).toString('base64')
     const before=(await read()).run
     const n=(await logs()).length
     const run=await speak(bytes)
     assert.equal((await logs()).length,n+2)
     const row=await checkPair('山洞口令',caveProvider,'识别完成',i!==0)
     assert.doesNotMatch(row.recognized,/往|边|请/)
     const ok=[run.lane===before.lane&&!run.action,run.lane===before.lane-1,run.lane===before.lane+1,run.action==='ArrowUp',run.action==='ArrowDown'][i]
     console.log(lang,word,ok?'OK':'MISS',run.lane,run.action,await p.evaluate(()=>window.lastSyntheticResult))
     if(!ok)results.push(lang+word)
     if(i===3)await tick(1300)
   }
   if(lang==='zh'){
     for(const invalid of ['有','油','你好']){
       const wav=dir+'/command.aiff'
       execFileSync('say',['-v','Tingting','-r','155','-o',wav,invalid])
       const prev=(await read()).run
       const r=await speak(execFileSync('ffmpeg',['-loglevel','error','-i',wav,'-ar','16000','-f','wav','pipe:1']).toString('base64'))
       assert.equal(r.lane,prev.lane,invalid)
       assert.equal(r.action,prev.action,invalid)
     }
     console.log('有 / 油 / 你好 rejected')
   }
   await tick(1300)
   await p.evaluate(()=>window.fail=true)
   const before=(await read()).run
   const run=await speak(clips.jump)
   await checkPair('山洞口令',caveProvider,'识别故障',null)
   assert(await p.isVisible('#command-fault'))
   assert.equal(run.lane,before.lane)
   assert.equal(run.action,before.action)
   await shot('cave-fault-'+lang)
   await p.evaluate(()=>document.querySelector('#command-fault button:last-child').click())
   assert.equal((await read()).recognition,'native')
   console.log(lang,'cave fault and switch OK')
 }
 assert.deepEqual(results,[])
}
async function scenes(){
 const today=await p.evaluate(()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000})
 const labels={fruit:'水果跟读',fish:'捕鱼跟读',bird:'捕鸟跟读',hunt:'课堂寻宝',fence:'动物跳栏',review:'复习气球'}
 const sentence=synthetic('I like bananas')
 const cases={
   fruit:{x:0,z:-52,harvest:{fruit:[{x:-5,z:-52,kind:3}],counts:[0,0,0,0]}},
   fish:{travel:'swim',x:0,z:600,harvest:{wildlife:[{kind:4,x:3,z:600}]}},
   bird:{travel:'fly',x:0,z:32,harvest:{wildlife:[{kind:16,x:3,z:32}]}},
   hunt:{x:79,z:-9},fence:{x:90,z:-8},
   review:{x:0,z:-52,school:{lesson:1,day:today,learned:{robot:{stage:0,due:today}},balloons:[{x:2,z:-52,kind:-1,en:'robot',review:true}]}}
 }
 for(const [scene,seed] of Object.entries(cases)){
   if(process.env.SCENES&&!process.env.SCENES.split(',').includes(scene))continue
   for(const engine of kid?['kid']:process.argv.includes('--edges')?['sense']:['native','sense']){
     if(process.env.ENGINE&&process.env.ENGINE!==engine)continue
     await p.evaluate(({seed,engine})=>{
       sessionStorage.seed=JSON.stringify({version:2,travel:'walk',energy:40,moved:true,cards:[],...seed})
       localStorage['haer.recognizer.v1']=engine
     },{seed,engine})
     await p.reload();await open()
     console.log(scene,engine,(await read()).nearby)
     if(scene==='review')assert.equal((await read()).nearby?.review,true)
     if(scene==='fence'){await click('start-fence');await wait('listen')}
     else await pick()
     const target=(await p.textContent('#word')).toLowerCase()
     const lesson=['hunt','fence','review'].includes(scene)
     if(process.argv.includes('--edges')){
       await controlledResponses()
       const before=(await read()).boost.percent
       for(const [i,value] of ['Computer','我喜欢苹果。','I like '+target,'测试 English 混合语音',target+' ... Train'].entries()){
         if(i){await p.waitForTimeout(500);await click('answer');await wait('listen')}
         if(i===1&&lesson)await click('class-language')
         await p.evaluate(({value,i})=>{
           window.mockText='<|zh|><|Speech|>'+value
           if(i===4)window.followUp='Train'
         },{value,i})
         if(i===4){await feed(mic('en',3));await p.waitForTimeout(520)}
         await submit(mic('en',4),'retry')
         const row=await checkPair(labels[scene],provider,'识别完成',false)
         assert.equal(row.recognized,value)
         assert.equal((await logs()).length,2*(i+1))
         assert((await heard()).endsWith(value))
         assert.equal((await read()).boost.percent,before)
         if(i===1&&lesson)await click('class-language')
       }
       await click(scene==='fence'?'done':'skip')
       assert.equal(await heard(),'')
       console.log('L31 controlled responses',scene,'OK')
       continue
     }
     const wrong=target==='dog'?'robot':'dog'
     await submit(lesson?clips[wrong]:mic('en',4),'retry')
     assert.equal((await heard()).toLowerCase().replace(/[.!?]$/,''),'i heard '+(lesson?wrong:'train'),scene+engine)
     const calls=await p.evaluate(()=>inferences)
     assert(engine==='native'?calls===0:calls===1||calls===2)
     assert.equal((await logs()).length,2)
     const row=await checkPair(labels[scene],engine==='native'?'Native':provider,'识别完成',false)
     assert.equal(row.target.toLowerCase(),target)
     assert.equal('I heard '+row.recognized,await heard())
     if(engine!=='native'){
       await p.waitForTimeout(510);await click('answer')
       await submit(sentence,'retry')
       const full=await checkPair(labels[scene],provider,'识别完成',false)
       console.log(scene,full.recognized)
       assert.equal(full.recognized,await p.evaluate(i=>decodes[i].trim(),calls))
       assert.equal((await logs()).length,4)
       assert.match(full.recognized,/\S+\s+\S+/)
       assert.equal(await heard(),'I heard '+full.recognized)
       await shot(scene)
     }
     await click(scene==='fence'?'done':'skip')
     assert.equal(await heard(),'')
     console.log('L29',scene,engine,target,'OK')
   }
 }
}
async function kidInterruption(){
 assert(kid)
 await open();await choose('kid');await pick()
 const energy=(await read()).boost.percent
 await p.evaluate(()=>{
   const append=document.head.append.bind(document.head)
   document.head.append=(s,...rest)=>{
     if(!s.src?.endsWith('kid-whisper/manifest.js'))return append(s,...rest)
     document.head.append=append
     s.onerror()
   }
 })
 await submit(mic('en',3),'fault')
 await checkPair('水果跟读',provider,'加载失败',null)
 assert.equal(await p.evaluate(()=>inferences),0)
 await click('answer')
 await submit(mic('zh',3),'retry')
 assert.equal((await logs()).at(-1).provider,provider)
 assert.equal((await read()).boost.percent,energy)
 assert.deepEqual(await p.evaluate(()=>loadedModels),[provider])
 await p.waitForTimeout(510);await click('answer');await wait('listen')
 await feed(mic('en',3))
 await p.evaluate(()=>{
   document.querySelector('#answer').click()
   document.querySelector('#skip').click()
 })
 await p.waitForFunction(()=>roundLogs.length===6,null,{polling:50})
 await checkPair('水果跟读',provider,'取消',null)
 assert.equal(await p.isVisible('#repeat'),false)
 assert.equal((await read()).boost.percent,energy)
 assert.equal((await read()).recognition,'kid')
 console.log('L30/L34/L35 missing manifest, retry, wrong language, cancellation OK')
}
async function kidRoutes(){
 assert(kid)
 await open()
 assert.equal((await read()).recognition,'native')
 for(const value of ['kid','sense','kid','native','sense','native','kid']){
   await choose(value)
   assert.equal((await read()).recognition,value)
 }
 await click('gear')
 assert.equal(await p.locator('#recognizer option').count(),3)
 assert.equal(await p.textContent('#recognizer option:checked'),'Whisper for Kids')
 await shot('settings-en')
 await click('close-settings')
 for(const lang of ['en','zh']){
   if(lang==='zh'){
     await click('gear');await click('lang-zh')
     assert.equal(await p.textContent('#recognizer option:checked'),'儿童版 Whisper')
     await shot('settings-zh');await click('close-settings')
   }
   await p.reload();await open()
   assert.equal((await read()).recognition,'kid')
   await pick()
   const actual=lang==='en'?provider:'SenseVoiceSmall'
   const energy=(await read()).boost.percent
   await p.evaluate(()=>window.fail=true)
   await submit(mic(lang,3),'fault')
   await checkPair('水果跟读',actual,'识别故障',null)
   assert.equal((await read()).boost.percent,energy)
   const message=await p.textContent('#repeat p')
   assert.match(message,/Whisper/)
   if(lang==='zh')assert.match(message,/SenseVoiceSmall/)
   await shot('fault-'+lang)
   await p.evaluate(()=>window.fail=false)
   await click('answer')
   await submit(mic(lang,3),'win')
   const row=await checkPair('水果跟读',actual,'识别完成',true)
   assert.equal(row.target,lang==='en'?'Apple':'苹果')
   assert.equal((await logs()).length,4)
   assert.ok(Math.abs((await read()).boost.percent-energy-20)<.01)
   assert.equal((await read()).recognition,'kid')
   assert.deepEqual(await p.evaluate(()=>loadedModels),[actual,actual])
   console.log('L35 fault and retry',row)
   await p.keyboard.press('Escape')
 }
 // Same page: Chinese collection -> English map command, no settings change.
 await p.keyboard.down('v');await p.waitForTimeout(420);await feed(clips.jump);await p.keyboard.up('v')
 await p.waitForFunction(()=>roundLogs.length===6,null,{polling:50,timeout:36000})
 const row=await checkPair('主地图口令',provider,'识别完成',true)
 assert.equal(row.recognized.toLowerCase(),'jump')
 assert.deepEqual(await p.evaluate(()=>loadedModels),['SenseVoiceSmall','SenseVoiceSmall',provider])
 await p.reload()
 assert.equal((await read()).recognition,'kid')
 console.log('L35 same-session change and restart OK')
}
try{
 await p.goto(file)
 if(process.argv.includes('--routes'))await kidRoutes()
 else if(process.argv.includes('--interrupt'))await kidInterruption()
 else if(process.argv.includes('--corrections'))await corrections()
 else if(process.argv.includes('--blocked'))await blockedJump()
 else if(process.argv.includes('--full'))await fullText()
 else if(process.argv.includes('--banana')){
   const wav=dir+'/banana.aiff'
   execFileSync('say',['-v','Samantha','-r','155','-o',wav,'Banana'])
   const banana=execFileSync('ffmpeg',['-loglevel','error','-i',wav,'-ar','16000','-f','wav','pipe:1']).toString('base64')
   for(const engine of ['native','sense']){
     await open()
     await choose(engine)
     await pick()
     await submit(banana,'retry')
     assert.match(await heard(),/banana/i)
     await shot('banana-'+engine)
     await click('skip')
     console.log(engine,'Apple vs Banana OK')
     await p.reload()
   }
   await open();await pick();await feed(mic('en',3))
   await click('answer');await wait('checking')
   await click('skip')
   const energy=(await read()).boost.percent
   await choose('native')
   await p.waitForTimeout(3000)
   assert.equal((await read()).boost.percent,energy)
   assert.equal(await p.isVisible('#repeat'),false)
   await checkPair('水果跟读','SenseVoiceSmall','取消',null)
   console.log('Skip during model load: no delayed reward or modal')
 }
 else if(process.argv.includes('--commands'))await commands()
 else if(process.argv.includes('--matrix')||process.argv.includes('--edges'))await scenes()
 else{
 assert.equal((await read()).recognition,'native')
 await open()
 await click('gear');await click('reward-enabled');await click('close-settings')
 await choose('sense')
 assert.equal(await p.isChecked('#reward-enabled'),false)
 await click('gear');await click('reward-enabled');await click('close-settings')
 await p.reload()
 await open()
 assert.equal((await read()).recognition,'sense')
 await click('gear');await shot('settings');await click('close-settings')
 console.log('L27 default, manual preference and restart OK')
 await pick()
 const before=(await read()).boost.percent
 await submit(mic('en',4),'retry')
 assert.match(await heard(),/I heard Train/i)
 assert.equal((await read()).boost.percent,before)
 await shot('sense-wrong')
 await p.waitForTimeout(480);await click('answer')
 await submit(mic('en',3),'win')
 await checkPair('水果跟读','SenseVoiceSmall','识别完成',true)
 assert.equal((await logs()).length,4)
 assert(await p.evaluate(()=>inferences>=2&&inferences<=4))
 assert.ok(Math.abs((await read()).boost.percent-before-20)<.01)
 console.log('L29 English Train, retry Apple and single reward OK')
 await p.keyboard.press('Escape')
 await p.keyboard.down('v');await p.waitForTimeout(420);await feed(clips.jump);await p.keyboard.up('v')
 await p.waitForFunction(()=>document.querySelector('#command-result').textContent.startsWith('Jump!'),null,{polling:50,timeout:4000})
 await p.evaluate(()=>advanceTime(1200))
 console.log('L28 map jump OK')
 await click('gear');await click('lang-zh');await click('close-settings')
 await p.reload();await open();await pick()
 await submit(mic('zh',4),'retry')
 assert.match(await heard(),/火车/)
 await p.waitForTimeout(510);await click('answer')
 await p.evaluate(()=>window.fail=true)
 await submit(mic('zh',3),'fault')
 assert.match(await p.textContent('#repeat p'),/SenseVoiceSmall/)
 assert.equal((await read()).recognition,'sense')
 await checkPair('水果跟读','SenseVoiceSmall','识别故障',null)
 await shot('fault')
 await click('answer');await submit(mic('zh',3),'fault')
 await click('switch-recognition')
 const count=await p.evaluate(()=>inferences)
 await submit(mic('zh',4),'retry')
 assert.match(await heard(),/火车/)
 assert.equal(await p.evaluate(()=>inferences),count)
 await click('skip')
 await p.reload()
 assert.equal((await read()).recognition,'native')
 console.log('L08 L30 fault retry, manual switch, native Chinese feedback and restart OK')
 await open();await pick()
 await p.evaluate(()=>{
   const slice=Float32Array.prototype.slice
   Float32Array.prototype.slice=function(...args){
     if(this.length!==128000)return slice.apply(this,args)
     Float32Array.prototype.slice=slice
     return {get length(){throw Error('simulated native failure')},fill(){}}
   }
 })
 await click('answer');await wait('fault')
 assert.match(await p.textContent('#repeat p'),/原生识别/)
 assert.equal(await p.isVisible('#switch-recognition'),true)
 assert.equal(await p.isVisible('#answer'),true)
 await click('skip')
 assert.equal(await p.isVisible('#repeat'),false)
 await choose('sense')
 await p.reload();await open();await pick()
 await submit(mic('zh',3),'win')
 console.log('L08 native fault and skip, SenseVoice Chinese Apple OK')
 }
 assert.deepEqual(errors,[])
}catch(e){
 console.error(errors,await logs(),await p.evaluate(()=>[document.querySelector('#repeat').innerText,document.querySelector('#command-result').textContent,inferences]))
 await shot('failure')
 throw e
}finally{await b.close()}
