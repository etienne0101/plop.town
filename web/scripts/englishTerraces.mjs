// Local game entry point: five English families on one artificial street.
// Start Vite, set PLAYWRIGHT_MODULE if needed; SHOTS is an optional directory.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']})
const base='http://127.0.0.1:'+(process.env.PORT??5180),families=process.env.LEGACY?Array(5).fill('england'):['englandStock','englandGeorgian','englandVictorian','englandPolychrome','englandStucco']
try{
 for(const mobile of process.env.LEGACY?[false]:[false,true]){
  const lang=mobile?'fr':'en',page=await browser.newPage({viewport:mobile?{width:480,height:800}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort())
  await page.goto(base+'/guide/')
  const before=await page.evaluate(async families=>{
   const {initial,defaults}=await import('/src/game.js'),{ids,shape}=await import('/src/land.js'),{townMesh}=await import('/src/mesh.js')
   const {draft,commitFree}=await import('/src/drawing.js')
   const g=initial(),field={water:new Uint8Array(ids.length),h:new Float32Array(ids.length),cover:new Uint8Array(ids.length)}
   const c={name:'English terraces',code:'GB-HCK',era:3,style:families[0],field,site:shape(field,defaults),center:[-.05,51.54],gridVersion:3,contourGrid:1,cells:{},stock:Array(5).fill(1e5),plans:[],books:0,pop:500,zone:'Europe/London'}
   g.camps=[c];g.day=5;g.solarHour=12;g.solarCycle=false
   for(const b of Object.values(g.catalog)){b.open=true;b.requires=null}
   const grid=townMesh(c)
   const add=(id,points,tool={})=>{
    const d=draft(g,c,grid,points.map(([x,z])=>({x,z})),{id,...tool})
    if(d.error||d.bad.length)throw Error(id+': '+d.error+' '+d.bad.length)
    commitFree(c,d);grid.syncFree(c)
    return Object.keys(d.patch)
   }
   for(let j=0;j<families.length;j++){
    const z=-8+j*4
    add('roman',[[-5,z],[5,z]])
    const cells=add('home',[[-4,z+1.05],[4,z+1.05]],{style:families[j]})
    for(const id of cells)if(c.cells[id]?.id==='home')c.cells[id].h=[2,3,2,2,4][j]
   }
   sessionStorage.setItem('mapzero.solo.1',JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?[...v]:v))
   sessionStorage.setItem('mapzero.view.1','{"camp":0}')
   sessionStorage.setItem('plop.firstStroke','1')
   sessionStorage.setItem('plop.resume',JSON.stringify({tab:'buildings',selected:'home',weather:'clear',paused:true,scroll:0}))
   const counts={};for(const cell of Object.values(c.cells))if(cell.id==='home')counts[cell.style??c.style]=(counts[cell.style??c.style]??0)+1
   return counts
  },families)
  assert.deepEqual(Object.keys(before).sort(),[...new Set(families)].sort())
  await page.goto(base+'/?essai&lang='+lang)
  await page.waitForFunction(()=>window.mapzeroTest?.camp,null,{timeout:90000})
  const close=page.locator('#close')
  if(await close.isVisible())await close.click()
  await page.keyboard.press('Escape')
  const counts=()=>page.evaluate(()=>{
   const c=mapzeroTest.camp,counts={}
   for(const cell of Object.values(c.cells))if(cell.id==='home')counts[cell.style??c.style]=(counts[cell.style??c.style]??0)+1
   return counts
  })
  assert.deepEqual(await counts(),before)
  // Orient towards the rows and draw a close daytime and nocturnal view.
  await page.evaluate(()=>mapzeroTest.look(0,0,.44,[.18,1,.6]))
  await page.waitForTimeout(500)
  if(process.env.SHOTS){
   const press=b=>mobile?b.tap():b.click()
   const weather=page.locator('.weather summary')
   if(!await weather.isVisible())await press(page.locator('[data-act=extras]'))
   await press(weather)
   const hours=page.locator('.hours button');assert.ok(await hours.count()>3)
   await press(hours.nth(2))
   if(await hours.first().isVisible())await press(weather)
   if(mobile&&await page.locator('[data-act=extras]').getAttribute('aria-expanded')==='true')await press(page.locator('[data-act=extras]'))
   await page.waitForTimeout(600)
   await page.screenshot({path:process.env.SHOTS+'/'+lang+'-day.png'})
   if(!mobile){
    await page.evaluate(()=>mapzeroTest.look(0,1,.94,[.18,.65,.8]))
    await page.waitForTimeout(500)
    await page.screenshot({path:process.env.SHOTS+'/victorian-close.png'})
    await page.evaluate(()=>mapzeroTest.look(0,9,.94,[.18,.65,.8]))
    await page.waitForTimeout(500)
    await page.screenshot({path:process.env.SHOTS+'/stucco-close.png'})
    await page.evaluate(()=>mapzeroTest.look(0,0,.44,[.18,1,.6]))
   }
   if(!await weather.isVisible())await press(page.locator('[data-act=extras]'))
   await press(weather)
   await press(hours.first())
   if(await hours.first().isVisible())await press(weather)
   if(mobile&&await page.locator('[data-act=extras]').getAttribute('aria-expanded')==='true')await press(page.locator('[data-act=extras]'))
   await page.waitForTimeout(1200)
   await page.screenshot({path:process.env.SHOTS+'/'+lang+'-night.png'})
  }
  await page.reload()
  await page.waitForFunction(()=>window.mapzeroTest?.camp,null,{timeout:90000})
  assert.deepEqual(await counts(),before)
  if(!process.env.LEGACY){
   const press=b=>mobile?b.tap():b.click()
   await press(page.locator('.identity'))
   await press(page.locator('#tab-workshop'))
   const palette=page.locator('.studio header select[aria-label="Style"]')
   await palette.waitFor({state:'visible',timeout:60000})
   for(const id of families){
    await palette.selectOption(id)
    assert.equal(await palette.inputValue(),id)
    const name=await palette.locator('option:checked').textContent()
    const translated=lang==='en'?['London stock-brick terrace','Formal Georgian terrace','Victorian bay-front terrace','Painted Victorian terrace','Grand stucco-front townhouse']:['Rangée de briques londoniennes','Rangée géorgienne classique','Rangée victorienne à oriels','Rangée victorienne polychrome','Hôtel particulier à stuc blanc']
    assert.equal(name,translated[families.indexOf(id)])
   }
  }
  assert.deepEqual(errors,[])
  console.log(lang,before,'reload preserved every style and workshop options verified')
  await page.close()
 }
}finally{await browser.close()}
