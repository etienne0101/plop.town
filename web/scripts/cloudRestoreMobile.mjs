// Vite with VITE_SUPABASE_URL=http://127.0.0.1:5183 and a fixture key.
// All network reads and writes are intercepted; the profile is disposable.
import assert from 'node:assert/strict'
import {townFixture} from './townFixture.mjs'
import {prepareImport} from '../src/prepareImport.js'
import {compactBase,compactCopy} from '../src/compactSave.js'
import {districtOrigin} from '../src/districtPromotion.js'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const base='http://127.0.0.1:'+(process.env.PORT??5183)
const districtOnly=process.env.DISTRICT_RESTORE_ONLY==='1'
const serialize=g=>JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v,x=>Math.round(x*10)/10):v)
function fixture(n,name){
 const {game,c}=townFixture(18,12)
 c.name=name+' 1'
 c.cloudId=crypto.randomUUID()
 c.broadcast=true
 for(let i=1;i<n;i++){
  const next=structuredClone(c)
  if(districtOnly)delete next.district
  next.name=name+' '+(i+1);next.center=[2+i*.1,47];next.cloudId=crypto.randomUUID()
  if(districtOnly&&name==='Cloud départ'&&i===1){
   const origin=[...c.center],root=origin.map(n=>n.toFixed(9)).join(',')
   c.district={v:1,root,origin,x:0,y:0}
   next.district={v:1,root,origin,x:1,y:0}
   next.center=districtOrigin(origin,1,0).center
   c.stock[4]=10;next.stock[4]=0
  }
  game.camps.push(next)
 }
 return serialize(game)
}
const raceOnly=process.env.RACE_ONLY==='1'
const original=fixture(5,'Existing local'),large=fixture(13,'Cloud départ'),small=fixture(5,'Earlier cloud')
const smallId=crypto.randomUUID(),largeId=crypto.randomUUID()
const rows=[{revision:largeId,payload:large},{revision:smallId,payload:small}]
let inserted,pendingRead=null,pendingBackup=null
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}}
const waitGate=(promise,label)=>Promise.race([promise,new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('Timed out: '+label)),30000);timer.unref()})])
const browser=await chromium.launch({
 executablePath:process.env.CHROMIUM_EXECUTABLE,
 args:JSON.parse(process.env.CHROMIUM_ARGS??'[]')
})
try{
 const page=await browser.newPage({viewport:{width:390,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce',acceptDownloads:true})
 page.setDefaultTimeout(90000)
 const errors=[],dialogs=[],downloads=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('dialog',async d=>{dialogs.push(d.message());if(pendingBackup&&d.message().includes('Stockage local insuffisant pour conserver les deux copies.'))pendingBackup.completed.resolve();await d.accept()})
 page.on('download',d=>downloads.push(d.suggestedFilename()))
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url())
  if(u.origin!==base)return r.abort()
  if(u.pathname==='/rest/v1/plop_game_saves'){
   if(r.request().method()==='POST'){
    const row=r.request().postDataJSON()
    assert.equal(row.owner_id,'fixture')
    assert.equal(row.parent,rows[0].revision)
    inserted=row.payload
    rows.unshift({revision:row.revision,payload:row.payload})
    return r.fulfill({status:201,json:[]})
   }
   assert.equal(r.request().method(),'GET')
   if(u.searchParams.get('select')==='payload'){
    const id=u.searchParams.get('revision').replace(/^eq\./,'')
    if(pendingRead){const gate=pendingRead;gate.started.resolve();await gate.release.promise}
    return r.fulfill({json:rows.filter(row=>row.revision===id).map(({payload})=>({payload}))})
   }
   return r.fulfill({json:rows.map((r,i)=>({
    revision:r.revision,saved_at:new Date(2026,0,1+rows.length-i).toISOString(),
    used_bytes:rows.slice(i).reduce((n,row)=>n+Buffer.byteLength(row.payload),0),version_count:rows.length-i
   }))})
  }
  if(u.pathname==='/rest/v1/rpc/plop_admin')return r.fulfill({json:true})
  if(u.pathname==='/rest/v1/rpc/plop_share')return r.fulfill({json:null})
  if(u.pathname.startsWith('/rest/')||u.pathname.startsWith('/functions/'))return r.fulfill({json:[]})
  return r.continue()
 })
 await page.goto(base+'/guide/')
 const seed=JSON.parse(original);if(raceOnly)seed.camps[0].name='Changed by old build'
 const raw=raceOnly?JSON.stringify(seed):original
 const sidecar=raceOnly?JSON.stringify({...JSON.parse(compactCopy(compactBase(original),small)),active:false}):null
 await page.evaluate(({raw,sidecar})=>{
  localStorage.setItem('mapzero.solo.1',raw)
  if(sidecar)localStorage.setItem('mapzero.solo.compact.1',sidecar)
  localStorage.setItem('plop.auth',JSON.stringify({user:{id:'fixture',email:'test@example.invalid'},access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600,token_type:'bearer'}))
 },{raw,sidecar})
 await page.addInitScript(()=>{
  const write=Storage.prototype.setItem
  Storage.prototype.setItem=function(k,v){
   if(this===localStorage){
    const occupied=Object.keys(this).filter(i=>i!==k).reduce((sum,i)=>sum+2*(i.length+this.getItem(i).length),0)
    if(occupied+2*(k.length+String(v).length)>5*1024*1024)throw new DOMException('Test UTF16 quota','QuotaExceededError')
   }
   return write.apply(this,arguments)
  }
 })
 await page.goto(base+'/?local&lang=fr')
 async function openCloud(){
  const cloud=page.locator('#tab-cloud')
  if(!await cloud.isVisible())await page.locator('#admin').click()
  await cloud.click()
  await page.locator('[data-load]').waitFor()
  await page.waitForFunction(()=>!document.querySelector('[data-load]').disabled&&document.querySelector('[data-load]').previousElementSibling.options.length)
 }
 async function stored(){
  return page.evaluate(async()=>{
   const {saveSlot}=await import('/src/saveSlot.js')
   const raw=localStorage.getItem('mapzero.solo.1'),copy=localStorage.getItem('mapzero.solo.compact.1')
   return {raw,copy,game:JSON.parse(saveSlot(localStorage).text)}
  })
 }
 async function restore(id,payload){
  await openCloud()
  const before=await stored()
  await page.locator('[aria-label="Version"]').selectOption(id)
  const reload=page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame(),timeout:90000})
  await page.locator('[data-load]').tap()
  await reload
  await page.waitForLoadState('domcontentloaded')
  await page.waitForSelector('#admin')
  const after=await stored()
  const expected=JSON.parse((await prepareImport(new File([payload],'cloud.json'),true)).text)
  assert.equal(after.raw,before.raw)
  assert.ok(after.copy)
  assert.deepEqual(after.game.camps.map(c=>[c.name,c.cloudId,c.broadcast]),expected.camps.map(c=>[c.name,c.cloudId,c.broadcast]))
  return after
 }
 if(districtOnly){
  const loaded=await restore(largeId,large)
  const expected=JSON.parse(large).camps
  assert.deepEqual(loaded.game.camps.slice(0,2).map(c=>c.district),expected.slice(0,2).map(c=>c.district))
  assert.equal(loaded.game.camps[0].stock[4],10)
  assert.equal(JSON.parse(loaded.raw).camps[0].name,'Existing local 1')
  await page.reload();await page.waitForSelector('#admin')
  assert.deepEqual((await stored()).game.camps.slice(0,2).map(c=>c.district),expected.slice(0,2).map(c=>c.district))
  assert.deepEqual(errors,[])
  console.log('Private cloud district restore preserved legacy copy, metadata and gold across reload.')
 }else{
 let loaded,earlier
 if(!raceOnly){
 loaded=await restore(largeId,large)
 assert.equal(loaded.game.camps.length,13)
 assert.equal(JSON.parse(loaded.raw).camps[0].name,'Existing local 1')
 await openCloud()
 await page.locator('[data-cloud-save]').tap()
 await page.waitForFunction(()=>!document.querySelector('[data-cloud-save]').disabled)
 assert.ok(inserted)
 assert.equal(JSON.parse(inserted).camps.length,13)
 assert.equal(rows[1].payload,large)
 assert.equal(rows[2].payload,small)
 earlier=await restore(smallId,small)
 assert.equal(earlier.game.camps.length,5)
 assert.equal(JSON.parse(earlier.raw).camps[0].name,'Existing local 1')
 assert.equal(downloads.length,2)
 assert.equal(dialogs.length,2)
 // A previous build still opens the raw JSON. Simulate its next write,
 // and verify the current build explicitly offers two preserved copies.
 await page.evaluate(()=>{
  const raw=JSON.parse(localStorage.getItem('mapzero.solo.1'))
  raw.camps[0].name='Changed by old build'
  localStorage.setItem('mapzero.solo.1',JSON.stringify(raw))
 })
 await page.reload()
 await page.getByText('Deux parties locales sont disponibles.',{exact:false}).waitFor()
 assert.equal((await stored()).game.camps[0].name,'Changed by old build')
 const choose=page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame(),timeout:90000})
 await page.getByRole('button',{name:'Garder la copie locale affichée'}).tap()
 await choose
 await page.waitForLoadState('domcontentloaded')
 await page.waitForSelector('#admin')
 }
 let archived=await stored()
 assert.equal(archived.game.camps[0].name,'Changed by old build')
 assert.equal(JSON.parse(archived.copy).active,false)
 // A third oversized restore cannot overwrite the retained archive.
 await openCloud()
 if(raceOnly){
  // Commit the normal startup migration before measuring exact raw bytes.
  // This is a synthetic checkpoint, never a real remote save.
  await page.locator('[data-cloud-save]').tap()
  await page.waitForFunction(()=>!document.querySelector('[data-cloud-save]').disabled)
  archived=await stored()
 }
 await page.locator('[aria-label="Version"]').selectOption(largeId)
 pendingRead={started:deferred(),release:deferred()}
 pendingBackup={completed:deferred()}
 await page.locator('[data-load]').tap()
 await waitGate(pendingRead.started.promise,'cloud read')
 const recover=page.getByRole('button',{name:'Ouvrir la copie locale conservée'})
 assert.equal(await recover.isDisabled(),true)
 assert.equal(await page.locator('[data-cloud-save]').isDisabled(),true)
 // Even direct calls to onclick must not bypass disabled controls.
 const dialogCount=dialogs.length
 await page.evaluate(async()=>{
  const b=[...document.querySelectorAll('button')].find(b=>b.textContent==='Ouvrir la copie locale conservée')
  await b.onclick();await document.querySelector('[data-load]').onclick();await document.querySelector('[data-cloud-save]').onclick()
 })
 assert.equal(dialogs.length,dialogCount)
 assert.equal((await stored()).copy,archived.copy)
 // A deterministic browser hook runs another actual management action
 // at the backup download, before the async import continuation resumes.
 // This exercises the other panel even if dynamic ZIP code is cached.
 await page.evaluate(()=>{
  const click=HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click=function(){
   if(this.download.startsWith('Plop-Town-')){
    HTMLAnchorElement.prototype.click=click
    const raw=localStorage.getItem('mapzero.solo.1'),copy=localStorage.getItem('mapzero.solo.compact.1')
    document.querySelector('#tab-general').click()
    const alternate=[...document.querySelectorAll('.save-tools button')].find(b=>b.textContent==='Ouvrir la copie locale conservée')
    const blocked=alternate?.onclick()===false
    window.raceResult={blocked,rawUnchanged:raw===localStorage.getItem('mapzero.solo.1'),copyUnchanged:copy===localStorage.getItem('mapzero.solo.compact.1')}
   }
   return click.apply(this,arguments)
  }
 })
 pendingRead.release.resolve();pendingRead=null
 await waitGate(pendingBackup.completed.promise,'late import completion');pendingBackup=null
 assert.deepEqual(await page.evaluate(()=>window.raceResult),{blocked:true,rawUnchanged:true,copyUnchanged:true})
 assert.equal((await stored()).copy,archived.copy)
 assert.ok((await stored()).raw===archived.raw,'raw bytes unchanged during concurrent attempt')
 await page.locator('#tab-cloud').click()
 await page.locator('[data-load]').waitFor()
 await page.waitForFunction(()=>!document.querySelector('[data-load]').disabled)
 await page.waitForFunction(()=>document.querySelector('[data-load]').previousElementSibling.options.length)
 // The detached card cannot display the original error; the next load
 // demonstrates the retained quota message and untouched copies again.
 await page.locator('[aria-label="Version"]').selectOption(largeId)
 await page.locator('[data-load]').tap()
 await page.getByText('Stockage local insuffisant pour conserver les deux copies.',{exact:false}).waitFor()
 const failed=await stored()
 assert.ok(failed.raw===archived.raw,'raw bytes unchanged after quota refusal')
 assert.equal(failed.copy,archived.copy)
 // The preserved copy can be opened directly from the cloud panel.
 const reopen=page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame(),timeout:90000})
 await page.getByRole('button',{name:'Ouvrir la copie locale conservée'}).tap()
 await reopen
 await page.waitForLoadState('domcontentloaded')
 await page.waitForSelector('#admin')
 const recovered=await stored()
 assert.equal(recovered.game.camps[0].name,'Earlier cloud 1')
 assert.equal(JSON.parse(recovered.raw).camps[0].name,'Changed by old build')
 // CRC damage leaves the raw save accessible and pauses for explicit
 // consent. Resume from the warning, check that the cloud checkpoint
 // still sends raw JSON, and never overwrite the unreadable bytes.
 await page.evaluate(()=>{
  const key='mapzero.solo.compact.1',record=JSON.parse(localStorage.getItem(key)),bytes=atob(record.text)
  record.text=btoa(bytes.slice(0,-8)+String.fromCharCode(bytes.charCodeAt(bytes.length-8)^1)+bytes.slice(-7))
  localStorage.setItem(key,JSON.stringify(record))
 })
 await page.reload()
 const broken=await stored()
 assert.equal(broken.game.camps[0].name,'Changed by old build')
 await page.getByRole('button',{name:'Continuer la partie affichée'}).tap()
 await openCloud()
 await page.locator('[data-cloud-save]').tap()
 await page.waitForFunction(()=>!document.querySelector('[data-cloud-save]').disabled)
 assert.equal(JSON.parse(inserted).camps[0].name,'Changed by old build')
 assert.equal((await stored()).copy,broken.copy)
 const rawAfter=await stored()
 await page.locator('[aria-label="Version"]').selectOption(largeId)
 await page.locator('[data-load]').tap()
 await page.getByText('Stockage local insuffisant. La copie illisible est conservée',{exact:false}).waitFor()
 assert.equal((await stored()).copy,broken.copy)
 assert.equal((await stored()).raw,rawAfter.raw)
 await page.reload()
 await page.getByRole('button',{name:'Continuer la partie affichée'}).waitFor()
 assert.equal((await stored()).copy,broken.copy)
 assert.deepEqual(errors,[])
 console.log({legacyBytes:Buffer.byteLength(original),largeBytes:Buffer.byteLength(large),smallBytes:Buffer.byteLength(small),largeCompactChars:loaded?.copy.length,smallCompactChars:earlier?.copy.length,cloudSavedBytes:Buffer.byteLength(inserted)})
 console.log('Mobile cloud restore, immutable legacy fallback, raw checkpoint, archive quota recovery, damaged CRC consent and reload passed.')
 }
}finally{await browser.close()}
