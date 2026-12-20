import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {mkdirSync,cpSync,writeFileSync,readFileSync,mkdtempSync} from 'node:fs'
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
export * from './src/world'
export {hills} from './src/climbing'
export {restoreSchool,words} from './src/classroom'
export {restoreHarvest,names} from './src/fruit'`},bundle:true,write:false,format:'esm'})
const {beaches,climbBases,snowBase,summit,hills,takeoff,restoreSchool,words,restoreHarvest,names}=
  await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const dir='output/locations'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({locale:'zh-CN',offline:true,viewport:{width:1024,height:768}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.addInitScript(()=>{
   window.requestAnimationFrame=()=>0
   localStorage['haer.repeat.v1']='off'
   if(sessionStorage.seed){localStorage['haer.travel.v1']=sessionStorage.seed;delete sessionStorage.seed}
 })
 const click=async selector=>{
   const b=await p.locator(selector).boundingBox()
   assert(b,selector)
   await p.mouse.click(b.x+b.width/2,b.y+b.height/2)
 }
 const state=()=>p.evaluate(()=>JSON.parse(render_game_to_text()))
 const tick=ms=>p.evaluate(ms=>advanceTime(ms),ms)
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage['haer.travel.v1']))
 const rows=i=>p.locator('#directory details').nth(i).locator('div').allTextContents()
 const coord=q=>'X '+Math.round(q.x)+'   Z '+Math.round(q.z)
 const check=async(i,points)=>assert.deepEqual((await rows(i)).map(v=>v.slice(v.lastIndexOf('X '))),points.map(coord))
 const open=()=>click('#locations')
 const close=()=>click('#directory header button')
 await p.goto(new URL('../哈儿的移动城堡.html',import.meta.url).href)
 await tick(0)
 const start=await state()
 assert.deepEqual(start.cards,[])
 await open()
 await p.screenshot({path:dir+'/list.png'})
 assert.equal(await p.locator('#directory details').count(),7)
 assert.equal(start.spots.length,20)
 assert.equal(start.caves.length,5)
 for(const [i,points] of [[1,start.spots],[2,start.caves]]){
   assert.deepEqual(await rows(i),points.map(q=>q.name+coord(q)))
 }
 await check(3,[...climbBases,summit,snowBase,{x:-40,z:-216},...hills])
 await check(4,[takeoff])
 await check(5,beaches.flatMap(q=>[q.water,q.land]))
 assert.deepEqual((await state()).cards,[])
 assert.equal(await p.locator('#minimap').textContent().then(s=>start.spots.some(q=>s.includes(q.name))),false)
 await close()
 await click('#album')
 assert.equal(await p.locator('.card').count(),0)
 assert.equal(await p.locator('#spread').textContent().then(s=>start.spots.some(q=>s.includes(q.name))),false)
 await click('#back')
 console.log('E06 OK')
 for(const [width,height] of [[1280,720],[1024,768]]){
   await p.setViewportSize({width,height})
   await tick(0)
   const before=await state()
   if(before.target){
     await p.keyboard.press('w')
     await tick(0)
   }
   const still=await state()
   assert.equal(still.target,null)
   for(const moving of [false,true]){
     if(moving){
       const {x,y}=still.spots[0].screen
       await p.mouse.click(x,y)
     }
     const active=await state()
     assert.equal(!!active.target,moving)
     await open()
     await p.evaluate(()=>{
       for(const d of document.querySelectorAll('#directory details'))d.open=false
     })
     for(let i=1;i<=7;i++){
       const sel='#directory details:nth-child('+i+') summary'
       await click(sel)
       assert(await p.locator(sel).evaluate(s=>s.parentElement.open))
       if(i===7){
         const box=await p.locator('#directory>div').boundingBox()
         await p.mouse.move(box.x+50,box.y+50)
         await p.mouse.wheel(0,50000)
         await p.waitForFunction(()=>{const d=document.querySelector('#directory>div');return d.scrollHeight-d.scrollTop<=d.clientHeight+1},null,{polling:100,timeout:5000})
         const last='#directory details:last-child div:last-child'
         assert(await p.locator(last).evaluate(d=>d.scrollWidth<=d.clientWidth&&d.getBoundingClientRect().bottom<=innerHeight))
         await click(last)
         await p.screenshot({path:dir+'/fruit-'+width+'.png'})
         await p.evaluate(()=>document.querySelector('#directory>div').scrollTop=0)
       }
       await click(sel)
       assert(!await p.locator(sel).evaluate(s=>s.parentElement.open))
     }
     await close()
     const after=await state()
     assert.deepEqual(after.target,active.target)
     assert.deepEqual(after.player,active.player)
     assert.deepEqual(after.counts,active.counts)
     assert.deepEqual(after.cards,[])
   }
   const after=await state()
   await tick(400)
   assert.notDeepEqual((await state()).player,after.player)
 }
 console.log('E05 stationary and moving OK')
 const seed=async data=>{
   await p.evaluate(d=>sessionStorage.seed=JSON.stringify(d),data)
   await p.reload()
   await click('#continue')
   await tick(0)
   await open()
 }
 const origin={x:0,z:32}
 const school=restoreSchool(undefined,origin)
 const en=school.items[0].en
 school.learned[en]={stage:0,due:school.day}
 const review=restoreSchool(school,origin)
 const balloon=review.balloons[0]
 const trip={version:2,travel:'walk',cards:[],moved:true,x:balloon.x,z:balloon.z,school:review}
 const lesson=async s=>{
   const lines=await rows(0)
   const tokens=[...s.items,...s.balloons]
   assert.equal(lines.length,tokens.length+1)
   assert.equal(lines[0],'课堂岛X 81   Z -6')
   tokens.forEach((q,i)=>{
     assert(lines[i+1].includes(words.get(q.en).zh))
     assert(lines[i+1].endsWith(coord(q)))
   })
 }
 await seed(trip)
 await lesson(review)
 await click('#pick')
 await tick(2100)
 const completed=await saved()
 assert(completed.school.completed.includes(en))
 await lesson(completed.school)
 await close()
 await open()
 await lesson(completed.school)
 await seed({...completed,school:{...completed.school,lesson:-1,items:[{...balloon,en:'obsolete'}]}})
 const changed=await rows(0)
 assert(!changed.join('').includes('obsolete'))
 await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
 const current=await saved()
 assert.equal(current.school.lesson,school.lesson)
 await lesson(current.school)
 await p.reload()
 await click('#continue')
 await open()
 assert.deepEqual(await rows(0),changed)
 console.log('E07 migration OK')
 const harvest=restoreHarvest()
 const first=harvest.fruit[0]
 await seed({...trip,x:first.x,z:first.z,school:{...school,learned:{}},harvest})
 const fruit=async h=>assert.deepEqual(await rows(6),h.fruit.map(q=>names[q.kind]+coord(q)))
 await fruit(harvest)
 assert.deepEqual((await state()).nearby,first)
 await click('#pick')
 await tick(2100)
 const next=(await saved()).harvest
 assert.equal(next.counts[first.kind],1)
 assert.notEqual(coord(next.fruit[0]),coord(first))
 assert.deepEqual(next.fruit.slice(1),harvest.fruit.slice(1))
 await fruit(next)
 await close()
 await open()
 await fruit(next)
 // Rebuild at the same isolated file URL so Chromium keeps the original trip.
 const cwd=mkdtempSync(dir+'/course-')
 for(const folder of ['src','lessons','scripts'])cpSync(folder,cwd+'/'+folder,{recursive:true})
 cpSync('node_modules/three/LICENSE',cwd+'/node_modules/three/LICENSE')
 const html='哈儿的移动城堡.html'
 cpSync(html,cwd+'/'+html)
 await p.goto(pathToFileURL(cwd+'/'+html).href)
 await seed(completed)
 await lesson(completed.school)
 const pack=JSON.parse(readFileSync('lessons/01.json','utf8'))
 const second={id:2,date:'2026-12-20',title:pack.title,zh:'换课验证',
   words:pack.words.filter(w=>w.role==='subject').slice(0,3).map(w=>({...w,role:'noun'}))}
 writeFileSync(cwd+'/lessons/02.json',JSON.stringify(second))
 execFileSync(process.execPath,['scripts/build.mjs'],{cwd})
 await p.reload()
 await click('#continue')
 await tick(0)
 await open()
 await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
 const switched=(await saved()).school
 assert.equal(switched.lesson,2)
 assert.deepEqual(switched.items.map(q=>q.en),second.words.map(w=>w.en))
 await lesson(switched)
 await p.reload()
 await click('#continue')
 await open()
 await lesson(switched)
 console.log('E07 course build and resume OK')
 assert.deepEqual(errors,[])
 console.log('E08 OK',next.fruit.length)
}finally{await browser.close()}
