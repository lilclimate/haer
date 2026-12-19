import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const profile=await mkdtemp(join(tmpdir(),'haer-cave-save-'))
const file=new URL('../哈儿的移动城堡.html',import.meta.url).href
async function session(expected,action,seed=false){
  const ctx=await chromium.launchPersistentContext(profile,{
    offline:true,locale:'zh-CN',args:['--enable-unsafe-swiftshader'],viewport:{width:800,height:600}
  })
  try{
    const p=ctx.pages()[0],errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.addInitScript(seed=>{
      window.requestAnimationFrame=()=>0
      if(seed)localStorage['haer.travel.v1']=JSON.stringify({version:2,x:14,z:-68,travel:'walk',cards:[2,4],moved:true})
    },seed)
    await p.goto(file)
    const read=()=>p.evaluate(()=>JSON.parse(render_game_to_text()))
    assert.equal((await read()).entry,'resume')
    await p.evaluate(()=>document.querySelector('#continue').click())
    const s=await read()
    assert(!s.run&&!s.target)
    assert.deepEqual(s.cards,[2,4])
    assert.deepEqual([s.player.x,s.player.z],expected)
    console.log('Started in',expected,'cards',s.cards)
    if(action){
      const key=k=>p.keyboard.press(k)
      const step=ms=>p.evaluate(ms=>advanceTime(ms),ms)
      await key('e')
      const r=(await read()).run
      assert.equal(r.hearts,3)
      assert.equal(r.elapsed,0)
      if(action==='interrupt'){
        await step(10200)
        assert.equal((await read()).run.hearts,2)
      }else if(action==='loss'){
        await step(15500)
        assert.equal((await read()).note,'生命耗尽，回到洞口')
      }else if(action==='branch'){
        await key('ArrowLeft');await step(35000);await key('ArrowLeft')
        assert.equal((await read()).player.x,-17)
      }else{
        let time=0,lane=0
        for(const o of r.obstacles){
          if(o.lane!==lane)continue
          await step(1000*(o.at-.65-time))
          await key(lane===0?'ArrowLeft':'ArrowRight')
          lane=lane===0?-1:0
          time=o.at-.65
        }
        await step(1000*(144.1-time))
        assert.equal((await read()).note,'通关啦！')
      }
    }
    assert.deepEqual(errors,[])
    await Promise.all([p.waitForEvent('close'),p.close({runBeforeUnload:true})])
  }finally{await ctx.close()}
}
try{
  const start=[14,-68]
  await session(start,'interrupt',true)
  await session(start,'loss')
  await session(start,'branch')
  await session([-17,-61])
  await session(start,'finish',true)
  await session([-33,-99])
  console.log('P09 persistent browser restart passed')
}finally{await rm(profile,{recursive:true,force:true})}
