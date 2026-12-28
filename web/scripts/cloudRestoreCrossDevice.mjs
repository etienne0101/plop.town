// Two independent browser contexts, one disposable account and transport.
// No requests to the real account, production hosts or atlas.
import assert from 'node:assert/strict'
import {townFixture} from './townFixture.mjs'
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const engine=process.env.ENGINE==='webkit'?webkit:chromium
const base='http://127.0.0.1:'+(process.env.PORT??5185)
const {game,c}=townFixture(3,3)
c.name='Cloud town 1';c.cloudId=crypto.randomUUID()
for(let i=1;i<15;i++){
 const next=structuredClone(c)
 next.name='Cloud town '+(i+1);next.center=[2+i*.1,47];next.cloudId=crypto.randomUUID()
 game.camps.push(next)
}
const desktopSave=JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v,x=>Math.round(x*10)/10):v)
const legacy=JSON.stringify({...JSON.parse(desktopSave),cloudResumeCamp:undefined})
const historical=n=>JSON.stringify({...JSON.parse(legacy),camps:JSON.parse(legacy).camps.slice(0,n)})
const rows=[{revision:crypto.randomUUID(),payload:historical(9)},{revision:crypto.randomUUID(),payload:historical(5)}]
const legacyId=rows[0].revision,legacySmall=rows[1].revision
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_EXECUTABLE,args:JSON.parse(process.env.CHROMIUM_ARGS??'[]')}:{})
const errors=[],reads=[]
async function context(mobile,existing,quota=false){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:740}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,acceptDownloads:true,reducedMotion:'reduce'})
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url())
  if(u.origin!==base)return r.abort()
  if(u.pathname==='/rest/v1/plop_game_saves'){
   if(r.request().method()==='POST'){
    const row=r.request().postDataJSON()
    assert.equal(row.owner_id,'fixture')
    assert.equal(row.parent,rows[0].revision)
    rows.unshift({revision:row.revision,payload:row.payload})
    return r.fulfill({status:201,json:[]})
   }
   const id=u.searchParams.get('revision')?.replace(/^eq\./,'')
   if(u.searchParams.get('select')==='payload'){
    reads.push(id)
    return r.fulfill({json:rows.filter(row=>row.revision===id).map(({payload})=>({payload}))})
   }
   return r.fulfill({json:rows.map((r,i)=>({revision:r.revision,saved_at:new Date(2026,0,1+rows.length-i).toISOString(),used_bytes:rows.slice(i).reduce((n,row)=>n+Buffer.byteLength(row.payload),0),version_count:rows.length-i}))})
  }
  if(u.pathname==='/rest/v1/rpc/plop_admin')return r.fulfill({json:true})
  if(u.pathname==='/rest/v1/rpc/plop_share')return r.fulfill({json:null})
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/functions/'))return r.fulfill({json:[]})
  return r.continue()
 })
 const page=await ctx.newPage()
 page.setDefaultTimeout(90000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('dialog',d=>d.accept())
 await page.goto(base+'/guide/')
 await page.evaluate(({existing,mobile})=>{
  if(existing)localStorage.setItem('mapzero.solo.1',existing)
  if(!mobile)localStorage.setItem('mapzero.view.1',JSON.stringify({camp:1}))
  localStorage.setItem('plop.auth',JSON.stringify({user:{id:'fixture',email:'test@example.invalid'},access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600,token_type:'bearer'}))
 },{existing,mobile})
 if(quota)await page.addInitScript(()=>{
  const write=Storage.prototype.setItem
  Storage.prototype.setItem=function(k,v){
   if(this===localStorage){
    if(k==='mapzero.view.1')throw new DOMException('View quota','QuotaExceededError')
    const occupied=Object.keys(this).filter(i=>i!==k).reduce((sum,i)=>sum+2*(i.length+this.getItem(i).length),0)
    if(occupied+2*(k.length+String(v).length)>5*1024*1024)throw new DOMException('Test UTF16 quota','QuotaExceededError')
   }
   return write.apply(this,arguments)
  }
 })
 await page.goto(base+'/?local&lang=en')
 return {page,ctx}
}
async function cloud(page){
 const identity=page.locator('.campbar .identity')
 if(await identity.isVisible())await identity.click();else await page.locator('#admin').click()
 await page.locator('#tab-cloud').click()
 await page.locator('[data-load]').waitFor()
 await page.waitForFunction(()=>!document.querySelector('[data-load]').disabled)
}
async function playable(page,name){
 await page.locator('#village canvas').waitFor({state:'visible'})
 await page.locator('.campbar .identity b').getByText(name,{exact:true}).waitFor()
 const run=page.locator('#village .run')
 await run.waitFor({state:'attached'})
 const before=await run.textContent()
 await page.locator('.tempo summary').click()
 await page.locator('[data-act=pause]').click()
 const after=await run.textContent()
 assert.notEqual(after,before,'Responsive pause/resume control')
}
try{
 const desktop=await context(false,desktopSave)
 await playable(desktop.page,'Cloud town 2')
 await cloud(desktop.page)
 await desktop.page.locator('[data-cloud-save]').click()
 await desktop.page.waitForFunction(()=>!document.querySelector('[data-cloud-save]').disabled)
 assert.equal(JSON.parse(rows[0].payload).cloudResumeCamp,1)
 const fromDesktop=rows[0].revision
 await desktop.ctx.close()
 console.log('Actual desktop cloud POST:',Buffer.byteLength(rows[0].payload),'bytes, town index 1')
 for(const [existing,id,name,count] of [[null,fromDesktop,'Cloud town 2',15],[historical(1),legacyId,'Cloud town 1',9],[null,legacySmall,'Cloud town 1',5]]){
  const mobile=await context(true,existing,true)
  console.log('Fresh context created',count)
  await cloud(mobile.page)
  console.log('History opened',count)
  await mobile.page.locator('[aria-label="Version"]').selectOption(id)
  const navigated=mobile.page.waitForEvent('framenavigated',{predicate:f=>f===mobile.page.mainFrame(),timeout:90000})
  await mobile.page.locator('[data-load]').tap()
  await navigated
  console.log('Restore tapped',count)
  await playable(mobile.page,name)
  console.log('Responsive town',name,count)
  assert.ok(reads.includes(id))
  const stored=await mobile.page.evaluate(async()=>JSON.parse((await import('/src/saveSlot.js')).saveSlot(localStorage).text))
  assert.equal(stored.camps.length,count)
  // The earlier local state is preserved by the compact sidecar if quota requires it.
  await cloud(mobile.page)
  await mobile.page.locator('[data-cloud-save]').tap()
  await mobile.page.waitForFunction(()=>!document.querySelector('[data-cloud-save]').disabled)
  assert.equal(JSON.parse(rows[0].payload).camps.length,count)
  assert.equal(JSON.parse(rows[0].payload).cloudResumeCamp,name.endsWith('2')?1:0)
  console.log('Mobile opened and saved:',name,'with distinct profile and forced view quota')
  if(count===15){
   // The previous cloud selection is still in the URL because view
   // storage is deliberately blocked. Importing unrelated towns must
   // not inherit index 1, even when that index exists in the new save.
   assert.equal(new URL(mobile.page.url()).searchParams.get('resumeTown'),'1')
   await mobile.page.locator('#tab-general').click()
   const backup=mobile.page.locator('details').filter({has:mobile.page.locator('.save-tools')})
   await backup.waitFor()
   if(!await backup.evaluate(el=>el.open))await backup.locator('summary').click()
   const chooser=mobile.page.waitForEvent('filechooser')
   await mobile.page.locator('.save-tools [data-act=restore]').click()
   const next=mobile.page.waitForEvent('framenavigated',{predicate:f=>f===mobile.page.mainFrame(),timeout:90000})
   await (await chooser).setFiles({name:'local.json',mimeType:'application/json',buffer:Buffer.from(historical(2))})
   await next
   await mobile.page.locator('.camp-list').waitFor()
   assert.equal(new URL(mobile.page.url()).searchParams.has('resumeTown'),false)
   assert.equal(await mobile.page.locator('.camp-list .camp').count(),2)
   console.log('Unrelated local multi-town import clears stale cloud index')
  }
  await mobile.ctx.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
