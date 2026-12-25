import type {RecognitionRound} from './recognitionLog'
import templates from './caveCommands.json'
import {classify} from './features'
import {language} from './language'

const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
const words={
  zh:['左','右','跳','下滑'],
  en:['Left','Right','Jump','Down']
} as const
export function caveTextCommand(word:string){
  return keys[words[language].findIndex(w=>w.toLowerCase()===word)]??''
}
export function caveHint(){
  return (language==='zh'?'按住 V 说':'Hold V to say')+'  '+words[language].join(' · ')
}

// Keep the other language and map-only commands as negative examples.
const pool=[...words.zh,...words.en].map(word=>templates[word])
export function caveCommand(audio:Float32Array,distractors:number[][][][],round?:RecognitionRound,otherNames:string[]=[]){
  let key=''
  classify(audio,pool.concat(distractors),-1,index=>{
    round?.text([...words.zh,...words.en,...otherNames][index])
    key=keys[index-(language==='zh'?0:4)]??''
  },round?.run)
  return key
}
