import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const bundle=await build({entryPoints:['src/features.ts'],format:'esm',bundle:true,write:false})
const {features,scores,classify}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const size=8+Object.keys(JSON.parse(readFileSync('src/wildlife.json'))).length
const data={}
for(const lang of ['zh','en']){
  const audio=(voice,k)=>new Float32Array(Uint8Array.from(readFileSync('output/speech/'+lang+voice+k+'.pcm')).buffer)
  const sample=(voice,k)=>features(audio(voice,k))
  // Reserve a different rate and pitch for independent checks. Include distractor words.
  data[lang]=Array.from({length:size},(_,k)=>[0,1,2,3,4].map(i=>sample(i,k)))
  for(let k=0;k<size;k++){
    const distances=scores(sample(5,k),data[lang])
    const homophone=lang==='zh'&&[12,54].includes(k)?66-k:-1
    assert.ok(distances[k]<.35&&distances.every((d,i)=>i===k||i===homophone||d>distances[k]+.02),lang+k)
    if(k<4||k>=8){
      const words=data[lang].map((set,i)=>i===homophone?[]:set)
      assert.equal(classify(audio(5,k),words,k),'correct',lang+k)
      assert.notEqual(classify(audio(5,4),words,k),'correct',lang+k)
    }
    console.log(lang,k,distances.map(x=>x.toFixed(2)).join(' '))
  }
}
writeFileSync('src/templates.json',JSON.stringify(data)+'\n')
