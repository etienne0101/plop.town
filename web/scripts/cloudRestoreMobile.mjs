// Vite with VITE_SUPABASE_URL=http://127.0.0.1:5183 and a fixture key.
// All network reads and writes are intercepted; the profile is disposable.
import assert from 'node:assert/strict'
import {townFixture} from './townFixture.mjs'
import {prepareImport} from '../src/prepareImport.js'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const base='http://127.0.0.1:'+(process.env.PORT??5183)
const serialize=g=>JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v,x=>Math.round(x*10)/10):v)
function fixture(n,name){
 const {game,c}=townFixture(18,12)
 c.name=name+' 1'
 c.cloudId=crypto.randomUUID()
 c.broadcast=true
 for(let i=1;i<n;i++){
  const next=structuredClone(c)
  next.name=name+' '+(i+1);next.center=[2+i*.1,47];next.cloudId=crypto.randomUUID()
  game.camps.push(next)
 }
 return serialize(game)
}
const original=fixture(5,'Existing local'),large=fixture(13,'Cloud départ'),small=fixture(5,'Earlier cloud')
const smallId=crypto.randomUUID(),largeId=crypto.randomUUID()
const rows=[{revision:largeId,payload:large},{revision:smallId,payload:small}]
let inserted
const browser=await chromium.launch({
 executablePath:process.env.CHROMIUM_EXECUTABLE,
 args:JSON.parse(process.env.CHROMIUM_ARGS??'[]')
})
try{
 const page=await browser.newPage({viewport:{width:390,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce',acceptDownloads:true})
 page.setDefaultTimeout(90000)
 const errors=[],dialogs=[],downloads=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('dialog',async d=>{dialogs.push(d.message());await d.accept()})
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
 await page.evaluate(original=>{
  localStorage.setItem('mapzero.solo.1',original)
  localStorage.setItem('plop.auth',JSON.stringify({user:{id:'fixture',email:'test@example.invalid'},access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600,token_type:'bearer'}))
 },original)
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
 const loaded=await restore(largeId,large)
 assert.equal(loaded.game.camps.length,13)
 assert.equal(JSON.parse(loaded.raw).camps[0].name,'Existing local 1')
 await openCloud()
 await page.locator('[data-cloud-save]').tap()
 await page.waitForFunction(()=>!document.querySelector('[data-cloud-save]').disabled)
 assert.ok(inserted)
 assert.equal(JSON.parse(inserted).camps.length,13)
 assert.equal(rows[1].payload,large)
 assert.equal(rows[2].payload,small)
 const earlier=await restore(smallId,small)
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
 const archived=await stored()
 assert.equal(archived.game.camps[0].name,'Changed by old build')
 assert.equal(JSON.parse(archived.copy).active,false)
 // A third oversized restore cannot overwrite the retained archive.
 await openCloud()
 await page.locator('[aria-label="Version"]').selectOption(largeId)
 await page.locator('[data-load]').tap()
 await page.getByText('Stockage local insuffisant pour conserver les deux copies.',{exact:false}).waitFor()
 const failed=await stored()
 assert.equal(failed.raw,archived.raw)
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
 console.log({legacyBytes:Buffer.byteLength(original),largeBytes:Buffer.byteLength(large),smallBytes:Buffer.byteLength(small),largeCompactChars:loaded.copy.length,smallCompactChars:earlier.copy.length,cloudSavedBytes:Buffer.byteLength(inserted)})
 console.log('Mobile cloud restore, immutable legacy fallback, raw checkpoint, archive quota recovery, damaged CRC consent and reload passed.')
}finally{await browser.close()}
