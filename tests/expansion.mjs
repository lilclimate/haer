import assert from 'node:assert/strict'

// Use a saved position only to shorten the approach. Traverse the actual
// entrances, slopes, beaches and landing zones with production controls.
export async function verifyExpansion({page,seed,advance,state,click,snap,go}){
  const press=key=>page.keyboard.press(key)
  const hold=async(key,ms)=>{
    await page.keyboard.down(key)
    await advance(ms)
    await page.keyboard.up(key)
    return state()
  }
  const resume=async()=>{
    await page.reload()
    const s=await state()
    assert.equal(s.entry,'resume')
    await click('#continue')
    return advance(0)
  }
  const change=async(button,mode)=>{
    await click('#'+button)
    const s=await advance(2600)
    assert.equal(s.travel,mode,s.note)
    return s
  }
  const balcony=async id=>{
    await press('Space')
    const s=await advance(2080)
    assert.equal(s.active,id)
    assert.equal(s.mode,'viewing')
    assert.equal(s.cards.includes(id),id>=0)
    await press('Space');await advance(2060)
  }
  await seed({x:-40,z:-184,moved:true})
  await change('climb','climb')
  await hold('ArrowUp',10800)
  await snap('snow-slope')
  const slope=await state()
  assert.equal(slope.actions.balcony,'爬到平地再打开阳台吧')
  assert.equal((await resume()).player.y,slope.player.y)
  await go(7)
  assert.ok((await state()).target,'ice platform reachable from the slope')
  assert.equal((await advance(12400)).near,7)
  await balcony(7)
  await hold('ArrowDown',22700)
  await change('walk','walk')
  await change('fly','fly')
  const over=await hold('ArrowUp',4450)
  assert.ok(Math.abs(over.player.z+216)<2)
  assert.equal(over.landing,null)
  await snap('above-glacier')
  await press('4')
  assert.equal((await state()).note,'换个空旷的地方吧')

  await seed({x:284,z:107,moved:true})
  await change('swim','swim')
  await hold('ArrowDown',2050)
  await change('fly','fly')
  assert.equal(await page.locator('#fly span').textContent(),'落到海面')
  await change('fly','swim')
  await hold('ArrowDown',5400)
  await snap('channel')
  await hold('ArrowDown',3100)
  assert.equal((await state()).landing,null)
  await balcony(-1)
  await change('walk','walk')
  const onIsland=await hold('ArrowDown',8300)
  assert.equal(onIsland.near,9)
  assert.equal(onIsland.landing,null)
  await balcony(9)
  await hold('ArrowUp',8300)
  await change('swim','swim')
  await hold('ArrowUp',10390)
  await change('walk','walk')
  assert.equal((await state()).player.z,107)

  const cards=Array.from({length:20},(_,i)=>i).filter(i=>i!==11)
  await seed({x:-292,z:6,version:2,cards})
  await hold('ArrowLeft',2300)
  await snap('stone-east')
  await hold('ArrowLeft',12000)
  await snap('stone-west')
  const across=await hold('ArrowLeft',3400)
  assert.ok(Math.abs(across.player.x+323)<.1)
  assert.equal(across.landing,'walk')
  await change('fly','fly')
  await snap('canyon-flight')
  await go(11)
  assert.ok((await state()).target,'cloud deck visible from flight')
  const air=await advance(5900)
  assert.equal(air.near,-1)
  assert.equal(air.landing,'walk')
  await change('fly','walk')
  assert.equal((await state()).near,11)
  await press('Space')
  const last=await advance(2010)
  assert.equal(last.cards.length,20)
  assert.ok(last.note.includes('二十处'))
  const loaded=await resume()
  assert.equal(loaded.active,11)
  assert.equal(loaded.cards.length,20)
  assert.equal(loaded.note,'')
  assert.equal(await page.locator('#earned').isVisible(),false)
  await press('Space');await advance(2060)
  await change('fly','fly')
  const {player}=await state()
  await hold('ArrowRight',Math.abs(-323-player.x)/7.5*1000)
  await hold('ArrowDown',Math.abs(6-player.z)/7.5*1000)
  await change('fly','walk')

  // Every badge stays inside the atlas and clears the arrow, even at 4:3.
  const verifyAtlas=async()=>{
    const {arrow,pins,box}=await page.evaluate(()=>{
      const value=selector=>document.querySelector(selector).getBoundingClientRect().toJSON()
      return {arrow:value('#player-arrow'),box:value('#atlas'),
        pins:[...document.querySelectorAll('#discoveries [data-spot] > g > circle')].map(n=>n.getBoundingClientRect().toJSON())}
    })
    assert.equal(pins.length,20)
    for(const p of [...pins,arrow]){
      assert.ok(p.left>=box.left&&p.right<=box.right&&p.top>=box.top&&p.bottom<=box.bottom)
    }
    for(let i=0;i<pins.length;i++){
      const a=pins[i]
      for(const b of [...pins.slice(i+1),arrow]){
        const gap=Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)
        assert.ok(gap>=a.width-.5,'map pins overlap')
      }
    }
  }
  const {bounds,spots}=await state()
  await page.setViewportSize({width:1024,height:768})
  for(const i of [0,2]){
    await seed({...spots[i],version:2,cards:last.cards})
    await verifyAtlas()
    await snap('map-'+i)
  }
  for(const x of [bounds.minX,bounds.maxX])for(const z of [bounds.minZ,bounds.maxZ]){
    await seed({version:2,travel:'fly',x,z,cards:last.cards})
    await verifyAtlas()
    assert.equal((await state()).travel,'fly')
  }
  await snap('map-corner')

  await page.evaluate(()=>sessionStorage.setItem('fixture','{'))
  await page.reload()
  assert.equal((await state()).entry,'error')
  await click('#retry')
  assert.equal((await state()).entry,'error')
  await snap('unreadable')
  await click('#temporary')
  await hold('ArrowUp',6000)
  assert.equal((await state()).entry,'temporary')
  assert.equal(await page.evaluate(()=>localStorage.getItem('haer.travel.v1')),'{')
  console.log('Expansion routes, card timing, 4:3 atlas and unreadable save protection passed.')
}
