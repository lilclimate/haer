import {classify,utterance} from './features'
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
  // Only known complete words are eligible. Do not extract a word from a
  // sentence, invent a spelling for a homophone, or expose raw transcription.
  const heard=display.get(word)
  return heard&&!homophones.includes(word)?{result:'other',heard}:{result:'unclear'}
}
export function nativeRepeat(audio:Float32Array,kind:number,language:Language,lesson?:string):Verdict{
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
  const result=classify(audio,pool,index,i=>{heard=words[i]})
  return {result,heard}
}

export async function senseRepeat(engine:SenseVoice,audio:Float32Array,target:string):Promise<Verdict>{
  const segment=utterance(audio,false)
  if(typeof segment==='string')return {result:segment}
  return transcript(await engine.read(segment.clip),target)
}

// SenseVoice often transcribes a single direction as a common verb. Check
// the same isolated sound in two short phrases. Neither cue names an action.
async function contextual(engine:SenseVoice,clip:Float32Array,key:keyof typeof cues){
  const bytes=Uint8Array.from(atob(cues[key]),x=>x.charCodeAt(0))
  const cue=Float32Array.from(new Int16Array(bytes.buffer),n=>n/32767)
  const phrase=new Float32Array(cue.length+clip.length)
  phrase.set(key==='边'?clip:cue)
  phrase.set(key==='边'?cue:clip,key==='边'?clip.length:cue.length)
  try{return normalize(await engine.read(phrase))}finally{phrase.fill(0)}
}
export async function senseCommand(engine:SenseVoice,audio:Float32Array,mandarinCave:boolean){
  const segment=utterance(audio,true)
  if(typeof segment==='string')return ''
  const {clip}=segment
  const word=normalize(await engine.read(clip))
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
