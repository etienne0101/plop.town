// Run against Vite. Measure real pointer releases in a dense neighbourhood.
// 'draw' ends on scene submission. 'after' is the following animation frame,
// not a measurement of physical screen latency.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const base='http://127.0.0.1:'+(process.env.PORT||5180)
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.goto(base+'/guide/')
 await page.evaluate(async()=>{
  const {townFixture}=await import('/scripts/townFixture.mjs')
  const {game,c,lot}=townFixture(18,24)
  c.name='Test';c.code='FR';c.plans=[];game.day=5
  const positions=[]
  for(let z of [-5,-4,-2,-1,1,2,4,5])for(let x of [-2,-1,1,2]){
   const l=lot(x,z)
   if(l.open){delete c.cells[l.i];positions.push([l.x,l.z])}
  }
  sessionStorage.setItem('spots',JSON.stringify(positions))
  sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
 })
 await page.goto(base+'/?essai&lang=en')
 await page.waitForFunction(()=>window.mapzeroTest)
 console.log(browser.version())
 const spots=await page.evaluate(()=>{
  const {grid,look,renderer,scene}=mapzeroTest
  look(grid.lots[grid.hubs[0]].x,grid.lots[grid.hubs[0]].z,.55,[0,1,.1])
  window.metrics=[]
  let record
  window.addEventListener('pointerup',()=>{record={start:performance.now()};metrics.push(record)},true)
  window.addEventListener('pointerup',()=>{record.js=performance.now()-record.start})
  const fn=renderer.render
  renderer.render=function(s,...a){
   const v=fn.call(this,s,...a)
   if(s===scene&&record&&!record.draw){
    const r=record
    r.draw=performance.now()-r.start
    requestAnimationFrame(()=>r.after=performance.now()-r.start)
   }
   return v
  }
  return JSON.parse(sessionStorage.getItem('spots')).slice(0,16)
 })
 const capacity=()=>page.locator('.identity small').evaluate(node=>Number(node.textContent.split('/').at(-1).trim()))
 const initial=await capacity()
 await page.waitForTimeout(700)
 for(const p of spots){
  const pt=await page.evaluate(p=>mapzeroTest.screen(...p),p)
  await page.mouse.move(...pt)
  await page.waitForTimeout(45)
  await page.mouse.down()
  await page.waitForTimeout(22)
  await page.mouse.up()
  await page.waitForTimeout(135)
  assert.equal(await capacity(),initial+4*(spots.indexOf(p)+1),'one house per click at '+p)
 }
 await page.waitForTimeout(650)
 const results=await page.evaluate(()=>window.metrics)
 assert.equal(results.length,16)
 assert.equal(await capacity(),initial+4*results.length)
 for(const key of ['js','draw','after']){
  const times=results.map(r=>r[key]).sort((a,b)=>a-b)
  assert.ok(times.every(Number.isFinite))
  console.log(key,'median',times[times.length>>1].toFixed(1),'max',times.at(-1).toFixed(1))
 }
 await page.locator('[data-act=undo]').click()
 assert.equal(await capacity(),initial+4*15)
 await page.locator('[data-act=redo]').click()
 assert.equal(await capacity(),initial+4*16)
 await page.waitForTimeout(900)
 await page.reload()
 await page.waitForFunction(()=>window.mapzeroTest)
 assert.equal(await capacity(),initial+4*16)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
