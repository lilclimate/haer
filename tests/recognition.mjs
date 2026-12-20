// Offline synthetic regression only. Generate optional PCM fixtures with scripts/samples.mjs.
import {build} from 'esbuild'
import {tmpdir} from 'node:os'
import {readFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const {outputFiles:[js]}=await build({entryPoints:['src/features.ts'],bundle:true,format:'esm',write:false})
const {classify}=await import('data:text/javascript;base64,'+Buffer.from(js.contents).toString('base64'))
const templates=JSON.parse(readFileSync('src/templates.json'))
const pcm=bytes=>new Float32Array(Uint8Array.from(bytes).buffer)
const fixture=(lang,i)=>pcm(readFileSync('output/speech/'+lang+'5'+i+'.pcm'))
const decode=file=>pcm(execFileSync('ffmpeg',['-loglevel','error','-i',file,'-ar','16000','-ac','1','-f','f32le','pipe:1']))
function trim(a){
  return a.slice(a.findIndex(x=>Math.abs(x)>.006),a.findLastIndex(x=>Math.abs(x)>.006)+1)
}
const join=(...clips)=>Float32Array.from(clips.flatMap(x=>Array.from(x)))
const pause=new Float32Array(8800)
let seed=12
const noise=n=>Float32Array.from({length:n},()=>((seed=seed*16807%2147483647)/2147483647-.5)*.4)
const clap=noise(560)
const tone=Float32Array.from({length:9600},(_,i)=>.1*Math.sin(.09*i))
for(const lang of ['zh','en']){
  const opposite=lang==='zh'?'en':'zh'
  const pool=[...templates[lang],templates[opposite][3]]
  const word=(l,i)=>trim(decode('tests/audio/'+l+i+'.mp3'))
  const apple=word(lang,3),wrong=word(lang,4),half=apple.slice(0,apple.length/2)
  const judge=a=>classify(a,pool,3)
  const slow=join(half,new Float32Array(2400),apple.slice(half.length))
  for(const [label,a] of Object.entries({apple,slow,corrected:join(wrong,pause,apple),
    twice:join(apple,pause,apple),trailing:join(apple,pause,clap),click:join(apple,new Float32Array(3200),clap)}))
    assert.equal(judge(a),'correct',lang+': '+label)
  for(const [label,a] of Object.entries({half,wrong,translation:word(opposite,3),noise:noise(8000),tone,clap,
    lastWrong:join(apple,pause,wrong),partial:join(apple,pause,half),phrase:join(wrong,apple),
    quietEnd:join(apple,pause,wrong.map(x=>x*.003)),sentence:join(wrong,apple,wrong)}))
    assert.notEqual(judge(a),'correct',lang+': '+label)
  assert.equal(judge(wrong),'other')
  assert.equal(judge(pause),'silent')
  assert.equal(judge(tone.map(x=>x*.01)),'quiet')
  assert.equal(classify(apple,[pool[3],pool[3]],0),'unclear')
  for(const sample of [join(wrong,pause,apple),tone,noise(8000)])
    classify(sample,pool,-1,()=>assert.fail('ambiguous command'))
  // Speak the fragment itself as well as truncating a full word. They
  // produce different acoustics at the end of the recording.
  if(process.platform==='darwin'){
    const dir=mkdtempSync(tmpdir()+'/haer-fragments-')
    const samples=lang==='en'
      ? ['Apple','Banana','Banana Apple','I want an apple','Hello','Apple juice','ahhhhh','Ap']
      : ['苹果','香蕉','香蕉苹果','妈妈我要吃苹果','你好','苹果汁','啊啊啊','苹']
    try{
      for(const [i,line] of samples.entries()){
        const file=dir+'/word.aiff'
        execFileSync('say',['-v',lang==='en'?'Samantha':'Tingting','-r','145','-o',file,line])
        assert.equal(judge(decode(file))==='correct',i===0,line)
      }
    }finally{rmSync(dir,{recursive:true})}
  }
  console.log(lang,'L22–L25 synthetic audio checks passed')
  if(!existsSync('output/speech/'+lang+'567.pcm')){
    console.log('SKIP catalogue PCM checks, run scripts/samples.mjs first')
    continue
  }
  // Exercise the edge check at the same scale as the full-word match.
  const demo=fixture(lang,3)
  for(const ratio of [.78,.85,1.16,1.28]){
    const shifted=Float32Array.from({length:Math.floor(demo.length/ratio)},(_,i)=>demo[Math.floor(i*ratio)])
    assert.equal(judge(shifted),'correct',lang+' Apple scale '+ratio)
  }
  let count=0
  for(let i=0;i<68;i++){
    if(i>=4&&i<=7)continue
    const words=templates[lang].map((w,j)=>lang==='zh'&&[12,54].includes(i)&&i+j===66?[]:w)
    words.push(templates[opposite][i])
    assert.equal(classify(fixture(lang,i),words,i),'correct',lang+i)
    assert.notEqual(classify(fixture(opposite,i),words,i),'correct','translation '+lang+i)
    count++
  }
  console.log(lang,count,'catalogue words and translations passed')
}

// Replay the shipped demos for wiring checks only. These overlap the template voices.
const lesson=JSON.parse(readFileSync('src/lessons.json'))
const keys=Object.keys(lesson.templates)
const bank=Object.values(lesson.templates)
for(const {en} of lesson.packs[0].words){
  const sample=pcm(execFileSync('ffmpeg',['-loglevel','error','-i','pipe:0','-ar','16000','-ac','1','-f','f32le','pipe:1'],
    {input:Buffer.from(lesson.clips[en],'base64')}))
  const target=keys.indexOf(en)
  assert.equal(classify(sample,bank,target),'correct',en)
  assert.notEqual(classify(sample,bank,(target+1)%bank.length),'correct',en)
  if(lesson.library.includes(en)){
    let command=''
    classify(sample,lesson.library.map(k=>lesson.templates[k]),-1,i=>{command=lesson.library[i]})
    assert.equal(command,en)
  }
}
console.log('First lesson synthetic words, wrong targets and commands passed')
