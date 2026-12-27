// Real two-tab Web Lock/localStorage transaction, no WebGL renderer.
// Synthetic terrain fixture and no external network or account.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base='http://127.0.0.1:'+(process.env.PORT||42969)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
try{
 const context=await browser.newContext()
 await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort())
 const a=await context.newPage(),b=await context.newPage()
 await a.goto(base+'/guide/');await b.goto(base+'/guide/')
 const initial=await a.evaluate(async()=>{
  const {initial,defaults}=await import('/src/game.js')
  const {N,M,C,shape}=await import('/src/land.js')
  const game=initial(),h=new Float32Array(N*N),water=new Uint8Array(N*N),field={h,water,cover:water.slice()}
  const site=shape(field,defaults);for(let x=0;x<=M-2;x++)site.mask[C+x]=1
  game.camps.push({name:'Original',center:[-3,48],site,field,cells:{[C]:{id:'home',h:1}},stock:[150,50,10,0,20],pop:6,plans:[],books:0})
  const encode=g=>JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
  const original=encode(game);localStorage.setItem('mapzero.solo.1',original)
  const {saveOwnership}=await import('/src/saveOwnership.js')
  const {saveSlot}=await import('/src/saveSlot.js')
  const {stageDistrict,commitDistrict}=await import('/src/districtPromotion.js')
  const owner=saveOwnership(navigator.locks);if(!await owner.ready)throw Error('owner not acquired')
  const slot=saveSlot(localStorage,{canWrite:owner.writable})
  const staged=await stageDistrict(game,game.camps[0],'east',()=>({h:h.slice(),water:water.slice(),cover:water.slice()}),{revision:slot.text})
  window.commit=()=>commitDistrict(staged,{compareAndSwap(expected,next){
   if(slot.text!==expected||!owner.writable())return false
   return slot.write(encode(next))
  }})
  return original
 })
 await b.evaluate(async()=>{
  const {saveOwnership}=await import('/src/saveOwnership.js')
  const {saveSlot}=await import('/src/saveSlot.js')
  window.owner=saveOwnership(navigator.locks)
  if(await owner.ready)throw Error('two writable tabs')
  window.oldSlot=saveSlot(localStorage,{canWrite:owner.writable})
  if(oldSlot.write('ordinary')||oldSlot.write('cloud restore'))throw Error('Unexpected second writer')
 })
 const failed=await a.evaluate(async()=>{
  const set=Storage.prototype.setItem
  Storage.prototype.setItem=function(){throw new DOMException('quota','QuotaExceededError')}
  try{await window.commit();return false}catch{return true}finally{Storage.prototype.setItem=set}
 })
 assert(failed)
 assert.equal(await a.evaluate(()=>localStorage.getItem('mapzero.solo.1')),initial)
 await a.evaluate(()=>window.commit().then(()=>true))
 const result=await a.evaluate(()=>JSON.parse(localStorage.getItem('mapzero.solo.1')))
 assert.equal(result.camps.length,2);assert.equal(result.camps[0].stock[4],10)
 const before=JSON.parse(initial)
 assert.deepEqual(result.camps[0].cells,before.camps[0].cells)
 assert.deepEqual(result.camps[0].field,before.camps[0].field)
 assert.deepEqual(result.camps[0].site.mask,before.camps[0].site.mask)
 await a.close();await b.waitForFunction(()=>owner.writable())
 assert.equal(await b.evaluate(()=>oldSlot.write('stale ordinary')),false)
 assert.deepEqual(await b.evaluate(()=>JSON.parse(localStorage.getItem('mapzero.solo.1'))),result)
 await b.evaluate(()=>owner.stop())
 console.log(JSON.stringify({nontrial:true,realLocalStorage:true,actualWebLocks:true,quotaRollback:true,oldWriterRejected:true,camps:result.camps.length,gold:result.camps[0].stock[4]}))
}finally{await browser.close()}
