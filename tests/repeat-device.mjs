// Exercise native getUserMedia with Chromium's synthetic device, never a physical mic.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
try{
  const p=await browser.newPage({offline:true,locale:'zh-CN',viewport:{width:800,height:600}})
  await p.addInitScript(()=>{
    window.requestAnimationFrame=()=>0
    window.inputs=[]
    const acquire=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia=async opts=>{
      const input=await acquire(opts)
      inputs.push(input.getAudioTracks()[0])
      return input
    }
    localStorage['haer.travel.v1']=JSON.stringify({version:2,x:0,z:-52,cards:[],travel:'walk',moved:true,
      harvest:{fruit:[{x:-5,z:-52,kind:3},{x:5,z:-52,kind:3}],counts:[0,0,0,0]}})
  })
  await p.goto(new URL('../哈儿的移动城堡.html',import.meta.url).href)
  await p.keyboard.press('Shift')
  const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
  await click('continue')
  await click('sound')
  await click('pick')
  await p.evaluate(()=>advanceTime(2100))
  await click('sound')
  await p.waitForTimeout(1100)
  assert.equal(await p.evaluate(()=>inputs.length),0)
  console.log('J10 silent pick OK')
  await p.evaluate(()=>{
    document.querySelector('#pick').click()
    advanceTime(2100)
  })
  await p.evaluate(()=>{
    for(const id of ['gear','lang-en','close-settings'])document.getElementById(id).click()
  })
  await p.waitForFunction(()=>document.querySelector('#repeat').dataset.state==='listen',null,{polling:70,timeout:12000})
  assert.equal(await p.textContent('#word'),'Apple')
  assert.deepEqual(await p.evaluate(()=>inputs.map(t=>[t.readyState,t.enabled])),[['live',true]])
  await p.keyboard.press('Escape')
  assert.deepEqual(await p.evaluate(()=>inputs.map(t=>[t.readyState,t.enabled])),[['live',false]])
  await click('gear');await click('repeat-enabled')
  assert.equal(await p.evaluate(()=>inputs[0].readyState),'ended')
  assert.equal(await p.evaluate(()=>JSON.parse(render_game_to_text()).counts[3]),2)
  console.log('J11 + native synthetic microphone + Escape OK')
}finally{await browser.close()}

// Reopen the same isolated file origin in three separate browser processes.
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const profile=mkdtempSync(join(tmpdir(),'haer-repeat-'))
try{
  for(const [expected,current,next] of [[true,'native','sense'],[false,'sense','kid'],[true,'kid','native'],[false,'native','native']]){
    const context=await chromium.launchPersistentContext(profile,{offline:true,locale:'zh-CN',
      args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream']})
    try{
      const p=context.pages()[0]
      await p.addInitScript(()=>window.requestAnimationFrame=()=>0)
      await p.goto(new URL('../哈儿的移动城堡.html',import.meta.url).href)
      await p.evaluate(()=>document.querySelector('#gear').click())
      assert.equal(await p.isChecked('#repeat-enabled'),expected)
      assert.equal(await p.inputValue('#recognizer'),current)
      await p.evaluate(value=>{
        const select=document.querySelector('#recognizer')
        select.value=value
        select.dispatchEvent(new Event('change'))
      },next)
      await p.evaluate(()=>document.querySelector('#repeat-enabled').click())
    }finally{await context.close()}
  }
  console.log('L01/L27 persistent repeat on/off/on/off and native/sense/kid/native OK')
}finally{rmSync(profile,{recursive:true,force:true})}
