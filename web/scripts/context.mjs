// Local integration check: use the actual game entry point and a fabricated
// atlas response. No real map API key, no network requests to external hosts.
// BASELINE=1 measures the previous context at the same camera and fixture.
import assert from 'node:assert/strict'
import {deflateSync} from 'node:zlib'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base='http://127.0.0.1:'+(process.env.PORT||42967)
const atlas='https://api.maptiler.com/'
const baseline=process.env.BASELINE==='1',mobile=process.env.MOBILE==='1'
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
  const i=y*(1+size*4)+1+x*4,v=100000+Math.round(400+4*x+2*y)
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
 const count=await page.evaluate(async()=>{
  const {townFixture}=await import('/scripts/townFixture.mjs')
  const {game,c,cells}=townFixture(14,14)
  c.name='Context test';c.code='FR-29';c.plans=[];c.books=0;c.field.shores={areas:[],lines:[]}
  for(const b of Object.values(game.catalog)){b.open=true;b.requires=null}
  game.solarCycle=false;game.solarHour=12;game.pace=0
  sessionStorage.setItem('mapzero.maptiler.public','fixture_test_key')
  sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
  return cells
 })
 await page.goto(base+'/?essai&lang='+(mobile?'fr':'en'))
 await page.waitForFunction(()=>window.mapzeroTest,null,{timeout:120000})
 await page.evaluate(()=>mapzeroTest.look(0,0,.036,[0,1,.05]))
 await page.waitForFunction(()=>mapzeroTest.scene.getObjectByName('frame'),null,{timeout:120000})
 await page.waitForTimeout(1200)
 const summarize=()=>page.evaluate(()=>{
  const f=mapzeroTest.scene.getObjectByName('frame'),g=f.geometry
  g.computeBoundingBox()
  const hash=bytes=>{let h=2166136261;for(const b of bytes)h=Math.imul(h^b,16777619);return (h>>>0).toString(16)}
  const c=mapzeroTest.camp
  const exact={cells:hash(new TextEncoder().encode(JSON.stringify(c.cells))),height:hash(new Uint8Array(c.field.h.buffer)),water:hash(c.field.water),mask:hash(c.site.mask)}
  return {exact,vertices:g.attributes.position.count,triangles:g.index.count/3,
   bytes:Object.values(g.attributes).reduce((n,x)=>n+x.array.byteLength,0)+g.index.array.byteLength,
   box:[g.boundingBox.min.x,g.boundingBox.max.x,g.boundingBox.min.z,g.boundingBox.max.z],
   transparent:f.material.transparent,plots:Object.keys(mapzeroTest.camp.cells).length,baseLots:mapzeroTest.grid.base,
   mask:[...mapzeroTest.camp.site.mask].reduce((a,b)=>a+b,0)}
 })
 const first=await summarize()
 const oldRequests=requests.length
 // Looking repeatedly at the surroundings does not request a new survey.
 await page.evaluate(()=>{mapzeroTest.look(0,0,.06,[.45,1,.35]);mapzeroTest.look(0,0,.036,[0,1,.05])})
 await page.waitForTimeout(500)
 assert.equal(requests.length,oldRequests)
 // Bounded same-camera series of view updates, including a near context view.
 const gaps=await page.evaluate(async()=>{
  const out=[]
  for(let k=0;k<6;k++){
   const a=performance.now()
   mapzeroTest.look(0,0,.036,[Math.sin(k*.15)*.3,1,.05])
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   out.push(performance.now()-a)
  }
  return out
 })
 if(!baseline){
  assert.equal(first.triangles,9216);assert(first.transparent)
  assert(Math.abs(first.box[0]+214.8)<.001)
  // Actual game pointer/touch outside the central square.
  await page.evaluate(()=>mapzeroTest.look(100,0,.055,[0,1,.05]))
  await page.waitForTimeout(400)
  const xy=await page.evaluate(()=>mapzeroTest.screen(100,0))
  if(mobile)await page.touchscreen.tap(...xy);else await page.mouse.click(...xy)
  await page.waitForTimeout(300)
  assert.equal((await summarize()).plots,first.plots)
  // Deliberately fit the full 3×3 survey, no automatic zoom-out.
  await page.evaluate(async()=>{
   const {contextMinZoom}=await import('/src/wireland.js')
   const r=mapzeroTest.renderer.domElement.getBoundingClientRect()
   mapzeroTest.look(0,0,contextMinZoom(r.width,r.height),[0,1,.05])
  })
  await page.waitForTimeout(800)
  if(process.env.SHOT)await page.screenshot({path:process.env.SHOT})
  if(process.env.OBLIQUE){await page.evaluate(()=>mapzeroTest.look(0,0,.018,[.3,1,.6]));await page.waitForTimeout(800);await page.screenshot({path:process.env.OBLIQUE})}
 }
 await page.evaluate(()=>mapzeroTest.look(0,0,.036,[0,1,.05]))
 assert.deepEqual(errors,[])
 console.log(JSON.stringify({baseline,mobile,fixture:count,requests,first,frameGapsMs:gaps,errors}))
}finally{await browser.close()}
