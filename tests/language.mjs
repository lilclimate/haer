import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const file=new URL('../哈儿的移动城堡.html',import.meta.url).href
const dir='output/language'
await mkdir(dir,{recursive:true})
const options={offline:true,viewport:{width:1024,height:768},locale:'zh-CN'}
const args=['--enable-unsafe-swiftshader']
const browser=await chromium.launch({args})
const title={zh:'哈儿的移动城堡',en:"Haer's Moving Castle"}
const all=Array.from({length:20},(_,i)=>i)
const trip={version:2,x:0,z:32,travel:'walk',cards:[0,7]}
async function run(id,fixture,test){
  if(process.argv.length>2&&!process.argv.slice(2).includes(id))return
  const opts={...options,locale:fixture.locale??options.locale}
  const context=fixture.profile?
    await chromium.launchPersistentContext(fixture.profile,{...opts,channel:'chromium',args}):await browser.newContext(opts)
  const errors=[]
  try{
    const p=await context.newPage()
    p.setDefaultTimeout(10000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error'&&!fixture.noGL)errors.push(m.text())})
    p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
    await p.addInitScript(f=>{
      if(!f.profile)window.requestAnimationFrame=()=>0
      if(f.slowFrames)window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 1}
      if(f.noGL)HTMLCanvasElement.prototype.getContext=()=>null
      if(f.trip&&!sessionStorage.seeded){
        localStorage.setItem('haer.travel.v1',JSON.stringify(f.trip))
        sessionStorage.seeded='yes'
      }
      const get=Storage.prototype.getItem,set=Storage.prototype.setItem
      Storage.prototype.getItem=function(k){
        if(k==='haer.travel.v1'&&f.unreadable&&!sessionStorage.recovered)throw new Error('read blocked')
        return get.call(this,k)
      }
      Storage.prototype.setItem=function(k,v){
        if(k===f.block)throw new Error('write blocked')
        set.call(this,k,v)
      }
    },fixture)
    await p.goto(file)
    if(fixture.profile){
      await p.bringToFront()
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    }else if(!fixture.noGL)await p.evaluate(()=>window.advanceTime(0))
    const read=()=>p.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const tick=ms=>p.evaluate(ms=>window.advanceTime(ms),ms)
    const txt=s=>p.textContent(s)
    const raw=()=>p.evaluate(()=>localStorage['haer.travel.v1'])
    const snap=name=>p.screenshot({path:dir+'/'+name+'.png'})
    async function click(s){
      const b=await p.locator(s).boundingBox()
      assert.ok(b,'Hidden '+s)
      const x=b.x+b.width/2,y=b.y+b.height/2
      assert.ok(await p.evaluate(({s,x,y})=>!!document.elementFromPoint(x,y)?.closest(s),{s,x,y}),'Covered '+s)
      await p.mouse.click(x,y)
    }
    async function check(lang){
      assert.equal(await p.title(),title[lang])
      assert.equal(await p.getAttribute('html','lang'),lang==='zh'?'zh-CN':'en')
      assert.equal(await p.getAttribute('#lang-'+lang,'aria-pressed'),'true')
      assert.equal(await txt('#lang-zh'),'中文')
      assert.equal(await txt('#lang-en'),'English')
      assert.equal(await p.getAttribute('#gear','aria-label'),lang==='zh'?'设置':'Settings')
      assert.equal(await txt('#settings-title'),lang==='zh'?'设置':'Settings')
    }
    async function choose(lang,shot){
      await click('#gear')
      await click('#lang-'+lang)
      assert.ok(await p.isVisible('#settings'))
      await check(lang)
      if(shot)await snap(shot)
      await click('#close-settings')
      assert.equal(await p.isVisible('#settings'),false)
    }
    assert.deepEqual(errors,[])
    await test({p,read,tick,txt,raw,snap,click,check,choose})
    assert.deepEqual(errors,[])
    console.log(id,'PASS',opts.locale,fixture.noGL?'startup error':'')
  }finally{await context.close()}
}

