// Warm 300 m plan generation in the browser, then drive the actual
// calendar, including the worker for the town outside the viewport.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--js-flags=--max-old-space-size=512']})
const build=process.env.BUILD_PORT&&'http://127.0.0.1:'+process.env.BUILD_PORT
const base='http://127.0.0.1:'+(process.env.PORT||5180)
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.request().url().startsWith(base)||build&&r.request().url().startsWith(build)?r.continue():r.abort())
 await page.goto(base+'/guide/')
 const results=await page.evaluate(async()=>{
  const {townFixture}=await import('/scripts/townFixture.mjs')
  const {draft,commitFree}=await import('/src/drawing.js')
  const {hints}=await import('/src/drawView.js')
  const scene={add(){}}
  const {game,c,grid,cells}=townFixture(12,16)
  const other=townFixture(12,16)
  c.name='A';other.c.name='B'
  game.camps.push(other.c)
  for(const city of game.camps){city.code='FR';city.plans=[];city.books=0}
  const ghost=hints(scene,()=>0)
  const rows=[]
  const hub=grid.lots[grid.hubs[0]]
  const angle=Math.atan2(grid.lots[hub.neighbors[0]].z-hub.z,grid.lots[hub.neighbors[0]].x-hub.x)
  const po=(x,z)=>({x:hub.x+x*Math.cos(angle)-z*Math.sin(angle),z:hub.z+x*Math.sin(angle)+z*Math.cos(angle)})
  for(const id of ['home','path']){
   const trace=Array.from({length:100},(_,k)=>po(23+Math.sin(k/24),-12+24*k/99))
   const timings=[]
   let plan
   for(let k=0;k<240;k++){
    trace[99]=po(23+Math.sin(99/24),12+.05*Math.sin(k))
    const t=performance.now()
    plan=draft(game,c,grid,trace,{id})
    ghost.show(plan,id,grid)
    if(k>=40)timings.push(performance.now()-t)
   }
   timings.sort((a,b)=>a-b)
   rows.push({id,cells,placed:plan.good.length,median:timings[100],p95:timings[190]})
   if(id==='home'){
    commitFree(other.c,plan)
   }else commitFree(c,plan)
  }
  ghost.dispose()
  sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v))
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
  return rows
 })
 console.log(browser.version(),results)
 assert.ok(results.every(x=>x.placed>15))
 // Vite provides the fixture. Optionally run the calendar against the
 // compiled assets on a second origin, checking for actual worker replies.
 const seed=await page.evaluate(()=>({...sessionStorage}))
 await page.addInitScript(seed=>{
  Object.assign(sessionStorage,seed)
  window.workerBatches=0
  window.Worker=class extends Worker{
   constructor(url,...args){
    super(url,...args)
    if(String(url).includes('dayActivity'))this.addEventListener('message',()=>window.workerBatches++)
   }
  }
 },seed)
 await page.goto((build||base)+'/?essai&lang=en')
 await page.waitForFunction(()=>window.mapzeroTest)
 if(process.env.CPU_RATE){
  const cd=await page.context().newCDPSession(page)
  await cd.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.CPU_RATE)})
 }
 await page.waitForTimeout(750)
 const times=await page.evaluate(async()=>{
  const data=[]
  for(let i=0;i<12;i++){
   await new Promise(requestAnimationFrame)
   const start=performance.now()
   document.querySelector('[data-act=next]').click()
   data.push(+(performance.now()-start).toFixed(1))
  }
  return data
 })
 console.log('12 days (ms)',times)
 await page.waitForFunction(()=>JSON.parse(sessionStorage['mapzero.solo.1']).day===13)
 const days=await page.evaluate(()=>JSON.parse(sessionStorage['mapzero.solo.1']).camps.map(c=>c.activityHistory.map(r=>r.day)))
 for(const recorded of days)assert.deepEqual(recorded,Array.from({length:12},(_,k)=>k+1))
 const batches=await page.evaluate(()=>window.workerBatches)
 console.log('Daily simulation worker replies',batches)
 assert.ok(batches>0)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
