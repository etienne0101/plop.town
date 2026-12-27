// Real game entry point, fresh trial towns, no account or third-party traffic.
// PLAYWRIGHT_MODULE=... CHROMIUM_EXECUTABLE=... SOFTWARE_WEBGL=1 PORT=5180
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin='http://127.0.0.1:'+(process.env.PORT||5180)
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:process.env.SOFTWARE_WEBGL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']:[]})
try{
 for(const [lang,touch] of [['en',false],['fr',true]]){
  const page=await browser.newPage({viewport:touch?{width:430,height:870}:{width:1440,height:900},hasTouch:touch,isMobile:touch})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000)
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  const hit=async locator=>touch?locator.tap():locator.click()
  const click=s=>hit(page.locator(s).first())
  const palette=()=>page.locator('[data-architecture-choice]:checked').evaluateAll(nodes=>nodes.map(n=>n.value))
  const saved=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('mapzero.solo.1')).camps[0])
  const cells=()=>page.evaluate(()=>JSON.parse(JSON.stringify(mapzeroTest.camp.cells)))
  const open=async()=>{await click('.identity');await click('#tab-settings');await page.locator('.architecture-choices').waitFor()}
  const close=()=>click('#close')
  const styles=()=>page.locator('[data-act^="houseStyle:"]:visible').evaluateAll(ns=>ns.map(n=>n.dataset.act.split(':')[1]))
  const place=async()=>{
   const baseline=await cells()
   const p=await page.evaluate(()=>{
    const m=mapzeroTest,g=m.grid,hub=g.lots[g.hubs[0]]
    m.look(hub.x,hub.z,innerWidth<600?.48:.8,[0,1,.13])
    const existing=Object.keys(m.camp.cells).map(i=>g.lots[i]).filter(Boolean),far=l=>existing.every(b=>Math.hypot(l.x-b.x,l.z-b.z)>2.3);
    const candidates=g.lots.filter(l=>l.open&&!l.empty&&!m.camp.cells[l.i]&&far(l)).sort((a,b)=>(a.x-hub.x)**2+(a.z-hub.z)**2-((b.x-hub.x)**2+(b.z-hub.z)**2))
    for(const l of candidates){const p=m.screen(l.x,l.z),el=document.elementFromPoint(...p);if(p[0]>30&&p[0]<innerWidth-30&&p[1]>80&&p[1]<innerHeight-120&&el===m.renderer.domElement)return p}
   })
   assert.ok(p,'unobstructed terrain')
   if(touch)await page.touchscreen.tap(...p);else{await page.mouse.move(...p);await page.mouse.down();await page.waitForTimeout(100);await page.mouse.up()}
   await page.waitForTimeout(1100)
   const now=await cells(),added=Object.entries(now).filter(([i,c])=>!baseline[i]&&c.id==='home')
   assert.ok(added.length,'house placed')
   return added
  }
  await page.goto(origin+'/?local&essai&lang='+lang)
  const terrain=page.locator('.terrain-picker select')
  await terrain.nth(0).selectOption('FR');await terrain.nth(1).selectOption('breton')
  await terrain.nth(2).selectOption('0');await terrain.nth(3).selectOption('0')
  await click('[data-create]');await page.waitForFunction(()=>window.mapzeroTest)
  const first=await place(),old=await cells()
  await open()
  const title=await page.locator('.architecture-choices legend').innerText()
  assert.equal(title,lang==='fr'?'Styles pour les prochaines constructions':'Styles for future construction')
  const defaults=await palette();assert.ok(defaults.length>=2&&defaults.length<=5&&defaults.includes('breton'))
  if(!(await page.locator('.architecture-choices details').getAttribute('open'))&&!(await page.locator('[data-architecture-choice][value="paris"]').isVisible()))await click('.architecture-choices details summary')
  const choose=id=>page.locator('[data-architecture-choice][value="'+id+'"]')
  if(!await choose('paris').isChecked())await hit(choose('paris'))
  for(const id of await palette())if(id!=='paris')await hit(choose(id))
  await page.waitForTimeout(1000)
  assert.deepEqual(await palette(),['paris'])
  assert.deepEqual((await saved()).architectureChoices,['paris'])
  await hit(choose('paris'));assert.deepEqual(await palette(),['paris'],'cannot empty list')
  await close()
  assert.deepEqual(await cells(),old,'changing palette never restyles existing buildings')
  assert.deepEqual(await styles(),['paris'],'one enabled style in building menu')
  const second=await place();assert.ok(second.some(([,c])=>c.style==='paris'))
  const beforeReload=await cells();assert.ok(first.every(([i,c])=>JSON.stringify(beforeReload[i])===JSON.stringify(c)))
  await page.reload();await page.waitForFunction(()=>window.mapzeroTest)
  assert.deepEqual(await cells(),beforeReload)
  await open();assert.deepEqual(await palette(),['paris'])
  await click('[data-architecture-reset]');await page.waitForTimeout(1100)
  assert.deepEqual(new Set(await palette()),new Set(defaults));assert.equal((await saved()).architectureChoices,undefined)
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'-'+lang+'.png'})
  await close();assert.deepEqual(await cells(),beforeReload,'reset affects future construction only')
  assert.equal(errors.length,0,errors.join('\n'))
  console.log(JSON.stringify({lang,touch,defaults,selected:['paris'],placed:first.length+second.length,reloaded:true,reset:true,errors}))
  await page.close()
 }
}finally{await browser.close()}
