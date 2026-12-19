import {language,type Copy} from './language'
import clips from './voices.json'

import lessons from './lessons.json'
const spoken:Record<string,string>=lessons.clips
type Line=string

// Only the line identity survives a language change. Each source is single-use.
export class Voice {
  private current?:Line
  private source?:AudioBufferSourceNode
  private pending:Line[]=[]
  private ctx?:AudioContext
  ended?:(key:Line,played:boolean)=>void
  muted=false
  private lang=language

  unlock(ctx:AudioContext){
    this.ctx=ctx
    if(this.current&&!this.source)this.start(this.current)
  }
  private stop(){
    const old=this.source
    this.source=undefined
    if(old){
      old.onended=null
      if(old.buffer)old.stop()
      old.disconnect()
    }
  }
  cancel(){
    this.stop()
    this.current=undefined
    this.pending=[]
  }
  mute(value:boolean){
    this.muted=value
    if(value)this.cancel()
  }
  switchLanguage(){
    if(this.lang===language)return
    this.lang=language
    if(this.current&&!spoken[this.current])this.start(this.current)
  }
  english=(line:string)=>{
    if(this.muted||!spoken[line])return
    this.pending=[];this.start(line)
  }
  say=(key:Copy,queue=false)=>{
    if(this.muted||!Object.hasOwn(clips,key))return
    const line=key as Line
    if(queue&&this.current){
      if(line!==this.current&&!this.pending.includes(line))this.pending.push(line)
      return
    }
    this.pending=[]
    this.start(line)
  }
  private start(line:Line){
    this.stop()
    this.current=line
    const ctx=this.ctx
    if(!ctx)return
    const node=this.source=ctx.createBufferSource()
    const next=(played:boolean)=>{
      if(this.source!==node)return
      node.disconnect()
      this.source=undefined
      this.current=this.pending.shift()
      this.ended?.(line,played)
      if(this.current&&!this.source)this.start(this.current)
    }
    const bytes=Uint8Array.from(atob(spoken[line]??clips[line as keyof typeof clips][language]),c=>c.charCodeAt(0))
    ctx.decodeAudioData(bytes.buffer).then(buffer=>{
      // Muting or switching while decoding invalidates the previous source.
      if(this.source!==node)return
      node.buffer=buffer
      node.onended=()=>next(true)
      node.connect(ctx.destination)
      node.start()
    }).catch(()=>next(false))
  }
}
