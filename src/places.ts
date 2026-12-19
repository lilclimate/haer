export const areas = ['青青草坡','蓝色湖畔','神秘森林','北方雪山','东南海岸','西部峡谷','西南沙漠绿洲','东北火山温泉','南部热带雨林与珊瑚群岛','极北冰原'] as const
export type Point = {x:number,z:number}
export const start = {x:0,z:32}
export const spots = [
  {x:-5,z:21,r:2.55,name:'风车山丘'},
  {x:-94,z:20,r:3.2,name:'彩色花田'},
  {x:10,z:24,r:2.3,name:'月牙湖'},
  {x:105,z:20,r:2.4,name:'白石码头'},
  {x:-39,z:-62,r:2.9,name:'巨树花园'},
  {x:63,z:-60,r:3.1,name:'萤火虫谷'},
  {x:-40,z:-171,r:3,name:'雪松小屋'},
  {x:-40,z:-216,r:3,name:'冰晶雪峰'},
  {x:284,z:98,r:3,name:'海边灯塔'},
  {x:284,z:174,r:3,name:'贝壳海岛'},
  {x:-306,z:16,r:3,name:'回声山谷'},
  {x:-340,z:-25,r:3,name:'云端高台'},
  {x:-720,z:410,r:4,name:'绿洲泉眼'},
  {x:-910,z:550,r:4,name:'鸣沙丘'},
  {x:690,z:-400,r:4,name:'雾中温泉'},
  {x:780,z:-490,r:3,name:'火山口观景台'},
  {x:0,z:320,r:4,name:'林中瀑布'},
  {x:0,z:550,r:4,name:'海龟环礁'},
  {x:-320,z:-580,r:4,name:'蓝冰洞'},
  {x:-320,z:-750,r:4,name:'冰山之巅'},
] as const
export function near(x:number,z:number){
  return spots.findIndex(s=>(s.x-x)**2+(s.z-z)**2<=s.r*s.r)
}
export const clamp=(v:number,low=0,high=1)=>Math.max(low,Math.min(high,v))
export const smooth=(v:number)=>clamp(v)**2*(3-2*clamp(v))
export function regions(x:number,z:number){
  const forest=smooth((-z-10-Math.max(0,x*.18))/22)
  const lake=smooth((x+1)/12)*(1-forest)
  const snow=smooth((-z-95)/32)
  const canyon=smooth((-x-112)/40)*(1-snow)
  const coast=smooth(Math.max((x-130)/48,(z-68)/56))*(1-snow-canyon)
  const original=1-snow-canyon-coast
  const ice=smooth((-z-440)/90)*(1-smooth((x-220)/130))
  const lava=(1-ice)*smooth((x-180)/170)*smooth((-z-15)/90)
  const south=smooth((z-140)/100)
  const desert=south*(1-smooth((x+440)/180))
  const jungle=south*smooth((x+440)/180)*(1-smooth((x-100)/140))
  const core=1-ice-lava-desert-jungle
  return [(1-forest-lake)*original*core,lake*original*core,forest*original*core,snow*core,coast*core,canyon*core,desert,lava,jungle,ice]
}
export function regionAt(x:number,z:number){
  const w=regions(x,z)
  return w.indexOf(Math.max(...w))
}
export const saveKey='haer.travel.v1'
