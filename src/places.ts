export const areas = ['青青草坡','蓝色湖畔','神秘森林']
export type Point = {x:number,z:number}
export const start = {x:0,z:32}
export const spots = [
  {x:-5,z:21,r:2.55,name:'风车山丘'},
  {x:-94,z:20,r:3.2,name:'彩色花田'},
  {x:10,z:24,r:2.3,name:'月牙湖'},
  {x:105,z:20,r:2.4,name:'白石码头'},
  {x:-39,z:-62,r:2.9,name:'巨树花园'},
  {x:63,z:-60,r:3.1,name:'萤火虫谷'},
]
export function near(x:number,z:number){
  return spots.findIndex(s=>(s.x-x)**2+(s.z-z)**2<=s.r*s.r)
}
export const clamp=(v:number,low=0,high=1)=>Math.max(low,Math.min(high,v))
export const smooth=(v:number)=>clamp(v)**2*(3-2*clamp(v))
export function regions(x:number,z:number){
  const forest=smooth((-z-10-Math.max(0,x*.18))/22)
  const lake=smooth((x+1)/12)*(1-forest)
  return [1-forest-lake,lake,forest]
}
export const saveKey='haer.travel.v1'
