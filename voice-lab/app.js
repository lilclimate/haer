import {classify} from '../src/features'
import templates from '../src/templates.json'
import wildlife from '../src/wildlife.json'
import lessons from '../src/lessons.json'

const $ = selector => document.querySelector(selector)
const word = $('#word'), record = $('#record'), play = $('#play'), status = $('#status')
const canvas = $('canvas'), pen = canvas.getContext('2d')
const names = Object.entries({西瓜:'Watermelon',草莓:'Strawberry',葡萄:'Grapes',苹果:'Apple',...wildlife})
const classroom = Object.keys(lessons.templates)
for (const [lang,label,items] of [
  ['en','英文采集',names.map(([cn,en])=>en+' · '+cn)],
  ['lesson','课堂英文跟读',classroom],
  ['zh','中文采集',names.map(([cn])=>cn)]
]) {
  const group = document.createElement('optgroup')
  group.label = label
  items.forEach((item,i)=>group.append(new Option(item,lang+'-'+i)))
  word.append(group)
}
word.value = 'en-3'

// Mirror the two template pools in src/repeat.ts, including negative translations.
function baseline(samples,lang,index) {
  if (lang==='lesson') return classify(samples,Object.values(lessons.templates),index)
  const pool = templates[lang].slice()
  const offset = pool.length-names.length
  const target = index<4 ? index : index+offset
  const other = {'飞鱼':'鲱鱼','鲱鱼':'飞鱼'}[names[index][0]]
  if (lang==='zh' && other) pool[names.findIndex(([name])=>name===other)+offset]=[]
  pool.push(templates[lang==='zh'?'en':'zh'][target])
  return classify(samples,pool,target)
}

const cards = [
  ['现有方案','游戏模板 · 跟读判定'],
  ['SenseVoiceSmall','INT8 · 中英文转写'],
  ['儿童版 Whisper','儿童英语微调 · 英文转写']
].map(([title,note])=>{
  const card = document.createElement('article')
  card.innerHTML = '<h2>'+title+'</h2><small>'+note+'</small><output></output><footer>识别耗时<b></b></footer>'
  $('#results').append(card)
  return (text,ms)=>{
    card.querySelector('output').textContent = text
    card.querySelector('b').textContent = ms==null?'—':ms.toFixed(1)+' ms'
  }
})
function wave(samples) {
  pen.clearRect(0,0,1200,80)
  pen.fillStyle='#86e4c3'
  const step=Math.max(1,Math.ceil(samples.length/200))
  for(let i=0;i<200;i++){
    let height=1
    for(let j=i*step;j<Math.min(samples.length,(i+1)*step);j++)
      height=Math.max(height,Math.min(39,Math.abs(samples[j])*180))
    pen.fillRect(i*6,40-height,3,2*height)
  }
}
let audio, mic, capture, context, timer, stop, player
function reset(){
  audio=null
  play.disabled=true
  wave([])
  cards.forEach(show=>show('等待录音'))
  if(word.value.startsWith('zh-')) cards[2]('仅支持英文')
  status.textContent='准备就绪 · 最长录制 10 秒'
}
word.onchange=reset
reset()

async function compare(samples){
  const [lang,id]=word.value.split('-')
  let failures=0
  for(const [i,path] of ['','/sense','/kid'].entries()){
    if(i===2 && lang==='zh') break
    cards[i]('识别中…')
    try {
      if(!path){
        const start=performance.now()
        const decision=baseline(samples,lang,Number(id))
        cards[i](({correct:'读对了',other:'其他词',unclear:'没听清',quiet:'声音太小',silent:'没有声音'})[decision]||decision,performance.now()-start)
      } else {
        const response=await fetch(path,{method:'POST',body:samples,headers:{'Content-Type':'application/octet-stream'},signal:AbortSignal.timeout(60000)})
        if(!response.ok) throw Error('推理失败')
        const result=await response.json()
        cards[i](result.text||'无转写',result.ms)
      }
    } catch {
      cards[i]('识别失败')
      failures++
    }
  }
  status.textContent='录音 '+(samples.length/16000).toFixed(2)+' 秒 · '+(failures?'部分失败，请检查本地服务':'对比完成')
}
function release(){
  clearTimeout(timer)
  mic?.getTracks().forEach(t=>t.stop())
  if(capture) capture.port.onmessage=null
  capture?.disconnect()
  mic=capture=null
  stop=null
}
window.addEventListener('pagehide',()=>{release();player?.stop();context?.close()})
record.onclick=async()=>{
  if(stop) return stop()
  reset()
  word.disabled=record.disabled=true
  status.textContent='正在连接麦克风…'
  try{
    if(!context || context.state==='closed'){
      context=new AudioContext({sampleRate:16000})
      await context.audioWorklet.addModule('/capture.js')
    }
    await context.resume()
    mic=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1}})
    const source=context.createMediaStreamSource(mic)
    capture=new AudioWorkletNode(context,'capture')
    const buffer=new Float32Array(160000)
    let n=0
    stop=async()=>{
      release()
      record.disabled=true
      record.className=''
      record.textContent='●　重新录音'
      if(n<1600) status.textContent='录音太短，请再试一次'
      else {
        audio=buffer.slice(0,n)
        wave(audio)
        status.textContent='正在对比同一段录音…'
        await compare(audio)
        play.disabled=false
      }
      word.disabled=record.disabled=false
    }
    capture.port.onmessage=({data})=>{
      const block=data.subarray(0,buffer.length-n)
      buffer.set(block,n)
      n+=block.length
      if(n===buffer.length) return stop()
      if(n%1024===0){
        wave(buffer.subarray(Math.max(0,n-8000),n))
        status.textContent='正在听 · '+(n/16000).toFixed(1)+' / 10 秒'
      }
    }
    source.connect(capture).connect(context.destination)
    timer=setTimeout(()=>stop?.(),10500)
    record.className='active'
    record.textContent='■　停止并对比'
    record.disabled=false
  }catch(e){
    release()
    context?.close()
    context=null
    status.textContent=e.name==='NotAllowedError'?'请允许麦克风权限后重试':'无法录音，请检查麦克风并使用新版 Chrome · '+e.name
    word.disabled=record.disabled=false
  }
}
play.onclick=()=>{
  if(player) return player.stop()
  player=context.createBufferSource()
  player.buffer=context.createBuffer(1,audio.length,16000)
  player.buffer.copyToChannel(audio,0)
  record.disabled=word.disabled=true
  play.textContent='停止回听'
  player.onended=()=>{
    player=null
    record.disabled=word.disabled=false
    play.textContent='▷　回听'
  }
  player.connect(context.destination)
  player.start()
}
