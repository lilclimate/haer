import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

// Use a throwaway browser profile. Never touch a player's actual saves.
const file=pathToFileURL(resolve('哈儿的移动城堡.html')).href
const dir=await mkdtemp(join(tmpdir(),'haer-reopen-'))
const channel=process.argv[2]||'chrome'
async function withBrowser(check) {
  const context=await chromium.launchPersistentContext(dir,{
    channel,headless:true,offline:true,viewport:{width:1152,height:720},
    args:['--enable-unsafe-swiftshader']
  })
  try{
    const page=context.pages()[0]??await context.newPage()
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    await page.goto(file)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    assert.deepEqual(errors,[])
    await check(page,read)
    assert.deepEqual(errors,[])
  }finally{await context.close()}
}
try{
  let position
  await withBrowser(async(page,read)=>{
    const start=await read()
    assert.equal(start.cards.length,0)
    const {x,y}=start.spots[2].screen
    await page.mouse.click(x,y)
    await page.evaluate(()=>window.advanceTime(9000))
    assert.equal((await read()).near,2)
    await page.keyboard.press('Space')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).active===2,null,{polling:100,timeout:20000})
    const result=await read()
    assert.deepEqual(result.cards,[2])
    position=result.player
    console.log(channel,'first visit',result.mode,result.cards,position)
  })
  const checkShore=async read=>{
    const g=await read()
    assert.deepEqual(g.cards,[2])
    assert.equal(g.travel,'walk')
    assert.equal(g.mode,'idle')
    assert.equal(g.target,null)
    for(const key of ['x','z','yaw'])assert.equal(g.player[key],position[key])
    console.log(channel,'reopened',g.mode,g.cards,g.player)
  }
  await withBrowser(async(page,read)=>{
    await checkShore(read)
    await page.keyboard.press('3')
    await page.evaluate(()=>window.advanceTime(2100))
    assert.equal((await read()).travel,'swim')
    await page.keyboard.down('ArrowRight')
    await page.evaluate(()=>window.advanceTime(9500))
    await page.keyboard.up('ArrowRight')
    await page.keyboard.press('4')
    await page.evaluate(()=>window.advanceTime(2600))
    const flying=await read()
    assert.equal(flying.travel,'fly')
    assert.equal(flying.landing,'swim')
    console.log(channel,'closing above water',flying.player)
  })
  await withBrowser(async(page,read)=>checkShore(read))
}finally{await rm(dir,{recursive:true,force:true})}
