import {SenseLoadError} from './sense'

let sequence=0
type Status='预筛过滤'|'识别完成'|'无有效结果'|'加载失败'|'识别故障'|'取消'

// Keep the provider and scene of the submission, even if settings change.
export function startRecognition(provider:'Native'|'SenseVoiceSmall'|'儿童版 Whisper',scene:string,target:string|null){
  const start=performance.now()
  const info={id:++sequence,provider,scene,target}
  console.info('[语音识别]',{...info,status:'开始识别'})
  let executed=false,ended=false
  let recognized:string|null=null
  function end(status:Status,matched:boolean|null){
    if(ended)return
    ended=true
    console.info('[语音识别]',{...info,recognized,matched,status,durationMs:Math.round(performance.now()-start)})
  }
  return {
    run(){executed=true},
    text(value:string){recognized=value||null},
    finish(matched:boolean){
      if(!executed)return end('预筛过滤',null)
      if(provider==='Native'&&matched&&target)recognized=target
      end(recognized?'识别完成':'无有效结果',matched)
    },
    fail(error:unknown){end(error instanceof SenseLoadError?'加载失败':'识别故障',null)},
    cancel(){end('取消',null)}
  }
}
export type RecognitionRound=ReturnType<typeof startRecognition>
