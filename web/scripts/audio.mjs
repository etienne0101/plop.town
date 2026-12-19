// Exercise the real Web Audio graph with only local assets and a trial camp.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin='http://127.0.0.1:'+(process.env.PORT||5180)
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1250,height:780}})
 page.setDefaultTimeout(9000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
 await page.addInitScript(()=>{
  window.sources=[];window.notes=[];window.outputs=[]
  const sweep=AudioParam.prototype.exponentialRampToValueAtTime
  AudioParam.prototype.exponentialRampToValueAtTime=function(value,time){
   if(value>100)this.pitch=value
   return sweep.call(this,value,time)
  }
  const start=AudioBufferSourceNode.prototype.start,osc=OscillatorNode.prototype.start,connect=AudioNode.prototype.connect
  AudioBufferSourceNode.prototype.start=function(...a){sources.push(this);return start.apply(this,a)}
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
 for(const spot of spots){
  await page.mouse.click(...await page.evaluate(p=>mapzeroTest.screen(...p),spot))
  await page.waitForTimeout(240)
 }
 const pitches=await page.evaluate(()=>notes.map(n=>n.frequency.pitch))
 assert.equal(new Set(pitches).size,3)
 await click('.weather summary')
 await click('[data-weather=rain]')
 await page.locator('.weather input.sound').evaluate(el=>{el.value=60;el.dispatchEvent(new Event('input',{bubbles:true}))})
 await page.waitForFunction(()=>sources.some(s=>s.buffer.duration>26))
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
 assert.equal(await page.evaluate(()=>sources.filter(s=>s.buffer.duration>26).length),1)
 await click('[data-weather=snow]')
 await page.waitForFunction(()=>sources.some(s=>Math.abs(s.buffer.duration-4)<.2))
 console.log('Unique plops',pitches,'ambient gain across four returns',baseline,await gain())
 assert.deepEqual(errors,[])
}finally{await browser.close()}
