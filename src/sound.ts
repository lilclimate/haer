import {Voice} from './voice'
import type {Cue, Journey} from './game'
import {regions} from './places'

// A continuous score. Phrases share one playhead across all ten landscapes.
const melody=[76,79,83,0,81,79,76,0,74,76,79,0,71,0,0,0,
  72,76,79,83,86,83,79,0,81,79,74,76,0,0,0,0,
  79,83,86,0,88,86,83,0,81,78,76,0,74,0,0,0,
  76,79,81,83,81,76,74,0,71,74,79,0,0,0,0,0]
const bass=[48,43,45,40,48,47,43,50]
const hz=(note:number)=>440*2**((note-69)/12)

// Fundamental, decay and partials. Percussion follows the same pitch contour.
const instruments=[
  [1,1.8,.10,.035], [1,2.7,.35,.19], [.5,1.9,.02,.52], [.5,2.5,.35,.24],
  [1,1.7,.4,.2], [1,1.5,.23,.47], [.25,.47,.15,.06], [.25,2.1,.42,.16],
  [1,.76,.08,.03], [2,2.7,.26,.12]
]
export class Sound {
  ctx?:AudioContext
  voice=new Voice()
  muted=false
  private buffer!:AudioBuffer
  private master!:GainNode
  private music!:GainNode
  private effects!:GainNode
  private rotor!:GainNode
  private blades!:OscillatorNode
  private motor!:OscillatorNode
  private beds:GainNode[]=[]
  private beat=0;private next=0;private chirp=5;private lastLocal=-1;private localNext=0
  private snow=0
  unlock(){
    if(this.muted||!window.AudioContext)return
    if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});return}
    try{
      const c=this.ctx=new AudioContext()
      const master=this.master=c.createGain()
      master.gain.value=.54
      master.connect(c.destination)
      this.music=c.createGain();this.music.connect(master)
      this.effects=c.createGain();this.effects.connect(master)
      this.buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate)
      const a=this.buffer.getChannelData(0)
      for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
      for(const [i,freq] of [460,1600,3350,115,740,910,240,2300,94,4100,510].entries()){
        const filter=c.createBiquadFilter(),g=c.createGain(),source=c.createBufferSource()
        source.buffer=this.buffer;source.loop=true;source.playbackRate.value=.77+i*.23
        filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=i===3?6:.65
        g.gain.value=0;source.connect(filter).connect(g).connect(this.effects);source.start()
        this.beds.push(g)
      }
      // Pulse a soft, filtered rush of air with the blades. Both the pulse
      // rate and the motor pitch follow the take-off/landing animation.
      this.rotor=c.createGain();this.rotor.gain.value=0;this.rotor.connect(this.effects)
      const air=c.createBufferSource(),low=c.createBiquadFilter(),pulse=c.createGain(),depth=c.createGain()
      air.buffer=this.buffer;air.loop=true;low.frequency.value=650
      pulse.gain.value=.5;depth.gain.value=.36
      this.blades=c.createOscillator();this.blades.connect(depth).connect(pulse.gain)
      air.connect(low).connect(pulse).connect(this.rotor)
      const hum=c.createGain();hum.gain.value=.11
      this.motor=c.createOscillator();this.motor.connect(hum).connect(this.rotor)
      this.voice.unlock(c)
      this.motor.start();this.blades.start();air.start()
    }catch{this.ctx=undefined}
  }
  quiet(value:boolean){
    this.master?.gain.setTargetAtTime(value||this.muted?0:.54,this.ctx!.currentTime,.02)
  }
  mute(){
    this.muted=!this.muted
    this.voice.mute(this.muted)
    if(!this.muted)this.unlock()
    this.master?.gain.setTargetAtTime(this.muted?0:.54,this.ctx!.currentTime,.05)
  }
  private tone(f:number,len:number,amp:number,delay=0,end=f,type:OscillatorType='sine',music=false){
    const c=this.ctx!,t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain()
    o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+len*.78)
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp,t+Math.min(.035,len*.14))
    g.gain.exponentialRampToValueAtTime(.0001,t+len)
    o.connect(g).connect(music?this.music:this.effects)
    o.start(t);o.stop(t+len+.02)
  }
  private air(f:number,len:number,amp:number,delay=0){
    const c=this.ctx!,t=c.currentTime+delay,s=c.createBufferSource(),g=c.createGain(),filter=c.createBiquadFilter()
    filter.type='bandpass';filter.frequency.value=f;filter.Q.value=1
    s.buffer=this.buffer;s.connect(filter).connect(g).connect(this.effects)
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp,t+.016)
    g.gain.exponentialRampToValueAtTime(.0001,t+len)
    s.start(t,Math.random());s.stop(t+len+.01)
  }
  play=(cue:Cue,id:number)=>{
    if(!this.ctx||this.muted)return
    if(cue==='step'||cue==='grip'){
      // The loose panels ring right after touchdown. The jaw follows.
      this.tone(246,.162,.053,.032,167,'triangle')
      this.tone(364,.192,.035,.042,299)
      this.air(2170,.071,.13,.113)
      this.tone(780,.083,.032,.129,486,'triangle')
    }
    switch(cue){
      case 'step':case 'land':
        this.tone(115,.28,.29,0,45);this.air(560,.2,.37)
        if(this.snow>.01){this.air(2600,.32,.47*this.snow);this.air(4550,.16,.23*this.snow,.095)}
        this.tone(410,.1,.067,.048,275,'triangle');break
      case 'steam':this.air(2460,.301,.095,.038);break
      case 'exhale':
        this.air(930,.72,.196,.066)
        this.air(1650,.55,.103,.155)
        this.tone(145,.33,.061,.125,62)
        break
      case 'claws':case 'rotor':
        this.air(850,.55,.21)
        for(let i=0;i<3;i++)this.tone(510+i*157,.15,.065,i*.115,355,'triangle')
        break
      case 'wood':
        this.tone(214,.13,.15,0,122,'triangle');this.tone(475,.08,.08,.03,245)
        break
      case 'grip':
        this.tone(186,.16,.16,0,78);this.tone(695,.12,.05,.035,423,'triangle')
        this.air(1550,.16,.25);this.air(950,.25,.16,.074);this.air(2100,.09,.13,.14)
        break
      case 'inflate':
        this.air(1350,.85,.35);this.tone(125,.72,.089,0,312)
        break
      case 'splash':case 'paddle':
        this.air(510,cue==='splash'?.82:.37,.34)
        this.air(1960,.3,.13,.055);this.tone(287,.17,.043,.08,609)
        break
      case 'open':
        for(let i=0;i<9;i++){this.tone(275+i*8,.115,.048,i*.1,182,'triangle');this.air(1400,.08,.077,i*.1)}
        this.air(550,.95,.18);break
      case 'slide':case 'close':
        this.air(780,.94,.22)
        this.tone(cue==='slide'?145:220,.84,.08,0,cue==='slide'?225:140,'triangle')
        for(let i=0;i<4;i++)this.tone(213,.14,.065,i*.166,123)
        break
      case 'lock':this.tone(670,.14,.125,0,410,'triangle');this.air(2500,.135,.32);this.tone(960,.34,.056,.07);break
      case 'hint':this.tone(880,.62,.05);this.tone(1318,.68,.045,.14);break
      case 'page':this.air(2050,.29,.13);break
      case 'spot':this.lastLocal=id;this.localNext=0;break
      case 'card':case 'all':
        const notes=cue==='card'?[79,83,86,91]:[84,86,88,91,95,100]
        notes.forEach((n,i)=>this.tone(hz(n),1.15,.083,i*.135+(cue==='all'?.84:.23)))
        break
    }
  }
  update(g:Journey){
    const c=this.ctx
    if(!c||c.state!=='running'||this.muted)return
    const t=c.currentTime,s=g.time
    this.effects.gain.setTargetAtTime(g.paused?0:1,t,.055)
    this.music.gain.setTargetAtTime(g.active>=0?.36:g.paused?.55:1,t,.42)
    if(g.paused)return
    const spin=g.rotorSpeed
    this.blades.frequency.setTargetAtTime(2+12*spin,t,.045)
    this.motor.frequency.setTargetAtTime(47+57*spin,t,.045)
    this.rotor.gain.setTargetAtTime(spin*(g.mode==='walking'?.29:.21),t,.075)
    const weights=regions(g.x,g.z)
    const [meadow,lake,forest,snow,sea,canyon,sand,volcano,rain,ice]=weights
    this.snow=snow
    const vols=[meadow*(.078+.025*Math.sin(s)),lake*(.082+.043*Math.sin(1.8*s)),forest*(.034+.016*Math.cos(s)),.04,
      snow*(.06+.029*Math.sin(.53*s)),sea*(.056+.166*(.5+.5*Math.sin(1.26*s))**3),
      canyon*(.18+.073*Math.sin(.9*s)*Math.cos(.31*s)),sand*(.07+.045*Math.sin(1.5*s)),
      volcano*.29,rain*(.07+.04*Math.sin(.21*s)),ice*(.14+.052*Math.sin(.72*s))]
    this.beds.forEach((b,i)=>b.gain.setTargetAtTime(vols[i],t,.25))
    if(s>=this.next){
      const i=this.beat%melody.length,n=melody[i]
      if(n){
        weights.forEach((w,j)=>{
          if(w<.01)return
          const [scale,len,second,third]=instruments[j],f=hz(n)*scale
          const play=(freq:number,d:number,gain:number,end=freq)=>this.tone(freq,d,w*gain,0,end,'sine',true)
          play(f,len,.074)
          play(f*2,len*.65,.074*second)
          play(f*3,len*.52,.074*third)
          if(j===4||j===5)play(f*1.009,len,.023)
          if(j===6||j===7)play(f*1.5,.33,.12,f*.46)
          if(j===8||j===9)play(f*4.02,.43,.025)
        })
        if(i%4===0)this.tone(hz(bass[i>>3]+(i%8?7:0)),3.8,.066,0,undefined,'triangle',true)
      }
      this.next=s+(i%16===15?3.3:.53);this.beat++
    }
    if(s>this.chirp){
      this.chirp=s+2+Math.random()*3
      if(volcano>.05)for(let j=0;j<4;j++)this.tone(290+80*j,.17,.047*volcano,.17*j,770)
      if(ice>.05){this.air(3400,.12,.18*ice);this.tone(1190,.27,.034*ice,0,420)}
      if(rain+lake>.05)for(let j=0;j<2;j++)this.tone(365,.24,.05*(rain+lake),j*.25,190,'triangle')
      if(sea>.05)this.tone(1280,.52,.044*sea,0,670)
      if(canyon>.05)for(let j=0;j<3;j++)this.tone(432,.57,.035*canyon/(j+1),j*.44,360)
      if(meadow+rain>.05)for(let j=0;j<5;j++)this.tone(3200,.08,.01*(meadow+rain),j*.11,3900)
      if(forest+meadow>.4){
        const f=1480+Math.random()*700
        this.tone(f,.23,.034,0,f*1.55);this.tone(f*1.5,.29,.025,.18,f*1.14)
      }
    }
    if(g.active===this.lastLocal&&g.active!==-1&&g.elapsed>=this.localNext){
      const u=g.elapsed
      if(g.active===10){
        // Use game time for each echo, so pausing the album also pauses
        // the response. Do not sound the whistle again on a restored view.
        const at=this.localNext
        this.localNext=at===0?.85:at===.85?1.65:Infinity
        if(u-at<.3){
          const gain=at===0?1:at===.85?.61:.36
          this.tone(495,.79,.18*gain,0,531)
          this.tone(745,.72,.076*gain,.044,794)
          this.air(1670,.6,.16*gain)
        }
        return
      }
      switch(g.active){
        case 0:this.air(580,.91,.21);this.tone(186,.64,.06,0,144,'triangle');break
        case 1:case 3:for(let j=0;j<3;j++)this.air(1330,.3,g.active===1?.095:.21,.21*j);break
        case 2:this.tone(360+Math.random()*250,.16,.058,0,920);this.air(2200,.3,.105);break
        case 6:if(u<2.5)this.air(3900,.51,.16);else this.tone(988,.86,.036,0,1320);break
        case 7:this.tone(hz([79,83,86,88,91][Math.floor(u*2.1)%5]),2.3,.054);break
        case 8:this.air(1480,.38,.19);this.tone(1090,.28,.04,.08,670);break
        case 9:this.tone(680,.12,.053,0,1150);this.air(2600,.12,.085,.17);break
        case 13:this.tone(112,1.8,.12,0,88);break
        case 16:this.tone(510,.21,.065,0,270,'triangle');break
        case 19:this.air(1550,.87,.21);break
        case 11:this.tone(hz([67,71,74,79][Math.floor(u*1.7)%4]),2.9,.047);break
        default:this.tone(hz([76,79,83,86,91,88][Math.floor(u*1.86)%6]),1.6,.052)
      }
      this.localNext=u+(u<5?.55:1.9)+Math.random()*.4
    }
  }
}
