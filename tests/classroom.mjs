import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
const bundle=await build({stdin:{contents:`
export * from './src/classroom'
export * from './src/world'
export {Journey} from './src/game'`,resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {pass,take,restoreSchool,canTravel,landingAt,shoreTransfer,words,Journey}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
let save=JSON.stringify({x:10,z:24,travel:'walk',version:2,cards:[3],energy:38,moved:true})
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:()=>save,setItem:(_,data)=>{save=data}
}})
const trip=new Journey()
trip.resume()
const tick=seconds=>{for(let i=0;i<60*seconds;i++)trip.tick(1/60)}
const go=(x,z)=>{
  trip.target({x,z})
  tick(36)
  assert.deepEqual(trip.pos,{x,z})
}
trip.target({x:81,z:-6})
assert.equal(trip.path.length,0)
trip.switchTravel('swim');tick(3)
go(64,-6)
trip.switchTravel('walk');tick(3)
assert.deepEqual(trip.pos,{x:69,z:-6})
trip.command('up');tick(3)
assert.equal(trip.travel,'walk')
trip.command('open');tick(3)
assert.equal(trip.mode,'viewing')
assert.deepEqual([...trip.cards],[3])
trip.command('close');tick(3)
go(90,-8)
trip.command('jump')
assert(trip.busy)
tick(2)
assert.deepEqual(trip.pos,{x:90,z:-8})
go(69,-6)
trip.switchTravel('swim');tick(3)
go(110,11)
trip.switchTravel('walk');tick(3)
assert.deepEqual(trip.pos,{x:115,z:11})
save=JSON.stringify({version:2,x:81,z:-6,travel:'swim',safe:{x:10,z:24},cards:[1,3],energy:64})
const migrated=new Journey()
assert.deepEqual(migrated.pos,{x:10,z:24})
assert.equal(migrated.energy,64)
assert.deepEqual([...migrated.cards],[1,3])
migrated.resume();migrated.save()
assert.deepEqual(new Journey().school,migrated.school)
const origin={x:0,z:32}
let s=restoreSchool(undefined,origin,1)
assert.equal(s.items.length,8)
for(let x=60;x<110;x+=.1)assert(canTravel("swim",x,10.03),String(x))
assert.deepEqual(shoreTransfer('swim',64,-6),{x:69,z:-6})
assert.deepEqual(shoreTransfer('walk',69,-6),{x:64,z:-6})
for(const p of [...s.items]){
  assert(canTravel('walk',p.x,p.z))
  assert.equal(landingAt(p.x,p.z),null)
  take(s,p)
  assert.equal(s.counts[p.en],1)
  assert.notDeepEqual(s.items.find(q=>q.en===p.en),p)
}
assert(pass(s,'bear','hunt',true))
assert(pass(s,'bear','hunt',true))
for(const day of [2,5,6,13,27]){
  assert.equal(s.learned.bear.due,day)
  s=restoreSchool(s,origin,day)
  assert.equal(s.balloons.length,1)
  take(s,s.balloons[0])
  if(day!==5)assert(pass(s,'bear','review',true))
  assert.equal(restoreSchool(s,origin,day).balloons.length,0)
}
assert.equal(s.learned.bear.stage,4)
assert.equal(restoreSchool(s,origin,26).day,27)
for(const w of [...words.keys()].slice(0,8))pass(s,w,'fence',true)
s=restoreSchool(s,origin,28)
assert.equal(s.balloons.length,6)
for(const b of [...s.balloons])take(s,b)
assert.equal(restoreSchool(s,origin,28).balloons.length,0)
assert.equal(restoreSchool(s,origin,29).balloons.length,6)
assert(pass(s,'goat','fence',true))
assert(!pass(restoreSchool(s,origin,27),'goat','fence',true))
console.log('School inventory, shore, review dates and daily limits OK')
if(process.argv.includes('--logic'))process.exit(0)
mkdirSync('output',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream']})
const clips=JSON.parse(readFileSync('src/lessons.json')).clips
try{
 const p=await browser.newPage({offline:true,locale:'zh-CN',viewport:{width:1100,height:740}})
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>console.error(e.message))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))})
 await p.addInitScript(()=>{
   window.requestAnimationFrame=()=>0
   const fence=!sessionStorage.hunt
   localStorage['haer.travel.v1']=JSON.stringify({version:2,x:fence?90:79,z:fence?-8:-9,energy:30,travel:'walk',cards:[],moved:true})
   window.calls=0
   navigator.mediaDevices.getUserMedia=async()=>{
     calls++
     if(fence&&!sessionStorage.allow)throw new DOMException('','NotAllowedError')
     window.ctx=new AudioContext()
     window.dest=ctx.createMediaStreamDestination()
     return dest.stream
   }
 })
 const click=id=>p.evaluate(id=>document.querySelector(id).click(),id)
 const wait=state=>p.waitForFunction(state=>document.querySelector('#repeat').dataset.state===state,state,{polling:60})
 const feed=async b=>{await p.evaluate(async b=>{
   const src=ctx.createBufferSource()
   src.buffer=await ctx.decodeAudioData(Uint8Array.from(atob(b),x=>x.charCodeAt(0)).buffer)
   src.connect(dest)
   await new Promise(resolve=>{src.onended=resolve;src.start(ctx.currentTime+.18)})
 },b);await p.waitForTimeout(200)}
 await p.goto(new URL('../哈儿的移动城堡.html',import.meta.url).href)
 await p.keyboard.press('Shift')
 await click('#continue')
 assert(await p.isVisible('#start-fence'))
 await p.screenshot({path:'output/fence.png'})
 await click('#start-fence')
 await wait('choose')
 assert.equal(await p.isVisible('#word-guide'),false)
 const key=await p.evaluate(()=>document.querySelector('#word').textContent.split(' ')[0].toLowerCase())
 await click('#choices button:not([aria-label="'+key+'"])')
 await click('#choices button[aria-label="'+key+'"]')
 await wait('win')
 await wait('choose')
 assert.equal(await p.evaluate(()=>calls),1)
 await p.keyboard.press('Escape')
 await click('#album');await click('#lessons');await click('[data-pack="0"]')
 assert.equal(await p.locator('[data-word]').count(),17)
 await p.screenshot({path:'output/lesson.png'})
 await p.evaluate(()=>sessionStorage.allow=1)
 await p.reload();await p.keyboard.press('Shift');await click('#continue')
 await click('#start-fence')
 let last=''
 for(let i=0;i<5;i++){
   await wait('listen')
   const en=await p.evaluate(()=>document.querySelector('#word').textContent.split(' ')[0].toLowerCase())
   assert.notEqual(en,last)
   last=en
   if(!i){
     await feed(clips[en==='cat'?'dog':'cat']);await click('#answer');await wait('retry')
     await click('#demo');await p.waitForTimeout(1000);await click('#answer');await wait('listen')
   }
   await feed(clips[en]);await click('#answer');await wait('win')
   assert.equal(await p.locator('#word').textContent(),'The '+en+' jumps over the fence.')
 }
 await wait('listen');await click('#done')
 assert.equal(await p.evaluate(()=>calls),1)
 await p.evaluate(()=>sessionStorage.hunt=1)
 await p.reload();await p.keyboard.press('Shift');await click('#continue')
 const target=await p.evaluate(()=>JSON.parse(render_game_to_text()).nearby.en)
 await p.screenshot({path:'output/school-hunt.png'})
 await click('#pick');await p.evaluate(()=>advanceTime(2050))
 await wait('listen')
 await click('#class-language')
 assert.equal((await p.locator('#word').textContent()).toLowerCase(),target)
 await click('#class-language')
 assert((await p.locator('#word').textContent()).includes(' '))
 await feed(clips[target]);await click('#answer');await wait('win')
 assert(await p.evaluate(k=>JSON.parse(localStorage['haer.travel.v1']).school.learned[k],target))
 await p.keyboard.press('Escape')
 await p.keyboard.down('v');await p.waitForTimeout(140);await p.keyboard.up('v')
 assert(!await p.isVisible('#command-result'))
 await p.keyboard.down('v');await p.waitForTimeout(500);await p.keyboard.up('v')
 assert.equal(await p.locator('#command-result').textContent(),'没听清，再说一次吧')
 await p.keyboard.down('v');await p.waitForTimeout(400);await feed(clips.jump);await p.keyboard.up('v')
 assert(await p.evaluate(()=>!dest.stream.getTracks()[0].enabled))
 assert.equal(await p.evaluate(()=>JSON.parse(render_game_to_text()).actions),null)
 await p.evaluate(()=>advanceTime(1100))
 for(const c of ['stop','up','down','open','close','fast']){
   await p.keyboard.down('v');await p.waitForTimeout(350);await feed(clips[c]);await p.keyboard.up('v')
   const state=await p.evaluate(()=>JSON.parse(render_game_to_text()))
   assert.equal(state.boost.enabled,c==='fast',c)
   assert(state.actions&&state.travel==='walk'&&state.mode==='idle',c)
 }
 const button=await p.locator('#say').boundingBox()
 await p.mouse.move(button.x+button.width/2,button.y+button.height/2)
 await p.mouse.down();await p.waitForTimeout(400);await feed(clips.jump);await p.mouse.up()
 assert.equal(await p.evaluate(()=>JSON.parse(render_game_to_text()).actions),null)
 await p.evaluate(()=>advanceTime(1100))
 await p.keyboard.down('v');await p.waitForTimeout(400);await click('#album')
 assert(await p.evaluate(()=>!dest.stream.getTracks()[0].enabled))
 await p.keyboard.up('v')
 console.log('Offline fence fallback, lesson card, hunt, synthetic repeat and jump OK')
}finally{await browser.close()}
