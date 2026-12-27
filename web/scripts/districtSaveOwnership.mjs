// Local integration check: use the actual game entry point and a fabricated
// atlas response. No real map API key, no network requests to external hosts.
// BLOCKED=unsupported or BLOCKED=busy checks a refused purchase.
// MOBILE=1 uses the French touch layout for refusal checks.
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
async function run(){
 const context=await browser.newContext({viewport:mobile?{width:390,height:740}:{width:1200,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:.5,reducedMotion:'reduce'})
 const page=await context.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/.test(m.text()))errors.push(m.text())})
 await context.route('**/*',r=>{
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
  sessionStorage.setItem('mapzero.maptiler.public','fixture_test_key')
  localStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
  localStorage.setItem('mapzero.view.1','{"camp":0}')
 })
 const blocked=process.env.BLOCKED
 if(blocked){
  assert.ok(['unsupported','busy'].includes(blocked))
  if(blocked==='unsupported'){
   await page.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}))
  }else{
   const writer=await context.newPage()
   await writer.goto(base+'/guide/')
   await writer.evaluate(async()=>{
    const {saveOwnership}=await import('/src/saveOwnership.js')
    window.writer=saveOwnership(navigator.locks)
    if(!await writer.ready)throw Error('Expected a writable tab')
   })
   await page.bringToFront()
  }
  const hit=selector=>mobile?page.locator(selector).tap():page.locator(selector).click()
  let prompts=0
  page.on('dialog',async d=>{prompts++;await d.dismiss()})
  await page.goto(base+'/?lang='+(mobile?'fr':'en'))
  await hit(mobile?'[data-act=campPanel]':'#admin')
  await hit('#tab-gameplay')
  const snapshot=()=>page.evaluate(()=>localStorage.getItem('mapzero.solo.1'))
  const before=await snapshot(),terrain=requests.filter(path=>path.includes('/mock/dem/13/')).length
  await hit('[data-act="promoteDistrict:east"]')
  const notice=await page.locator('#message').innerText()
  const after=await snapshot()
  assert.equal(prompts,0)
  assert.ok(before===after,'Saved town must be unchanged')
  assert.equal(JSON.parse(after).camps.length,1)
  assert.equal(JSON.parse(after).camps[0].stock[4],20)
  assert.equal(requests.filter(path=>path.includes('/mock/dem/13/')).length,terrain)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({blocked,mobile,notice,gold:20,prompts}))
  const conflict=mobile?'Ferme les autres onglets':'Close the other game tabs'
  if(blocked==='unsupported'){
   assert.match(notice,/Web Locks/)
   assert.ok(notice.includes(mobile?'Aucun or dépensé':'No gold spent'))
   assert.ok(!notice.includes(conflict))
  }else{
   assert.ok(notice.includes(conflict))
   assert.ok(!notice.includes('Web Locks'))
  }
  return
 }
 await page.goto(base+'/?lang=en')
 await page.locator('[data-act=campPanel]').waitFor()
 const other=await context.newPage()
 await other.goto(base+'/guide/')
 const read=async p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mapzero.solo.1')))
 const baseline=await read(page)
 // In a second real tab, use the exact production ownership and slot API
 // without instantiating a second GPU renderer on the test machine.
 await other.evaluate(async()=>{
  const {saveOwnership}=await import('/src/saveOwnership.js')
  const {saveSlot}=await import('/src/saveSlot.js')
  window.ownership=saveOwnership(navigator.locks)
  window.oldSlot=saveSlot(localStorage,{canWrite:ownership.writable})
  if(await ownership.ready)throw Error('second tab unexpectedly writable')
  if(oldSlot.write('ordinary autosave')||oldSlot.write('private cloud restore'))throw Error('unexpected write')
 })
 assert.equal((await read(page)).day,baseline.day)
 // The actual writable game tab buys the district.
 await page.bringToFront()
 const notices=[]
 await page.exposeFunction('noticeFixture',text=>notices.push(text))
 await page.evaluate(()=>new MutationObserver(()=>window.noticeFixture(document.querySelector('#message').textContent)).observe(document.querySelector('#message'),{childList:true,characterData:true,subtree:true}))
 page.on('dialog',d=>d.accept())
 await page.locator('#admin').click()
 await page.locator('#tab-gameplay').click()
 await page.locator('[data-act="promoteDistrict:east"]').click()
 try{await page.waitForFunction(()=>JSON.parse(localStorage.getItem('mapzero.solo.1')).camps.length===2,null,{timeout:45000})}catch(e){console.error(JSON.stringify({notices,requests,errors,message:await page.locator('#message').textContent(),dialogs:await page.locator('dialog[open]').count()}));throw e}
 assert.equal((await read(page)).camps[0].stock[4],10)
 await page.close()
 await other.waitForFunction(()=>ownership.writable())
 const after=await read(other)
 assert.equal(after.camps.length,2)
 assert.equal(await other.evaluate(()=>oldSlot.write('stale ordinary save')),false)
 assert.deepEqual(await read(other),after)
 await other.evaluate(()=>ownership.stop())
 await other.goto(base+'/?lang=en')
 await other.locator('[data-act=campPanel]').waitFor()
 await other.locator('#admin').click()
 await other.locator('#tab-gameplay').click()
 assert(await other.locator('[data-act="camp:1"]').count())
 assert.equal((await read(other)).camps[0].stock[4],10)
 console.log(JSON.stringify({nontrial:true,sharedStorage:true,camps:after.camps.length,gold:after.camps[0].stock[4],ordinaryPreserved:true,errors}))
 assert.deepEqual(errors,[])
}
try{await run()}finally{await browser.close()}
