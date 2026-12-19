import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const dir='output/climb'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1000,height:660},locale:'zh-CN',offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0
    const data=sessionStorage.getItem('base')
    if(data){localStorage.setItem('haer.travel.v1',data);sessionStorage.removeItem('base')}
  })
  const tick=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
  const click=async id=>{
    const r=await page.locator('#'+id).boundingBox()
    await page.mouse.click(r.x+r.width/2,r.y+r.height/2)
  }
  const hold=async(key,ms)=>{
    await page.keyboard.down(key);await tick(ms);await page.keyboard.up(key)
    return tick(300)
  }
  const snap=async name=>{
    const s=await tick(250)
    await page.screenshot({path:dir+'/'+name+'.png'})
    await writeFile(dir+'/'+name+'.json',JSON.stringify(s,null,2))
    console.log(name,s.travel,s.player,s.note)
    assert.deepEqual(errors,[])
    return s
  }
  async function start(x,z,activate=true){
    await page.evaluate(p=>sessionStorage.setItem('base',JSON.stringify(p)),{x,z,cards:[],moved:true})
    await page.reload();await click('continue');await tick(0)
    if(!activate)return
    await click('climb')
    assert.equal((await tick(1500)).travel,'climb')
  }
  await page.goto(pathToFileURL('哈儿的移动城堡.html').href)
  await start(-32,51)
  await hold('w',5200)
  const front=await snap('stone')
  assert.ok(front.player.y>5&&front.player.y<14)
  await hold('d',13400)
  const back=await snap('back')
  assert.ok(back.player.z<41)
  await page.reload();await click('continue')
  const loaded=await tick(0)
  for(const k of ['x','y','z','yaw'])assert.equal(loaded.player[k],back.player[k])
  await hold('ArrowUp',11000)
  await page.keyboard.press('Space')
  assert.equal((await tick(2500)).mode,'viewing')
  await snap('lookout')
  await page.keyboard.press('Space');await tick(2100)
  await page.keyboard.press('1');await tick(1600)
  await page.keyboard.press('4')
  assert.equal((await tick(2600)).travel,'fly')
  await start(1,-36.4)
  await hold('w',15000)
  assert.match((await snap('wood')).note,/站不下/)
  await hold('s',16000)
  await page.keyboard.press('1');assert.equal((await tick(1500)).travel,'walk')
  await start(-114,14.5)
  await hold('w',14000);await snap('support')
  await start(-245.17,52.1)
  await hold('w',5000)
  assert.ok((await snap('red-stack')).player.y>4)
  await hold('s',10500)
  await page.keyboard.press('1');assert.equal((await tick(1500)).travel,'walk')
  await start(-246,21)
  await hold('w',6000);await snap('cliff')
  await start(-147,-158)
  await hold('w',8100);await snap('snow')
  await hold('w',8000);assert.equal((await tick(0)).player.y,19)
  await start(148,22)
  await hold('w',6300);await snap('hill')
  await hold('w',9000);assert.equal((await tick(0)).player.y,14)
  await start(-14,48,false)
  await page.keyboard.press('2')
  const thin=await tick(300)
  assert.equal(thin.travel,'walk');assert.match(thin.note,/太细/)
  await start(-32,51,false)
  assert.equal(await page.locator('#climb span').textContent(),'攀爬')
  await page.mouse.click(500,212)
  const rejected=await tick(100)
  assert.equal(rejected.travel,'walk')
  assert.match(rejected.note,/攀爬/)
  await page.keyboard.press('2');await tick(1500)
  await page.mouse.click(500,212)
  const target=await tick(0)
  assert.ok(target.target)
  assert.ok((await tick(14000)).player.y>3)
  await snap('click')
  console.log('Climbing browser checks passed')
}finally{await browser.close()}
