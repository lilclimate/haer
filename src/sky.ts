import * as T from 'three'

// Distant ridges use a single panorama. Nearby hills, shadows and trees stay 3D.
export function horizon(scene:T.Scene){
  const tile=document.createElement('canvas')
  tile.width=3072;tile.height=512
  const c=tile.getContext('2d')!
  const sky=c.createLinearGradient(0,50,0,458)
  sky.addColorStop(0,'#4699d8');sky.addColorStop(.7,'#91d9fa');sky.addColorStop(1,'#fff3cf')
  c.fillStyle=sky;c.fillRect(0,0,3072,512)
  let seed=75
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<43;i++){
    const x=rnd()*3080,y=145+rnd()*259,w=rnd()*70+24
    c.fillStyle='#fffdf3cf'
    c.beginPath()
    for(let j=-3;j<=3;j++){
      const h=w*(4-Math.abs(j))*.165*(1+.65*rnd())
      c.ellipse(x+j*w*.5,y-h*.22,w*.79,h*.45,0,0,Math.PI*2)
    }
    c.fill()
  }
  for(let layer=0;layer<3;layer++){
    const col=['#8cbdd5','#83bfca','#7bbdbb'][layer]
    c.fillStyle=col
    c.beginPath();c.moveTo(0,512)
    for(let x=0;x<=3072;x+=4){
      const h=Math.sin(x*.012+4*layer)+.47*Math.sin(x*.028+layer)+.23*Math.sin(x*.049+1.27*layer)
      c.lineTo(x,399+layer*27+(37-7*layer)*h+2*rnd())
    }
    c.lineTo(3072,512);c.fill()
  }
  const mist=c.createLinearGradient(0,353,0,510)
  mist.addColorStop(0,'#d6eff600');mist.addColorStop(1,'#d6eff6')
  c.fillStyle=mist;c.fillRect(0,350,3072,162)
  const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace
  // Paint the sky first, without writing depth. On the extended map the
  // nearby glacier, arch and lighthouse must always draw in front of it.
  const plane=new T.Mesh(new T.PlaneGeometry(336,56),new T.MeshBasicMaterial({map,fog:false,depthWrite:false}))
  plane.renderOrder=-100
  scene.add(plane)
  return (x:number,z:number,shade:number,vista:number,dusk:number,tint:T.Color,y:number)=>{
    plane.position.set(x*.976,28+y+26*vista,z-92-42*vista)
    plane.scale.setScalar(1+vista)
    plane.material.color.setRGB(1-shade*.9-dusk*.52,1-shade*.71-dusk*.75,1-shade*.74-dusk*.19).multiply(tint)
  }
}
