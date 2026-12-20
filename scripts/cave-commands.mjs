// Optional macOS preparation. The offline build uses the checked-in templates.
import {build} from 'esbuild'
import {execFileSync as run} from 'node:child_process'
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
const bundle=await build({entryPoints:['src/features.ts'],bundle:true,format:'esm',write:false})
const {features}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const dir=mkdtempSync(tmpdir()+'/cave-'),file=dir+'/word.aiff'
const bank={}
try{
  for(const [i,word] of ['左','右','跳','下滑','Left','Right','Jump','Down'].entries()){
    bank[word]=[1,.9,1.1,1.2,1.3].map((ratio,j)=>{
      const voice=i<4?'Tingting':['Samantha','Daniel','Karen'][j%3]
      run('say',['-v',voice,'-r','175','-o',file,word])
      const pcm=run('ffmpeg',['-loglevel','error','-i',file,'-ac','1','-af','aresample=16000,asetrate='+Math.round(16000*ratio),'-ar','16000','-f','f32le','pipe:1'])
      const frames=features(new Float32Array(Uint8Array.from(pcm).buffer))
      if(!frames.length)throw Error(word)
      return frames
    })
  }
  writeFileSync('src/caveCommands.json',JSON.stringify(bank)+'\n')
}finally{rmSync(dir,{recursive:true})}
