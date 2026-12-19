import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'

const dir='output/N11'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,locale:'zh-CN',viewport:{width:800,height:600}})
  const errors=[],regions=new Set(),runs=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0
    if(sessionStorage.seed)localStorage.setItem('haer.travel.v1',sessionStorage.seed)
  })
  await page.goto(new URL('../哈儿的移动城堡.html',import.meta.url).href)
  const stops=[[-78,28],[93,39],[-36,-61],[-42,-169],[620,77],[-630,7],[-720,410],[690,-400],[0,320],[-320,-580]]
  for(const [i,[x,z]] of stops.entries()){
    await page.evaluate(({x,z})=>sessionStorage.seed=JSON.stringify({
      version:2,x,z,travel:'walk',moved:true,cards:Array.from({length:20},(_,i)=>i)
    }),{x,z})
    await page.reload()
    await page.evaluate(()=>document.querySelector('#continue').click())
    for(const travel of ['walk','fly']){
      if(travel==='fly'){
        await page.keyboard.press('Digit4')
        await page.evaluate(()=>advanceTime(2600))
      }
      await page.keyboard.down('ArrowRight')
      const {region,player,mode}=await page.evaluate(ms=>{
        advanceTime(ms)
        const {region,player,travel}=JSON.parse(render_game_to_text())
        return {region,player,mode:travel}
      },travel==='walk'?1200:600)
      await page.keyboard.up('ArrowRight')
      assert.equal(mode,travel)
      assert.ok(player.x>x+(travel==='walk'?1:4)&&Math.abs(player.z-z)<1,JSON.stringify(player))
      if(travel==='walk')regions.add(region)
      runs.push({region,travel,player})
      await page.screenshot({path:dir+'/'+travel+i+'.png'})
      console.log(region,travel,player.x)
    }
  }
  assert.equal(regions.size,10)
  assert.deepEqual(errors,[])
  await writeFile(dir+'/play.json',JSON.stringify(runs,null,2))
}finally{await browser.close()}
