// No server or fetch is available on file://. Keep decoding and inference
// off the render thread. Each worker owns exactly one recognizer.
function workerMain(){
  const scope=globalThis as any
  let model:Uint8Array, offset=0, recognizer:any
  const decode=(s:string)=>(Uint8Array as any).fromBase64?.(s)??Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const fail=()=>scope.postMessage(null)
  scope.onunhandledrejection=fail
  scope.onmessage=async({data}:MessageEvent)=>{
    try{
      if(typeof data==='number'){
        model=new Uint8Array(data)
      }else if(typeof data==='string'){
        const stream=new Blob([decode(data)]).stream().pipeThrough(new DecompressionStream('gzip'))
        const chunk=new Uint8Array(await new Response(stream).arrayBuffer())
        model.set(chunk,offset)
        offset+=chunk.length
      }else if(data.source){
        if(offset!==model.length)throw Error('Incomplete speech model')
        scope.Module={
          wasmBinary:decode(data.wasm),
          getPreloadedPackage:()=>model.buffer,
          onAbort:fail,
          onRuntimeInitialized(){
            const Offline=scope[Symbol.for('sherpaOnnx.OfflineRecognizer')]
            const config=data.kid
              ?{whisper:{encoder:'./encoder.int8.onnx',decoder:'./decoder.int8.onnx',
                language:'en',task:'transcribe',tailPaddings:1000}}
              :{senseVoice:{model:'./sense-voice.onnx',language:'zh',useInverseTextNormalization:0}}
            recognizer=new Offline({modelConfig:{tokens:'./tokens.txt',debug:0,...config}},scope.Module)
            scope.postMessage(true)
          }
        }
        const url=URL.createObjectURL(new Blob([data.source],{type:'text/javascript'}))
        try{scope.importScripts(url)}finally{URL.revokeObjectURL(url)}
        return
      }else{
        const stream=recognizer.createStream()
        try{
          stream.acceptWaveform(16000,data)
          recognizer.decode(stream)
          scope.postMessage(recognizer.getResult(stream).text)
        }finally{stream.free();data.fill(0)}
        return
      }
      scope.postMessage(true)
    }catch{fail()}
  }
}

export class SenseLoadError extends Error {}

export class SenseVoice{
  constructor(readonly kid=false){}
  private worker?:Worker
  private ready?:Promise<void>
  private pending?:()=>void
  private loading?:()=>void
  stop(){
    this.loading?.()
    this.pending?.()
    this.worker?.terminate()
    this.worker=undefined
    this.ready=undefined
  }
  private load<T>(name:string){
    return new Promise<T>((resolve,reject)=>{
      const script=document.createElement('script') as HTMLScriptElement & {payload?:T}
      const finish=(value?:T)=>{
        clearTimeout(timer)
        this.loading=undefined
        script.remove()
        if(value)resolve(value)
        else reject(Error('Missing '+name))
      }
      this.loading=()=>finish()
      const timer=setTimeout(this.loading,30000)
      script.onload=()=>finish(script.payload)
      script.onerror=this.loading
      script.src='./'+name+'.js'
      document.head.append(script)
    })
  }
  private send(worker:Worker,input:unknown){
    return new Promise<string|true>((resolve,reject)=>{
      if(this.worker!==worker||this.pending)return reject(Error('Inactive recognizer'))
      const finish=(value?:unknown)=>{
        clearTimeout(timer)
        worker.onerror=worker.onmessage=null
        this.pending=undefined
        if(value===true||typeof value==='string')resolve(value)
        else reject(Error('Speech processing failed'))
      }
      this.pending=()=>finish()
      const timer=setTimeout(this.pending,30000)
      worker.onmessage=e=>finish(e.data)
      worker.onerror=this.pending
      worker.postMessage(input)
    })
  }
  private async init(){
    const url=URL.createObjectURL(new Blob(['('+workerMain.toString()+')()'],{type:'text/javascript'}))
    try{this.worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
    const worker=this.worker
    type Manifest={size:number,parts:number,source:string}
    const runtime=await this.load<Manifest & {wasm:string}>('sensevoice/runtime')
    const dir=this.kid?'kid-whisper/':'sensevoice/'
    if(this.kid)Object.assign(runtime,await this.load<Manifest>(dir+'manifest'),{kid:true})
    await this.send(worker,runtime.size)
    for(let i=0;i<runtime.parts;i++){
      await this.send(worker,await this.load<string>(dir+'model-'+i))
    }
    await this.send(worker,runtime)
  }
  async read(audio:Float32Array){
    // A bilingual Chinese prompt prevents auto language detection from
    // interpreting short Mandarin commands as Japanese. Preserve 200 ms of
    // quiet context on either side without restoring earlier attempts.
    const padded=new Float32Array(audio.length+6400)
    padded.set(audio,3200)
    const ready=this.ready??=this.init().catch(cause=>{
      throw new SenseLoadError('Speech model failed to load',{cause})
    })
    try{
      await ready
      if(this.ready!==ready)throw Error('Cancelled')
      const result=await this.send(this.worker!,padded)
      if(typeof result!=='string')throw Error('Missing transcription')
      return result
    }catch(error){
      if(this.ready===ready)this.stop()
      throw error
    }finally{padded.fill(0)}
  }
}
