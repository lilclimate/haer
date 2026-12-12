import {near, start, spots, saveKey, type Point} from './places'
import {canStand} from './world'
import {route} from './nav'

export type Mode = 'idle'|'walking'|'opening'|'viewing'|'closing'
export type Cue = 'step'|'steam'|'open'|'close'|'slide'|'lock'|'land'|'card'|'all'|'page'|'spot'|'hint'
export const movement:Record<string,[number,number]>={
  ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],
  ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]
}
export class Journey {
  mode:Mode='idle'
  x=start.x;z=start.z;yaw=0
  path:Point[]=[]
  time=0;distance=0;openness=0;elapsed=0;speed=1.75
  locked=-1;album=false;detail=-1;cards=new Set<number>()
  failed=false;help=true;message='';messageUntil=0
  newCard=-1;cardTime=0;invalid:(Point & {until:number})|null=null
  held=new Set<string>();blocked=new Set<string>()
  cue:(c:Cue,spot:number)=>void=()=>{}
  get pos(){return {x:this.x,z:this.z}}
  get walkingForm(){return this.mode==='idle'||this.mode==='walking'}
  get active(){return this.mode==='viewing'?this.locked:-1}
  get hint(){return this.walkingForm?near(this.x,this.z):-1}
  get busy(){return this.mode==='opening'||this.mode==='closing'}
  get destination(){return this.path.at(-1)}
  constructor(){
    let raw
    try{raw=localStorage.getItem(saveKey)}catch{this.failed=true}
    if(!raw)return
    try{
      const d=JSON.parse(raw)
      if(Array.isArray(d.cards))for(const i of d.cards)if(Number.isInteger(i)&&spots[i])this.cards.add(i)
      if(Number.isFinite(d.x)&&Number.isFinite(d.z)&&canStand(d.x,d.z)){
        this.x=d.x;this.z=d.z
        if(Number.isFinite(d.yaw))this.yaw=d.yaw
      }
      this.help=d.moved!==true&&!this.cards.size
    }catch{/* A truncated JSON file starts a fresh trip. */}
  }
  save(){
    try{
      localStorage.setItem(saveKey,JSON.stringify({...this.pos,yaw:this.yaw,cards:[...this.cards],moved:!this.help}))
      this.failed=false
    }catch{this.failed=true}
  }
  notify(text:string,seconds=1.6){this.message=text;this.messageUntil=this.time+seconds}
  resetKeys(){this.held.clear();this.blocked.clear()}
  ignoreHeld(){for(const k of this.held)this.blocked.add(k)}
  halt(){
    this.path=[]
    if(this.mode==='walking'){this.mode='idle';this.save()}
  }
  openAlbum(){
    if(this.busy||this.album)return
    this.halt();this.ignoreHeld();this.album=true;this.detail=-1;this.cue('page',-1)
  }
  back(){
    if(!this.album)return
    if(this.detail!==-1)this.detail=-1
    else {this.album=false;this.ignoreHeld()}
    this.cue('page',-1)
  }
  toggle(){
    if(this.album||this.busy)return
    this.invalid=null;this.ignoreHeld();this.messageUntil=0
    if(this.walkingForm){
      this.path=[];this.locked=this.hint;this.mode='opening';this.save();this.cue('open',-1)
    }else{
      this.mode='closing';this.locked=-1;this.cue('close',-1)
    }
  }
  requestMove(){
    if(this.album||this.busy)return false
    if(this.mode==='viewing'){this.notify('先收起阳台，再出发');return false}
    return true
  }
  direction(){
    let dx=0,dz=0
    for(const k of this.held)if(!this.blocked.has(k)&&movement[k]){
      dx+=movement[k][0];dz+=movement[k][1]
    }
    return [dx,dz]
  }
  press(k:string){
    if(this.held.has(k))return
    this.held.add(k)
    if(k==='Space'){this.toggle();return}
    if(movement[k]){
      if(!this.requestMove()){this.blocked.add(k);return}
      this.path=[];this.invalid=null
    }
  }
  release(k:string){
    this.held.delete(k);this.blocked.delete(k)
    if(movement[k]&&!this.album&&!this.path.length&&!this.direction().some(Boolean))this.halt()
  }
  target(p:Point,blocked=false){
    if(!this.requestMove()||[...this.held].some(k=>movement[k]))return
    this.path=blocked?[]:route(this.pos,p)
    this.invalid=null
    if(!this.path.length){this.halt();this.invalid={...p,until:this.time+.86}}
  }
  tick(dt:number){
    if(this.album)return
    this.time+=dt
    if(this.invalid&&this.time>=this.invalid.until)this.invalid=null
    if(this.mode==='opening'){
      const prev=this.openness
      this.openness=Math.min(1,this.openness+dt/2)
      if(prev<.4&&this.openness>=.4)this.cue('slide',-1)
      if(this.openness>=1-1e-7){
        this.mode='viewing';this.openness=1;this.elapsed=0
        this.cue('lock',-1)
        const id=this.locked
        if(id>=0){
          this.cue('spot',id)
          if(!this.cards.has(id)){
            this.cards.add(id);this.save()
            this.newCard=id;this.cardTime=this.time
            this.cue('card',id)
            if(this.cards.size===6){this.cue('all',id);this.notify('六处风景，都带回家啦',3.6)}
          }
        }
      }
      return
    }
    if(this.mode==='closing'){
      const prev=this.openness
      this.openness=Math.max(0,this.openness-dt/2)
      if(prev>.55&&this.openness<=.55)this.cue('open',-1)
      if(this.openness<=1e-7){
        this.openness=0;this.mode='idle';this.ignoreHeld();this.cue('land',-1);this.save()
      }
      return
    }
    if(this.mode==='viewing'){this.elapsed+=dt;return}
    const oldHint=this.hint
    let [dx,dz]=this.direction()
    const goal=this.path[0]
    if(goal){dx=goal.x-this.x;dz=goal.z-this.z}
    const len=Math.hypot(dx,dz),step=Math.min(len,this.speed*dt)
    if(len<1e-8){
      if(goal)this.path.shift()
      if(!this.path.length)this.halt()
      return
    }
    const nx=this.x+dx/len*step,nz=this.z+dz/len*step
    if(!canStand(nx,nz)){
      if(goal)this.invalid={...this.destination!,until:this.time+.86}
      this.halt();return
    }
    const turn=Math.atan2(-dx,-dz)-this.yaw
    this.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*13))
    this.x=nx;this.z=nz;this.mode='walking';this.help=false
    const foot=Math.floor(this.distance/1.1)
    this.distance+=step
    if(Math.floor(this.distance/1.1)!==foot){
      this.cue('step',-1);if(foot%2===0)this.cue('steam',-1)
    }
    if(this.hint!==oldHint&&this.hint>=0)this.cue('hint',this.hint)
    if(goal&&len<=step+1e-7){this.path.shift();if(!this.path.length)this.halt()}
  }
}
