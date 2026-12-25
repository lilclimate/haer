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
  let row=new Float64Array(b.length+1)
  for(const frame of a){
    row[0]=Infinity
    for(let j=1;j<=b.length;j++){
      let dot=0
      for(let k=0;k<frame.length;k++)dot+=frame[k]*b[j-1][k]
      const cost=1-dot/10000
      row[j]=Math.min(prev[j-1]+2*cost,prev[j]+cost+.05,row[j-1]+cost+.05)
    }
    const swap=prev;prev=row;row=swap
  }
  return prev[b.length]/(a.length+b.length)
}
export function scores(input:number[][],words:number[][][][]){
  return words.map(templates=>Math.min(...templates.map(x=>distance(input,x))))
}

// 20 ms blocks. Measure each attempt separately so a loud first word cannot
// hide a quiet correction. A short isolated impulse isn't another attempt.
export function utterance(audio:Float32Array,command:boolean){
  const levels:number[]=[]
  for(let i=0;i<audio.length;i+=320){
    let energy=0
    const end=Math.min(i+320,audio.length)
    for(let j=i;j<end;j++)energy+=audio[j]**2
    levels.push(Math.sqrt(energy/(end-i)))
  }
  const sorted=[...levels].sort((a,b)=>a-b)
  const peak=sorted.at(-3)??0
  if(peak<.0003)return 'silent'
  if(peak<.003)return 'quiet'
  const floor=sorted[Math.floor(sorted.length*.15)]
  const threshold=Math.max(.0003,Math.min(peak*.12,floor*2.5))
  // Suppress isolated transients up to 60 ms away from speech. Keep
  // consonants adjacent to voiced blocks, including at the clip boundaries.
  for(let i=0;i<levels.length;){
    if(levels[i]<threshold){i++;continue}
    const first=i
    while(i<levels.length&&levels[i]>=threshold)i++
    if(i-first<=3&&levels.slice(Math.max(0,first-5),first).every(x=>x<threshold)
      &&levels.slice(i,i+5).every(x=>x<threshold))levels.fill(0,first,i)
  }
  const spans:{start:number,end:number}[]=[]
  for(let i=0;i<levels.length;i++){
    if(levels[i]<threshold)continue
    const last=spans.at(-1)
    if(!last||i-last.end>19)spans.push({start:i,end:i})
    else last.end=i
  }
  const attempts=spans.filter(({start,end})=>end-start>=3)
  if(!attempts.length||command&&attempts.length!==1)return 'unclear'
  const {start,end}=attempts.at(-1)!
  const local=levels.slice(start,end+1).sort((a,b)=>b-a)[2]
  if(local<.003)return 'quiet'
  // Preserve consonants, but remove isolated clicks outside the chosen span.
  const clip=audio.subarray(Math.max(0,start-2)*320,(end+3)*320)
  const input=features(clip)
  if(!input.length)return 'unclear'
  // Stationary tones and sustained noise lack articulation.
  const mean=input[0].map((_,k)=>input.reduce((sum,f)=>sum+f[k],0)/input.length)
  if(Math.hypot(...mean)>97)return 'unclear'
  return {input,clip}
}

type Bank=number[][][][]
function compare(input:number[][],words:Bank,target:number){
  const command=target<0
  let aligned=input
  const distances=scores(input,words)
  // Apply identical vocal tract adjustments to target and negative examples.
  for(const ratio of command?[.9,1.1]:[.9,1.1,.8,1.2]){
    const shifted=input.map(frame=>{
      const bands=frame.map((_,i)=>{
        const at=Math.min(frame.length-1,i*ratio)
        const lo=Math.floor(at)
        return frame[lo]+(frame[Math.ceil(at)]-frame[lo])*(at-lo)
      })
      const norm=Math.hypot(...bands)||1
      return bands.map(x=>x*100/norm)
    })
    const penalty=Math.abs(1-ratio)*.12
    const adjusted=scores(shifted,words)
    if(!command&&adjusted[target]+penalty<distances[target])aligned=shifted
    adjusted.forEach((d,i)=>distances[i]=Math.min(distances[i],d+penalty))
  }
  return {distances,aligned}
}

// Check both directions: a matching prefix cannot stand for a full word,
// and a matching suffix cannot stand for a sentence. Allow slower syllables.
function complete(input:number[][],references:number[][][]){
  // Only the closest reference can establish completeness. A shorter
  // unrelated voice must not rescue a partial match to the winning voice.
  const costs=references.map(ref=>distance(input,ref))
  const best=Math.min(...costs)
  const ref=references[costs.indexOf(best)]
  if(input.length<ref.length*.65||input.length>ref.length*1.85)return false
  if(input.length<ref.length*.9){
    const part=Math.round(ref.length*.6)
    if(Math.min(distance(input,ref.slice(0,part)),distance(input,ref.slice(-part)))<=best)return false
  }
  const edge=(frames:number[][])=>Math.ceil(frames.length*.32)
  return distance(input.slice(0,edge(input)),ref.slice(0,edge(ref)))<.49
    &&distance(input.slice(-edge(input)),ref.slice(-edge(ref)))<.49
}

export function classify(audio:Float32Array,words:Bank,target:number,identified?:(index:number)=>void,onCompare?:()=>void){
  const command=target<0
  const segment=utterance(audio,command)
  if(typeof segment==='string')return segment
  onCompare?.()
  const {input}=segment
  const {distances,aligned}=compare(input,words,target)
  const best=Math.min(...distances)
  const winner=distances.indexOf(best)
  const lead=Math.min(...distances.filter((_,i)=>i!==winner))-best
  if(command){
    if(best<.35&&lead>.02)identified?.(winner)
    return 'unclear'
  }
  // Distances are costs, not percentages. Close calls require stronger
  // absolute evidence. Never resolve a tie by catalogue order.
  const cost=distances[target]
  const rival=Math.min(...distances.filter((_,i)=>i!==target))
  if(rival+.02<cost&&rival<.32){
    // Rejecting the target needs less evidence than naming the rival.
    if(lead<=.02)return 'unclear'
    const match=compare(input,words,winner)
    if(!complete(match.aligned,words[winner]))return 'unclear'
    identified?.(winner)
    return 'other'
  }
  const minimumLead=cost<.28 ? .005 : cost<.35 ? .015 : .04
  if(cost>=.37||rival-cost<minimumLead)return 'unclear'
  // Validate the edges at the same vocal tract scale as the winning match.
  return complete(aligned,words[target])?'correct':'unclear'
}

// A transcription can contain several attempts or a long sentence. Look for
// sustained, varying speech energy without the template length/volume limits.
// Exclude isolated impacts, DC, steady tones and broadband hiss.
export function speechRange(audio:Float32Array){
  let first=-1,last=-1,run=0,voiced=false
  const block=320
  let low=Infinity,high=0,minRate=1,maxRate=0
  for(let i=0;i+block<=audio.length;i+=block){
    let energy=0,crossings=0
    for(let j=i;j<i+block;j++){
      energy+=audio[j]*audio[j]
      if(j>i&&(audio[j]>0)!==(audio[j-1]>0))crossings++
    }
    const rms=Math.sqrt(energy/block),rate=crossings/block
    if(rms<.0001||!crossings||rate>.38){run=0;continue}
    if(first<0)first=i
    last=i+block
    low=Math.min(low,rms);high=Math.max(high,rms)
    minRate=Math.min(minRate,rate);maxRate=Math.max(maxRate,rate)
    if(++run>=4)voiced=true
  }
  if(!voiced||high<low*1.15&&maxRate-minRate<.015)return
  return audio.subarray(Math.max(0,first-640),last+640)
}
