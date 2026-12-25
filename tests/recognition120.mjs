import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const bundle=await build({stdin:{contents:`
export * from './src/recognition'
export {classify} from './src/features'`,resolveDir:process.cwd()},format:'esm',bundle:true,write:false})
const {transcript,nativeRepeat,classify,senseRepeat,senseCommand}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const templates=JSON.parse(readFileSync('src/templates.json'))
function mic(n){
  const bytes=execFileSync('ffmpeg',['-loglevel','error','-i','tests/audio/en'+n+'.mp3','-ar','16000','-ac','1','-f','f32le','pipe:1'])
  return new Float32Array(Uint8Array.from(bytes).buffer)
}
const wrong=mic(4)
const apple=mic(3)
assert.equal(classify(wrong,[templates.en[3],templates.en[4],templates.en[4]],0,()=>assert.fail('named a tie')),'unclear')
assert.deepEqual(nativeRepeat(wrong,3,'en'),{result:'other',heard:'Train'})
for(const s of ['','Ap','banana apple','I like Apple','I like a Banana.','<b>apple</b>']){
  assert.deepEqual(transcript(s,'Apple'),{result:'unclear'})
}
assert.deepEqual(transcript('苹果。','Apple'),{result:'other',heard:'苹果'})
assert.deepEqual(transcript('BANANA!','Apple'),{result:'other',heard:'Banana'})
assert.deepEqual(transcript('飞鱼','鲱鱼'),{result:'correct'})
assert.deepEqual(transcript('鲱鱼','苹果'),{result:'unclear'})
assert.deepEqual(transcript(' blue tang. ','Blue tang'),{result:'correct'})
const noiseFree=new Float32Array(16000)
const fail={read(){assert.fail('non-speech submitted')}}
assert.equal((await senseRepeat(fail,noiseFree,'Apple')).result,'silent')
assert.equal(await senseCommand(fail,noiseFree,true),'')
const two=new Float32Array(apple.length+wrong.length+16000)
two.set(apple);two.set(wrong,apple.length+16000)
assert.equal(await senseCommand(fail,two,false),'')
assert.equal(nativeRepeat(two,3,'en').heard,'Train')
let calls=0
const last=await senseRepeat({read:async clip=>{
  if(++calls===1){
    assert(clip.length>wrong.length)
    return '<|en|><|NEUTRAL|>Apple, then Train.'
  }
  assert(clip.length<=wrong.length)
  assert.equal(clip.buffer,two.buffer)
  assert(clip.byteOffset>=apple.byteLength)
  return 'train'
}},two,'Apple')
assert.deepEqual(last,{heard:'Apple, then Train.',result:'other'})
assert.equal(calls,2)
console.log('L14/L23/L26/L29: ties, language, full-word boundaries, silence and last attempt OK')
for(const raw of ['Computer','I like Apple','我喜欢 Apple，也喜欢香蕉。','Ap','鲱鱼','<b>not markup</b>']){
  const v=await senseRepeat({read:async()=>'<|zh|><|Speech|>  '+raw+'   '},wrong,'Apple')
  assert.equal(v.heard,raw)
  assert.notEqual(v.result,'correct')
}
for(const raw of ['','  ','…!?。','<|zh|><|HAPPY|><|Speech|> !','<|nospeech|>']){
  const v=await senseRepeat({read:async()=>raw},wrong,'Apple')
  assert.equal(v.heard,undefined)
  assert.equal(v.result,'unclear')
}
const quiet=wrong.map(x=>x*.003)
const partial=apple.slice(apple.findIndex(x=>Math.abs(x)>.015),apple.findIndex(x=>Math.abs(x)>.015)+2000)
for(const clip of [quiet,partial,Float32Array.from({length:80000},(_,i)=>wrong[i%wrong.length])]){
  const v=await senseRepeat({read:async()=> 'Apple'},clip,'Apple')
  assert.equal(v.heard,'Apple')
  assert.notEqual(v.result,'correct')
}
let seed=17
const hiss=Float32Array.from({length:16000},()=>((seed=seed*16807%2147483647)/2147483647-.5)*.3)
for(const clip of [hiss,hiss.slice(0,560),Float32Array.from({length:16000},(_,i)=>.05*Math.sin(i*.07))]){
  await senseRepeat(fail,clip,'Apple')
}
const fixed=new Float32Array(two.length)
fixed.set(wrong);fixed.set(apple,wrong.length+16000)
const correction=await senseRepeat({read:async clip=>clip.byteOffset<wrong.byteLength?'Train Apple':'Apple'},fixed,'Apple')
assert.equal(correction.result,'correct')
console.log('L31/L32 complete text, mixed language, tags, quiet/partial speech, noise, corrections OK')
// A Mandarin confirmation must only veto a translated answer. Its prompt
// and output never replace the original transcript or generate a new round.
for(const [confirmation,result] of [['请 苹果','other'],['請，蘋果','other'],['please apple','correct']]){
  const replies=['apple',confirmation]
  const logged=[]
  const verdict=await senseRepeat({kid:true,read:async()=>replies.shift()},apple,'Apple',
    {run(){},text:value=>logged.push(value)},confirmation.includes('蘋')?'蘋果':'苹果')
  assert.equal(verdict.result,result)
  assert.deepEqual(logged,['apple'])
  assert.equal(replies.length,0)
}
console.log('L26/L35 translation check and original transcript OK')
