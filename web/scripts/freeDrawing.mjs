// Exercise real pointer paths in an isolated game. Chromium's old-space cap
// constrains JS memory, not GPU memory or total physical RAM.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--js-flags=--max-old-space-size=512']})
const base='http://127.0.0.1:'+(process.env.PORT||5180)
try{
 for(const mobile of [false,true]){
  const page=await browser.newPage({viewport:mobile?{width:375,height:812}:{width:1280,height:840},hasTouch:mobile,isMobile:mobile})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  await page.goto(base+'/guide/')
  await page.evaluate(async()=>{
   const {townFixture}=await import('/scripts/townFixture.mjs')
   const {game,c}=townFixture(6,8)
   c.name='Freehand';c.code='FR';c.plans=[];c.cells={};c.zones={};game.day=5
   sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v))
   sessionStorage.setItem('mapzero.view.1','{"camp":0}')
  })
  await page.goto(base+'/?essai&lang='+(mobile?'fr':'en'))
  await page.waitForFunction(()=>window.mapzeroTest)
  const look=()=>page.evaluate(m=>mapzeroTest.look(0,0,m?.28:.58,[0,1,.13]),mobile)
  await look()
  await page.evaluate(()=>new Promise(requestAnimationFrame))
  const cd=await page.context().newCDPSession(page)
  const size=()=>page.evaluate(()=>mapzeroTest.grid.lots.filter(l=>l.free).length)
  const point=p=>page.evaluate(p=>mapzeroTest.screen(...p),p)
  const touch=(type,...points)=>cd.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
  async function draw(points){
   const start=await point(points[0])
   if(mobile)await touch('Start',start)
   else{await page.mouse.move(...start);await page.mouse.down()}
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    for(let j=1;j<=8;j++){
     const p=await point(a.map((v,k)=>v+(b[k]-v)*j/8))
     if(mobile)await touch('Move',p)
     else await page.mouse.move(...p)
    }
   }
   if(mobile)await touch('End')
   else await page.mouse.up()
   await page.evaluate(()=>new Promise(requestAnimationFrame))
  }
  if(mobile){
   const a=await point([-1,0]),b=await point([1,0])
   await touch('Start',a);await touch('Start',a,b);await touch('Move',a,[b[0]+14,b[1]])
   await touch('End')
   assert.equal(await size(),0)
   await look()
   await page.evaluate(()=>new Promise(requestAnimationFrame))
  }
  await draw([[-3,-3],[1,-3],[1,1],[-3,1],[-3,-3]])
  const homes=await size()
  console.log({mobile,homes})
  assert.equal(homes,16)
  const act=async id=>page.locator('[data-act="'+id+'"]:visible').first().click({timeout:3000})
  await act('undo');assert.equal(await size(),0)
  if(mobile){
   const small=await page.locator('#dock button:visible,#dock select:visible').evaluateAll(nodes=>nodes.filter(n=>{
    const r=n.getBoundingClientRect()
    return r.width<44||r.height<44
   }).map(n=>n.dataset.act||n.className))
   assert.deepEqual(small,[])
  }
  // Keep enough curvature to make the raw version visibly different.
  const bowed=[[-2,-2],[0,-2.42],[2,-2],[2.42,0],[2,2],[0,2.42],[-2,2],[-2.42,0],[-2,-2]]
  await draw(bowed)
  const geometry=()=>page.evaluate(()=>JSON.stringify(mapzeroTest.camp.free?.lots))
  const tidy=await geometry()
  await act('ways')
  await act('undo')
  assert.ok(await size()>0,'first undo keeps the raw stroke')
  assert.notEqual(await geometry(),tidy)
  await act('undo');assert.equal(await size(),0)
  await act('redo');await act('redo')
  assert.equal(await geometry(),tidy)
  await act('buildings')
  await page.evaluate(()=>mapzeroTest.look(0,0,.51,[0,1,.15]))
  const garden=page.locator('.court-choice:visible').first()
  await garden.click({timeout:3000})
  await page.getByRole('button',{name:mobile?'Cour ronde':'Round court',exact:true}).click({timeout:2500})
  await page.waitForFunction(()=>mapzeroTest.yards().courts[0]?.round)
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+(mobile?'round-phone':'round')+'.png'})
  await act('undo')
  assert.equal(await geometry(),tidy)
  await act('undo');await act('undo');assert.equal(await size(),0)
  await look()
  await act('placement:alone')
  await draw([[-3,0],[3,0]])
  const count=await size()
  assert.ok(count>=3&&count<=5)
  await act('undo');assert.equal(await size(),0)
  await act('placement:row')
  await draw([[-3,-3],[1,-3],[1,1],[-3,1],[-3,-3]])
  assert.equal(await size(),homes)
  await act('undo');assert.equal(await size(),0)
  await act('redo');assert.equal(await size(),homes)
  await act('ways');await act('choose:path')
  await draw([[-4,2.6],[0,2.2],[4,2.7]])

  const built=await size()
  assert.ok(built>homes)
  const centre=await point([0,2.38])
  if(mobile)await page.touchscreen.tap(...centre)
  else await page.mouse.click(...centre)
  await page.waitForFunction(()=>Object.keys(mapzeroTest.camp.squares??{}).length===1)
  assert.equal(await size(),built)
  await act('undo')
  assert.equal(await page.evaluate(()=>Object.keys(mapzeroTest.camp.squares).length),0)
  await act('redo')
  if(process.env.SHOTS){
   if(!mobile){
    await page.click('.weather summary')
    await page.locator('.hours button').nth(2).click()
    if(await page.locator('.hours').isVisible())await page.click('.weather summary')
   }
   await page.evaluate(m=>mapzeroTest.look(-1,-.4,m?.39:.98,[.35,.76,1]),mobile)
   await page.waitForTimeout(550)
   await page.screenshot({path:process.env.SHOTS+(mobile?'phone':'desktop')+'.png'})
   await look()
  }
  await page.keyboard.press('g')
  await draw([[-3,2.5],[0,2.2],[3,2.5]])
  assert.ok(await size()<built-2)
  await act('undo');assert.equal(await size(),built)
  if(!mobile){
   await act('ways');await act('choose:path')
   await page.keyboard.press('x')
   await page.keyboard.press('Insert')
   for(let i=0;i<6;i++)await page.keyboard.press('ArrowUp')
   await page.keyboard.press('Enter')
   assert.ok(await size()>built)
   await act('undo')
   assert.equal(await size(),built)
  }
  const timing=await page.evaluate(()=>{
   const times=[]
   for(let i=0;i<12;i++){
    const t=performance.now()
    document.querySelector('[data-act=next]').click()
    times.push(performance.now()-t)
   }
   return times
  })
  console.log('12 day handlers (ms)',timing.map(Math.round))
  await page.waitForTimeout(1200)
  assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('mapzero.solo.1')).day),17)
  const n=await size()
  await page.reload();await page.waitForFunction(()=>window.mapzeroTest)
  assert.equal(await size(),n)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
