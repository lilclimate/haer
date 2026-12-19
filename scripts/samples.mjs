// Optional macOS preparation for the offline template builder and test fixtures.
import {execFileSync as run} from 'node:child_process'
import {readFileSync} from 'node:fs'
const animals=JSON.parse(readFileSync('src/wildlife.json'))
import {mkdirSync} from 'node:fs'
mkdirSync('output/speech',{recursive:true})
mkdirSync('tests/audio',{recursive:true})
for(const lang of ['zh','en']){
  const words=lang==='zh'?['西瓜','草莓','葡萄','苹果','火车','你好','汽车','太阳']:['Watermelon','Strawberry','Grapes','Apple','Train','Hello','Orange','Castle']
  words.push(...(lang==='zh'?Object.keys(animals):Object.values(animals)))
  const voices=lang==='zh'?['Tingting']:['Samantha','Daniel','Karen']
  for(const [i,ratio] of [1,.90,1.10,1.2,1.3,1.055].entries()){
    const voice=voices[i%voices.length]
    for(const [k,word] of words.entries()){
      if(process.argv.includes('--animals')&&k<32&&k!==4)continue
      const path='output/speech/'+lang+i+k
      run('say',['-v',voice,'-r',i===5?'155':'175','-o',path+'.aiff',word])
      run('ffmpeg',['-loglevel','error','-y','-i',path+'.aiff','-ac','1','-af','aresample=16000,asetrate='+Math.round(16000*ratio),'-ar','16000','-f','f32le',path+'.pcm'])
      if(i===5&&(k===3||k===4)){
        run('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar','16000','-i',path+'.pcm','-b:a','48k','tests/audio/'+lang+k+'.mp3'])
      }
    }
  }
}
