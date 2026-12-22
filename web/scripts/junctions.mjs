// Real pointer paths on a synthetic French site, without network traffic.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:1440,height:900}})
const base='http://127.0.0.1:'+(process.env.PORT||5180)
const errors=[]
page.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)})
page.setDefaultTimeout(6000)
await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
const act=id=>page.locator('[data-act="'+id+'"]:visible').first().click()
const point=([x,z])=>page.evaluate(([x,z])=>mapzeroTest.screen(x,z),[x,z])
async function draw(a,b){
 await page.mouse.move(...await point(a))
 await page.mouse.down()
 await page.mouse.move(...await point(b),{steps:18})
 await page.mouse.up()
}
async function view(x,z,zoom,eye=[0,1,.05]){
 await page.evaluate(v=>mapzeroTest.look(...v),[x,z,zoom,eye])
 await page.waitForTimeout(220)
}
async function shot(name){
 await page.waitForTimeout(550)
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+name+'.png'})
}
try{
 for(const name of ['roundabout','quay']){
  await page.goto(base+'/guide/')
  await page.evaluate(async name=>{
   const {ids,Y,shape}=await import('/src/land.js')
   const {initial}=await import('/src/game.js')
   const game=initial(),field={water:new Uint8Array(ids.length),h:new Float32Array(ids.length),cover:new Uint8Array(ids.length)}
   const c={name:'Valmont',code:'FR',style:'loire',gridVersion:3,field,center:[1,48],site:shape(field,game.rules),cells:{},zones:{},stock:game.stock.slice(),pop:275,plans:[]}
   if(name==='quay')for(const i of ids)if(Y(i)>=1){field.water[i]=1;field.h[i]=-.6}
   game.camps=[c];game.day=5
   sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v))
   sessionStorage.setItem('mapzero.view.1','{"camp":0}')
  },name)
  await page.goto(base+'/?essai&lang=fr')
  await page.waitForFunction(()=>window.mapzeroTest)
  await page.click('.weather summary')
  await page.locator('.hours button').nth(2).click()
  if(await page.locator('.hours').isVisible())await page.click('.weather summary')
  await view(0,0,.46)
  if(name==='quay'){
   await draw([-5,-.6],[3,-.6])
   await draw([4.5,.78],[4.5,.78])
   const aprons=await page.evaluate(()=>Object.values(mapzeroTest.camp.cells).map(c=>c.apron))
   console.log('Waterfront',aprons.length)
   assert.ok(aprons.length>=8&&aprons.every(e=>e?.deep),JSON.stringify(aprons))
   await page.keyboard.press('Escape')
   await view(0,.2,.91,[.27,.76,1])
   await shot(name)
   await page.reload()
   await page.waitForFunction(()=>window.mapzeroTest)
   assert.equal(await page.evaluate(()=>Object.values(mapzeroTest.camp.cells).filter(c=>c.apron).length),aprons.length)
   continue
  }
  for(let k=0;k<8;k++){
   if([0,3,5,7].includes(k)){
    await act('ways')
    await act('choose:'+({0:'roman',3:'cycleway',5:'avenue',7:'boulevard'})[k])
   }
   const a=k*Math.PI/4+.054
   await draw([6.5*Math.cos(a),6.5*Math.sin(a)],[.11*Math.cos(k),.13*Math.sin(k)])
   if(k>=2){
    const exits=await page.evaluate(async()=>{
     const {crossings}=await import('/src/footprints.js')
     return crossings(mapzeroTest.grid,mapzeroTest.camp.cells).map(n=>n.arms.length)
    })
    console.log('Exits',exits)
    assert.deepEqual(exits,[k+1])
   }
  }
  await page.keyboard.press('Escape')
  const b=page.locator('.crossing-handle').first()
  await view(0,0,.95)
  await page.mouse.move(900,100)
  await page.waitForTimeout(550)
  assert.equal(await b.evaluate(b=>getComputedStyle(b).opacity),'0')
  await b.hover()
  await shot('one-lane')
  assert.equal(await b.evaluate(b=>getComputedStyle(b).opacity),'1')
  await page.mouse.down()
  await page.mouse.move(...await point([2.34,0]),{steps:16})
  await shot('resize')
  await page.mouse.up()
  await page.mouse.move(1000,100)
  const radius=()=>page.evaluate(()=>Object.values(mapzeroTest.camp.squares??{})[0])
  const r=await radius()
  console.log('Radius',r)
  assert.ok(r>2&&r<=2.5)
  await shot('two-lanes')
  await act('undo')
  assert.equal(await radius(),undefined)
  await act('redo')
  assert.equal(await radius(),r)
  await page.waitForTimeout(800)
  await page.reload()
  await page.waitForFunction(()=>window.mapzeroTest)
  assert.equal(await radius(),r)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
