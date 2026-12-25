import './lessons.mjs'
import {build} from 'esbuild'
import {access,readFile,writeFile} from 'node:fs/promises'
const {outputFiles:[file]} = await build({
  entryPoints:['src/main.ts'],target:'es2020', bundle:true,format:'iife',
  legalComments:'inline',minify:true,write:false,charset:'utf8'
})
// The adjacent classic scripts are part of the offline distribution.
for(const part of ['runtime',...Array.from({length:8},(_,i)=>'model-'+i)]){
  await access('sensevoice/'+part+'.js')
}
for(const part of ['manifest',...Array.from({length:16},(_,i)=>'model-'+i)]){
  await access('kid-whisper/'+part+'.js')
}
const css=await readFile('src/style.css','utf8')
const license=await readFile('node_modules/three/LICENSE','utf8')
const html=`<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<!-- ${license} -->
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: data:; worker-src blob: data:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:">
<title></title>
<style>${css}</style></head><body><main id="game"></main><script>${file.text.replace(/<\/script/gi,'<\\/script')}</script></body></html>`
await writeFile('哈儿的移动城堡.html',html)
console.log('哈儿的移动城堡.html',Math.round(Buffer.byteLength(html)/1024),'KiB')
