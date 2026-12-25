import {Run,entrance,duration as runDuration} from './caves'
import {restoreSchool,take,today,type School,type Token} from './classroom'
import {grippable,columnAt,columnStep,wall,high} from './climbing'
import {collect,duration,names as fruitNames,nearest,restoreHarvest,type Collectible,type Harvest} from './fruit'
import type {Copy} from './language'
import {areas, near, regions, start, spots, saveKey, smooth, type Point} from './places'
import {climbFace,snowBase,canStand, canTravel, flightHeight, heightAt, isMountain, isWater, landingAt, nearBank, shoreTransfer, surface, type Travel} from './world'
import {clear,route} from './nav'
import {readTrip,type Trip} from './save'

// Travel equipment is independent of the balcony. During a change the old
// equipment stays selected until the new one can support the castle.
export type Mode = 'idle'|'walking'|'opening'|'viewing'|'closing'
type Change = {flightGoal?:Point,from:Travel,to:Travel,progress:number,duration:number,origin:Point,end:Point,yaw:number,turn:number}
export type Cue = 'step'|'steam'|'exhale'|'claws'|'grip'|'wood'|'inflate'|'paddle'|'splash'|'rotor'|'open'|'close'|'slide'|'lock'|'land'|'card'|'all'|'page'|'spot'|'hint'
export const stepLength=1.1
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
  run?:Run
  cancelCommand=()=>{}
  runAction(key:string){
    if(!this.run)return
    const exit=this.run.press(key)
    if(exit>=0)this.leave(exit)
  }
  get cave(){return entrance(this.x,this.z)}
  get canEnter(){return this.canMove&&this.travel==='walk'&&!this.openness&&!!this.cave}
  private enter(){
    const cave=this.cave
    if(!cave||!this.canEnter)return
    this.halt();this.resetKeys();this.invalid=null;this.boosting=false
    this.help=false;this.messageUntil=0
    // Keep the world pose at the door. Every lifecycle save uses this pose.
    this.x=cave.x;this.z=cave.z;this.yaw=Math.PI
    this.save()
    this.cancelCommand()
    this.run=new Run(cave)
    this.speak(cave.name);this.speak('左右换道，上跳，下滑',true)
  }
  private leave(exit:number){
    const {cave}=this.run!
    this.cancelCommand()
    this.run=undefined
    this.resetKeys()
    const dest=cave.exits[exit]??cave
    this.x=dest.x;this.z=dest.z
    // Face an unobstructed stretch of ground, even on a narrow mountain path.
    const dirs=[Math.PI,0,Math.PI/2,-Math.PI/2,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4]
    this.yaw=dirs.find(a=>clear(dest,{x:dest.x-4*Math.sin(a),z:dest.z-4*Math.cos(a)}))??Math.PI
    this.stoppedAt=-Infinity
    this.save()
    if(exit===3)this.notify('通关啦！',3)
    else if(exit<0)this.notify('生命耗尽，回到洞口',3)
    else this.cue('land',-1)
  }
  school!:School
  practice?:(p:Token)=>void
  jumping=0
  command(word:string){
    if(this.busy||this.paused||this.waiting)return
    switch(word){
      case 'fast':if(!this.boosting)this.toggleBoost();break
      case 'stop':this.ignoreHeld();this.halt();break
      case 'up':if(this.travel!=='fly')this.switchTravel('fly');break
      case 'down':if(this.travel==='fly')this.switchTravel('fly');break
      case 'open':if(this.mode!=='viewing')this.toggle();break
      case 'close':if(this.mode==='viewing')this.toggle();break
      case 'jump':
        if(this.travel!=='walk'||this.mode==='viewing')return this.notify('站在地上才能跳哦')
        this.ignoreHeld();this.halt(true);this.jumping=1;this.cue('steam',-1)
    }
  }
  refreshDay(){
    if(today()>this.school.day&&!this.busy&&!this.waiting){
      this.school=restoreSchool(this.school,this.pos)
      this.save()
    }
  }
  entry:'play'|'resume'|'error'|'temporary'='play'
  mode:Mode='idle'
  travel:Travel='walk'
  change:Change|null=null
  x=start.x;z=start.z;yaw=0
  private safe={...start,yaw:0}
  private byBank=false
  path:Point[]=[]
  time=0;distance=0;openness=0;elapsed=0
  stoppedAt=-Infinity
  private pivotDistance=0
  // Turning on the spot needs short alternating steps. Keep the path
  // distance independent for navigation, the paddle wheels and saves.
  get stepDistance(){
    if(this.run)return this.run.elapsed*4
    return this.travel==='walk'||this.travel==='climb'?this.distance+this.pivotDistance:this.distance
  }
  needsHarvestSave=false
  harvest!:Harvest
  bag=false
  picking?:{target:Collectible,elapsed:number,startedAt:number}
  get paused(){return this.album||this.bag}
  get nearby(){
    if(!this.canMove||this.travel==='climb')return
    if(this.travel==='walk'){
      const p=nearest(this.school.items,this.pos)??nearest(this.school.balloons,this.pos)
      if(p)return p
    }
    return nearest(this.travel==='walk'?this.harvest.fruit:this.harvest.wildlife,this.pos,this.travel)
  }
  pickFruit(){
    const target=this.nearby
    if(!target)return
    this.ignoreHeld();this.invalid=null;this.halt(true)
    if(fruitNames.some(name=>name===this.message))this.messageUntil=0
    this.picking={target,elapsed:0,startedAt:performance.now()}
  }
  openBag(){
    if(this.waiting||this.busy||this.paused)return
    this.halt();this.ignoreHeld();this.bag=true
  }
  locked=-1;album=false;albumPage=1;detail=-1;cards=new Set<number>()
  failed=false;help=true;message:Copy='';messageUntil=0
  private stable?:Trip
  private previous=''
  private nextSave=5
  savedUntil=0
  newCard=-1;cardTime=0;invalid:(Point & {until:number})|null=null
  held=new Set<string>();blocked=new Set<string>()
  speak:(key:Copy,queue?:boolean)=>void=()=>{}
  cue:(c:Cue,spot:number)=>void=()=>{}
  get pos(){return {x:this.x,z:this.z}}
  get region(){
    const blend=regions(this.x,this.z)
    return areas[blend.indexOf(Math.max(...blend))]
  }
  // 120 units: spend the multiplier per second, recover two per second.
  energy=120
  multiplier=2
  boosting=false
  get speed(){return speeds[this.travel]*(this.boosting?this.multiplier:1)}
  setMultiplier(value:number){
    if(value<1||value>5||!Number.isInteger(value*2))return
    this.multiplier=value
    if(value===1)this.boosting=false
    else if(this.message==='请将助推倍速调至 1 倍以上')this.messageUntil=0
  }
  refillBoost(){
    if(!this.onMainMap)return
    if(this.message==='能量已耗尽，恢复后可再次开启')this.messageUntil=0
    if(this.energy===120)return
    this.energy=120
    this.save()
  }
  rewardRepeat(percent:number){
    this.energy=Math.min(120,this.energy+120*percent/100)
    this.save()
  }
  toggleBoost(){
    if(!this.onMainMap||this.busy)return
    if(this.multiplier===1)return this.notify('请将助推倍速调至 1 倍以上')
    if(!this.energy)return this.notify('能量已耗尽，恢复后可再次开启')
    if(this.message==='能量已耗尽，恢复后可再次开启')this.messageUntil=0
    this.boosting=!this.boosting
  }
  get waiting(){return this.entry==='resume'||this.entry==='error'}
  get canMove(){return !this.run&& !this.waiting&&!this.paused&&!this.jumping&&!this.picking&&!this.change&&(this.mode==='idle'||this.mode==='walking')}
  get active(){return this.mode==='viewing'?this.locked:-1}
  get hint(){return this.canMove?this.scenery():-1}
  private scenery(){
    if(this.travel==='walk'||this.travel==='climb'&&canStand(this.x,this.z))return near(this.x,this.z)
    return -1
  }
  get busy(){return !!this.run|| !!this.jumping|| !!this.picking|| !!this.change||this.mode==='opening'||this.mode==='closing'}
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
  get balconyReason():Copy{
    if(this.travel==='fly')return '先降落，再打开阳台'
    if(this.travel==='climb'&&!canStand(this.x,this.z))return '爬到平地再打开阳台吧'
    return ''
  }
  constructor(){this.load()}
  private load(){
    const trip=readTrip()
    this.school=restoreSchool(trip&&trip!=='error'?trip.school:undefined,trip&&trip!=='error'?trip:start)
    this.harvest=restoreHarvest(trip&&trip!=='error'?trip.harvest:undefined)
    if(trip==='error'){this.entry='error';return}
    this.entry=trip?'resume':'play'
    if(trip){
      this.needsHarvestSave=JSON.stringify(trip.school)!==JSON.stringify(this.school)||JSON.stringify(trip.harvest)!==JSON.stringify(this.harvest)
      this.x=trip.x;this.z=trip.z;this.yaw=trip.yaw
      this.safe=trip.safe;this.travel=trip.travel;this.help=trip.help
      this.cards=trip.cards
      this.energy=trip.energy
      if(trip.open){
        this.mode='viewing';this.openness=1
        const id=this.scenery()
        this.locked=this.cards.has(id)?id:-1
        this.elapsed=12 // show the settled vista, never replay the entrance or reward
      }
      if(trip.reason)this.notify(trip.reason,4)
    }
    this.previous=JSON.stringify(this.snapshot())
  }
  retry(){if(this.entry==='error')this.load()}
  temporary(){if(this.entry==='error')this.entry='temporary'}
  resume(){
    if(this.entry!=='resume')return
    this.entry='play'
    if(this.active>=0)this.cue('spot',this.active)
  }
  private snapshot():Trip{
    if((this.travel==='walk'||this.travel==='climb')&&canStand(this.x,this.z)){
      this.safe={...this.pos,yaw:this.yaw}
    }
    return {school:this.school,energy:this.energy,harvest:this.harvest,version:2,...this.pos,y:this.baseY,yaw:this.yaw,travel:this.travel,open:this.mode==='viewing',
      safe:this.safe,cards:[...this.cards],moved:!this.help}
  }
  save(){
    if(this.entry!=='play')return
    // Every transition takes its snapshot before the first frame. Even a
    // lifecycle event halfway across a beach must write that exact pose.
    if(!this.busy)this.stable=this.snapshot()
    if(!this.stable)return
    const data=JSON.stringify({...this.stable,energy:this.energy})
    try{
      localStorage.setItem(saveKey,data)
      if(this.failed||data!==this.previous)this.savedUntil=this.time+1.65
      this.previous=data;this.failed=false
    }catch{this.failed=true;this.savedUntil=0}
  }
  notify(text:Copy,seconds=1.6){
    if(this.message!==text||this.messageUntil<=this.time)this.speak(text)
    this.message=text;this.messageUntil=this.time+seconds
  }
  resetKeys(){this.held.clear();this.blocked.clear()}
  ignoreHeld(){for(const k of this.held)this.blocked.add(k)}
  halt(saveAtRest=false){
    this.path=[]
    if(this.mode==='walking'&&(this.travel==='walk'||this.travel==='climb')){
      this.stoppedAt=this.time
      this.cue('exhale',-1)
    }
    if(this.mode==='walking'||saveAtRest){this.mode='idle';this.save()}
  }
  get canReturn(){return this.onMainMap}
  get onMainMap(){return !this.run&& !this.waiting&&!this.paused}
  returnToStart(){
    if(!this.canReturn)return
    this.ignoreHeld()
    this.path=[];this.invalid=null;this.change=null
    this.jumping=0;this.picking=undefined;this.byBank=false
    this.mode='idle';this.travel='walk';this.boosting=false
    this.openness=0;this.elapsed=0;this.locked=-1
    this.newCard=-1;this.messageUntil=0;this.stoppedAt=-Infinity
    this.x=start.x;this.z=start.z;this.yaw=0
    // Snapshot the settled walking pose and its safe footing together.
    this.save()
  }
  openAlbum(){
    if(this.waiting||this.busy||this.paused)return
    this.halt();this.ignoreHeld();this.album=true;this.detail=-1;this.cue('page',-1)
  }
  turnPage(page:number){
    if(!this.album||this.detail!==-1||page===this.albumPage||!(Number.isInteger(page)&&page>=1&&page<=4))return
    this.albumPage=page;this.cue('page',-1)
  }
  back(){
    if(this.bag){this.bag=false;this.ignoreHeld();return}
    if(!this.album)return
    if(this.detail!==-1)this.detail=-1
    else {this.album=false;this.ignoreHeld()}
    this.cue('page',-1)
  }
  reason(action:Travel):Copy{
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
    if(action==='climb'){
      const col=columnAt(this.x,this.z)
      if(col&&!grippable(col))return '这根柱子太细啦'
      return climbFace(this.x,this.z)?'':'靠近山或粗柱再试试'
    }
    return shoreTransfer(this.travel,this.x,this.z)?'':'先到水边的沙滩吧'
  }
  flyTo(p:Point){
    if(!this.onMainMap||[...this.held].some(k=>movement[k]))return
    if(this.change?.to==='fly'){
      this.change.flightGoal=p
    }else if(this.travel==='fly'){
      this.target(p)
    }else{
      this.switchTravel('fly',p)
    }
  }
  switchTravel(action:Travel,flightGoal?:Point){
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
    this.change={flightGoal,from,to,progress:0,duration,origin:this.pos,end,yaw:this.yaw,turn:Math.atan2(Math.sin(angle),Math.cos(angle))}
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
    this.speak(c.from==='fly'?(c.to==='swim'?'已降落到水面':'已降落到地面'):
      ({walk:'开始行走啦',fly:'我们起飞啦',swim:'开始游泳啦',climb:'开始攀爬啦'} as const)[c.to])
    this.travel=c.to;this.change=null;this.ignoreHeld();this.byBank=false
    if(c.flightGoal)this.target(c.flightGoal)
    if(c.origin.x!==c.end.x||c.origin.z!==c.end.z)this.help=false
    this.save()
    if(this.hint>=0)this.cue('hint',this.hint)
  }
  toggle(){
    if(this.waiting||this.paused||this.busy)return
    this.invalid=null;this.ignoreHeld();this.messageUntil=0
    if(this.canMove){
      this.halt(true)
      if(this.balconyReason){this.notify(this.balconyReason);return}
      this.locked=this.hint;this.mode='opening';this.cue('open',-1)
    }else{
      this.save();this.mode='closing';this.locked=-1;this.cue('close',-1)
    }
  }
  requestMove(){
    if(this.waiting||this.paused||this.busy)return false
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
    if(this.waiting||this.held.has(k))return
    if(this.run){
      this.runAction(k)
      if(this.run)this.held.add(k)
      return
    }
    if(k==='KeyE')return this.enter()
    this.held.add(k)
    if(k==='Space'){this.toggle();return}
    // A short key tap during takeoff must also cancel the pending trip.
    if(this.change?.flightGoal&&(movement[k]||travelKeys[k]))delete this.change.flightGoal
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
        const pillar=columnAt(p.x,p.z)
        const from=surface('walk',this.x,this.z),to=surface('walk',p.x,p.z)
        if(from!==to&&(to==='cloud'||from==='cloud'))this.notify('选起飞，飞到对面吧')
        else if(isWater(p.x,p.z)||from!==to&&(from==='island'||to==='island'||from==='school'||to==='school'))this.notify('先在岸边的沙滩选游泳吧')
        else if(pillar&&!grippable(pillar))this.notify('这根柱子太细啦')
        else if(isMountain(p.x,p.z)||pillar)this.notify('靠近山壁或粗柱后选攀爬吧')
        else this.speak('这里暂时无法到达')
      }else if(this.travel==='swim')this.notify('沿岸找一找浅色沙滩')
      else this.speak('这里暂时无法到达')
    }
  }
  tick(dt:number){
    if(this.waiting||this.paused)return
    if(this.run){
      const r=this.run,gate=r.gate,hearts=r.hearts
      this.time+=dt
      r.tick(dt)
      if(r.gate>=0&&gate!==r.gate)this.speak(r.cave.signs[r.gate])
      if(hearts!==r.hearts)this.cue('land',-1)
      if(!r.hearts)this.leave(-1)
      else if(r.elapsed+1e-7>=runDuration)this.leave(3)
      if(this.time>=this.nextSave){this.save();this.nextSave+=5}
      return
    }
    // Split the final boosted frame so the remaining time runs at normal speed.
    if(this.boosting&&this.canMove&&this.energy/this.multiplier<dt-1e-10){
      const left=this.energy/this.multiplier
      this.tick(left)
      this.tick(dt-left)
      return
    }
    this.time+=dt
    const before=this.distance,enabled=this.boosting
    if(this.jumping)this.jumping=Math.max(0,this.jumping-dt)
    else if(this.picking){
      this.picking.elapsed+=dt
      if(this.picking.elapsed+1e-9>=duration){
        const {target}=this.picking
        if(target.kind<0)take(this.school,target as Token)
        else this.harvest=collect(this.harvest,target)
        this.picking=undefined
        this.save()
        if(target.kind<0)this.practice?.(target as Token)
        else this.notify(fruitNames[target.kind])
      }
    }else this.advance(dt)
    if(this.distance===before||!enabled)
      this.energy=Math.min(120,this.energy+120*dt/300)
    if(this.time+1e-7>=this.nextSave){
      this.save()
      this.nextSave+=5
    }
  }
  private advance(dt:number){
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
        const earned=id>=0&&!this.cards.has(id)
        if(earned)this.cards.add(id)
        if(!earned)this.speak('阳台打开啦')
        else if(this.cards.size<spots.length)this.speak('阳台打开啦，收到一张新明信片')
        this.save()
        if(id>=0)this.cue('spot',id)
        if(earned){
          this.newCard=id;this.cardTime=this.time;this.albumPage=id<6?1:id<12?2:id<16?3:4
          this.cue('card',id)
          if(this.cards.size===spots.length){this.cue('all',id);this.notify('二十处风景，都带回家啦',3.6)}
        }
      }
      return
    }
    if(this.mode==='closing'){
      const prev=this.openness
      this.openness=Math.max(0,this.openness-dt/2)
      if(prev>.55&&this.openness<=.55)this.cue('open',-1)
      if(this.openness<=1e-7){
        this.speak('阳台收好啦')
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
    const climbing=this.travel==='climb'
    const col=climbing?columnAt(this.x,this.z):undefined
    let scale=1
    if(col&&(dx||dz)){
      if(!goal){
        const pos=columnStep(col,this.pos,dx,dz,this.speed*dt)
        if(pos.blocked)this.notify('这里站不下，往旁边或下面爬吧')
        dx=pos.x-this.x;dz=pos.z-this.z
      }else{
        const end=wall(col,goal.x,goal.z)
        const rise=(Math.min(1,Math.max(0,end.t))-Math.min(1,Math.max(0,wall(col,this.x,this.z).t)))*high(col)
        scale=Math.max(1,Math.abs(rise)/Math.max(1e-8,Math.hypot(dx,dz)))
      }
    }else if(climbing&&!goal&&(dx||dz)){
      const face=climbFace(this.x,this.z)
      if(face){
        const x=this.x-face.x,z=this.z-(face===snowBase?-216:face.z)
        // A projected click near the middle of a deck may be a few cm
        // off-centre. Down on level ground leads south, not to a random face.
        const angle=dz>0&&canStand(this.x,this.z)&&Math.hypot(x,z)<5?0:Math.atan2(x,z)
        const sin=Math.sin(angle),cos=Math.cos(angle)
        if(dz<0&&Math.hypot(x,z)<.1){this.halt();return}
        ;[dx,dz]=[dx*cos+dz*sin,dz*cos-dx*sin]
      }
    }
    const len=Math.hypot(dx,dz),step=Math.min(len,this.speed*dt/scale)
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
    const wasSafe=climbing&&canStand(this.x,this.z),willBeSafe=climbing&&canStand(nx,nz)
    if(wasSafe&&!willBeSafe)this.save()
    const foot=Math.floor(this.stepDistance/stepLength)
    const turn=Math.atan2(-dx,-dz)-this.yaw
    let rotation=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*13))
    if(this.travel==='walk'||climbing){
      // Translation follows the key immediately. Limit only the turn rate
      // so a planted pair can pivot before the next pair lands.
      const angle=Math.min(Math.abs(rotation),dt*4.5)
      rotation=Math.sign(rotation)*angle
      this.pivotDistance+=1.72*Math.max(0,angle-dt*.74)
    }
    this.yaw+=rotation
    if(this.boosting){
      this.energy-=dt*this.multiplier
      if(this.energy<1e-9){
        this.energy=0
        this.boosting=false
        this.notify('能量已耗尽，恢复后可再次开启')
      }
    }
    const travelled=col?Math.hypot(step,heightAt(nx,nz)-this.baseY):step
    this.x=nx;this.z=nz;this.mode='walking';this.help=false
    if(!wasSafe&&willBeSafe)this.save()
    if(this.travel==='swim'){
      const bank=nearBank(nx,nz)&&!shoreTransfer('swim',nx,nz)
      if(bank&&!this.byBank)this.notify('沿岸找一找浅色沙滩')
      this.byBank=bank
    }
    this.distance+=travelled
    if(Math.floor(this.stepDistance/stepLength)!==foot){
      if(this.travel==='walk'||climbing){
        this.cue(climbing?(col?.kind==='wood'?'wood':'grip'):'step',-1)
        this.cue('steam',-1)
      }
      if(this.travel==='swim')this.cue('paddle',-1)
    }
    if(this.hint!==oldHint&&this.hint>=0)this.cue('hint',this.hint)
    if(goal&&len<=step+1e-7){this.path.shift();if(!this.path.length)this.halt()}
  }
}
