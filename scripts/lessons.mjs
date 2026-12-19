import {readdirSync,readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {execFileSync as run} from 'node:child_process'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const library=['fast','jump','stop','up','down','open','close']
const artwork='cat dog horse fox goat girl cow block bear wagon robot kite plane drum paint fast jump'.split(' ')
const packs=readdirSync('lessons').filter(f=>f.endsWith('.json')).map(f=>JSON.parse(readFileSync('lessons/'+f))).sort((a,b)=>a.date.localeCompare(b.date))
const output='src/lessons.json'
const cache=existsSync(output)?JSON.parse(readFileSync(output)):{}
const clips={},templates={},ids=new Set()
const bundle=await build({entryPoints:['src/features.ts'],bundle:true,format:'esm',write:false})
const {features}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const dir=mkdtempSync(tmpdir()+'/lesson-'),file=dir+'/voice.aiff'
function synth(line,word=false){
  assert(typeof line==='string' && line.trim() && !line.includes('<') && !Object.hasOwn(Object.prototype,line))
  clips[line]=cache.clips?.[line]??clips[line]
  if(word)templates[line]=cache.templates?.[line]??templates[line]
  if(clips[line]&&(!word||templates[line]))return
  const sets=[]
  for(const [i,ratio] of (word?[1,.9,1.1,1.2,1.3]:[1]).entries()){
    run('say',['-v',['Samantha','Daniel','Karen'][i%3],'-o',file,'--',line])
    const audio=(...args)=>run('ffmpeg',['-loglevel','error','-i',file,'-ac','1',...args,'pipe:1'])
    if(!i)clips[line]=audio('-ar','22050','-b:a','48k','-f','mp3').toString('base64')
    if(word){
      const frames=features(new Float32Array(Uint8Array.from(audio('-af','aresample=16000,asetrate='+Math.round(16000*ratio),'-ar','16000','-f','f32le')).buffer))
      assert(frames.length,line)
      sets.push(frames)
    }
  }
  if(word)templates[line]=sets
}
try{
  assert(packs.length)
  for(const p of packs){
    assert(Number.isSafeInteger(p.id)&&p.id>0&&p.words.length&&!p.zh.includes('<'))
    p.commands??=[]
    p.sentence??=''
    assert(p.id&&!ids.has(p.id)&&p.zh&&new Date(p.date).toISOString().slice(0,10)===p.date)
    ids.add(p.id)
    synth(p.title)
    for(const role of ['subject','noun'])assert(p.words.filter(w=>w.role===role).length<=8)
    assert(!p.sentence||p.sentence.includes('{subject}')&&p.words.some(w=>w.role==='subject'))
    assert(new Set(p.words.map(w=>w.en)).size===p.words.length)
    for(const w of p.words){
      assert(/^[a-z]+$/.test(w.en)&&w.zh&&w.image&&['subject','noun','action','adjective'].includes(w.role))
      assert(!w.zh.includes('<'))
      if(!artwork.includes(w.image)){
        if(/^[a-zA-Z0-9_-]+\.(png|webp|jpg)$/.test(w.image)){
          const type=w.image.split('.').pop().replace('jpg','jpeg')
          w.image='data:image/'+type+';base64,'+readFileSync('lessons/'+w.image,'base64')
        }
        assert(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(w.image),'Missing artwork for '+w.en)
      }
      synth(w.en,true)
      if(p.sentence&&w.role==='subject')synth(p.sentence.replace('{subject}',w.en))
    }
    for(const c of p.commands){
      assert(library.includes(c),c)
      synth(c,true)
    }
  }
  // Locked words can reject an ambiguous command but never trigger an action.
  for(const c of library)synth(c,true)
  writeFileSync(output,JSON.stringify({packs,clips,templates,library})+'\n')
}finally{rmSync(dir,{recursive:true})}