try{
  for(const locale of ['zh-CN','zh-TW','en-US','fr-FR']){
    await run('H01',{locale},async({check,read,txt,snap})=>{
      const zh=locale.startsWith('zh')
      await check(zh?'zh':'en')
      const g=await read()
      assert.deepEqual([g.entry,g.player.x,g.player.z,g.help],['play',0,32,true])
      assert.equal(await txt('#guide span:first-of-type'),zh?'方向键移动':'Move with arrow keys')
      assert.equal(await txt('#region span'),zh?'青青草坡':'Green Hills')
      await snap('H01-'+locale)
    })
  }
  const profile=await mkdtemp(join(tmpdir(),'haer-language-'))
  try{
    for(const [initial,next] of [['zh','en'],['en','zh'],['zh',null]]){
      await run('H02',{profile,locale:next?'zh-CN':'en-US'},async({choose,check})=>{
        await check(initial)
        if(next)await choose(next,'H02-'+next)
      })
    }
  }finally{await rm(profile,{recursive:true,force:true})}
  await run('H03',{},async({p,read,tick,choose,click,txt,snap})=>{
    await tick(100)
    const {x,y}=(await read()).spots[0].screen
    await p.mouse.click(x,y)
    await tick(250)
    const moving=await read()
    assert.ok(moving.target)
    for(const lang of ['en','zh']){
      await choose(lang)
      assert.deepEqual((await read()).target,moving.target)
      assert.equal(await txt('#walk span'),lang==='en'?'Walk':'行走')
      assert.equal(await txt('#region span'),lang==='en'?'Green Hills':'青青草坡')
    }
    await tick(8500)
    assert.equal((await read()).near,0)
    await click('#transform')
    await tick(2100)
    await p.keyboard.press('ArrowUp')
    await tick(800)
    const view=await read()
    assert.equal(view.mode,'viewing')
    for(const lang of ['en','zh']){
      await choose(lang)
      assert.equal(await txt('#message'),lang==='en'?'Close the balcony before moving.':'先收起阳台，再出发')
      assert.equal(await p.isVisible('#transform.bump'),true)
      assert.deepEqual((await read()).player,view.player)
      assert.equal((await read()).openness,1)
      await snap('H03-'+lang)
    }
    await tick(850)
    assert.equal(await p.isVisible('#message'),false)
    await click('#transform')
    assert.equal((await read()).mode,'closing')
  })
  await run('H04',{trip},async({p,click,choose,read,txt,snap})=>{
    await click('#continue')
    await click('#album')
    await click('#next')
    await click('[data-id="7"]')
    for(const lang of ['en','zh']){
      await choose(lang)
      assert.equal((await read()).detail,7)
      assert.equal(await txt('#pages figcaption'),lang==='en'?'Crystal Peak':'冰晶雪峰')
      await snap('H04-detail-'+lang)
    }
    await click('#back')
    for(const lang of ['en','zh']){
      await choose(lang)
      assert.equal(await txt('#page'),'2 / 4')
      assert.equal(await p.locator('.empty').count(),5)
      assert.equal(await p.locator('.empty').first().getAttribute('aria-label'),lang==='en'?'Undiscovered':'未发现')
      assert.equal(await p.locator('.chapter h2').first().textContent(),lang==='en'?'Snowy North':'北方雪山')
      await snap('H04-album-'+lang)
    }
    await click('#back')
    assert.deepEqual((await read()).cards,trip.cards)
  })
  await run('H04',{trip:{...trip,x:-5,z:21,cards:all.slice(1)}},async({p,read,click,tick,choose,txt,snap})=>{
    await click('#continue')
    await click('#transform')
    await tick(3100)
    for(const lang of ['en','zh']){
      await choose(lang)
      assert.equal(await txt('#message'),lang==='en'?'You’ve collected all 20 postcards!':'二十处风景，都带回家啦')
      assert.equal(await txt('#earned figcaption'),lang==='en'?'Windmill Hill':'风车山丘')
      assert.equal((await read()).cards.length,20)
      assert.equal(await p.locator('.map-spot').count(),20)
      await snap('H04-all-'+lang)
    }
    await tick(2550)
    assert.equal((await read()).note,'')
    await choose('en')
    assert.equal(await p.isVisible('#earned'),false)
    assert.equal(await p.isVisible('#message'),false)
  })
  await run('H05',{trip:{x:-5,z:21,cards:[1,3]}},async({read,raw,click,choose,txt,tick,snap})=>{
    const original=await raw()
    assert.match(await txt('#summary span'),/青青草坡/)
    for(const lang of ['en','zh']){
      await choose(lang)
      await tick(6000)
      assert.equal((await read()).entry,'resume')
      assert.equal(await txt('#summary span'),lang==='en'?'Green Hills · Walk · 2/20':'青青草坡 · 行走 · 2/20')
      assert.equal(await txt('#continue'),lang==='en'?'Continue':'继续游戏')
      assert.equal(await raw(),original)
      await snap('H05-'+lang)
    }
    await click('#continue')
    const g=await read()
    assert.deepEqual([g.entry,g.player.x,g.player.z,g.cards],['play',-5,21,[1,3]])
  })
  await run('H06',{trip,unreadable:true},async({p,read,raw,click,choose,check,txt,tick,snap})=>{
    const original=await raw()
    for(const lang of ['en','zh']){
      await choose(lang)
      assert.equal((await read()).entry,'error')
      assert.equal(await txt('#retry'),lang==='en'?'Retry':'重试')
      assert.equal(await txt('#unreadable p'),lang==='en'?'We can’t load your last trip.':'暂时读不到上次的旅行')
      await snap('H06-'+lang)
    }
    await click('#retry')
    await choose('en')
    assert.match(await txt('#unreadable p'),/still/)
    await click('#temporary')
    for(const lang of ['zh','en']){
      await choose(lang)
      await tick(6100)
      assert.equal((await read()).entry,'temporary')
      assert.equal(await txt('#warning'),lang==='en'?'Temporary trip · Progress won’t be saved':'临时游玩 · 进度不会保存')
      assert.equal(await raw(),original)
    }
    await p.evaluate(()=>sessionStorage.recovered='yes')
    await p.reload()
    await check('en')
    assert.equal((await read()).entry,'resume')
    assert.equal(await raw(),original)
  })
  await run('J06',{slowFrames:true,locale:'en-US'},async({p,click,read,raw})=>{
    const initial=JSON.parse(await raw()).harvest
    await click('#pick')
    await p.evaluate(()=>window.nextFrame(JSON.parse(window.render_game_to_text()).picking.startedAt+1000))
    await p.reload()
    await click('#continue')
    assert.deepEqual(JSON.parse(await raw()).harvest,initial)
    await p.keyboard.press('f')
    await p.waitForFunction(()=>!!document.fullscreenElement,null,{polling:100})
    await click('#pick')
    const start=(await read()).picking.startedAt
    const frame=ms=>p.evaluate(now=>window.nextFrame(now),start+ms)
    await frame(1999)
    assert.ok((await read()).picking)
    await frame(2000)
    assert.equal((await read()).counts.reduce((a,b)=>a+b),1)
    await click('#bag')
    assert.match(await p.textContent('#contents'),/× 1/)
  })
  for(const [travel,kind,zh,en] of [['swim',4,'小丑鱼','Clownfish'],['fly',16,'麻雀','Sparrow']]){
    const wildlife=[{kind,x:3,z:kind===4?600:32}]
    await run('M04',{trip:{...trip,x:0,z:kind===4?600:32,travel,harvest:{wildlife,counts:[2,0,0,0]}}},async({click,tick,txt,read,raw,snap,choose})=>{
      await click('#continue')
      assert.equal((await read()).nearby.kind,kind)
      assert.match(await txt('#pick'),/捕获/)
      await snap('M04-'+travel)
      await click('#pick');await tick(1000)
      assert.equal((await read()).picking.target.kind,kind)
      await choose('en')
      assert.match(await txt('#pick'),/Catch/)
      await tick(1000)
      assert.equal((await read()).note,en)
      assert.equal(JSON.parse(await raw()).harvest.counts[kind],1)
      await click('#bag')
      assert.ok((await txt('#contents')).includes(en))
      await choose('zh')
      assert.ok((await txt('#contents')).includes(zh))
      await snap('M04-bag-'+travel)
    })
  }
  await run('J08',{},async({p,click,choose,tick,read,txt,snap})=>{
    await p.setViewportSize({width:1024,height:768})
    await click('#bag')
    assert.match(await txt('#contents'),/包裹还是空的/)
    await p.keyboard.press('Escape')
    const target=(await read()).nearby
    await click('#pick')
    await tick(1000)
    assert.ok(await p.isDisabled('#bag')&&await p.isDisabled('#album'))
    assert.ok(Math.abs(await p.locator('#pick-progress').evaluate(e=>e.position)-.5)<.001)
    await snap('J08-half')
    await choose('en')
    await tick(1000)
    assert.equal((await read()).counts[target.kind],1)
    await click('#bag')
    assert.match(await txt('#contents'),/Watermelon|Apple|Grapes|Strawberry/)
    await snap('J08-bag')
    await choose('zh')
    assert.match(await txt('#contents'),/× 1/)
    await click('#bag-close')
    await p.reload()
    await click('#continue')
    assert.equal((await read()).counts[target.kind],1)
  })
  await run('H07',{block:'haer.language.v1'},async({p,choose,check,raw})=>{
    const initial=await raw()
    assert.ok(JSON.parse(initial).harvest.fruit.length)
    for(const lang of ['en','zh','en']){
      await choose(lang)
      assert.equal(await p.isVisible('#saved'),false)
      assert.equal(await raw(),initial)
    }
    await p.reload()
    await check('zh')
    await p.evaluate(()=>localStorage['haer.language.v1']='en')
    await p.reload()
    await check('en')
    await choose('zh')
    await p.reload()
    await check('en')
  })
  const places={
    en:['Windmill Hill','Rainbow Fields','Crescent Lake','White Stone Pier','Giant Tree Garden','Firefly Valley','Cedar Cabin','Crystal Peak','Coastal Lighthouse','Seashell Island','Echo Valley','Cloud Terrace','Oasis Spring','Singing Dune','Misty Springs','Crater Lookout','Forest Falls','Turtle Atoll','Blue Ice Cave','Iceberg Summit'],
    zh:['风车山丘','彩色花田','月牙湖','白石码头','巨树花园','萤火虫谷','雪松小屋','冰晶雪峰','海边灯塔','贝壳海岛','回声山谷','云端高台','绿洲泉眼','鸣沙丘','雾中温泉','火山口观景台','林中瀑布','海龟环礁','蓝冰洞','冰山之巅']
  }
  const regions={
    en:['Green Hills','Blue Lakeside','Mystic Forest','Snowy North','Southeast Coast','Western Canyon','Desert Oasis','Volcanic Springs','Rainforest & Coral Isles','Polar Icefield'],
    zh:['青青草坡','蓝色湖畔','神秘森林','北方雪山','东南海岸','西部峡谷','西南沙漠绿洲','东北火山温泉','南部热带雨林与珊瑚群岛','极北冰原']
  }
  await run('H08',{trip:{...trip,cards:all}},async({p,click,tick,choose,snap,txt})=>{
    async function layout(lang){
      const faults=await p.evaluate(lang=>{
        const errors=[]
        for(const el of document.querySelectorAll('#game *:not(svg *)')){
          if(!el.getClientRects().length||el.hasAttribute('lang'))continue
          const text=[el.title,el.getAttribute('aria-label'),...Array.from(el.childNodes,n=>n.nodeType===3?n.textContent:'')].join(' ')
          if(/undefined|null|\{\{|\uFFFD/.test(text)||(lang==='en'?/\p{Script=Han}/u:/[a-z]{3}/i).test(text))errors.push(text)
          if(!el.matches('button:not([disabled]),figcaption,h2,#region,#message,#warning'))continue
          const r=el.getBoundingClientRect()
          if(r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1||el.scrollWidth>el.clientWidth+2&&el.matches('figcaption,h2,#region,#message,#warning'))errors.push('overflow '+el.outerHTML.slice(0,70))
          if(document.querySelector('#journal:not([hidden])')&&!el.closest('#journal'))continue
          if(el.matches('button')&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))errors.push('covered '+el.id)
        }
        return errors
      },lang)
      assert.deepEqual(faults,[])
    }
    await click('#continue')
    await p.keyboard.down('ArrowUp')
    await tick(300)
    await p.keyboard.up('ArrowUp')
    await click('#transform')
    for(const lang of ['en','zh']){
      await choose(lang)
      assert.equal(await txt('#saved'),lang==='en'?'✓ Saved':'✓ 已保存')
      assert.ok(await p.isVisible('#saved'))
    }
    await tick(3000)
    for(const mode of ['4x3','full']){
      if(mode==='full'){
        await p.setViewportSize({width:1280,height:720})
        await p.keyboard.press('f')
        await p.waitForFunction(()=>!!document.fullscreenElement,null,{polling:50})
      }
      for(const lang of ['en','zh']){
        await choose(lang,'H08-'+mode+'-settings-'+lang)
        await p.keyboard.press('ArrowUp')
        await layout(lang)
        await snap('H08-'+mode+'-map-'+lang)
        assert.deepEqual(await p.locator('.map-spot title').allTextContents(),places[lang])
        assert.equal(await p.getAttribute('#sound','aria-label'),lang==='en'?'Mute':'静音')
        assert.equal(await p.getAttribute('#minimap','aria-label'),lang==='en'?'Travel map, Green Hills, Walk':'旅行地图，青青草坡，行走')
        await click('#album')
        for(const page of [0,1,2,3]){
          const start=[0,3,6,8][page],end=[3,6,8,10][page]
          if(page)await click('#next')
          await layout(lang)
          assert.deepEqual(await p.locator('.chapter h2').allTextContents(),regions[lang].slice(start,end))
          assert.deepEqual(await p.locator('#pages figcaption').allTextContents(),places[lang].slice(start*2,end*2))
          assert.equal(await p.getAttribute('#next','aria-label'),lang==='en'?'Next page':'下一页')
          await snap('H08-'+mode+'-'+page+'-'+lang)
        }
        for(let i=0;i<3;i++)await click('#prev')
        await click('#back')
      }
    }
  })
  await run('H08',{block:'haer.travel.v1'},async({p,choose,click,txt})=>{
    await click('#transform')
    for(const lang of ['en','zh']){
      await choose(lang)
      assert.ok(await p.isVisible('#warning'))
      assert.equal(await txt('#warning'),lang==='en'?'Couldn’t save this trip':'这次旅行还没保存好')
    }
  })
  for(const locale of ['zh-CN','en-US']){
    await run('H08',{locale,noGL:true},async({p,txt,snap})=>{
      const en=locale==='en-US'
      assert.equal(await p.title(),title[en?'en':'zh'])
      assert.match(await txt('article'),en?/WebGL 2 and turn on hardware acceleration/:/WebGL 2 的电脑浏览器/)
      await snap('H08-error-'+locale)
    })
  }
}finally{await browser.close()}
