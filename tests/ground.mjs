import {build} from 'esbuild'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Expose the production terrain in this bundle only. Remove scenery and water
// from the comparison so tree shadows cannot satisfy the texture check.
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  export * from './src/world'
  export * from './src/places'
  export {Journey} from './src/game'
  export * as T from 'three'
`},bundle:true,write:false,globalName:'game',plugins:[{name:'surface',setup(b){
  b.onLoad({filter:/\/world\.ts$/},async ({path})=>({
    loader:'ts',contents:await readFile(path,'utf8')+'\nexport {terrain,shore,roadDistance,landscape}'
  }))
}}]})
const dir='output/N11'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:800,height:600}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(new URL('../哈儿的移动城堡.html',import.meta.url).href)
  await page.waitForFunction(()=>window.render_game_to_text!==undefined)
  await page.screenshot({path:dir+'/game.png'})
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;localStorage.clear()})
  await page.evaluate(bundle.outputFiles[0].text+';window.N11=game')
  await page.evaluate(()=>{
    const {T,terrain,landscape,canStand,regionAt,roadDistance,shore,Journey}=N11
    const scene=new T.Scene(),update=terrain(scene)
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(384,256)
    const cam=new T.PerspectiveCamera(42,1.5,.1,150)
    scene.add(new T.AmbientLight(0xffffff,2.5))
    const sun=new T.DirectionalLight(0xfff6ef,1.3)
    sun.position.set(3,8,2);scene.add(sun)
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.canvas.width=384;ctx.canvas.height=256
    const originals=new Map()
    function shot(x,z,fly,compare){
      update(x,z,false)
      const y=landscape(x,z)
      cam.position.set(x,y+(fly?26:10),z+(fly?20:7))
      cam.lookAt(x,y,z)
      function draw(){
        renderer.render(scene,cam)
        ctx.drawImage(renderer.domElement,0,0)
        return ctx.getImageData(112,80,160,96).data
      }
      const data=draw(),image=ctx.canvas.toDataURL()
      let delta=0
      if(compare){
        const chunks=scene.children.filter(m=>m.isMesh)
        const mats=chunks.map(m=>m.material)
        for(const m of chunks){
          if(!originals.has(m.material))originals.set(m.material,m.material.clone())
          m.material=originals.get(m.material)
        }
        const base=draw()
        chunks.forEach((m,i)=>m.material=mats[i])
        for(let i=0;i<data.length;i+=4)delta+=Math.abs(data[i+1]-base[i+1])/(160*96)
        if(delta<.65)throw Error('missing surface detail '+[x,z,delta])
      }
      return {image,x,z,delta}
    }
    function find(i,[a,b],kind){
      for(let r=0;r<100;r+=2)for(let x=a-r;x<=a+r;x+=2)for(let z=b-r;z<=b+r;z+=2){
        if(Math.max(Math.abs(x-a),Math.abs(z-b))!==r||regionAt(x,z)!==i||!canStand(x,z))continue
        if(kind==='open'&&shore(x,z)>6&&roadDistance(x,z)>4)return [x,z]
        if(kind==='bank'&&shore(x,z)<4)return [x,z]
        if(kind==='road'&&roadDistance(x,z)<1.5&&[1,2,3,4].every(d=>canStand(x+d,z)))return [x,z]
      }
      throw Error('no sample '+[i,a,b,kind])
    }
    window.sample=(i,points,bank)=>{
      const results=[]
      for(const p of points)results.push(shot(...find(i,p,'open'),false,true))
      if(bank)results.push(shot(...find(i,bank,'bank'),false,true))
      const [x,z]=find(i,points[0],'road')
      return results.concat(run(x,z,0,false))
    }
    function run(x,z,axis,both){
      const frames=[]
      for(const travel of ['walk','fly']){
        localStorage.clear()
        const g=new Journey()
        g.x=x;g.z=z;g.travel=travel
        for(const sign of both?[1,-1]:[1]){
          const key=axis?(sign===1?'ArrowDown':'ArrowUp'):(sign===1?'ArrowRight':'ArrowLeft')
          g.press(key)
          const start=axis?g.z:g.x
          for(let j=0;j<3;j++){
            frames.push({...shot(g.x,g.z,travel==='fly',true),travel,sign})
            for(let k=0;k<(travel==='fly'?12:51);k++)g.tick(1/60)
          }
          g.release(key)
          if(sign*((axis?g.z:g.x)-start)<4)throw Error('blocked '+[x,z,g.x,g.z,travel,key])
        }
      }
      return frames
    }
    window.cross=(x,z,axis)=>run(x,z,axis,true)
  })
  const rows=[
    [[-70,38],[-90,57],[-104,75],[-5,20]],
    [[87,33],[111,46],[124,65],[115,11]],
    [[-35,-60],[-82,-75],[-106,-87],[63,-38]],
    [[-44,-171],[-95,-320],[-155,-428]],
    [[280,95],[620,55],[1190,80],[520,106]],
    [[-274,20],[-630,8],[-1178,7]],
    [[-720,410],[-950,580],[-1178,780]],
    [[690,-400],[890,-530],[1180,-800],[690,-400]],
    [[0,320],[-150,355],[-285,420],[0,436]],
    [[-320,-580],[-720,-610],[-1180,-660],[-320,-665]]
  ]
  const report={}
  async function save(name,frames){
    report[name]=[]
    for(const [j,{image,...meta}] of frames.entries()){
      await writeFile(dir+'/'+name+'-'+j+'.png',Buffer.from(image.split(',')[1],'base64'))
      report[name].push(meta)
    }
    console.log(name,frames.length)
  }
  for(const [i,row] of rows.entries())await save('region'+i,await page.evaluate(({i,row})=>sample(i,row.slice(0,3),row[3]),{i,row}))
  // Start two metres before each seam. Cross both ways on foot and in flight.
  const edges=[
    [-424,7,0],[440,87,0],[-95,-339,1],[0,309,1],[-112,22,0],[128,25,0],[-33,-97,1],[0,66,1],
    [-136,20,0],[152,42,0],[-32,-123,1],[0,93,1],
    [-95,-487,1],[-352,360,0],[260,-270,0],[0,188,1],[-130,21,0]
  ]
  for(const [i,p] of edges.entries())
    await save('edge'+i,await page.evaluate(p=>cross(...p),p))
  assert.deepEqual(errors,[])
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
