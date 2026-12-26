// Run with Vite on PORT and Playwright available as in scripts/menus.mjs.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const base='http://127.0.0.1:'+(process.env.PORT??5173)
const browser=await chromium.launch()
try{
 for(const mobile of [false,true]){
  const lang=mobile?'fr':'en',resume=mobile?'Reprendre':'Resume'
  const page=await browser.newPage({viewport:mobile?{width:390,height:740}:{width:1200,height:800},
   isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort())
  await page.goto(base+'/guide/')
  await page.evaluate(async()=>{
   const {initial,defaults}=await import('/src/game.js')
   const {shape,ids}=await import('/src/land.js')
   const g=initial(),field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
   g.solarHour=12;g.solarCycle=false;g.pace=2
   g.camps.push({name:'Plain',center:[2,47],style:'loire',stock:[500,500,500,0,1],books:0,plans:[],pop:20,
    gridVersion:3,contourGrid:1,cells:{},field,site:shape(field,defaults)})
   localStorage.setItem('mapzero.solo.1',JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?[...v]:v))
   localStorage.setItem('mapzero.view.1','{"camp":0}')
   // Restore the paused view with manual light and no moving scenery.
   sessionStorage.setItem('plop.resume',JSON.stringify({tab:'buildings',selected:'home',weather:'clear',paused:true,scroll:0}))
  })
  await page.goto(base+'/?local&lang='+lang)
  await page.locator('#close').click({timeout:90000})
  const clock=page.locator('#tools .clock'),button=page.locator('.tempo [data-act=pause]')
  const press=b=>mobile?b.tap():b.click()
  async function toggle(){
   await press(page.locator('.tempo summary'))
   await press(button)
  }
  for(let i=0;i<2;i++){
   assert.equal(await button.textContent(),resume)
   const before=await clock.textContent()
   await page.waitForTimeout(1400)
   assert.equal(await clock.textContent(),before)
   if(!mobile&&i===1)await page.keyboard.press('p')
   else await toggle()
   assert.equal(await button.textContent(),'Pause')
   await page.waitForFunction(t=>document.querySelector('#tools .clock').textContent!==t,before,{timeout:8000})
   if(mobile)await toggle()
   else await page.keyboard.press('p')
  }
  assert.equal(await button.textContent(),resume)
  assert.deepEqual(errors,[])
  await page.close()
  console.log(lang,'resumed twice')
 }
}finally{await browser.close()}
