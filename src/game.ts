import {near, start, spots, saveKey, smooth, type Point} from './places'
import {canStand, canTravel, flightHeight, heightAt, isMountain, isWater, landingAt, nearBank, shoreTransfer, type Travel} from './world'
import {route} from './nav'

// Travel equipment is independent of the balcony. During a change the old
// equipment stays selected until the new one can support the castle.
export type Mode = 'idle'|'walking'|'opening'|'viewing'|'closing'
type Change = {from:Travel,to:Travel,progress:number,duration:number,origin:Point,end:Point,yaw:number,turn:number}
export type Cue = 'step'|'steam'|'claws'|'grip'|'inflate'|'paddle'|'splash'|'rotor'|'open'|'close'|'slide'|'lock'|'land'|'card'|'all'|'page'|'spot'|'hint'
export const movement:Record<string,[number,number]>={
  ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],
  ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]
}
export const travelKeys:Record<string,Travel>={
  Digit1:'walk',Digit2:'climb',Digit3:'swim',Digit4:'fly',
  Numpad1:'walk',Numpad2:'climb',Numpad3:'swim',Numpad4:'fly'
}
const speeds={walk:1.75,climb:1.55,swim:3.8,fly:7.5}
export class Journey {
  mode:Mode='idle'
  travel:Travel='walk'
  change:Change|null=null
  x=start.x;z=start.z;yaw=0
  private safe={...start,yaw:0}
  private byBank=false
  path:Point[]=[]
  time=0;distance=0;openness=0;elapsed=0
  locked=-1;album=false;detail=-1;cards=new Set<number>()
  failed=false;help=true;message='';messageUntil=0
  newCard=-1;cardTime=0;invalid:(Point & {until:number})|null=null
  held=new Set<string>();blocked=new Set<string>()
  cue:(c:Cue,spot:number)=>void=()=>{}
  get pos(){return {x:this.x,z:this.z}}
  get speed(){return speeds[this.travel]}
  get canMove(){return !this.change&&(this.mode==='idle'||this.mode==='walking')}
  get active(){return this.mode==='viewing'?this.locked:-1}
  get hint(){return this.canMove&&this.travel==='walk'?near(this.x,this.z):-1}
  get busy(){return !!this.change||this.mode==='opening'||this.mode==='closing'}
  get destination(){return this.path.at(-1)}
  get landing(){return landingAt(this.x,this.z)}
  get rotorSpeed(){
    const c=this.change
    if(c?.to==='fly')return smooth((c.progress-.26)/.17)
    if(c?.from==='fly')return 1-smooth((c.progress-.66)/.125)
    return this.travel==='fly'?1:0
  }
  get airborne(){
    const c=this.change
    if(c?.to==='fly')return smooth((c.progress-.38)/.54)
    if(c?.from==='fly')return 1-smooth((c.progress-.06)/.60)
    return this.travel==='fly'?1:0
  }
  get baseY(){
    const ground=Math.max(0,heightAt(this.x,this.z))
    return this.airborne ? ground+(flightHeight(this.x,this.z)-ground)*this.airborne : ground
  }
  get balconyReason(){
    if(this.travel==='fly')return '先降落，再打开阳台'
    if(this.travel==='climb'&&!canStand(this.x,this.z))return '爬到平地再打开阳台吧'
    return ''
  }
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
        this.safe={...this.pos,yaw:this.yaw}
      }
      this.help=d.moved!==true&&!this.cards.size
    }catch{/* A truncated JSON file starts a fresh trip. */}
  }
  save(){
    if(!this.change&&(this.travel==='walk'||this.travel==='climb')&&canStand(this.x,this.z)){
      this.safe={...this.pos,yaw:this.yaw}
    }
    try{
      localStorage.setItem(saveKey,JSON.stringify({...this.safe,cards:[...this.cards],moved:!this.help}))
      this.failed=false
    }catch{this.failed=true}
  }
  notify(text:string,seconds=1.6){this.message=text;this.messageUntil=this.time+seconds}
  resetKeys(){this.held.clear();this.blocked.clear()}
  ignoreHeld(){for(const k of this.held)this.blocked.add(k)}
  halt(saveAtRest=false){
    this.path=[]
    if(this.mode==='walking'||saveAtRest){this.mode='idle';this.save()}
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
  reason(action:Travel){
    if(this.mode==='viewing')return '先收起阳台，再出发'
    if(this.travel==='fly'){
      if(action!=='fly')return '先降落吧'
      return this.landing?'':'换个空旷的地方吧'
    }
    if(action===this.travel)return ''
    if(this.travel==='climb'){
      if(!canStand(this.x,this.z))return '先爬到平地'
      return action==='walk'?'':'先选行走，收起抓地爪'
    }
    if(action==='fly')return this.landing===this.travel?'':'换个空旷的地方吧'
    if(this.travel==='swim'){
      if(action!=='walk')return '先游到岸边'
      if(shoreTransfer(this.travel,this.x,this.z))return ''
      return nearBank(this.x,this.z)?'沿岸找一找浅色沙滩':'先游到岸边'
    }
    if(action==='climb')return canTravel('climb',this.x,this.z)?'':'先到山脚吧'
    return shoreTransfer(this.travel,this.x,this.z)?'':'先到湖边的沙滩吧'
  }
  switchTravel(action:Travel){
    if(!this.requestMove())return
    if(action===this.travel&&action!=='fly')return
    this.ignoreHeld();this.invalid=null;this.halt(true)
    const reason=this.reason(action)
    if(reason){this.notify(reason);return}
    const from=this.travel,to=from==='fly'?this.landing!:action
    const flight=from==='fly'||to==='fly'
    const crossing=!flight&&(from==='swim'||to==='swim')
    const end=crossing?shoreTransfer(from,this.x,this.z)!:this.pos
    const duration=flight?2.4:crossing?2:1.2
    const angle=crossing?Math.atan2(this.x-end.x,this.z-end.z)-this.yaw:0
    this.messageUntil=0
    this.change={from,to,progress:0,duration,origin:this.pos,end,yaw:this.yaw,turn:Math.atan2(Math.sin(angle),Math.cos(angle))}
    this.cue(flight?'rotor':to==='swim'?'inflate':from==='swim'?'splash':'claws',-1)
  }
  private advanceChange(c:Change,dt:number){
    const prev=c.progress
    c.progress=Math.min(1,c.progress+dt/c.duration)
    const u=smooth((c.progress-.22)/.50)
    this.yaw=c.yaw+c.turn*smooth(c.progress/.36)
    this.x=c.origin.x+(c.end.x-c.origin.x)*u
    this.z=c.origin.z+(c.end.z-c.origin.z)*u
    if(c.from==='fly'&&c.to==='swim'&&prev<.28&&c.progress>=.28)this.cue('inflate',-1)
    if(prev<.66&&c.progress>=.66){
      if(c.to==='swim')this.cue('splash',-1)
      if(c.to==='walk')this.cue('land',-1)
    }
    if(c.progress<1-1e-7)return
    this.travel=c.to;this.change=null;this.ignoreHeld();this.byBank=false
    if(c.origin.x!==c.end.x||c.origin.z!==c.end.z)this.help=false
    this.save()
    if(this.hint>=0)this.cue('hint',this.hint)
  }
  toggle(){
    if(this.album||this.busy)return
    this.invalid=null;this.ignoreHeld();this.messageUntil=0
    if(this.canMove){
      this.halt(true)
      if(this.balconyReason){this.notify(this.balconyReason);return}
      this.locked=this.hint;this.mode='opening';this.cue('open',-1)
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
    if(travelKeys[k]){this.switchTravel(travelKeys[k]);return}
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
    this.path=blocked&&this.travel!=='fly'?[]:route(this.pos,p,this.travel)
    this.invalid=null
    if(!this.path.length){
      this.halt();this.invalid={...p,until:this.time+.86}
      if(this.travel==='walk'){
        if(isWater(p.x,p.z))this.notify('先在岸边的沙滩选游泳吧')
        else if(isMountain(p.x,p.z))this.notify('先在山脚选爬山吧')
      }else if(this.travel==='swim')this.notify('沿岸找一找浅色沙滩')
    }
  }
  tick(dt:number){
    if(this.album)return
    this.time+=dt
    if(this.invalid&&this.time>=this.invalid.until)this.invalid=null
    if(this.change){this.advanceChange(this.change,dt);return}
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
        this.openness=0;this.mode='idle';this.ignoreHeld()
        this.cue(this.travel==='swim'?'lock':'land',-1);this.save()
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
    if(!canTravel(this.travel,nx,nz)){
      if(goal)this.invalid={...this.destination!,until:this.time+.86}
      this.halt();return
    }
    // A held key or a single click can traverse a whole mountain. Remember
    // BOTH edges of the platform even when the player never stops there.
    const climbing=this.travel==='climb'
    const wasSafe=climbing&&canStand(this.x,this.z),willBeSafe=climbing&&canStand(nx,nz)
    if(wasSafe&&!willBeSafe)this.save()
    const turn=Math.atan2(-dx,-dz)-this.yaw
    this.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*13))
    this.x=nx;this.z=nz;this.mode='walking';this.help=false
    if(!wasSafe&&willBeSafe)this.save()
    if(this.travel==='swim'){
      const bank=nearBank(nx,nz)&&!shoreTransfer('swim',nx,nz)
      if(bank&&!this.byBank)this.notify('沿岸找一找浅色沙滩')
      this.byBank=bank
    }
    const foot=Math.floor(this.distance/1.1)
    this.distance+=step
    if(Math.floor(this.distance/1.1)!==foot){
      if(this.travel==='walk'){this.cue('step',-1);if(foot%2===0)this.cue('steam',-1)}
      if(climbing)this.cue('grip',-1)
      if(this.travel==='swim')this.cue('paddle',-1)
    }
    if(this.hint!==oldHint&&this.hint>=0)this.cue('hint',this.hint)
    if(goal&&len<=step+1e-7){this.path.shift();if(!this.path.length)this.halt()}
  }
}
