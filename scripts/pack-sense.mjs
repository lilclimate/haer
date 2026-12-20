// Rebuild the offline companion files from the upstream sherpa-onnx release.
// curl -Lf https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/sherpa-onnx-wasm-2.0.4-vad-asr-sense-voice-int8-silero-vad.tar.bz2 -o output/sense.tar.bz2
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {gzipSync} from 'node:zlib'
const archive='output/sense.tar.bz2'
if(createHash('sha256').update(readFileSync(archive)).digest('hex')!=='839728551f3f3abbe05fba8e8e47e17756648298c9ac5fb59cf0f1e740ebd37b')throw Error('Unexpected sherpa-onnx archive')
mkdirSync('output/sense',{recursive:true})
execFileSync('tar',['xjf',archive,'-C','output/sense'])
const dir='output/sense/sherpa-onnx-wasm-2.0.4-vad-asr-sense-voice-int8-silero-vad/'
const read=name=>readFileSync(dir+'sherpa-onnx-'+name)
const base='wasm-main-vad-asr.'
const wasm=read(base+'wasm')
const data=read(base+'data')
// file:// does not allow fetch. A classic script hands each compressed block
// to its own script element so two loads cannot exchange data.
mkdirSync('sensevoice',{recursive:true})
function save(name,value){
  writeFileSync('sensevoice/'+name+'.js','// sherpa-onnx v2.0.4 (Apache-2.0), SenseVoiceSmall INT8\ndocument.currentScript.payload='+JSON.stringify(value)+';\n')
}
const parts=8
save('runtime',{parts,size:data.length,wasm:wasm.toString('base64'),source:read('asr.js')+'\n'+read(base+'js')})
for(let i=0;i<parts;i++){
  const chunk=data.subarray(Math.floor(i*data.length/parts),Math.floor((i+1)*data.length/parts))
  save('model-'+i,gzipSync(chunk).toString('base64'))
}
