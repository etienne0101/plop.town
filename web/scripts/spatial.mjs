// Chromium supplies synthetic microphone input. Never request the real device.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
const base='http://127.0.0.1:'+(process.env.PORT||5180)
const page=await browser.newPage({viewport:{width:1100,height:750}})
const errors=[]
page.setDefaultTimeout(10000)
page.on('pageerror',error=>{console.log(error.message);errors.push(error.message)})
let downloads=0
await page.route('**/*',route=>{
 const u=new URL(route.request().url())
 if(u.origin===base)return route.continue()
 if(u.pathname.endsWith('/plop_sounds'))return route.fulfill({json:[{
  id:'school',path:'test.mp3',rules:{target:'some',ids:['school'],radius:6,falloff:1,trim:2,volume:1,
   time:'any',min:.6,max:4,hourly:true,effects:[]}
 }]})
 if(u.pathname.endsWith('/test.mp3')){
  downloads++
  return route.fulfill({path:'soundbank/001990279d615eb0.mp3',contentType:'audio/mpeg'})
 }
 return route.fulfill({json:[]})
})
await page.addInitScript(()=>{
 window.contexts=[];window.pans=[];window.walls=[]
 window.AudioContext=class extends AudioContext{
  constructor(){super();contexts.push(this)}
  createPanner(){const node=super.createPanner();pans.push(node);return node}
  createBiquadFilter(){const node=super.createBiquadFilter();walls.push(node);return node}
 }
 if(sessionStorage.fixture)sessionStorage.setItem('mapzero.solo.1',sessionStorage.fixture)
 sessionStorage.setItem('plop.sound',JSON.stringify({ambient:60,effects:0}))
})
const shot=async name=>{if(process.env.CAPTURES)await page.screenshot({path:process.env.CAPTURES+'/'+name+'.jpg',quality:90})}
try{
 await page.goto(base+'/?essai&lang=fr')
 await page.waitForSelector('.identity')
 const sites=await page.evaluate(()=>{
  const game=JSON.parse(sessionStorage.getItem('mapzero.solo.1'))
  const {grid}=mapzeroTest
  const lots=grid.lots.filter(l=>l.open).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))
  const a=lots[0],b=lots.find(l=>l.x-a.x>1.5&&l.x-a.x<2.9&&Math.abs(l.z-a.z)<1)
  for(const l of [a,b])game.camps[0].cells[l.i]={id:'school',h:1}
  game.solarHour=12
  sessionStorage.fixture=JSON.stringify(game)
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
  return [a,b].map(l=>[l.x,l.z])
 })
 await page.reload();await page.waitForSelector('.identity')
 const look=async([x,z],dx=0)=>page.evaluate(([x,z])=>mapzeroTest.look(x,z,1.3,[0,1,1]),[x+dx,z])
 await look(sites[0],-1)
 await page.keyboard.press('Escape')
 await page.waitForFunction(()=>pans[0]?.positionX.value>.6&&document.querySelector('.sound-origin')?.style.opacity>.05)
 assert.equal(await page.evaluate(()=>pans[0].panningModel),'HRTF')
 await page.waitForFunction(()=>document.querySelector('.sound-origin')?.getAnimations({subtree:true}).length>0)
 await page.waitForTimeout(450)
 await shot('waves')
 await look(sites[1],-.2)
 await page.waitForFunction(()=>pans[0].positionX.value<-1)
 await page.evaluate(async()=>{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true})
  window.dispatchEvent(new Event('blur'))
  await contexts[0].suspend()
  navigator.mediaDevices.dispatchEvent(new Event('devicechange'))
  stream.getTracks().forEach(t=>t.stop())
 })
 await page.waitForFunction(()=>contexts[0].state==='running')
 assert.equal(await page.evaluate(()=>pans.length),1)
 await look(sites[0]);await page.waitForTimeout(150)
 const [x,y]=await page.evaluate(p=>mapzeroTest.screen(...p),sites[0])
 await page.mouse.click(x,y-22);await page.click('.window-prompt')
 await page.waitForFunction(()=>walls[0].frequency.value<950)
 await page.click('.window-bar button:first-child')
 await page.waitForFunction(()=>walls[0].frequency.value>16000)
 await page.keyboard.press('Escape')
 await look(sites[0],12)
 await page.waitForSelector('.sound-origin',{state:'detached'})
 await look(sites[0]);await page.waitForTimeout(550)
 assert.equal(downloads,1)
 assert.deepEqual(errors,[])
 console.log('Source stayed at the original school. Stereo crossing, sound waves, synthetic mic interruption, window filter and hourly playback passed.')
}catch(error){
 console.log('Audio status',downloads,await page.evaluate(()=>[contexts.map(c=>c.state),pans.map(p=>p.positionX.value),document.querySelector('.sound-origin')?.style.cssText]))
 throw error
}finally{await shot('sound-end');await browser.close()}
