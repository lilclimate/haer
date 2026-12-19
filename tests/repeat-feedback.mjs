import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
mkdirSync('output/repeat',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream']})
try{
  const p=await browser.newPage({offline:true,locale:'zh-CN',viewport:{width:960,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.addInitScript(()=>{
    window.requestAnimationFrame=()=>0
    localStorage['haer.travel.v1']=localStorage.savedTrip||JSON.stringify({version:2,x:0,z:-52,cards:[],travel:'walk',moved:true,
      harvest:{fruit:[{x:-5,z:-52,kind:3},{x:5,z:-52,kind:3}],counts:[0,0,0,0]}})
    window.permission={state:'granted'}
    navigator.permissions.query=async()=>permission
    window.calls=0
    window.played=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.sampleRate===16000)played.push(this)
      return start.apply(this,args)
    }
    navigator.mediaDevices.getUserMedia=async()=>{
      calls++
      window.ctx=new AudioContext()
      window.dest=ctx.createMediaStreamDestination()
      window.track=dest.stream.getAudioTracks()[0]
      return dest.stream
    }
    window.feed=async data=>{
      const src=ctx.createBufferSource()
      if(data==='quiet'||data==='noise'){
        src.buffer=ctx.createBuffer(1,ctx.sampleRate*.65,ctx.sampleRate)
        const a=src.buffer.getChannelData(0)
        for(let i=0;i<a.length;i++)a[i]=data==='quiet'?.0018*Math.sin(i*.07):.12*(Math.random()*2-1)
      }else src.buffer=await ctx.decodeAudioData(Uint8Array.from(atob(data),x=>x.charCodeAt(0)).buffer)
      src.connect(dest)
      await new Promise(done=>{src.onended=done;src.start(ctx.currentTime+.15)})
    }
    window.peak=0
    addEventListener('DOMContentLoaded',()=>{
      const bar=document.querySelector('#level')
      new MutationObserver(()=>peak=Math.max(peak,+bar.getAttribute('aria-valuenow'))).observe(bar,{attributes:true})
    })
  })
  await p.goto(new URL('../哈儿的移动城堡.html',import.meta.url).href)
  await p.keyboard.press('Shift')
  const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
  const state=s=>p.waitForFunction(s=>document.querySelector('#repeat[open]')?.dataset.state===s,s,{polling:50,timeout:10000})
  const pick=async()=>{await click('pick');await p.evaluate(()=>advanceTime(2050));await state('listen')}
  const submit=async data=>{
    await p.evaluate(async data=>{window.peak=0;await feed(data)},data)
    await p.waitForTimeout(300)
    const peak=await p.evaluate(()=>window.peak)
    assert.ok(peak>0)
    assert.ok(Number(await p.getAttribute('#level','aria-valuenow'))<peak)
    await click('answer')
    await state('retry')
    assert.equal(await p.evaluate(()=>track.enabled),false)
    await p.waitForTimeout(500)
    return peak
  }
  await click('continue');await pick()
  const low=await submit('quiet')
  assert.match(await p.textContent('#repeat p'),/声音有点小/)
  await click('replay');await click('answer');await state('listen')
  assert.equal(await p.isVisible('#replay'),false)
  const high=await submit('noise')
  assert.ok(high>low)
  assert.match(await p.textContent('#repeat p'),/慢慢/)
  await click('replay')
  assert.equal(await p.evaluate(()=>played.length),2)
  await click('answer');await state('listen')
  const wrong=await p.evaluate(()=>document.querySelector('#word').textContent==='苹果'?4:3)
  await submit(readFileSync('tests/audio/zh'+wrong+'.mp3','base64'))
  assert.match(await p.textContent('#repeat p'),/再听一遍/)
  await p.screenshot({path:'output/repeat/feedback.png'})
  await click('replay');await click('skip')
  assert.equal(await p.getAttribute('#replay','aria-pressed'),'false')
  assert.equal(await p.evaluate(()=>track.enabled),false)
  await pick()
  assert.equal(await p.evaluate(()=>calls),1)
  assert.equal(await p.isVisible('#replay'),false)
  console.log('L11 L13 L14 L15 L16: OK',low,high)
  await p.evaluate(()=>{permission.state='denied';permission.onchange()})
  assert.equal(await p.evaluate(()=>track.readyState),'ended')
  assert.equal(await p.isVisible('#repeat'),false)
  assert.deepEqual(errors,[])
  console.log('L12 permission revoked OK')
  for(const close of ['escape','pagehide']){
    await p.reload()
    await p.keyboard.press('Shift')
    await click('continue');await pick()
    await submit('quiet')
    await click('replay')
    assert.equal(await p.getAttribute('#replay','aria-pressed'),'true')
    if(close==='escape')await p.keyboard.press('Escape')
    else await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')))
    assert.equal(await p.isVisible('#repeat'),false)
    assert.equal(await p.getAttribute('#replay','aria-pressed'),'false')
    assert.equal(await p.evaluate(()=>track.enabled),false)
    if(close==='pagehide'){
      assert.equal(await p.evaluate(()=>track.readyState),'ended')
      await p.evaluate(()=>localStorage.setItem('savedTrip',localStorage['haer.travel.v1']))
      await p.reload()
      await click('continue')
      assert.equal(await p.isVisible('#repeat'),false)
      assert.equal(await p.evaluate(()=>document.querySelector('#replay').hidden),true)
      assert.equal(await p.evaluate(()=>calls),0)
    }
    console.log('L16',close,'OK')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
