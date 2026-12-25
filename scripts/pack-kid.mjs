// Reuse the existing sherpa WASM binary. Replace only its preloaded file table.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const dir='kid-whisper'
mkdirSync(dir,{recursive:true})
const save=(name,value)=>writeFileSync(dir+'/'+name+'.js',
  '// aadel4/kid-whisper-small-myst_cslu (see NOTICE.txt)\ndocument.currentScript.payload='+JSON.stringify(value)+';\n')
const files=[]
let size=0
const data=Buffer.concat(['encoder.int8.onnx','decoder.int8.onnx','tokens.txt'].map(name=>{
  const bytes=readFileSync('output/kid/small-'+name)
  files.push({filename:'/'+name,start:size,end:size+bytes.length})
  size+=bytes.length
  return bytes
}))
const runtime=readFileSync('sensevoice/runtime.js','utf8')
const {source}=JSON.parse(runtime.slice(runtime.indexOf('payload=')+8,runtime.lastIndexOf(';')))
const updated=source.replace(/loadPackage\(\{files:.*?remote_package_size:\d+\}\)/,
  'loadPackage('+JSON.stringify({files,remote_package_size:size})+')')
if(updated===source)throw Error('Unsupported sherpa runtime')
const parts=16
save('manifest',{parts,size,source:updated})
for(let i=0;i<parts;i++){
  const chunk=data.subarray(Math.floor(i*size/parts),Math.floor((i+1)*size/parts))
  save('model-'+i,gzipSync(chunk,{level:2}).toString('base64'))
}
