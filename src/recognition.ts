import type {RecognitionRound} from './recognitionLog'
import {classify,utterance,speechRange} from './features'
import cues from './commandCues.json'
import {SenseVoice} from './sense'
import {voiceLines,type Language} from './language'
import {names} from './fruit'
import templates from './templates.json'
import lessons from './lessons.json'

const bank:Record<string,number[][][]>=lessons.templates
const classroom=Object.keys(bank)
const labels:Record<Language,string[]>={
  zh:[...names],en:names.map(n=>voiceLines[n])
}
// The four distractors used by scripts/samples.mjs are not inventory items.
labels.zh.splice(4,0,'火车','你好','汽车','太阳')
labels.en.splice(4,0,'Train','Hello','Orange','Castle')
const display=new Map([...labels.zh,...labels.en,...classroom].map(w=>[w.toLowerCase(),w]))
const homophones=['飞鱼','鲱鱼']
export function normalize(raw:string){
  return raw.trim().replace(/[.,!?。，！？]+$/u,'').trim().replace(/\s+/g,' ').toLowerCase()
}
export type Verdict={result:ReturnType<typeof classify>,heard?:string}
export function transcript(raw:string,target:string):Verdict{
  const word=normalize(raw)
  if(word===target.toLowerCase()||homophones.includes(target)&&homophones.includes(word))return {result:'correct'}
  // The vocabulary controls grading and retry cues, never display text.
  const heard=display.get(word)
  return heard&&!homophones.includes(word)?{result:'other',heard}:{result:'unclear'}
}
export function nativeRepeat(audio:Float32Array,kind:number,language:Language,lesson?:string,round?:RecognitionRound):Verdict{
  const index=lesson?classroom.indexOf(lesson):kind<4?kind:kind+4
  const pool=lesson?classroom.map(key=>bank[key]):templates[language].slice()
  const words=lesson?classroom.slice():labels[language].slice()
  if(!lesson){
    if(language==='zh'&&homophones.includes(names[kind])){
      for(const word of homophones)if(word!==names[kind])pool[words.indexOf(word)]=[]
    }
    const opposite=language==='zh'?'en':'zh'
    pool.push(templates[opposite][index])
    words.push(labels[opposite][index])
  }
  let heard:string|undefined
  const result=classify(audio,pool,index,i=>{heard=words[i]},round?.run)
  if(heard)round?.text(heard)
  return {result,heard}
}

export function cleanText(raw:string){
  const text=raw.replace(/<\|[^|]*?\|>/g,'').trim()
  return /[\p{L}\p{N}]/u.test(text)?text:''
}

export async function senseRepeat(engine:SenseVoice,audio:Float32Array,target:string,round?:RecognitionRound,translation?:string):Promise<Verdict>{
  const last=utterance(audio,false)
  const full=speechRange(audio)
  if(!full)return {result:typeof last==='string'?last:'unclear'}
  // Reuse the original clip when only silence was trimmed. When a previous
  // attempt exists, transcribe the whole input and grade only the final one.
  const separate=typeof last!=='string'&&(
    last.clip.byteOffset>full.byteOffset+1280 ||
    full.byteOffset+full.byteLength>last.clip.byteOffset+last.clip.byteLength+1280)
  const input=typeof last==='string'||separate?full:last.clip
  round?.run()
  const text=cleanText(await engine.read(input))
  round?.text(text)
  const result=typeof last==='string'?(last==='silent'?'quiet':last):
    transcript(separate?cleanText(await engine.read(last.clip)):text,target).result
  // The English decoder can translate a Mandarin answer into the target.
  // Check only apparent matches, using the same worker and a neutral cue.
  // A cue can veto a match, never grant one or enter the transcript/log.
  if(engine.kid&&translation&&result==='correct'&&typeof last!=='string'){
    const check=await contextual(engine,last.clip,'请',4000)
    const answer=check.replace(/^[请請][，,。]?/,'').replace(/\s/g,'')
    if(answer===translation)return {result:'other',heard:text}
  }
  if(result==='correct'||!text)return {result}
  return {result,heard:text}
}

// SenseVoice often transcribes a single direction as a common verb. Check
// the same isolated sound in two short phrases. Neither cue names an action.
async function contextual(engine:SenseVoice,clip:Float32Array,key:keyof typeof cues,gap=0){
  const bytes=Uint8Array.from(atob(cues[key]),x=>x.charCodeAt(0))
  const cue=Float32Array.from(new Int16Array(bytes.buffer),n=>n/32767)
  const phrase=new Float32Array(cue.length+gap+clip.length)
  phrase.set(key==='边'?clip:cue)
  phrase.set(key==='边'?cue:clip,(key==='边'?clip.length:cue.length)+gap)
  try{return normalize(await engine.read(phrase))}finally{phrase.fill(0)}
}
export async function senseCommand(engine:SenseVoice,audio:Float32Array,mandarinCave:boolean,round?:RecognitionRound){
  const segment=utterance(audio,true)
  if(typeof segment==='string')return ''
  const {clip}=segment
  round?.run()
  const raw=cleanText(await engine.read(clip))
  round?.text(raw)
  const word=normalize(raw)
  if(!mandarinCave||['左','右','跳','下滑'].includes(word))return word
  if(!/^[\u4e00-\u9fff]{1,2}$/.test(word))return ''
  const direction=await contextual(engine,clip,'往')
  if(direction==='往左'||direction==='往右'){
    const side=direction.slice(1)
    if(await contextual(engine,clip,'边')===side+'边')return side
  }
  if(direction==='往下滑'&&await contextual(engine,clip,'请')==='请下滑')return '下滑'
  return ''
}
