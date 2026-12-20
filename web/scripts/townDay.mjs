// Isolated regression check on the actual starter landscape.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:1360,height:840}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
const base='http://127.0.0.1:'+(process.env.PORT||5180)
await page.route('**/*',r=>r.request().url().startsWith(base)||process.env.LIVE_MAP&&new URL(r.request().url()).hostname.endsWith(".maptiler.com")?r.continue():r.abort())
page.setDefaultTimeout(10000)
const shoot=async name=>{
 await page.waitForTimeout(450)
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'-'+name+'.png'})
}
try{
 await page.goto(base+'/guide/')
 await page.evaluate(async()=>{
  const {brittany}=await import('/src/brittany.js')
  const {townMesh}=await import('/src/mesh.js')
  const {initial}=await import('/src/game.js')
  const game=initial()
  const f=await(await fetch('/src/brittany.bin')).arrayBuffer()
  const town=name=>({...brittany(f),name,cells:{},stock:[...game.stock],plans:[],books:0,pop:140})
  const c=town('Bretagne Nord'),other=town('La Baie')
  other.center=[-3.99,48.64]
  const grid=townMesh(c),hub=grid.lots[grid.hubs[0]]
  for(const {i,col,row,open} of grid.lots){
   const x=col-hub.col,z=row-hub.row
   if(open&&Math.abs(x)<16&&Math.abs(z)<12)c.cells[i]={id:Math.abs(z%3)===1||Math.abs(x%7)===2?'path':x%5?'home':'saw',h:1}
  }
  c.cells[hub.i]={id:'home',h:1}
  game.camps.push(c,other)
  game.roads.push({a:0,b:1,km:12,path:[c.center,other.center]})
  game.solarCycle=false
  sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
 })
 await page.goto(base+'/?essai&lang=en')
 await page.waitForFunction(()=>window.mapzeroTest)
 const aim=await page.evaluate(()=>{
  const {grid,look}=mapzeroTest,p=grid.lots[grid.hubs[0]]
  look(p.x,p.z,.73,[.01,1,.06])
  return [p.x,p.z,p.i]
 })
 // Follow the same clump through a zoom boundary and back, then check
 // that tiny camera movements do not alternate the visible detail level.
 const canopy=await page.evaluate(async()=>{
  const {scene,look}=mapzeroTest
  const instances=[]
  scene.traverseVisible(m=>{
   if(m.userData.detail!=='far'&&m.userData.detail!=='near')return
   const ids=m.geometry.attributes.lotIndex?.array
   if(!ids)return
   for(let i=0;i<ids.length;i++)if(ids[i]<-1&&Number.isInteger(ids[i])){
    const a=m.instanceMatrix.array
    if(a[i*16+5]>.3)instances.push([a[i*16+12],a[i*16+14],ids[i]])
   }
  })
  const [x,z,id]=instances.sort((a,b)=>Math.hypot(a[0],a[1])-Math.hypot(b[0],b[1]))[0]
  const shown=[]
  for(const zoom of [.22,.4,.399,.401,.4,.65]){
   look(x,z,zoom)
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   const details=new Set()
   scene.traverseVisible(m=>{
    if(m.geometry?.attributes.lotIndex?.array.includes(id))details.add(m.userData.detail)
   })
   shown.push([...details])
  }
  return shown
 })
 assert.deepEqual(canopy,[['far'],['near'],['near'],['near'],['near'],['near']])
 await shoot('canopy')
 await page.evaluate(([x,z])=>mapzeroTest.look(x,z,.73,[.01,1,.06]),aim)
 await shoot('before')
 const p=await page.evaluate(([x,z])=>mapzeroTest.screen(x,z),aim)
 await page.mouse.click(...p)
 await page.mouse.move(5,5)
 await shoot('floor')
 await page.waitForTimeout(450)
 const h=await page.evaluate(i=>JSON.parse(sessionStorage['mapzero.solo.1']).camps[0].cells[i].h,aim[2])
 assert.equal(h,2)
 await page.click('[data-act=stats]')
 await page.locator('.plot [data-advance]').first().click()
 await page.waitForSelector('.plot input')
 await page.click('#close')
 const times=[]
 for(let i=0;i<6;i++){
  await page.waitForTimeout(460)
  times.push(await page.evaluate(()=>{
   const t=performance.now()
   document.querySelector('[data-act=next]').click()
   return Math.round((performance.now()-t)*10)/10
  }))
 }
 console.log('Next day handler (ms)',times)
 await page.waitForFunction(()=>JSON.parse(sessionStorage['mapzero.solo.1']).day===8)
 const save=await page.evaluate(()=>JSON.parse(sessionStorage['mapzero.solo.1']))
 for(const c of save.camps)assert.deepEqual(c.activityHistory.map(s=>s.day),[1,2,3,4,5,6,7])
 await page.click('.identity')
 await page.click('#tab-connections')
 await page.waitForSelector('.route-totals')
 await shoot('links')
 assert.equal(await page.locator('.ledger').count(),0)
 await page.click('[data-stat="2"]')
 assert.equal(await page.locator('.route-trend input').getAttribute('max'),'7')
 await page.click('#tab-general')
 await shoot('general')
 await page.click('#tab-workshop')
 await page.click('[data-design]')
 await page.click('[data-library] summary')
 await page.fill('[data-search]','Par')
 await shoot('library')
 await page.click('[data-style-id=paris]')
 await page.fill('[data-part=wall]','#ff00ff')
 assert.notEqual(await page.inputValue('[data-part=wall]'),'#ff00ff')
 await shoot('magenta')
 await page.fill('[data-part=wall]','#decbb0')
 for(const i of [0,1,2]){
  await page.click('[data-tier="'+i+'"]')
  await shoot('level'+i)
 }
 await page.goto(base+'/guide/')
 await page.evaluate(()=>sessionStorage.removeItem('mapzero.view.1'))
 await page.goto(base+'/?essai&local&lang=fr')
 await page.waitForSelector('.camp-list summary')
 assert.match(await page.locator('.camp-list summary').textContent(),/Mes cités/)
 await page.click('.camp-list summary')
 assert.equal(await page.locator('.camprow:visible').count(),2)
 assert.equal(await page.locator('.camp-list [data-act=stats]').count(),0)
 await shoot('towns')
 assert.deepEqual(errors,[])
 console.log('Floor upgrade, daily statistics and workshop passed.')
}finally{await browser.close()}
