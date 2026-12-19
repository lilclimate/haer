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

// Ignore long pauses and use the most recent utterance. A child may repeat
// the word before pressing Confirm. Don't splice separate attempts together.
export function classify(audio:Float32Array,words:number[][][][],target:number,identified?:(index:number)=>void){
  const levels:number[]=[]
  for(let i=0;i+320<=audio.length;i+=320){
    let energy=0
    for(let j=i;j<i+320;j++)energy+=audio[j]**2
    levels.push(Math.sqrt(energy/320))
  }
  const sorted=[...levels].sort((a,b)=>a-b)
  const peak=sorted.at(-3)??0
  if(peak<.0003)return 'silent'
  if(peak<.003)return 'quiet'
  const floor=sorted[Math.floor(sorted.length*.15)]
  const threshold=Math.max(peak*.075,Math.min(peak*.32,floor*2.2))
  let end=levels.length-1
  while(end>=0&&levels[end]<threshold)end--
  let start=end,gap=0
  for(let i=end;i>=0;i--){
    if(levels[i]>=threshold){start=i;gap=0}
    else if(++gap>=19)break
  }
  const clip=audio.subarray(Math.max(0,start-3)*320,(end+4)*320)
  const input=features(clip)
  if(!input.length)return 'unclear'
  // Compare all candidates at the same range of vocal tract scales.
  const distances=scores(input,words)
  for(const ratio of [.9,1.1]){
    const shifted=input.map(frame=>{
      const bands=frame.map((_,i)=>{
        const at=Math.min(frame.length-1,i*ratio)
        const lo=Math.floor(at)
        return frame[lo]+(frame[Math.ceil(at)]-frame[lo])*(at-lo)
      })
      const norm=Math.hypot(...bands)||1
      return bands.map(x=>x*100/norm)
    })
    scores(shifted,words).forEach((d,i)=>distances[i]=Math.min(distances[i],d+.012))
  }
  const best=Math.min(...distances)
  const winner=distances.indexOf(best)
  const lead=Math.min(...distances.filter((_,i)=>i!==winner))-best
  if(best<.35&&lead>.02){
    identified?.(winner)
    if(winner===target)return 'correct'
  }
  return best<.28&&lead>.05&&winner!==target?'other':'unclear'
}
