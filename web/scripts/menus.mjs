// Construction menus in a real browser: every category folds onto the chosen
// tool, drawings follow the style, and materials appear on the card only.
// Usage: PLAYWRIGHT_MODULE=... PORT=5173 [SHOTS=dir/] node scripts/menus.mjs
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const base='http://127.0.0.1:'+(process.env.PORT??5173),shots=process.env.SHOTS
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
const views=[
 {name:'desktop',width:1440,height:900,lang:'fr',style:'breton'},
 {name:'laptop',width:1280,height:700,lang:'en',style:'maghreb'},
 {name:'tablet',width:960,height:720,lang:'fr',style:'alsace'},
 {name:'phone',width:390,height:844,lang:'fr',style:'paris',touch:true},
 {name:'small',width:320,height:640,lang:'en',style:'jp',touch:true},
 {name:'landscape',width:844,height:390,lang:'fr',style:'red',touch:true}
]
const picks={buildings:'home',ways:'pedestrian',shops:'cafe',garden:'variant:formal',monument:'variant:clock',farms:'pasture',services:'school',industry:'saw'}
async function check(v){
 const page=await browser.newPage({viewport:{width:v.width,height:v.height},hasTouch:!!v.touch,isMobile:!!v.touch}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.goto(base+'/guide/')
 await page.evaluate(async style=>{
  const [{brittany},{initial}]=await Promise.all(['brittany','game'].map(k=>import('/src/'+k+'.js')))
  const land=brittany(await (await fetch('/src/brittany.bin')).arrayBuffer()),game=initial();game.day=5
  for(const b of Object.values(game.catalog)){b.open=true;b.requires=null}
  game.camps.push({...land,style,name:'Test',contourGrid:1,stock:[500,500,500,0,1],books:0,plans:[],pop:900,cells:{},zone:'Europe/Paris'})
  sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,x)=>ArrayBuffer.isView(x)?[...x]:x))
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
 },v.style)
 await page.goto(base+'/?essai&lang='+v.lang)
 await page.waitForFunction(()=>window.mapzeroTest);await page.waitForTimeout(900)
 const act=id=>page.locator('[data-act="'+id+'"]:visible').first().click({timeout:3000})
 const shot=async name=>{if(shots){await page.waitForTimeout(250);await page.screenshot({path:shots+v.name+'-'+name+'.png'})}}
 const seen=q=>page.locator('#dock '+q+':visible').count()
 // Controls must stay on screen, large enough to touch, with a drawing each.
 const sound=async where=>{
  const bad=await page.evaluate(touch=>{
   const out=[]
   for(const b of document.querySelectorAll('#dock button')){
    const r=b.getBoundingClientRect()
    if(!r.width)continue
    if(!b.textContent.trim()&&!b.getAttribute('aria-label'))out.push('unnamed '+b.dataset.act)
    if(touch&&(r.width<44||r.height<44)&&!b.closest('.belt'))out.push('small '+b.dataset.act+' '+Math.round(r.width)+'x'+Math.round(r.height))
    if(b.matches('.tile,.items button')&&!b.querySelector('svg.vista'))out.push('no drawing '+b.dataset.act)
    if(b.matches('.tile')&&b.scrollWidth>b.clientWidth+1)out.push('cut '+b.dataset.act)
   }
   for(const q of ['.pick','.tray:not(.picked) .palette','.hint','.belt']){
    const r=document.querySelector('#dock '+q)?.getBoundingClientRect()
    if(r?.width&&(r.left<-1||r.right>innerWidth+1||r.bottom>innerHeight+1||r.top<0))out.push('outside '+q)
   }
   return out
  },!!v.touch)
  assert.deepEqual(bad,[],v.name+' '+where)
 }
 if(await page.locator('#dock .items:visible').count()===0)await act('buildings')
 for(const [tab,id] of Object.entries(picks)){
  if(tab!=='buildings')await act(tab)
  assert.ok(await seen('.items button')>2,v.name+' lists '+tab)
  assert.equal(await seen('.cost'),0,'no costs in the list')
  if(['buildings','ways','monument'].includes(tab))await shot('list-'+tab)
  await sound(tab+' list')
  await act(id.includes(':')?id:'choose:'+id)
  assert.equal(await seen('.items'),0,v.name+' folds '+tab)
  assert.equal(await seen('.pick .vista'),1)
  assert.ok(await seen('.needs .cost')>0,'materials on the card')
  await sound(tab+' card')
  await shot('card-'+tab)
 }
 // The heading and the category both bring the list back.
 await act('list');assert.ok(await seen('.items')>0)
 await act('choose:iron');assert.equal(await seen('.needs em'),0)
 await act('industry');assert.ok(await seen('.items')>0)
 await act('buildings');await act('choose:castle')
 assert.equal(await seen('.needs .short'),2,'missing iron and gold')
 assert.equal(await seen('.needs em'),1)
 await shot('card-castle')
 // Options redraw the card, and stay one at a time.
 await act('ways');await act('choose:roman')
 const drawing=()=>page.locator('#dock .pick .vista').innerHTML()
 const plain=await drawing()
 for(const id of ['elevated','fillSlope','bore','place']){
  await act(id)
  assert.equal(await page.locator('#dock [data-act="'+id+'"]').getAttribute('aria-pressed'),'true')
  assert.notEqual(await drawing(),plain,id+' shows on the card')
  await shot('street-'+id)
  await sound(id)
  assert.ok(await page.locator('#dock [data-act="'+id+'"]').evaluate(b=>{const r=b.getBoundingClientRect(),h=b.closest('.hint').getBoundingClientRect();return r.right>h.left+20&&r.left<h.right-20&&r.bottom>h.top+20&&r.top<h.bottom-20}),id+' stays in view')
  await act(id)
 }
 assert.equal(await drawing(),plain)
 await act('profile:2');assert.notEqual(await drawing(),plain)
 await act('profile:0')
 if(!v.touch){
  // Keyboard: number, Tab to a tool, Enter, then back from the heading.
  await page.keyboard.press('Escape');assert.equal(await seen('.tray'),0)
  await page.keyboard.press('1');assert.ok(await seen('.items')>0)
  await page.locator('[data-act="choose:manor"]').focus();await page.keyboard.press('Enter')
  assert.equal(await seen('.items'),0)
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.act),'list')
  await page.keyboard.press('x')
  assert.equal(await page.locator('[data-act="mode:1"]').getAttribute('aria-pressed'),'true')
  await page.keyboard.press('x')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.act),'choose:manor')
  await page.keyboard.press('r')
  assert.equal(await seen('.pick'),1)
 }
 if(!v.touch){
  // Building straight from the list folds it, with the tray faded meanwhile.
  await act('ways');assert.ok(await seen('.items')>0)
  await page.mouse.move(v.width*.55,v.height*.5);await page.mouse.down()
  await page.mouse.move(v.width*.7,v.height*.52,{steps:12})
  assert.ok(await page.evaluate(()=>document.body.classList.contains('drawing')))
  await page.mouse.up();await page.waitForTimeout(300)
  assert.equal(await page.evaluate(()=>document.body.classList.contains('drawing')),false)
  assert.ok(await page.evaluate(()=>Object.keys(mapzeroTest.camp.cells).length)>0,v.name+' draws a street')
  assert.equal(await seen('.pick'),1);assert.equal(await seen('.items'),0)
  await act('undo')
 }
 assert.deepEqual(errors,[])
 await page.close()
 return v.name
}
const only=process.env.VIEW
const results=await Promise.allSettled(views.filter(v=>!only||v.name===only).map(check))
await browser.close()
for(const r of results)console.log(r.status==='fulfilled'?'ok '+r.value:r.reason)
if(results.some(r=>r.status==='rejected'))process.exit(1)
