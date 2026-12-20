// Exercise the real Web Audio graph with only local assets and a trial camp.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin='http://127.0.0.1:'+(process.env.PORT||5180)
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1250,height:780}})
 page.setDefaultTimeout(9000)
 const errors=[],clips=[],requests=[]
 page.on('request',r=>{if(r.url().includes('/ambience/'))requests.push(r.url())})
 page.on('response',r=>{
  if(!r.url().endsWith('.mp3'))return
  clips.push({name:r.url().split('/').pop(),bytes:+r.headers()['content-length'],status:r.status()})
 })
 page.on('pageerror',e=>errors.push(e.message))
 let release
 const slowNetwork=new Promise(r=>{release=r})
 await page.route('**/*',async r=>{
  const url=new URL(r.request().url())
  if(url.origin!==origin)return r.abort()
  if(url.pathname.endsWith('.mp3'))await slowNetwork
  return r.continue()
 })
 await page.addInitScript(()=>{
  window.sources=[];window.active=0;window.high=0;window.notes=[];window.outputs=[]
  const sweep=AudioParam.prototype.exponentialRampToValueAtTime
  AudioParam.prototype.exponentialRampToValueAtTime=function(value,time){
   if(value>100)this.pitch=value
   return sweep.call(this,value,time)
  }
  const start=AudioBufferSourceNode.prototype.start,osc=OscillatorNode.prototype.start,connect=AudioNode.prototype.connect
  AudioBufferSourceNode.prototype.start=function(...a){sources.push(this)
   high=Math.max(high,++window.active)
   this.addEventListener('ended',()=>window.active--)
   return start.apply(this,a)}
  OscillatorNode.prototype.start=function(...a){notes.push(this);return osc.apply(this,a)}
  AudioNode.prototype.connect=function(to,...args){
   if(to===this.context.destination&&this instanceof GainNode)outputs.push(this)
   return connect.call(this,to,...args)
  }
 })
 const click=s=>page.locator(s).first().click()
 await page.goto(origin+'/?essai&lang=en')
 await page.locator('.identity').waitFor()
 await page.waitForTimeout(500)
 const spots=await page.evaluate(()=>{
  const {grid,screen,look}=mapzeroTest
  look(0,0,1,[0,1,.12])
  return grid.lots.filter(l=>l.open&&Math.hypot(l.x,l.z)<2).map(l=>[l.x,l.z]).slice(0,3)
 })
 await page.waitForTimeout(400)
 assert.equal(requests.length,0)
 const blocked=page.waitForRequest('**/ambience/*.mp3')
 for(const spot of spots){
  await page.mouse.click(...await page.evaluate(p=>mapzeroTest.screen(...p),spot))
  if(spot===spots[0])await blocked
  await page.waitForTimeout(240)
 }
 const pitches=await page.evaluate(()=>notes.map(n=>n.frequency.pitch))
 assert.equal(new Set(pitches).size,3)
 assert.equal(clips.length,0)
 assert.ok(requests.filter(url=>url.endsWith('.mp3')).length<=2)
 release()
 await page.waitForFunction(()=>active>=2)
 await click('.weather summary')
 await click('[data-weather=rain]')
 await page.locator('.weather input.sound').evaluate(el=>{el.value=60;el.dispatchEvent(new Event('input',{bubbles:true}))})
 const bank=await page.evaluate(()=>fetch('/ambience/index.json').then(r=>r.json()))
 const heard=cue=>clips.some(c=>bank.some(b=>c.name.startsWith(b.key)&&b.cue===cue))
 await page.waitForFunction(()=>active>=2)
 await page.waitForTimeout(1300)
 assert.ok(heard('rain'))
 const gain=()=>page.evaluate(()=>outputs[0].gain.value)
 await page.waitForTimeout(1000)
 const baseline=await gain()
 assert.ok(baseline>0&&baseline<.35)
 for(let i=0;i<4;i++){
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await page.waitForFunction(()=>outputs[0].context.state==='suspended')
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await page.waitForFunction(()=>outputs[0].context.state==='running')
  await page.waitForTimeout(800)
  assert.ok(Math.abs(await gain()-baseline)<.002)
 }
 await page.waitForFunction(()=>active>=2)
 await click('[data-weather=snow]')
 await page.waitForTimeout(1800)
 assert.ok(heard('snow'))
 const permitted=new Set(await page.evaluate(async tracks=>{
  const {localBank}=await import('/src/soundscape.js')
  return [...localBank(tracks,{code:'FR-29',center:[-3.85,48.69]}).values()].flat().map(t=>t.key)
 },bank))
 assert.ok(clips.every(c=>permitted.has(c.name.split('-')[0])))
 await page.evaluate(()=>mapzeroTest.look(0,0,.22))
 await page.waitForTimeout(1700)
 assert.equal(await page.evaluate(()=>active),1)
 await page.locator('.weather input.sound').evaluate(el=>{el.value=0;el.dispatchEvent(new Event('input',{bubbles:true}))})
 await page.waitForFunction(()=>outputs[0].context.state==='suspended')
 const count=requests.length
 await page.waitForTimeout(1200)
 assert.equal(requests.length,count)
 assert.ok(clips.every(c=>c.bytes<=131072&&c.bytes>0&&c.status===200))
 assert.ok(await page.evaluate(()=>sources.every(s=>s.buffer.duration<18.5)&&high<=4))
 console.log(clips.length,'clips, peak voices',await page.evaluate(()=>high))
 console.log('Unique plops',pitches,'ambient gain across four returns',baseline)
 if(process.env.CHECK_BANK){
  // Separate from gameplay. Decode each shipped segment once in isolation.
  const decoded=await page.evaluate(async tracks=>{
   const ctx=new OfflineAudioContext(1,1,24000)
   let count=0
   for(const t of tracks)for(let i=0;i<t.count;i++){
    const name=t.key+'-'+i+'.mp3'
    const response=await fetch('/ambience/'+name)
    const bytes=await response.arrayBuffer(),seconds=bytes.byteLength/7000
    const buffer=await ctx.decodeAudioData(bytes)
    if(buffer.numberOfChannels!==1||Math.abs(buffer.duration-seconds)>.06)throw Error(name)
    count++
   }
   return count
  },bank)
  assert.equal(decoded,bank.reduce((n,t)=>n+t.count,0))
  console.log('Decoded all',decoded,'clips from',bank.length,'recordings')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
