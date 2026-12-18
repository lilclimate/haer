import {names,icons} from './fruit'
import {language,t,type Copy} from './language'
import {features,scores} from './features'
import templates from './templates.json'
import type {Journey} from './game'
import type {Sound} from './sound'

const preference='haer.repeat.v1'
const prompt='跟我读一读吧'
const processor=`
class Capture extends AudioWorkletProcessor {
  process(inputs) {
    const mono=inputs[0][0]
    if(mono)this.port.postMessage(mono)
    return true
  }
}
registerProcessor('capture',Capture)`

export function setupRepeat(host:HTMLElement,g:Journey,sound:Sound,settings:HTMLDialogElement){
  const enabled=host.querySelector<HTMLInputElement>('#repeat-enabled')!
  try{enabled.checked=localStorage.getItem(preference)!=='off'}catch{/* session only */}
  enabled.onchange=()=>{
    try{localStorage.setItem(preference,enabled.checked?'on':'off')}catch{/* session only */}
  }
  const box=document.createElement('dialog')
  box.id='repeat'
  box.setAttribute('aria-labelledby','word')
  box.innerHTML=`<div class="burst" aria-hidden="true"></div><div class="fruit" aria-hidden="true"></div>
    <h1 id="word"></h1><p role="status"></p>
    <footer><button class="paper" id="answer"></button><button id="skip"></button></footer>`
  host.append(box)
  const status=box.querySelector('p')!
  const answer=box.querySelector('button')!
  const skip=box.querySelector<HTMLButtonElement>('#skip')!
  const burst=box.querySelector<HTMLElement>('.burst')!
  for(let i=0;i<24;i++){
    const star=document.createElement('i')
    star.textContent=i%3?'★':'✦'
    star.style.setProperty('--angle',i*15+'deg')
    burst.append(star)
  }
  let kind=0,attempt=0,denied=false,missing=false
  let stream:MediaStream|undefined,context:AudioContext|undefined,node:AudioWorkletNode|undefined
  let timer=0
  // Fixed memory even if the child leaves the dialog open.
  const samples=new Float32Array(16000*8)
  let used=0
  function stop(){
    if(node){node.port.onmessage=null;node.disconnect();node=undefined}
    stream?.getTracks().forEach(track=>track.stop())
    stream=undefined
    context?.close().catch(()=>{})
    context=undefined
    samples.fill(0);used=0
  }
  function finish(){
    attempt++
    clearTimeout(timer)
    stop()
    box.close()
    sound.quiet(false)
  }
  function show(state:string,text:Copy){
    box.dataset.state=state
    status.textContent=t(text)
    // A second click on Confirm must not activate the newly displayed Retry.
    answer.disabled=state==='retry'
    if(answer.disabled)timer=window.setTimeout(()=>{answer.disabled=false;answer.focus()},450)
    answer.hidden=state!=='listen'&&state!=='retry'
    answer.textContent=t(state==='retry'?'重试':'确认')
    skip.hidden=state==='win'
    skip.textContent=t('跳过')
    if(!box.open)box.showModal()
    if(!answer.hidden)answer.focus()
  }
  function failed(){
    stop()
    show('fault','暂时无法识别')
    sound.voice.say('暂时无法识别')
  }
  async function listen(){
    const token=attempt
    try{
      if(!stream)throw Error('Missing input')
      const ctx=context=new AudioContext({sampleRate:16000})
      await ctx.audioWorklet.addModule('data:text/javascript,'+encodeURIComponent(processor))
      if(token!==attempt)return
      await ctx.resume()
      if(token!==attempt)return
      node=new AudioWorkletNode(ctx,'capture',{channelCount:1,channelCountMode:'explicit'})
      node.port.onmessage=({data}:{data:Float32Array})=>{
        if(token!==attempt)return
        if(used===samples.length){
          samples.copyWithin(0,16000)
          used-=16000
        }
        samples.set(data,used)
        used+=data.length
      }
      ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination)
      show('listen','正在听，请读出水果名')
    }catch(error){console.error(String(error));if(token===attempt)failed()}
  }
  async function begin(){
    const token=++attempt
    stop()
    g.resetKeys()
    sound.quiet(true)
    show('ready','准备中')
    try{
      if(denied||missing){
        const permission=await navigator.permissions?.query({name:'microphone' as PermissionName}).catch(()=>undefined)
        if(token!==attempt)return
        if(denied&&permission?.state!=='granted')return finish()
        denied=false
      }
      if(!navigator.mediaDevices?.getUserMedia)throw new DOMException('','NotFoundError')
      const input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
      if(token!==attempt){input.getTracks().forEach(track=>track.stop());return}
      missing=false
      stream=input
      for(const track of input.getAudioTracks()){
        track.enabled=false
        track.onended=()=>{if(stream===input)failed()}
      }
      show('prompt',prompt)
      sound.voice.say(prompt)
    }catch(error){
      if(token!==attempt)return
      const name=(error as DOMException).name
      if(name==='NotAllowedError'||name==='SecurityError'){denied=true;finish()}
      else if(name==='NotFoundError'){
        finish()
        if(!missing)g.notify('没有找到麦克风')
        missing=true
      }else failed()
    }
  }
  function start(kindIndex:number){
    if(!enabled.checked||sound.muted||document.hidden||box.open||g.picking)return
    kind=kindIndex
    box.querySelector('h1')!.textContent=t(names[kind])
    box.querySelector<HTMLElement>('.fruit')!.textContent=icons[kind]
    void begin()
  }
  sound.voice.ended=(key,played)=>{
    if(key===prompt&&box.open&&box.dataset.state==='prompt'){
      if(!played)return failed()
      stream?.getAudioTracks().forEach(track=>track.enabled=true)
      void listen()
      return
    }
    const index=names.findIndex(name=>name===key)
    if(index<0||!played||!enabled.checked)return
    if(settings.open)settings.addEventListener('close',()=>start(index),{once:true})
    else start(index)
  }
  answer.onclick=()=>{
    if(box.dataset.state==='retry')return void begin()
    if(box.dataset.state!=='listen')return
    const audio=samples.slice(0,used)
    stop()
    try{
      const input=features(audio)
      const distances=input.length?scores(input,templates[language]):[]
      // Competing fruits and unrelated words must lose by a clear margin.
      const match=distances[kind]<.35&&distances.every((d,i)=>i===kind||d>distances[kind]+.025)
      if(match){
        show('win','读对啦！')
        sound.voice.say('读对啦！')
        timer=window.setTimeout(finish,2000)
      }else{
        const message=input.length?'再试一次吧':'我没听清，再试一次吧'
        show('retry',message)
        sound.voice.say(message)
      }
    }catch{failed()}finally{audio.fill(0)}
  }
  skip.onclick=finish
  box.oncancel=e=>{e.preventDefault();finish()}
  window.addEventListener('pagehide',finish)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&box.open)finish()})
}
