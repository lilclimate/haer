// 16 kHz mono. Compare the changing spectral envelope, independent of volume.
// Sample 72 frequencies on a mel scale, then smooth adjacent bins.
const taps=Array.from({length:72},(_,i)=>2*Math.cos(2*Math.PI*700*(Math.pow(9,(i+4)/76)-1)/16000))
const windowing=Float32Array.from({length:400},(_,i)=>.54-.46*Math.cos(2*Math.PI*i/399))
export function features(samples:Float32Array){
  const frames:number[][]=[]
  const power:number[]=[]
  let peak=0
  for(let i=1;i+400<=samples.length;i+=240){
    let energy=0
    for(let j=i;j<i+400;j++)energy+=samples[j]**2
    power.push(energy)
    peak=Math.max(peak,energy)
  }
  if(peak<.0036)return frames
  const first=power.findIndex(x=>x>peak*.012)
  let last=power.length-1
  while(power[last]<peak*.012)last--
  if(last-first<8||last-first>175)return frames
  const frame=new Float32Array(400)
  for(let i=first;i<=last;i++){
    const start=1+i*240
    for(let j=0;j<400;j++)frame[j]=(samples[start+j]-.96*samples[start+j-1])*windowing[j]
    const spectrum=taps.map(c=>{
      let a=0,b=0
      for(let j=0;j<400;j++){
        const next=frame[j]+c*a-b
        b=a;a=next
      }
      return a*a+b*b-c*a*b
    })
    const bands=Array.from({length:18},(_,k)=>Math.log(peak*.0001+spectrum.slice(4*k,4*k+4).reduce((a,b)=>a+b)))
    const mean=bands.reduce((a,b)=>a+b)/bands.length
    const norm=Math.sqrt(bands.reduce((sum,x)=>sum+(x-mean)**2,0))||1
    frames.push(bands.map(x=>Math.round(100*(x-mean)/norm)))
  }
  return frames
}

// Dynamic time warping tolerates differences in syllable lengths and tempo.
function distance(a:number[][],b:number[][]){
  let prev=new Float64Array(b.length+1).fill(Infinity)
  prev[0]=0
  for(const frame of a){
    const row=new Float64Array(b.length+1)
    row[0]=Infinity
    for(let j=1;j<=b.length;j++){
      let dot=0
      for(let k=0;k<frame.length;k++)dot+=frame[k]*b[j-1][k]
      const cost=1-dot/10000
      row[j]=Math.min(prev[j-1]+2*cost,prev[j]+cost+.05,row[j-1]+cost+.05)
    }
    prev=row
  }
  return prev[b.length]/(a.length+b.length)
}
export function scores(input:number[][],words:number[][][][]){
  return words.map(templates=>Math.min(...templates.map(x=>distance(input,x))))
}
