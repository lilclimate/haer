// Offline prompts for the Mandarin command decoder. Not played or uploaded.
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {build} from 'esbuild'
const bundle=await build({entryPoints:['src/features.ts'],format:'esm',bundle:true,write:false})
const {utterance}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const cues={}
for(const cue of ['往','边','请']){
  execFileSync('say',['-v','Tingting','-r','155','-o','output/cue.aiff',cue])
  const pcm=execFileSync('ffmpeg',['-loglevel','error','-i','output/cue.aiff','-ac','1','-ar','16000','-f','f32le','pipe:1'])
  const {clip}=utterance(new Float32Array(Uint8Array.from(pcm).buffer),true)
  cues[cue]=Buffer.from(Int16Array.from(clip,x=>Math.round(x*32767)).buffer).toString('base64')
}
writeFileSync('src/commandCues.json',JSON.stringify(cues)+'\n')
