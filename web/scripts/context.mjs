// Local integration check: use the actual game entry point and a fabricated
// atlas response. No real map API key, no network requests to external hosts.
// BASELINE=1 measures the previous context at the same camera and fixture.
import assert from 'node:assert/strict'
import {deflateSync} from 'node:zlib'
import {PbfWriter} from 'pbf'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base='http://127.0.0.1:'+(process.env.PORT||42967)
const atlas='https://api.maptiler.com/'
const baseline=process.env.BASELINE==='1',mobile=process.env.MOBILE==='1'
const art=process.env.ART==='1',size=art?128:64
const landscape=process.env.LANDSCAPE||'mountain'
assert(['mountain','coast','flat'].includes(landscape))
const lat=47*Math.PI/180,cx=(2+180)/360*2048,cy=(1-Math.asinh(Math.tan(lat))/Math.PI)*1024,metric=40075016.69*Math.cos(lat)/2048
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
function dem(tx=0,ty=0){
 const h=Buffer.alloc(13);h.writeUInt32BE(size);h.writeUInt32BE(size,4);h[8]=8;h[9]=6
 const raw=Buffer.alloc(size*(1+size*4))
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*(1+size*4)+1+x*4
  const u=((tx+(x+.5)/size-cx)*metric)/1000,w=((ty+(y+.5)/size-cy)*metric)/1000
  const ridge=(a,b,sx,sy)=>Math.exp(-(((u-a)/sx)**2+((w-b)/sy)**2))
  const oblique=(a,b,sx,sy,angle)=>{const dx=u-a,dy=w-b,c=Math.cos(angle),s=Math.sin(angle);return Math.exp(-(((dx*c+dy*s)/sx)**2+((dy*c-dx*s)/sy)**2))}
  const ridgeLine=720*oblique(-1.5,-1.5,1.15,.38,.63)+440*oblique(-.9,-1.8,.58,.28,-.55)+620*oblique(1.6,-.7,1.1,.24,-.42)+430*oblique(.2,1.8,.92,.4,.5)
  const detail=(40*Math.sin(u*9+w*3)+24*Math.sin(u*14-w*8)+18*Math.cos(w*12))*Math.min(1,ridgeLine/400)
  const height=75+ridgeLine+140*ridge(-2.2,1.2,.45,.8)+detail
  const elevation=landscape==='flat'?90+8*Math.sin(u)*Math.cos(w):landscape==='coast'?8+height*.18:height
  const v=100000+Math.round(art?10*elevation:400+4*x+2*y)
  raw.set([v>>>16,v>>>8&255,v&255,255],i)
 }
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
function vector(tx,ty){
 const layers={
  wood:[[[-2.9,-2.9],[-.9,-2.9],[-.6,-1.7],[-.9,-.4],[-2.8,.2]],[[.7,-2.9],[2.8,-2.5],[2.9,-.2],[1.4,.1],[.8,-.8]]],
  grass:[[[-2.9,.4],[-.5,.5],[-.6,1.8],[-2.9,2.5]]],
  farmland:[[[.7,.4],[2.9,.5],[2.9,2.9],[.7,2.9]]],
  rock:[[[-2,-2.15],[-1.35,-2.05],[-1.3,-1.35],[-1.85,-1.25]]],
  ice:[[[-1.8,-1.95],[-1.55,-1.95],[-1.52,-1.65],[-1.77,-1.64]]],
  water:[[[-2.9,.08],[-1.8,.4],[-.5,.28],[.5,.38],[1.5,.05],[2.9,.42],[2.9,.78],[1.5,.42],[.5,.74],[-.5,.62],[-1.8,.74],[-2.9,.42]]]
 }
 if(landscape==='coast')layers.water.push([[-3,1],[-1,1.4],[.4,1.1],[2.9,1.6],[2.9,3],[-3,3]])
 const zz=n=>(n<<1)^(n>>31),tile=new PbfWriter()
 for(const [name,polys] of Object.entries(layers))tile.writeMessage(3,(layer,p)=>{
  p.writeVarintField(15,2);p.writeStringField(1,layer);p.writeVarintField(5,4096)
  for(const poly of polys)p.writeMessage(2,(points,w)=>{
   let px=0,py=0;const g=[]
   for(let i=0;i<points.length;i++){
    const [u,v]=points[i],x=Math.round((cx+u*1000/metric-tx)*4096),y=Math.round((cy+v*1000/metric-ty)*4096)
    if(!i)g.push(9);else if(i===1)g.push(((points.length-1)<<3)|2)
    g.push(zz(x-px),zz(y-py));px=x;py=y
   }
   g.push(15);w.writeVarintField(3,3);w.writePackedVarint(4,g)
  },poly)
 },name)
 return Buffer.from(tile.finish())
}
// RECOVERY=1 simulates one unavailable metadata response, then a healthy atlas.
const recovery=process.env.RECOVERY==='1'
const png=dem(),requests=[],errors=[]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox']})
try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:740}:{width:1200,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:art?(mobile?1:.75):.5,reducedMotion:'reduce'})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/.test(m.text()))errors.push(m.text())})
 await page.route('**/*',r=>{
  const url=r.request().url()
  if(url.startsWith(base+'/'))return r.continue()
  if(!url.startsWith(atlas))return r.abort()
  requests.push(new URL(url).pathname)
  if(recovery&&requests.length===1)return r.fulfill({status:503,body:''})
  if(url.includes('/tiles.json')){
   const terrain=url.includes('terrain-rgb')
   return r.fulfill({json:{tiles:[atlas+'mock/'+(terrain?'dem':'vector')+'/{z}/{x}/{y}']}})
  }
  const [,tx,ty]=url.match(/\/(\d+)\/(\d+)\/(\d+)$/)?.slice(1).map(Number)??[]
  if(url.includes('/mock/dem/'))return r.fulfill({contentType:'image/png',body:art?dem(tx,ty):png})
  if(url.includes('/mock/vector/'))return r.fulfill({contentType:'application/x-protobuf',body:art?vector(tx,ty):Buffer.alloc(0)})
  return r.abort()
 })
 await page.goto(base+'/guide/')
 const count=await page.evaluate(async rich=>{
  const {townFixture}=await import('/scripts/townFixture.mjs')
  const {game,c,cells}=townFixture(rich?5:14,rich?6:14)
  c.name='Context test';c.code='FR-29';c.plans=[];c.books=0;c.field.shores={areas:[],lines:[]}
  for(const b of Object.values(game.catalog)){b.open=true;b.requires=null}
  game.solarCycle=false;game.solarHour=12;game.pace=0
  sessionStorage.setItem('mapzero.maptiler.public','fixture_test_key')
  sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
  return cells
 },art)
 await page.goto(base+'/?essai&lang='+(mobile?'fr':'en'))
 await page.waitForFunction(()=>window.mapzeroTest,null,{timeout:120000})
 await page.evaluate(()=>mapzeroTest.look(0,0,.036,[0,1,.05]))
 let before
 if(recovery){
  await page.waitForFunction(()=>mapzeroTest.scene.getObjectByName('context-outline')?.visible)
  await page.waitForTimeout(700)
  assert.equal(requests.length,2)
  before=await page.evaluateHandle(()=>JSON.stringify([mapzeroTest.camp.cells,mapzeroTest.camp.field,mapzeroTest.camp.site.mask]))
  // Leave the context without switching to close-up building detail.
  // Let the camera settle before starting the next atlas request.
  await page.evaluate(()=>mapzeroTest.look(0,0,.16,[0,1,.05]))
  await page.waitForFunction(()=>mapzeroTest.scene.getObjectByName('context-outline')?.visible===false)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  assert.equal(requests.length,2)
  await page.evaluate(()=>mapzeroTest.look(0,0,.036,[0,1,.05]))
 }
 await page.waitForFunction(()=>mapzeroTest.scene.getObjectByName('frame')?.visible,null,{timeout:120000})
 if(recovery){
  assert(await page.evaluate(before=>!mapzeroTest.scene.getObjectByName('context-outline')&&
   JSON.stringify([mapzeroTest.camp.cells,mapzeroTest.camp.field,mapzeroTest.camp.site.mask])===before,before))
  assert.equal(requests.length,11)
 }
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
 if(art)first.art=await page.evaluate(()=>{const f=mapzeroTest.scene.getObjectByName('frame');return f.material.uniforms.contextArt?.value?.image.data.byteLength??0})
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
  if(process.env.SHOT)await page.screenshot({path:process.env.SHOT,timeout:120000})
  if(process.env.OBLIQUE){await page.evaluate(()=>mapzeroTest.look(0,0,.018,[.6,.60,1]));await page.waitForTimeout(800);await page.screenshot({path:process.env.OBLIQUE,timeout:120000})}
 }
 if(art&&mobile&&first.art){
  // Exercise the real climate controls and shared material uniforms.
  const weather=mode=>page.evaluate(mode=>{
   const el=document.querySelector('.weather select');el.value=mode
   for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}))
  },mode)
  await weather('frost')
  await page.waitForFunction(()=>mapzeroTest.scene.getObjectByName('frame').material.uniforms.frost.value===1,null,{timeout:15000})
  await weather('snow')
  await page.waitForFunction(()=>mapzeroTest.scene.getObjectByName('frame').material.uniforms.snow.value>0,null,{timeout:20000})
  first.seasonal=true
 }
 await page.evaluate(()=>mapzeroTest.look(0,0,.036,[0,1,.05]))
 assert.deepEqual(errors,[])
 console.log(JSON.stringify({baseline,mobile,landscape,fixture:count,requests,first,frameGapsMs:gaps,errors}))
}finally{await browser.close()}
