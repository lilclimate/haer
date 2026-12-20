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
const last=await senseRepeat({read:async clip=>{
  assert(clip.length<=wrong.length)
  assert.equal(clip.buffer,two.buffer)
  assert(clip.byteOffset>=apple.byteLength)
  return 'train'
}},two,'Apple')
assert.equal(last.heard,'Train')
console.log('L14/L23/L26/L29: ties, language, full-word boundaries, silence and last attempt OK')
