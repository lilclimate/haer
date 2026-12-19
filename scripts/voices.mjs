// Optional macOS asset regeneration. Normal builds use the checked-in clips.
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
const bundle=await build({entryPoints:['src/language.ts'],bundle:true,format:'esm',write:false})
const {english,voiceLines}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const dir=mkdtempSync(tmpdir()+'/haer-')
const file=dir+'/line.aiff'
const keys=Object.keys(english)
const lines=[...Object.keys(voiceLines),...keys.filter(k=>k.startsWith('城堡暂时')), ...keys.slice(keys.indexOf('暂时读不到上次的旅行'),keys.indexOf('二十处风景，都带回家啦')+1)]
const visualOnly=new Set(['已保存','这次旅行还没保存好'])
const clips=process.argv.includes('--animals')?JSON.parse(readFileSync('src/voices.json')):{}
for(const key of lines){
  if(clips[key]||visualOnly.has(key))continue
  clips[key]={}
  for(const [lang,voice,line] of [['zh','Tingting',key],['en','Samantha',english[key]]]){
    execFileSync('say',['-v',voice,...(key==='鲱鱼'&&lang==='zh'?['-r','142']:[]),'-o',file,line])
    const mp3=execFileSync('ffmpeg',['-loglevel','error','-i',file,'-ac','1','-ar','22050','-b:a','48k','-f','mp3','pipe:1'])
    clips[key][lang]=mp3.toString('base64')
    unlinkSync(file)
  }
}
rmdirSync(dir)
writeFileSync('src/voices.json',JSON.stringify(clips,null,2)+'\n')
