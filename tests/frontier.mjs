import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
const file=new URL('../哈儿的移动城堡.html',import.meta.url).href
await mkdir('output/frontier',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,locale:'zh-CN',viewport:{width:1024,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0
    if(sessionStorage.nextStop)localStorage.setItem('haer.travel.v1',sessionStorage.nextStop)
  })
  await page.goto(file)
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()))
  const {spots}=await read()
  for(const i of [19,12,13,14,15,16,17,18]){
    const {x,z}=spots[i]
    await page.evaluate(({x,z})=>sessionStorage.setItem('nextStop',JSON.stringify({
      x,z,travel:'walk',version:2,moved:true,cards:Array.from({length:20},(_,i)=>i)
    })),{x,z})
    await page.reload()
    await page.evaluate(()=>document.querySelector('#continue').click())
    await page.keyboard.press('Space')
    await page.evaluate(()=>advanceTime(6200))
    const g=await read()
    assert.equal(g.active,i)
    assert.equal(g.cards.length,20)
    const pins=await page.evaluate(()=>[
      ...document.querySelectorAll('.map-spot > g > circle, #player-arrow')
    ].map(el=>{
      const b=el.getBoundingClientRect()
      return [b.x+b.width/2,b.y+b.height/2,b.width/2]
    }))
    assert.equal(pins.length,21)
    for(const [n,[a,b,r]] of pins.entries())for(const [c,d,s] of pins.slice(n+1))assert.ok(Math.hypot(a-c,b-d)>=r+s-.5)
    await page.screenshot({path:'output/frontier/'+i+'.png'})
    assert.deepEqual(errors,[])
    console.log(i,g.region,'OK')
  }
}finally{await browser.close()}
