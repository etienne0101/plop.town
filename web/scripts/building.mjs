// How building feels in a large town: the longest script task, the longest gap
// between two frames and the total blocked time while real pointer strokes lay
// houses and streets, raise a floor, undo and turn the view. The town is drawn
// freely on the bundled North Brittany terrain, with winding streets, shops and
// fields, like a long-lived save. Run it alone: other programs disturb it.
// Start Vite on :5180. SIZE=13 gives about 1,200 plots, OUT=x.json keeps the
// numbers, PROFILE=x.cpuprofile records where the time goes, SHOT=x.png ends
// with a picture. ARCH_COMPARE=1 focuses on four house strokes and zoom/turn/return.
// ARCH_STYLE=england or english-mixed selects the exact same terrain and roads.
// SOFTWARE_WEBGL=1 and CHROMIUM=/path/to/chromium allow a software-only comparison.
import {writeFileSync} from 'node:fs'
import {player} from './tools.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base='http://127.0.0.1:'+(process.env.PORT||5180),size=+(process.env.SIZE||13)
const style=process.env.ARCH_STYLE??'',compare=process.env.ARCH_COMPARE==='1'
if(!['','england','english-mixed'].includes(style))throw Error('Unknown architecture comparison style')
const software=process.env.SOFTWARE_WEBGL==='1'
const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:software?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:+(process.env.DPR||2)})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.goto(base+'/guide/')
 const town=await page.evaluate(async ({size,style})=>{
  const load=k=>import('/src/'+k+'.js')
  const [{brittany},{initial},{townMesh},{draft,commitFree},{sample:elevate},{average}]=await Promise.all(['brittany','game','mesh','drawing','mesh','land'].map(load))
  const land=brittany(await (await fetch('/src/brittany.bin')).arrayBuffer())
  const game=initial();game.day=5
  for(const b of Object.values(game.catalog)){b.open=true;b.requires=null}
  const c={...land,...(style?{style:style==='english-mixed'?'englandVictorian':style}:{}),name:'Bretagne Nord',contourGrid:1,stock:Array(5).fill(1e6),books:0,plans:[],pop:900,cells:{},zone:'Europe/Paris'}
  game.camps.push(c)
  const grid=townMesh(c),hub=grid.lots[grid.hubs[0]]
  // The heights the game draws: land inside the site is smoothed.
  const {h}=c.field,source=h.map((v,i)=>((c.site.mask[i]?average(h,i)*.68+v*.32:v)-h[c.site.anchor])/12.5)
  const sample=(x,z)=>elevate(source,x,z)
  const lay=(id,points,extra={})=>{
   const raw=[]
   for(let k=1;k<points.length;k++)for(let j=k>1?1:0;j<=10;j++){
    const [a,b]=[points[k-1],points[k]],x=hub.x+a[0]+(b[0]-a[0])*j/10,z=hub.z+a[1]+(b[1]-a[1])*j/10
    raw.push({x,z,i:grid.nearest(x,z)})
   }
   const d=draft(game,c,grid,raw,{id,...extra},sample)
   if(d.error||!d.free||!d.good?.length)return false
   commitFree(c,d);grid.syncFree(c,null);return true
  }
  const reach=size*3.4/2,shops=['bakery','cafe','grocer','butcher','school']
  const wave=(t,k)=>.55*Math.sin(t*.42+k*1.7)
  let n=0
  for(let k=0;k<size;k++){
   const z=k*3.4-reach+1.7
   for(let x=-reach;x<reach-.1;x+=reach/2)lay('roman',[0,1,2,3,4].map(j=>{const u=x+reach/8*j;return [u,z+wave(u,k)]}))
  }
  for(let k=0;k<size;k+=2){const x=k*3.4-reach+1.7;lay('avenue',[[x,-reach],[x+.3,-reach/2],[x,0],[x-.3,reach/2],[x,reach]])}
  // Leave the middle blocks open: that is where the strokes below build.
  for(let k=0;k<size;k++)for(const s of [-1.05,1.05]){
   const z=k*3.4-reach+1.7+s
   for(let x=-reach;x<reach-3;x+=3.4)if(Math.hypot(x+1.7,z)>9)lay(n++%7?'home':shops[n%5],[[x+.6,z+wave(x+.6,k)],[x+2.8,z+wave(x+2.8,k)]])
  }
  for(let k=0;k<4;k++)lay('pasture',[[reach+2,k*5-9],[reach+5,k*5-6]])
  if(style==='english-mixed'){
   const choices=['englandStock','englandGeorgian','englandVictorian','englandPolychrome','englandStucco']
   let k=0;for(const cell of Object.values(c.cells))if(cell.id==='home')cell.style=choices[k++%choices.length]
  }
  const plain=JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v)
  sessionStorage.setItem('mapzero.solo.1',plain)
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
  const count={};for(const v of Object.values(c.cells))count[v.id]=(count[v.id]??0)+1
  return {plots:Object.keys(c.cells).length,count,hub:[hub.x,hub.z],reach,bytes:plain.length}
 },{size,style})
 console.log(town)
 await page.goto(base+'/?essai&lang=fr')
 await page.waitForFunction(()=>window.mapzeroTest)
 await page.waitForTimeout(2500)
 const cd=await page.context().newCDPSession(page)
 const [hx,hz]=town.hub
 await page.evaluate(([x,z])=>mapzeroTest.look(x,z,.42,[0,1,.13]),[hx,hz])
 await page.waitForTimeout(1200)
  const act=player(page)
 const at=(x,z)=>page.evaluate(p=>mapzeroTest.screen(...p),[hx+x,hz+z])
 const frames=()=>page.evaluate(()=>{
  window.gaps=[];window.watching=true;window.tasks=[]
  window.observer??=new PerformanceObserver(l=>{for(const e of l.getEntries())tasks.push(e.duration)})
  observer.observe({type:'longtask'})
  let last=performance.now()
  const tick=()=>{const now=performance.now();gaps.push(now-last);last=now;if(watching)requestAnimationFrame(tick)}
  requestAnimationFrame(tick)
 })
 const report=name=>page.evaluate(name=>{watching=false;const g=gaps.sort((a,b)=>b-a);tasks.sort((a,b)=>b-a);return {name,task:Math.round(tasks[0]??0),tasks:tasks.length,longest:Math.round(g[0]),second:Math.round(g[1]),blocked:Math.round(g.reduce((s,v)=>s+Math.max(0,v-34),0))}},name)
 async function stroke(points){
  const [x,y]=await at(...points[0]);await page.mouse.move(x,y);await page.mouse.down()
  for(let i=1;i<points.length;i++)for(let j=1;j<=10;j++){
   const p=await at(...points[i-1].map((v,k)=>v+(points[i][k]-v)*j/10));await page.mouse.move(...p)
  }
  await page.mouse.up()
 }
 const lots=()=>page.evaluate(()=>Object.keys(mapzeroTest.camp.cells).length)
 const R=town.reach,out=[]
 if(process.env.PROFILE){await cd.send('Profiler.enable');await cd.send('Profiler.setSamplingInterval',{interval:400});await cd.send('Profiler.start')}
 async function step(name,run,wait=1500){
  const before=await lots()
  await frames();const started=performance.now();await run();const action_ms=Math.round(performance.now()-started);await page.waitForTimeout(wait)
  const r=await report(name);r.action_ms=action_ms;r.change=await lots()-before;out.push(r);console.log(JSON.stringify(r))
 }
 // Rows stand beside the middle streets, whose axis waves by up to .55.
 const mid=(size-1)/2*3.4-R+1.7,along=(x,k,d)=>[x,mid+(k-(size-1)/2)*3.4+d+.55*Math.sin(x*.42+k*1.7)],m=(size-1)/2
 for(const [x,k,d] of [[-4,m,1.05],[.6,m,1.05],[-4,m,-1.05],[.6,m,-1.05]])await step('houses',()=>stroke([along(x,k,d),along(x+3,k,d)]))
 if(compare){
  const zoom=(value,eye=[0,1,.13])=>page.evaluate(([x,z,value,eye])=>mapzeroTest.look(x,z,value,eye),[hx,hz,value,eye])
  await step('zoom-mid',()=>zoom(.65),1000)
  await step('zoom-near',()=>zoom(1.3),1000)
  const [mx,my]=await at(0,0)
  await step('turn',async()=>{
   await page.mouse.move(mx,my);await page.mouse.down({button:'right'})
   for(let i=0;i<12;i++){await page.mouse.move(mx+i*12,my);await page.waitForTimeout(12)}
   await page.mouse.up({button:'right'})
  },400)
  await step('return',()=>zoom(.42),1000)
 }else{
 const tap=await at(...along(-2.6,m,1.05))
 for(let k=0;k<2;k++)await step('floor',()=>page.mouse.click(...tap))
 await act('ways')
 for(const x of [-2.4,2.6])await step('street',()=>stroke([along(x,m+1,0),along(x,m+2,0)]))
 for(let k=0;k<2;k++)await step('undo',()=>page.locator('[data-act="undo"]:visible').first().click())
 const [mx,my]=await at(0,0)
 await step('turn',async()=>{
  await page.mouse.move(mx,my);await page.mouse.down({button:'right'})
  for(let i=0;i<90;i++){await page.mouse.move(mx+i*4,my);await page.waitForTimeout(12)}
  await page.mouse.up({button:'right'})
 },300)
 }
 if(process.env.SHOT)await page.screenshot({path:process.env.SHOT,scale:'css'})
 if(process.env.PROFILE){const {profile}=await cd.send('Profiler.stop');writeFileSync(process.env.PROFILE,JSON.stringify(profile))}
 if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify({town,steps:out},null,1))
 if(errors.length){console.error(errors);process.exitCode=1}
}finally{await browser.close()}
