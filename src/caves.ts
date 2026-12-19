import type {Point} from './places'
import type {caveLines} from './caveLines'

type Line=keyof typeof caveLines
export type Cave=Point & {
  name:Line, icon:string, tint:number, signs:Line[], exits:Point[], pattern:string
}
// Each digit pair is lane (0..2), obstacle (0:solid, 1:jump, 2:slide).
function cave(name:Line,icon:string,tint:number,x:number,z:number,signs:Line[],points:number[][],pattern:string):Cave{
  return {name,icon,tint,x,z,signs,exits:points.map(([x,z])=>({x,z})),pattern}
}
export const caves=[
  cave('巨木洞穴','🌳',0x367559,14,-68,['左转，溪边树桩','右转，林间木桥北端','左转，幽谷外草地'],
    [[-17,-61],[96,-49],[47,-66],[-33,-99]],'10 11 12 20 01 22'),
  cave('冰晶隧道','❄',0x337aa5,-175,-311,['左转，雪松坡脚','右转，冰溪石滩','左转，雪线下平台'],
    [[-48,-138],[-95,-248],[-95,-350],[-175,-390]],'11 02 10 22 21 00'),
  cave('回声矿洞','🪨',0x9a503a,-185,12,['左转，峡谷河边','右转，半山腰步道','左转，石桥西端'],
    [[-274,20],[-217,27],[-323,6],[-185,-40]],'12 21 00 11 02 10'),
  cave('流沙遗迹','🏜',0xb87724,-790,469,['左转，沙丘背风坡','右转，绿洲外棕榈林','左转，古道石柱旁'],
    [[-885,550],[-700,410],[-835,509],[-910,529]],'10 02 21 12 00 11'),
  cave('熔岩洞穴','🌋',0xa2372b,780,-446,['左转，冷却岩台','右转，温泉外石径','左转，黑岩坡道'],
    [[715,-414],[677,-394],[746,-430],[780,-539]],'11 20 02 10 12 01')
]
export const gates=[36,72,108],duration=144
export const side=(i:number)=>i===1?1:-1
export const entrance=(x:number,z:number)=>caves.find(c=>Math.hypot(x-c.x,z-c.z)<=4)
export class Run {
  elapsed=0
  lane=0
  offset=0
  hearts=3
  hit=-2
  action=''
  started=-2
  next=0
  obstacles:{at:number,lane:number,kind:number}[]=[]
  constructor(readonly cave:Cave){
    const pairs=cave.pattern.split(' ')
    for(let q=0;q<4;q++)for(let i=0;i<6;i++){
      const pair=pairs[(i+q)%6]
      this.obstacles.push({at:q*36+6+i*4.4,lane:(+pair[0]+q)%3-1,kind:+pair[1]})
    }
  }
  get gate(){return gates.findIndex(t=>this.elapsed>=t-6&&this.elapsed<=t+1e-7)}
  get ready(){return this.gate>=0&&this.elapsed+1e-7>=gates[this.gate]-2}
  get phase(){return Math.min(1,(this.elapsed-this.started)/1.25)}
  press(code:string){
    const dir=code==='ArrowLeft'?-1:code==='ArrowRight'?1:0
    if(dir){
      if(this.lane!==dir)this.lane+=dir
      else if(this.ready&&side(this.gate)===dir)return this.gate
    }else if(this.phase===1&&(code==='ArrowUp'||code==='ArrowDown')){
      this.action=code
      this.started=this.elapsed
    }
    return -1
  }
  tick(dt:number){
    this.elapsed+=dt
    if(this.phase===1)this.action=''
    this.offset+=Math.sign(this.lane-this.offset)*Math.min(dt*5,Math.abs(this.lane-this.offset))
    const o=this.obstacles[this.next]
    if(o&&this.elapsed>=o.at){
      this.next++
      const dodged=this.phase>.06&&this.phase<.94&&
        ((o.kind===1&&this.action==='ArrowUp')||(o.kind===2&&this.action==='ArrowDown'))
      if(o.lane===this.lane&&!dodged){this.hearts--;this.hit=this.elapsed}
    }
  }
}
