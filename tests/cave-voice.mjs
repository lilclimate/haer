// macOS speech fixtures use a different rate from the bundled reference words.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const dir=mkdtempSync(tmpdir()+'/haer-voice-')
try{
  const p=await browser.newPage({offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e))
  await p.addInitScript(()=>{
    window.requestAnimationFrame=()=>0
    window.voiceLogs=[]
    const print=console.info
    console.info=(tag,row,...more)=>{
      if(tag==='[语音识别]')voiceLogs.push(row)
      print(tag,row,...more)
    }
    localStorage['haer.travel.v1']=JSON.stringify({version:2,x:14,z:-68,travel:'walk',cards:[],moved:true})
    navigator.mediaDevices.getUserMedia=async()=>{
      if(window.deny)throw new DOMException('','NotAllowedError')
      window.ctx=new AudioContext()
      window.dest=ctx.createMediaStreamDestination()
      return dest.stream
    }
  })
  const step=ms=>p.evaluate(ms=>{advanceTime(ms);return JSON.parse(render_game_to_text()).run},ms)
  const key=p.keyboard
  const speak=async word=>{
    const file=dir+'/voice.aiff'
    execFileSync('say',['-v',/^[a-z]/i.test(word)?'Samantha':'Tingting','-r','155','-o',file,word])
    const clip=execFileSync('ffmpeg',['-loglevel','error','-i',file,'-ar','16000','-f','wav','pipe:1'])
    const count=await p.evaluate(()=>voiceLogs.length)
    await key.down('v')
    await p.waitForTimeout(250)
    await step(20)
    assert(await p.isVisible('#cave-status meter'))
    await p.evaluate(async b=>{
      const src=ctx.createBufferSource()
      src.buffer=await ctx.decodeAudioData(Uint8Array.from(atob(b),x=>x.charCodeAt(0)).buffer)
      src.connect(dest)
      await new Promise(resolve=>{src.onended=resolve;src.start()})
    },clip.toString('base64'))
    await p.waitForTimeout(200)
    await key.up('v')
    assert(await p.evaluate(()=>!dest.stream.getTracks()[0].enabled))
    const rows=await p.evaluate(n=>voiceLogs.slice(n),count)
    assert.equal(rows.length,2)
    assert.equal(rows[0].id,rows[1].id)
    assert.equal(rows[0].status,'开始识别')
    assert.equal(rows[1].scene,'山洞口令')
    assert.equal(rows[1].provider,'Native')
    assert.equal(rows[1].target,null)
    assert(rows[1].durationMs>=0)
    return step(0)
  }
  await p.goto(new URL('../哈儿的移动城堡.html',import.meta.url).href)
  for(const [lang,left,right,jump,down,wrong] of [['zh','左','右','跳','下滑','Left'],['en','Left','Right','Jump','Down','左']]){
    await p.evaluate(lang=>localStorage['haer.language.v1']=lang,lang)
    await p.reload()
    await key.press('Shift')
    await p.evaluate(()=>document.querySelector('#continue').click())
    await key.press('e')
    await step(0)
    assert((await p.innerText('#cave-hud footer')).includes(down))
    assert.equal((await speak(wrong)).lane,0,wrong)
    assert.equal((await speak('fast')).lane,0)
    assert.equal((await speak(left)).lane,-1,left)
    assert.equal((await speak(right)).lane,0,right)
    assert.equal((await speak(jump)).action,'ArrowUp',jump)
    await step(1300)
    assert.equal((await speak(down)).action,'ArrowDown',down)
    await key.down('v');await key.press('ArrowLeft');await key.up('v')
    assert.equal((await step(10)).lane,-1)
    await key.press('ArrowRight')
    let r=await step(0)
    for(const o of r.obstacles.slice(0,6)){
      r=await step((o.at-.5-r.elapsed)*1000)
      if(r.lane===o.lane)await key.press(r.lane===1?'ArrowLeft':'ArrowRight')
    }
    await step((34.3-r.elapsed)*1000)
    if(r.lane!==0)await key.press(r.lane===1?'ArrowLeft':'ArrowRight')
    assert.equal((await speak(left)).lane,-1)
    if(lang==='zh')assert.equal(await speak(left),null)
    else{
      await step(1900)
      assert.equal((await speak(left)).lane,-1,'late command must miss the gate')
      await key.down('v');await p.waitForTimeout(350)
      await p.evaluate(()=>dest.stream.getAudioTracks()[0].dispatchEvent(new Event('ended')))
      await step(0)
      assert.match(await p.innerText('#cave-status'),/arrow keys/i)
      await key.up('v')
      await key.down('v');await p.waitForTimeout(350)
      assert.equal(await step(144000),null)
      assert(await p.evaluate(()=>!dest.stream.getTracks()[0].enabled))
      await key.up('v')
    }
    console.log(lang,'offline actions, language restrictions and branch OK')
  }
  await p.reload()
  await p.evaluate(()=>{window.deny=true;document.querySelector('#continue').click()})
  await key.press('e');await key.down('v');await p.waitForTimeout(150)
  await step(0)
  assert.match(await p.innerText('#cave-status'),/arrow keys/i)
  await key.up('v');await key.press('ArrowRight')
  assert.equal((await step(10)).lane,1)
  assert.deepEqual(errors,[])
}finally{await browser.close();rmSync(dir,{recursive:true})}
