import {build} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Exercise the real dialog at the voice completion boundary. Feed shipped clips
// directly into the capture port instead of using a physical microphone.
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {setupRepeat} from './src/repeat'
  import {chooseLanguage,english} from './src/language'
  import {names} from './src/fruit'
  import {words} from './src/classroom'
  let rewards=0,port,lastLine
  const game={resetKeys(){},rewardRepeat(){rewards++}}
  const voice={cancel(){},english(){},say(line){lastLine=line}}
  const ctx=new AudioContext({sampleRate:16000})
  window.AudioContext=class {
    audioWorklet={addModule:async()=>{}}
    async resume(){}
    async close(){}
    createMediaStreamSource(){return {connect:node=>node}}
  }
  window.AudioWorkletNode=class {
    constructor(){this.port=port={}}
    connect(){}
    disconnect(){}
  }
  Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({active:true,getAudioTracks:()=>[]})}})
  setupRepeat(document.body,game,{voice,ctx,quiet(){}},document.querySelector('dialog'))
  window.inspectWords=async clips=>{
    const button=document.querySelector('#answer'), box=document.querySelector('#repeat')
    const submit=async data=>{
      for(let i=0;i<10&&box.dataset.state==='ready';i++)await Promise.resolve()
      voice.ended(lastLine,true)
      const buffer=await ctx.decodeAudioData(Uint8Array.from(atob(data),x=>x.charCodeAt(0)).buffer)
      if(box.dataset.state!=='listen')throw Error(box.dataset.state)
      port.onmessage({data:buffer.getChannelData(0)})
      button.click();button.click()
    }
    const rows=[]
    const guide=document.querySelector('#word-guide')
    for(const lang of ['zh','en']){
      chooseLanguage(lang)
      for(const name of names){
        voice.ended(name,true)
        const box=document.querySelector('#repeat')
        if(!box.open||box.scrollWidth>box.clientWidth||box.scrollHeight>box.clientHeight)throw Error(name)
        rows.push([lang,name,english[name],document.querySelector('#word').innerText,
          guide.getClientRects().length?guide.innerText:''])
        const before=rewards
        await submit(clips[name==='苹果'?'西瓜':'苹果'][lang])
        if(box.dataset.state!=='retry'||rewards!==before)throw Error('wrong answer '+lang+name)
        document.querySelector('#demo').click()
        if(lastLine!==name)throw Error('demo '+name)
        document.querySelector('#replay').click()
        if(document.querySelector('#replay').getAttribute('aria-pressed')!=='true')throw Error('replay '+name)
        // Skip the retry debounce, which is exercised in repeat.mjs.
        button.disabled=false
        button.click()
        await submit(clips[name][lang])
        if(box.dataset.state!=='win'||rewards!==before+1)throw Error('correct answer '+lang+name)
        document.querySelector('#skip').click()
      }
    }
    for(const review of [false,true]){
      game.practice({en:words.keys().next().value,review})
      if(guide.getClientRects().length)throw Error('Collection guide leaked into classroom')
      document.querySelector('#skip').click()
    }
    return rows
  }
`},write:false,bundle:true})
const browser=await chromium.launch()
try{
  const page=await browser.newPage({offline:true,viewport:{width:960,height:720}})
  await page.setContent(`<style>${readFileSync('src/style.css','utf8')}</style>
    <dialog><input type="checkbox" checked id="reward-enabled"><input id="reward-percent"><div id="reward-rate"><output></output></div></dialog>
    <input id="repeat-enabled" checked><div id="harvest"></div>`)
  await page.evaluate(outputFiles[0].text)
  const rows=await page.evaluate(clips=>inspectWords(clips),JSON.parse(readFileSync('src/voices.json')))
  assert.equal(rows.length,128)
  const guides=new Set()
  for(const [lang,name,en,title,guide] of rows){
    assert.equal(title,lang==='en'?en:name)
    if(lang==='zh')assert.equal(guide,'')
    else {
      assert.match(guide,new RegExp('^/[^/]+/ '+name+'$'))
      guides.add(guide.split('/')[1])
    }
  }
  assert.equal(guides.size,64)
  console.log('64 English guides, 64 Chinese controls, 128 retry/replay/reward checks, hunt and review isolation passed')
}finally{await browser.close()}
