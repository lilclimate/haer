import {caveCommand,caveTextCommand} from './caveVoice'
import {collectionIpa} from './collectionIpa'
import {commands,latest,pass,subjects,sentence,label,words,type Word} from './classroom'
import data from './lessons.json'
import {imageTag,hurdleStage} from './schoolView'
import {startRecognition} from './recognitionLog'
import {names,icons,isBird,isFruit} from './fruit'
import {language,t,type Copy} from './language'
import {classify} from './features'
import {SenseVoice} from './sense'
import {nativeRepeat,senseRepeat,senseCommand} from './recognition'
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
    <h1 id="word"></h1><div id="word-guide" hidden><span lang="en-US"></span> <strong lang="zh-CN"></strong></div><p role="status"></p>
    <strong id="heard-word" aria-live="polite" hidden></strong>
    <button class="paper" id="switch-recognition" hidden></button>
    <div id="level" role="meter" aria-valuemin="0" aria-valuemax="100"><div></div></div>
    <div class="listen-options">
      <button id="demo" hidden></button>
      <button id="replay" hidden></button>
    </div>
    <footer><button class="paper" id="answer"></button><button id="skip"></button></footer>`
  host.append(box)
  const selector=settings.querySelector<HTMLSelectElement>('#recognizer')!
  let engine=new SenseVoice()
  const engineKey='haer.recognizer.v1'
  try{
    const saved=localStorage.getItem(engineKey)
    if(saved==='sense'||saved==='kid')selector.value=saved
  }catch{/* session only */}
  const engineName=()=>selector.value==='kid'?text('儿童版 Whisper','Whisper for Kids'):
    selector.value==='sense'?'SenseVoiceSmall':text('原生识别','Native')
  // Route by the task, never by UI locale or by what the child actually said.
  function route(english:boolean){
    if(selector.value==='native')return 'Native'
    const kid=selector.value==='kid'&&english
    if(engine.kid!==kid){
      engine.stop()
      engine=new SenseVoice(kid)
    }
    return kid?'儿童版 Whisper':'SenseVoiceSmall'
  }
  const heard=box.querySelector<HTMLElement>('#heard-word')!
  const change=box.querySelector<HTMLButtonElement>('#switch-recognition')!
  const commandFault=document.createElement('div')
  commandFault.id='command-fault';commandFault.className='paper';commandFault.hidden=true
  commandFault.innerHTML='<div role="alert"></div><button class="paper"></button><button class="paper"></button>'
  host.append(commandFault)
  const [retryCommand,changeCommand]=Array.from(commandFault.querySelectorAll('button'))
  let pendingCommand=false
  function selectEngine(){
    attempt++
    pendingCommand=false
    engine.stop()
    commandFault.hidden=true
    try{localStorage.setItem(engineKey,selector.value)}catch{/* session only */}
  }
  selector.onchange=selectEngine
  function toggle(){
    selector.value=selector.value==='native'?'sense':'native'
    selectEngine()
  }
  change.onclick=()=>{toggle();void begin(true)}
  const switchLabel=()=>text('切换到 ','Switch to ')+(selector.value!=='native'?text('原生识别','Native'):'SenseVoiceSmall')
  const failure=()=>engineName()+(selector.value==='kid'&&!engine.kid?' (SenseVoiceSmall)':'')+' · '+t('暂时无法识别')
  function repeatDetails(){
    const fault=box.dataset.state==='fault'
    change.hidden=!fault
    if(fault){
      status.textContent=failure()
      change.textContent=switchLabel()
      answer.textContent=t('重试')
    }
    heard.hidden=!heard.dataset.word
    heard.textContent=heard.hidden?'':text('我听到的是 ','I heard ')+heard.dataset.word
  }
  const guide=box.querySelector<HTMLElement>('#word-guide')!
  const status=box.querySelector('p')!
  const answer=box.querySelector<HTMLButtonElement>('#answer')!
  const demo=box.querySelector<HTMLButtonElement>('#demo')!
  demo.onclick=()=>{
    stopPlayback()
    if(practice)sound.voice.english(practice.en)
    else sound.voice.say(names[kind])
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
    delete heard.dataset.word
    heard.hidden=true
    heard.textContent=''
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
    if(held)endCommand(false)
    if(box.dataset.state==='checking'||pendingCommand)engine.stop()
    pendingCommand=false
    commandFault.hidden=true
    stage?.stop();switchLang.hidden=true
    practice=undefined;mode='hunt';done.hidden=true;choices.replaceChildren();box.classList.remove('fence')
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
      if(state.state==='denied'&&input===stream){denied=true;if(held)unavailable();release()}
    }
  }
  function show(state:string,text:Copy){
    statusKey=text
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
    answer.hidden=state!=='listen'&&state!=='retry'&&state!=='fault'
    answer.textContent=t(state==='retry'?'重试':'确认')
    repeatDetails()
    skip.hidden=state==='win'
    skip.textContent=t('跳过')
    if(!box.open)box.showModal()
    if(!answer.hidden)answer.focus()
  }
  function failed(){
    if(held)return unavailable()
    demonstrate=false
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
            statusKey='听到声音啦，读完请确认';status.textContent=t(statusKey)
          }
          energy=count=0
        }
        if(used+data.length>samples.length){
          samples.copyWithin(0,16000)
          used-=16000
        }
        samples.set(data,used)
        used+=data.length
      }
      stream.getAudioTracks().forEach(track=>track.enabled=true)
      ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination)
      if(held)return
      show('listen','正在听，请读出名称')
    }catch(error){if(token===attempt){console.error(String(error));failed()}}
  }
  async function begin(retry=false){
    if(pendingCommand||!commandFault.hidden)cancelPending()
    const token=++attempt
    sound.voice.cancel()
    stop()
    clearRecording()
    if(!held)g.resetKeys()
    sound.quiet(true)
    if(!held)show('ready','准备中')
    if(practice&&mode==='fence'&&missing)return choose()
    try{
      if(denied||missing){
        const permission=await navigator.permissions?.query({name:'microphone' as PermissionName}).catch(()=>undefined)
        if(token!==attempt)return
        if(denied&&permission?.state!=='granted')return unavailable()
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
          track.onended=()=>{if(stream===input){if(held)unavailable();release()}}
        }
        void watchPermission(input)
      }
      if(held||practice&&!retry)return void listen()
      if(practice){
        show('prompt',prompt);sound.voice.english(practice.en);return
      }
      const line=retry&&demonstrate?names[kind]:prompt
      demonstrate=false
      show('prompt',line)
      sound.voice.say(line)
    }catch(error){
      if(token!==attempt)return
      const name=(error as DOMException).name
      if(name==='NotAllowedError'||name==='SecurityError'){denied=true;unavailable()}
      else if(name==='NotFoundError'){
        if(!missing&&!held&&!practice)g.notify('没有找到麦克风')
        missing=true;unavailable()
      }else failed()
    }
  }
  function startFruit(kindIndex:number){
    if(!enabled.checked||sound.muted||document.hidden||box.open||g.picking)return
    if(held)return
    kind=kindIndex
    const name=names[kind]
    heading.textContent=t(name)
    guide.hidden=language!=='en'
    if(!guide.hidden){
      guide.querySelector('span')!.textContent='/'+collectionIpa[name]+'/'
      guide.querySelector('strong')!.textContent=name
    }
    box.querySelector<HTMLElement>('.fruit')!.textContent=icons[kind]
    void begin()
  }
  sound.voice.ended=(key,played)=>{
    if(practice){
      if(box.dataset.state==='win'&&mode==='fence'&&key===sentence(practice))round()
      else if(key===practice.en&&box.dataset.state==='model')void begin()
      else if(key===practice.en&&box.dataset.state==='prompt')void listen()
      return
    }
    if(box.open&&box.dataset.state==='prompt'&&(key===prompt||key===names[kind])){
      if(!played)return failed()
      void listen()
      return
    }
    if(box.open)return
    const index=names.findIndex(name=>name===key)
    if(index<0||!played||!enabled.checked)return
    if(settings.open)settings.addEventListener('close',()=>startFruit(index),{once:true})
    else startFruit(index)
  }
  answer.onclick=async()=>{
    if(box.dataset.state==='retry'||box.dataset.state==='fault')return void begin(true)
    if(box.dataset.state!=='listen')return
    const audio=samples.slice(0,used)
    stop()
    const token=++attempt
    const scene=practice?{hunt:'课堂寻宝',review:'复习气球',fence:'动物跳栏'}[mode]:
      isFruit(kind)?'水果跟读':isBird(kind)?'捕鸟跟读':'捕鱼跟读'
    const target=practice?.en??t(names[kind])
    const provider=route(!!practice||language==='en')
    const log=startRecognition(provider,scene,target)
    try{
      if(provider!=='Native')show('checking','准备中')
      const verdict=provider!=='Native'?await senseRepeat(engine,audio,target,log,practice?.zh??names[kind])
        :nativeRepeat(audio,kind,language,practice?.en,log)
      if(token!==attempt)return log.cancel()
      const {result}=verdict
      log.finish(result==='correct')
      if(verdict.heard)heard.dataset.word=verdict.heard
      if(result==='correct'){
        if(practice){
          if(pass(g.school,practice.en,mode,reward.checked))g.rewardRepeat(rate.valueAsNumber)
          g.save()
          if(mode==='fence')return jump()
        }else if(reward.checked)g.rewardRepeat(rate.valueAsNumber)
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
        const feedback=verdict.heard?message.other:message[result]
        show('retry',feedback)
        sound.voice.say(feedback)
      }
    }catch(error){
      if(token!==attempt)return log.cancel()
      log.fail(error)
      failed()
    }finally{if(recording!==audio)audio.fill(0)}
  }
  skip.onclick=()=>{if(practice&&mode==='fence')round();else finish()}
  box.oncancel=e=>{e.preventDefault();finish()}
  window.addEventListener('pagehide',()=>{release();engine.stop()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(box.open||held))finish()})
  let stage:ReturnType<typeof hurdleStage>|undefined,statusKey:Copy='准备中'
  const switchLang=document.createElement('button')
  switchLang.id='class-language';switchLang.hidden=true
  box.append(switchLang)
  switchLang.onclick=()=>{
    if(!practice)return
    host.querySelector<HTMLButtonElement>(language==='zh'?'#lang-en':'#lang-zh')!.click()
    const state=box.dataset.state
    if(state!=='win'||mode!=='fence')heading.textContent=label(practice)
    status.textContent=state==='model'?'':state==='choose'?text('听一听，选一选','Listen and choose'):t(statusKey)
    demo.textContent=t('听听正确读音')
    replay.textContent=t(playback?'停止回放':'听听我的录音')
    skip.textContent=t('跳过')
    answer.textContent=t(state==='retry'?'重试':'确认')
    repeatDetails()
    switchLang.textContent=text('English','中文')
  }
  const say=document.createElement('button'),start=document.createElement('button')
  say.id='say';start.id='start-fence'
  say.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="1" width="8" height="14" rx="4" fill="currentColor"/><path d="M4 10a8 8 0 0 0 16 0M12 18v4M8 22h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span></span><kbd>V</kbd><meter min="0" max="1"></meter>'
  const caption=say.querySelector('span')!,volumeMeter=say.querySelector('meter')!
  const result=document.createElement('output')
  result.id='command-result';result.className='paper';result.hidden=true
  let resultUntil=0
  function feedback(message:string){
    result.textContent=message;result.hidden=false;resultUntil=performance.now()+2000
  }
  say.className=start.className='paper'
  host.querySelector('#harvest')!.append(say,start,result)
  const notice=document.createElement('div')
  notice.id='school-note';notice.className='paper';notice.hidden=true;host.append(notice)
  const choices=document.createElement('div'),done=document.createElement('button')
  choices.id='choices';done.id='done';done.hidden=true
  box.append(choices,done)
  done.onclick=finish
  const icon=box.querySelector<HTMLElement>('.fruit')!
  const heading=box.querySelector('h1')!
  const bank:Record<string,number[][][]>=data.templates
  const text=(zh:string,en:string)=>language==='zh'?zh:en
  let practice:Word|undefined,mode:'hunt'|'review'|'fence'='hunt'
  let held=false,pressed=0,sign=false,lastPins='',noteUntil=0,preview:Word|undefined
  function note(message:string){
    notice.textContent=message;notice.hidden=false;noteUntil=performance.now()+2300
  }
  function renderWord(w:Word){
    guide.hidden=true
    practice=w
    heading.textContent=label(w)
    switchLang.hidden=false;switchLang.textContent=text('English','中文')
    if(mode==='fence'){
      stage??=hurdleStage()
      icon.replaceChildren(stage.play(w))
    }else icon.innerHTML=imageTag(w)
    choices.replaceChildren()
    done.hidden=mode!=='fence'
    box.classList.toggle('fence',!done.hidden)
  }
  function round(){
    if(box.dataset.state==='checking')engine.stop()
    attempt++;stop();clearRecording();clearTimeout(timer)
    const pool=subjects.filter(w=>w!==practice)
    renderWord(pool[Math.floor(Math.random()*pool.length)]??subjects[0])
    show('model','准备中')
    status.textContent=''
    if(sound.muted)choose()
    else sound.voice.english(practice!.en)
  }
  function choose(){
    stop()
    show('choose','准备中')
    status.textContent=text('听一听，选一选','Listen and choose')
    const pool=subjects.filter(w=>w!==practice).sort(()=>Math.random()-.5).slice(0,2)
    for(const w of [...pool,practice!].sort(()=>Math.random()-.5)){
      const b=document.createElement('button')
      b.innerHTML=imageTag(w);b.setAttribute('aria-label',w.en)
      b.onclick=()=>{
        if(w===practice)jump()
        else{
          b.animate([{transform:'rotate(-9deg)'},{transform:'rotate(9deg)'},{transform:'none'}],260)
          sound.voice.english(practice!.en)
        }
      }
      choices.append(b)
    }
  }
  function jump(){
    choices.replaceChildren()
    show('win','读对啦！')
    stage?.play(practice!,true)
    const line=sentence(practice!)
    heading.textContent=line
    if(sound.muted)timer=window.setTimeout(round,2200)
    else sound.voice.english(line)
  }
  start.onclick=()=>{
    if(!atFence()||held)return
    g.resetKeys();sound.quiet(true);mode='fence';round()
  }
  function atFence(){
    return subjects.length>0&&g.canMove&&g.mode==='idle'&&!g.path.length&&g.travel==='walk'&&Math.hypot(g.x-90,g.z+8)<4
  }
  g.practice=p=>{
    if(held)endCommand(false)
    const w=words.get(p.en)!
    if(!enabled.checked||sound.muted){
      preview=w;note('');sound.voice.english(w.en);return
    }
    mode=p.review?'review':'hunt'
    g.resetKeys();sound.quiet(true)
    renderWord(w);show('model','准备中');status.textContent=''
    sound.voice.english(w.en)
  }
  const caveStatus=document.createElement('div')
  caveStatus.id='cave-status'
  caveStatus.setAttribute('role','status')
  const meterCopy=volumeMeter.cloneNode() as HTMLMeterElement
  const message=document.createElement('span')
  caveStatus.append(message,meterCopy)
  caveStatus.hidden=true
  host.append(caveStatus)
  const distractorNames=data.library.filter(w=>w!=='jump'&&w!=='down')
  const distractors=distractorNames.map(w=>bank[w])
  retryCommand.onclick=()=>{
    commandFault.hidden=true
    feedback(text('请重新按住 V 说口令','Hold V to try again'))
  }
  changeCommand.onclick=()=>{toggle();feedback(engineName())}
  function cancelPending(){
    if(pendingCommand){attempt++;pendingCommand=false;engine.stop()}
    commandFault.hidden=true
  }
  g.cancelCommand=()=>{
    cancelPending()
    endCommand(false)
    result.hidden=caveStatus.hidden=true
  }
  function blocked(){return g.paused||g.waiting||(!g.run&&g.busy)||settings.open||box.open||document.hidden}
  function command(){
    if(held||pendingCommand||blocked())return
    commandFault.hidden=true
    if(missing&&!g.run)return feedback(t('没有找到麦克风'))
    sound.unlock();held=true;pressed=performance.now()
    void begin()
  }
  async function endCommand(judge=true){
    if(!held)return
    const audio=samples.slice(0,used)
    held=false;attempt++;stop();sound.quiet(false)
    const token=attempt,run=g.run,lang=language
    if(!judge||blocked()||performance.now()-pressed<300){audio.fill(0);return}
    const provider=route(!run||lang==='en')
    const log=startRecognition(provider,run?'山洞口令':'主地图口令',null)
    try{
      let recognized=''
      if(provider!=='Native'){
        pendingCommand=true
        feedback(t('准备中'))
        recognized=await senseCommand(engine,audio,!!run&&lang==='zh',log)
        if(token!==attempt||blocked()||run!==g.run||lang!==language)return log.cancel()
      }
      if(g.run){
        const key=provider!=='Native'?caveTextCommand(recognized):caveCommand(audio,distractors,log,distractorNames)
        log.finish(!!key)
        if(key){
          result.textContent=''
          result.hidden=true
          g.runAction(key)
        }
        else feedback(t('没听清，再说一次吧'))
        return
      }
      let word=commands.includes(recognized)?recognized:''
      if(provider==='Native')classify(audio,data.library.map(c=>bank[c]),-1,i=>{
        log.text(data.library[i])
        if(commands.includes(data.library[i]))word=data.library[i]
      },log.run)
      log.finish(!!word)
      if(word){
        g.command(word)
        const actions:Record<string,string>={fast:'助推开启',stop:'停下',jump:'跳一下',up:'起飞',down:'降落',open:'展开阳台',close:'收拢阳台'}
        feedback(word[0].toUpperCase()+word.slice(1)+'!'+(g.messageUntil>g.time?'':text(' '+actions[word],'')))
      }else{
        feedback(t('没听清，再说一次吧'))
        sound.voice.say('没听清，再说一次吧')
      }
    }catch(error){
      if(token!==attempt||blocked()||run!==g.run)return log.cancel()
      log.fail(error)
      result.hidden=true
      result.textContent=''
      commandFault.firstElementChild!.textContent=failure()
      retryCommand.textContent=t('重试')
      changeCommand.textContent=switchLabel()
      commandFault.hidden=false
    }finally{
      if(token===attempt)pendingCommand=false
      audio.fill(0)
    }
  }
  say.onpointerdown=e=>{
    if(e.button!==0)return
    say.setPointerCapture(e.pointerId);command()
  }
  say.onpointerup=()=>endCommand()
  say.onlostpointercapture=()=>endCommand(false)
  window.addEventListener('keydown',e=>{if(e.code==='KeyV'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey)command()})
  window.addEventListener('keyup',e=>{if(e.code==='KeyV')endCommand()})
  window.addEventListener('blur',()=>{cancelPending();void endCommand(false)})
  navigator.mediaDevices?.addEventListener?.('devicechange',()=>{missing=false})
  function unavailable(){
    if(held&&g.run){
      endCommand(false)
      feedback(text('麦克风不可用，请用方向键','Microphone unavailable. Use arrow keys.'))
      return
    }
    if(held){endCommand(false);feedback(text(denied?'麦克风未获授权':'没有找到麦克风',denied?'Microphone permission denied':'No microphone'));return}
    if(practice&&mode==='fence')return choose()
    finish()
  }
  return ()=>{
    if(pendingCommand&&blocked())cancelPending()
    if(held&&blocked())void endCommand(false)
    if(!commandFault.hidden&&blocked())commandFault.hidden=true
    const title=held?text('正在听','Listening'):text('口令','Say')
    if(caption.textContent!==title)caption.textContent=title
    if(held)volumeMeter.value=volume
    if(performance.now()>resultUntil||held)result.hidden=true
    caveStatus.hidden=!g.run||(!held&&result.hidden)
    if(!caveStatus.hidden){
      message.textContent=held?title:result.textContent
      meterCopy.hidden=!held
      meterCopy.value=volume
    }
    say.classList.toggle('listening',held)
    say.disabled=blocked()
    say.style.opacity=denied||missing?'.55':''
    start.hidden=!atFence()
    if(!start.hidden&&start.textContent!==text('开始','Start'))start.textContent=text('开始','Start')
    if(done.textContent!==text('结束','Done'))done.textContent=text('结束','Done')
    const near=!g.paused&&!g.busy&&g.travel==='walk'&&!g.waiting&&Math.hypot(g.x-70,g.z+9)<5
    if(near&&!sign&&!box.open&&!held){
      sign=true;note(latest.title+text(' · '+latest.zh,'')+' · '+latest.date)
      sound.voice.english(latest.title)
    }
    if(Math.hypot(g.x-70,g.z+9)>=5)sign=false
    if(performance.now()>noteUntil){notice.hidden=true;preview=undefined}
    else if(preview&&!notice.textContent?.includes(label(preview)))notice.innerHTML=imageTag(preview)+label(preview)
    const pins=g.school.balloons.map(p=>`<g transform="translate(${p.x} ${p.z})"><path d="M0 0V-44" stroke="#763523" stroke-width="9"/><ellipse cy="-57" rx="29" ry="36" fill="#ff5855" stroke="white" stroke-width="7"/></g>`).join('')
    if(lastPins!==pins){host.querySelector('#reviews')!.innerHTML=pins;lastPins=pins}
  }
}
