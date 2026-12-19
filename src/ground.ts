import * as T from 'three'

// One seamless 16 m tile. Pack four independent grayscale relief patterns
// into RGBA so a biome transition costs no extra texture lookups.
export function groundMaterialFactory(random:()=>number){
  const size=512
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')!
  const pixels=new Uint8Array(size*size*4)
  for(let channel=0;channel<4;channel++){
    ctx.fillStyle='#808080'
    ctx.fillRect(0,0,size,size)
    ctx.lineCap='round'
    // Repeat strokes that cross the tile boundary, including corners.
    function mark(x:number,y:number,points:number[][],width:number,light:boolean,alpha:number){
      ctx.strokeStyle=light?'white':'black'
      ctx.globalAlpha=alpha
      ctx.lineWidth=width
      for(const a of [x,x+(x<size/2?size:-size)])for(const b of [y,y+(y<size/2?size:-size)]){
        if(a< -90||b< -90||a>size+90||b>size+90)continue
        ctx.beginPath()
        ctx.moveTo(a,b)
        for(const [dx,dy] of points)ctx.lineTo(a+dx,b+dy)
        ctx.stroke()
      }
    }
    for(let i=0;i<2100;i++){
      const x=random()*size,y=random()*size,r=random(),bright=random()<.5
      mark(x,y,[[r*13,0]],2+r*8,bright,.14)
      if(channel===0){ // tapered grass tufts and leaf litter
        for(let j=-1;j<=1;j++)mark(x+j*2,y,[[j*4+2,-4-r*7]],1+r*2,bright,.56)
      }else if(channel===1){ // chipped stone
        mark(x,y,[[r*8,-2],[r*12,0]],2+r*4,false,.42)
        mark(x,y-2-r*2,[[r*7,-2]],2,true,.5)
      }else if(channel===2){ // sand grains and wind ripples
        mark(x,y,[[2,0]],2,bright,.48)
        if(i%12===0){
          const wave=[[14,-3],[34,-2-r*6],[52,0],[69,2]]
          mark(x,y,wave,3,false,.30)
          mark(x,y-3,wave,2,true,.46)
        }
      }else if(i%28===0){ // fractured ice
        const s=bright?1:-1
        const crack=[[s*19,11],[s*13,24],[s*(24+r*32),41]]
        mark(x,y,crack,3,false,.48)
        mark(x+2,y-1,crack,2,true,.72)
        mark(x+s*13,y+24,[[-s*9,16]],1,false,.38)
      }
    }
    const data=ctx.getImageData(0,0,size,size).data
    for(let i=0;i<data.length;i+=4)pixels[i+channel]=data[i]
  }
  const detail=new T.DataTexture(pixels,size,size)
  detail.wrapS=detail.wrapT=T.RepeatWrapping
  detail.generateMipmaps=true
  detail.minFilter=T.LinearMipmapLinearFilter
  detail.magFilter=T.LinearFilter
  detail.anisotropy=4
  detail.needsUpdate=true
  return (map:T.Texture|null)=>{
    const mat=new T.MeshLambertMaterial({map,vertexColors:true})
    mat.onBeforeCompile=shader=>{
      shader.uniforms.groundDetail={value:detail}
      const varyings='varying vec3 groundPos; varying vec4 weights;\n'
      shader.vertexShader=varyings+'attribute vec4 terrainMix;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\ngroundPos=position; weights=terrainMix;')
      shader.fragmentShader=varyings+'uniform sampler2D groundDetail;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=groundPos/16.0;
        vec3 n=abs(normalize(cross(dFdx(p),dFdy(p))));
        vec3 blend=pow(n,vec3(4.0));
        blend/=dot(blend,vec3(1.0));
        vec4 relief=texture2D(groundDetail,p.xz)*blend.y
                   +texture2D(groundDetail,p.xy)*blend.z
                   +texture2D(groundDetail,p.zy)*blend.x;
        // A rotated second scale keeps detail visible at flight height.
        vec2 broad=mat2(.39,.27,-.27,.39)*p.xz;
        relief=mix(relief,texture2D(groundDetail,broad),.36);
        float tone=dot(relief,weights)-.5;
        diffuseColor.rgb*=1.0+tone*.92;
        diffuseColor.rgb+=max(tone,0.0)*.25;
        `)
    }
    return mat
  }
}
