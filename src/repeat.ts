import {names,icons} from './fruit'
import {language,t,type Copy} from './language'
import {classify} from './features'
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
  const reward=settings.querySelector<HTMLInputElement>('#reward-enabled')!
  const rate=settings.querySelector<HTMLInputElement>('#reward-percent')!
  const amount=settings.querySelector('#reward-rate output')!
  const rewardKey='haer.repeat.reward'
  try{
    reward.checked=localStorage.getItem(rewardKey)!=='off'
    const saved=Number(localStorage.getItem(rewardKey+'.percent'))
    if(saved>=5&&saved<=100&&saved%5===0)rate.value=String(saved)
  }catch{/* session only */}
  function updateReward(){
    rate.disabled=!reward.checked
    amount.textContent=rate.value+'%'
  }
  updateReward()
  reward.onchange=rate.oninput=()=>{
    updateReward()
    try{
      localStorage.setItem(rewardKey,reward.checked?'on':'off')
      localStorage.setItem(rewardKey+'.percent',rate.value)
    }catch{/* session only */}
  }
  const enabled=host.querySelector<HTMLInputElement>('#repeat-enabled')!
  try{enabled.checked=localStorage.getItem(preference)!=='off'}catch{/* session only */}
  enabled.onchange=()=>{
    if(!enabled.checked)release()
    try{localStorage.setItem(preference,enabled.checked?'on':'off')}catch{/* session only */}
  }
  const box=document.createElement('dialog')
  box.id='repeat'
  box.setAttribute('aria-labelledby','word')
  box.innerHTML=`<div class="burst" aria-hidden="true"></div><div class="fruit" aria-hidden="true"></div>
    <h1 id="word"></h1><p role="status"></p>
    <div id="level" role="meter" aria-valuemin="0" aria-valuemax="100"><div></div></div>
    <div class="listen-options">
      <button id="demo" hidden></button>
      <button id="replay" hidden></button>
    </div>
    <footer><button class="paper" id="answer"></button><button id="skip"></button></footer>`
  host.append(box)
  const status=box.querySelector('p')!
  const answer=box.querySelector<HTMLButtonElement>('#answer')!
  const demo=box.querySelector<HTMLButtonElement>('#demo')!
  demo.onclick=()=>{
    stopPlayback()
    sound.voice.say(names[kind])
  }
  const replay=box.querySelector<HTMLButtonElement>('#replay')!
  const meter=box.querySelector<HTMLElement>('#level')!
  const fill=meter.firstElementChild as HTMLElement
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
  let recording:Float32Array|undefined
  let playback:AudioBufferSourceNode|undefined
  let permission:PermissionStatus|undefined
  let demonstrate=false
  let volume=0
  function stopPlayback(){
    if(playback){
      playback.onended=null
      playback.stop()
      playback.disconnect()
      playback=undefined
    }
    replay.textContent=t('听听我的录音')
    replay.setAttribute('aria-pressed','false')
  }
  function clearRecording(){
    stopPlayback()
    recording?.fill(0)
    recording=undefined
    replay.hidden=true
  }
  replay.onclick=()=>{
    if(playback)return stopPlayback()
    if(!recording||!sound.ctx)return
    sound.voice.cancel()
    try{
      const ctx=sound.ctx
      const buffer=ctx.createBuffer(1,recording.length,16000)
      buffer.getChannelData(0).set(recording)
      const source=ctx.createBufferSource()
      source.buffer=buffer
      source.connect(ctx.destination)
      source.onended=()=>{if(playback===source)stopPlayback()}
      source.start()
      playback=source
      replay.textContent=t('停止回放')
      replay.setAttribute('aria-pressed','true')
    }catch{status.textContent=t('暂时无法回放')}
  }
  function level(value:number){
    volume=value
    fill.style.transform='scaleX('+value+')'
    meter.setAttribute('aria-valuenow',String(Math.round(value*100)))
  }
  // Stop capturing on every submission, but retain the disabled device track.
  function stop(){
    level(0)
    stream?.getAudioTracks().forEach(track=>track.enabled=false)
    if(node){node.port.onmessage=null;node.disconnect();node=undefined}
    context?.close().catch(()=>{})
    context=undefined
    samples.fill(0);used=0
  }
  function finish(){
    attempt++
    clearTimeout(timer)
    stop()
    clearRecording()
    if(box.open){
      sound.voice.cancel()
      box.close()
      sound.quiet(false)
    }
  }
  function release(){
    finish()
    if(permission)permission.onchange=null
    permission=undefined
    stream?.getTracks().forEach(track=>{track.onended=null;track.stop()})
    stream=undefined
  }
  async function watchPermission(input:MediaStream){
    const state=await navigator.permissions?.query({name:'microphone' as PermissionName}).catch(()=>undefined)
    if(!state||input!==stream)return
    permission=state
    state.onchange=()=>{
      if(state.state==='denied'&&input===stream){denied=true;release()}
    }
  }
  function show(state:string,text:Copy){
    box.dataset.state=state
    status.textContent=t(text)
    meter.hidden=state!=='listen'&&state!=='prompt'&&state!=='ready'
    meter.setAttribute('aria-label',t('输入音量'))
    demo.hidden=state!=='retry'
    demo.textContent=t('听听正确读音')
    replay.hidden=!recording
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
    clearRecording()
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
      node.onprocessorerror=()=>{if(token===attempt)failed()}
      let energy=0,count=0,heard=false
      node.port.onmessage=({data}:{data:Float32Array})=>{
        if(token!==attempt)return
        for(const x of data)energy+=x*x
        count+=data.length
        if(count>=640){
          const rms=Math.sqrt(energy/count)
          level(Math.max(volume*.65,Math.min(1,Math.sqrt(rms*6))))
          if(!heard&&rms>.003){
            heard=true
            status.textContent=t('听到声音啦，读完请确认')
          }
          energy=count=0
        }
        if(used===samples.length){
          samples.copyWithin(0,16000)
          used-=16000
        }
        samples.set(data,used)
        used+=data.length
      }
      stream.getAudioTracks().forEach(track=>track.enabled=true)
      ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination)
      show('listen','正在听，请读出名称')
    }catch(error){console.error(String(error));if(token===attempt)failed()}
  }
  async function begin(retry=false){
    const token=++attempt
    sound.voice.cancel()
    stop()
    clearRecording()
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
      if(!stream?.active){
        if(!navigator.mediaDevices?.getUserMedia)throw new DOMException('','NotFoundError')
        const input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
        if(token!==attempt){input.getTracks().forEach(track=>track.stop());return}
        missing=false
        stream=input
        for(const track of input.getAudioTracks()){
          track.enabled=false
          track.onended=()=>{if(stream===input)release()}
        }
        void watchPermission(input)
      }
      const line=retry&&demonstrate?names[kind]:prompt
      demonstrate=false
      show('prompt',line)
      sound.voice.say(line)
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
    if(box.open&&box.dataset.state==='prompt'&&(key===prompt||key===names[kind])){
      if(!played)return failed()
      void listen()
      return
    }
    if(box.open)return
    const index=names.findIndex(name=>name===key)
    if(index<0||!played||!enabled.checked)return
    if(settings.open)settings.addEventListener('close',()=>start(index),{once:true})
    else start(index)
  }
  answer.onclick=()=>{
    if(box.dataset.state==='retry')return void begin(true)
    if(box.dataset.state!=='listen')return
    const audio=samples.slice(0,used)
    stop()
    try{
      // The legacy templates contain four distractor words after the fruit.
      const words=templates[language]
      const index=kind<4?kind:kind+(words.length-names.length)
      // 飞鱼 and 鲱鱼 are both pronounced fēi yú. Do not count the homophone against the target.
      const equivalent=language==="zh" ? names[kind]==="飞鱼" ? names.indexOf("鲱鱼") : names[kind]==="鲱鱼" ? names.indexOf("飞鱼") : -1 : -1
      const result=classify(audio,equivalent<0?words:words.map((w,i)=>i===equivalent+4?[]:w),index)
      if(result==='correct'){
        if(reward.checked)g.rewardRepeat(rate.valueAsNumber)
        show('win','读对啦！')
        sound.voice.say('读对啦！')
        timer=window.setTimeout(finish,2000)
      }else{
        const message={
          silent:'没听到声音哦，请再读一次',
          quiet:'声音有点小，靠近麦克风试试',
          unclear:'听到声音啦，再慢慢读一次吧',
          other:'再听一遍，跟我一起读吧'
        } as const
        demonstrate=result==='other'
        if(result!=='silent')recording=audio
        const feedback=message[result]
        show('retry',feedback)
        sound.voice.say(feedback)
      }
    }catch{failed()}finally{if(recording!==audio)audio.fill(0)}
  }
  skip.onclick=finish
  box.oncancel=e=>{e.preventDefault();finish()}
  window.addEventListener('pagehide',release)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&box.open)finish()})
}
