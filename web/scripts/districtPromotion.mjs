// Local integration check: use the actual game entry point and a fabricated
// atlas response. No real map API key, no network requests to external hosts.
// BASELINE=1 measures the previous context at the same camera and fixture.
import assert from 'node:assert/strict'
import {deflateSync} from 'node:zlib'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base='http://127.0.0.1:'+(process.env.PORT||42967)
const atlas='https://api.maptiler.com/'
const mobile=process.env.MOBILE==='1'
const size=64
const crc=bytes=>{
 let n=0xffffffff
 for(const byte of bytes){n^=byte;for(let k=0;k<8;k++)n=n&1?(n>>>1)^0xedb88320:n>>>1}
 return (n^0xffffffff)>>>0
}
function chunk(type,body){
 const name=Buffer.from(type),b=Buffer.alloc(12+body.length)
 b.writeUInt32BE(body.length);name.copy(b,4);body.copy(b,8)
 b.writeUInt32BE(crc(Buffer.concat([name,body])),8+body.length);return b
}
function dem(){
 const h=Buffer.alloc(13);h.writeUInt32BE(size);h.writeUInt32BE(size,4);h[8]=8;h[9]=6
 const raw=Buffer.alloc(size*(1+size*4))
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*(1+size*4)+1+x*4,v=100400
  raw.set([v>>>16,v>>>8&255,v&255,255],i)
 }
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
const png=dem(),requests=[],errors=[]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']})
try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:740}:{width:1200,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:.5,reducedMotion:'reduce'})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/.test(m.text()))errors.push(m.text())})
 await page.route('**/*',r=>{
  const url=r.request().url()
  if(url.startsWith(base+'/'))return r.continue()
  if(!url.startsWith(atlas))return r.abort()
  requests.push(new URL(url).pathname)
  if(url.includes('/tiles.json')){
   const terrain=url.includes('terrain-rgb')
   return r.fulfill({json:{tiles:[atlas+'mock/'+(terrain?'dem':'vector')+'/{z}/{x}/{y}']}})
  }
  if(url.includes('/mock/dem/'))return r.fulfill({contentType:'image/png',body:png})
  if(url.includes('/mock/vector/'))return r.fulfill({contentType:'application/x-protobuf',body:Buffer.alloc(0)})
  return r.abort()
 })
 await page.goto(base+'/guide/')

 await page.evaluate(async()=>{
  const {initial,defaults}=await import('/src/game.js')
  const {N,M,C,shape}=await import('/src/land.js')
  const game=initial(),h=new Float32Array(N*N).fill(40),water=new Uint8Array(N*N),field={h,water,cover:water.slice(),shores:{areas:[],lines:[]}}
  const site=shape(field,defaults)
  for(let x=0;x<=M-2;x++)site.mask[C+x]=1
  const c={name:'Original',code:'FR-29',center:[-3,48],site,field,cells:{},stock:[150,50,10,0,20],pop:6,plans:[],books:0}
  game.camps.push(c);game.solarCycle=false;game.pace=0
  for(const b of Object.values(game.catalog)){b.open=true;b.requires=null}
  sessionStorage.setItem('mapzero.maptiler.public','fixture_test_key')
  sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
 })
 await page.goto(base+'/?essai&lang='+(mobile?'fr':'en'))
 await page.waitForFunction(()=>window.mapzeroTest,null,{timeout:120000})
 assert.equal(await page.locator('[data-act=neighbors]').count(),0)
 const initial=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('mapzero.solo.1')).camps[0])
 const openManagement=async()=>{
  await page.locator(mobile?'[data-act=campPanel]':'#admin').click()
  await page.locator('#tab-gameplay').click()
 }
 // First survey fails: no charge or claim. Retry succeeds.
 let fail=true
 await page.route('**/mock/dem/13/**',r=>fail?r.fulfill({status:429,body:'quota'}):r.fallback())
 page.on('dialog',d=>d.accept())
 await openManagement()
 await page.locator('[data-act="promoteDistrict:east"]').click()
 await page.waitForFunction(()=>!document.querySelector('dialog.confirm[open]'),null,{timeout:120000})
 assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('mapzero.solo.1')).camps.length),1)
 fail=false
 // Actual save-slot quota failure with both raw and compact writes refused.
 await page.evaluate(()=>{
  const original=Storage.prototype.setItem
  window.restoreWrite=()=>Storage.prototype.setItem=original
  Storage.prototype.setItem=function(key,value){
   if(key.startsWith('mapzero.solo')||key.includes('compact'))throw new DOMException('Quota fixture','QuotaExceededError')
   return original.call(this,key,value)
  }
 })
 await openManagement()
 await page.locator('[data-act="promoteDistrict:east"]').click()
 await page.waitForFunction(()=>!document.querySelector('dialog.confirm[open]'),null,{timeout:120000})
 assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('mapzero.solo.1')).camps.length),1)
 assert.equal(await page.evaluate(()=>mapzeroTest.camp.stock[4]),20)
 await page.evaluate(()=>window.restoreWrite())
 await openManagement()
 await page.locator('[data-act="promoteDistrict:east"]').click()
 await page.waitForFunction(()=>window.mapzeroTest?.camp.district?.x===1,null,{timeout:120000})
 let saved=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('mapzero.solo.1')))
 assert.equal(saved.camps.length,2)
 assert.equal(saved.camps[0].stock[4],10)
 assert.deepEqual(saved.camps[0].field,initial.field)
 assert.deepEqual(saved.camps[0].site.mask,initial.site.mask)
 // Build an actual house on the new district via the pointer.
 await page.evaluate(()=>mapzeroTest.look(0,0,.10,[0,1,.05]))
 const xy=await page.evaluate(()=>{const l=mapzeroTest.grid.lots.find(l=>l.open&&Math.abs(l.x)<10&&Math.abs(l.z)<10)??mapzeroTest.grid.lots.find(l=>l.open);mapzeroTest.look(l.x,l.z,.16,[0,1,.05]);return mapzeroTest.screen(l.x,l.z)})
 if(mobile)await page.touchscreen.tap(...xy);else await page.mouse.click(...xy)
 await page.waitForTimeout(1500)
 const built=await page.evaluate(()=>Object.keys(mapzeroTest.camp.cells).length)
 assert(built>0)
 await page.evaluate(()=>mapzeroTest.look(0,0,.03,[0,1,.05]))
 await page.waitForFunction(()=>mapzeroTest.scene.getObjectByName('district--1,0'),null,{timeout:120000})
 assert.equal(await page.evaluate(()=>mapzeroTest.scene.getObjectByName('district--1,0').material.transparent),false)
 if(process.env.SHOT)await page.screenshot({path:process.env.SHOT})
 // Navigate from the HUD without entering Management or purchasing again.
 const press=locator=>mobile?locator.tap():locator.click()
 const neighbors=page.locator('[data-act=neighbors]')
 await press(neighbors)
 const destination=page.locator('.district-grid button')
 assert.equal(await destination.count(),1)
 assert.equal(await destination.locator('b').textContent(),mobile?'Ouest':'West')
 await page.keyboard.press('Escape')
 await page.locator('.district-picker').waitFor({state:'detached'})
 assert.equal(await page.evaluate(()=>mapzeroTest.camp.district.x),1)
 await press(neighbors)
 await press(destination)
 await page.waitForFunction(()=>mapzeroTest.camp.district?.x===0)
 await openManagement()
 assert.equal(await page.locator('[data-act="promoteDistrict:east"]').count(),0)
 await page.locator('[data-act="camp:1"]').first().click()
 await page.waitForFunction(()=>mapzeroTest.camp.district?.x===1)
 await page.reload()
 await page.waitForFunction(()=>window.mapzeroTest?.camp.district?.x===1,null,{timeout:120000})
 saved=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('mapzero.solo.1')))
 assert.equal(saved.camps.length,2);assert.equal(saved.camps[0].stock[4],10)
 assert(Object.keys(saved.camps[1].cells).length>0)
 assert.deepEqual(errors,[])
 console.log(JSON.stringify({mobile,built,requests,savedGold:saved.camps[0].stock[4],camps:saved.camps.length,errors}))
}finally{await browser.close()}
