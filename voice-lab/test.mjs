import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'

execFileSync('say',['-v','Samantha','-o','output/lab.aiff','Apple'])
execFileSync('ffmpeg',['-loglevel','error','-y','-i','output/lab.aiff','-ar','44100','-af','adelay=300,apad=pad_dur=5','output/lab.wav'])
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',
  '--use-file-for-fake-audio-capture='+resolve('output/lab.wav')]})
try {
  const p=await browser.newPage()
  const requests=[],errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(r.method()==='POST') requests.push(r.postDataBuffer())})
  await p.goto('http://127.0.0.1:8765/')
  const take=async()=>{
    await p.click('#record')
    await p.waitForSelector('#record.active',{timeout:5000})
    await p.waitForTimeout(1650)
    await p.click('#record')
    await p.waitForSelector('#play:enabled',{timeout:75000})
    console.log(await p.locator('output,b,#status').allTextContents())
  }
  await take()
  assert.equal(requests.length,2)
  assert(requests[0].equals(requests[1]))
  assert.equal(await p.locator('b').filter({hasText:/[0-9] ms/}).count(),3)
  await p.screenshot({path:'output/voice-lab.png',fullPage:true})
  await p.click('#play')
  await p.waitForSelector('#word:enabled',{timeout:3000})
  await p.selectOption('#word','zh-3')
  assert(await p.isDisabled('#play'))
  await take()
  assert.equal(requests.length,3)
  assert.equal(await p.locator('output').last().textContent(),'仅支持英文')
  assert.deepEqual(errors,[])
} finally {await browser.close()}
