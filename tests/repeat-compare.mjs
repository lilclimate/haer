// Optional comparison after node scripts/samples.mjs. Synthetic voices only.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
const {outputFiles:[js]}=await build({entryPoints:['src/features.ts'],format:'esm',bundle:true,write:false})
const {classify,features,scores}=await import('data:text/javascript;base64,'+Buffer.from(js.contents).toString('base64'))
const templates=JSON.parse(readFileSync('src/templates.json'))
for(const lang of ['zh','en']){
  for(const twice of [false,true]){
    let correct=[0,0],wrong=[0,0]
    for(let i=0;i<8;i++){
      const sample=new Float32Array(Uint8Array.from(readFileSync('output/speech/'+lang+'5'+i+'.pcm')).buffer)
      const audio=twice?Float32Array.from([...sample,...new Float32Array(8000),...sample]):sample
      const f=features(audio)
      const old=f.length?scores(f,templates[lang]):[]
      for(let k=0;k<4;k++){
        const results=i===k?correct:wrong
        if(old[k]<.35&&old.every((d,j)=>k===j||d>old[k]+.025))results[0]++
        if(classify(audio,templates[lang],k)==='correct')results[1]++
      }
    }
    assert.equal(correct[1],4)
    assert.equal(wrong[1],0)
    console.log(lang,twice?'double':'single',correct,wrong)
  }
}
