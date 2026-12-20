// Local browser integration, using an isolated synthetic valley and ridge.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:1280,height:830}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1250));errors.push(m.text().slice(0,110))}})
const base='http://127.0.0.1:'+(process.env.PORT||5180)
await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
const shot=async name=>{
 await page.waitForTimeout(650)
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'-'+name+'.png'})
}
page.setDefaultTimeout(8500)
try{
 for(const mode of ['bridge','ridge','mountain','shortage']){
  await page.goto(base+'/guide/')
  const spots=await page.evaluate(async mode=>{
   const {ids,X,Y,shape}=await import('/src/land.js')
   const {initial}=await import('/src/game.js')
   const {townMesh}=await import('/src/mesh.js')
   const h=Float32Array.from(ids,i=>{
    const x=X(i),z=Y(i)
    if(mode==='mountain'){
     const shoulder=-z-5+1.8*Math.sin(.23*x)+1.4*Math.cos(.47*x)
     return 2610+Math.max(0,Math.min(265,shoulder*(10+3*Math.sin(x*.225)+1.7*Math.cos(.49*z))))
    }
    return 90+(mode==='ridge'?10*Math.exp(-x*x/5.4):0)
   })
   const ground=Uint8Array.from(ids,i=>mode==='mountain'&&Y(i)<-11&&Math.abs(X(i)+6+2*Math.cos(Y(i)*.3))<3.5?8:0)
   const field={h,ground,water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
   const game=initial(),c={code:'FR',field,center:[6,45],site:shape(field,game.rules),cells:{},stock:mode==='shortage'?[0,0,0,0,0]:game.stock.slice(),pop:40,name:'Valmont',gridVersion:3,meshAngle:0,plans:[]}
   const grid=townMesh(c),l=grid.lots[grid.hubs[0]]
   const lot=(x,y)=>grid.lotAt(l.col+x,l.row+y)
   if(mode==='bridge'||mode==='ridge'){
    for(let j=-6;j<=6;j++)c.cells[lot(0,j).i]={id:'avenue',h:1}
    for(const j of [-4,-3,-2,2,3,4])for(const k of [-2,2])c.cells[lot(k,j).i]={id:'home',h:2}
   }
   game.camps.push(c)
   sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
   sessionStorage.setItem('mapzero.view.1','{"camp":0}')
   return [-4,0,4].map(k=>[lot(k,0).x,lot(k,0).z])
  },mode)
  await page.goto(base+'/?local&essai&lang=fr')
  await page.waitForFunction(()=>window.mapzeroTest)
  await page.evaluate(([mode,spots])=>{
   if(mode==='mountain')mapzeroTest.look(0,-10,.25,[.27,.78,1])
   else mapzeroTest.look(...spots[1],.66,[.6,1,1])
  },[mode,spots])
  await page.waitForTimeout(1000)
  const point=async i=>page.evaluate(p=>mapzeroTest.screen(...p),spots[i])
  if(mode==='mountain')await shot('mountain')
  else if(mode==='shortage'){
   await page.mouse.move(...await point(1))
   await shot('shortage')
   assert.ok(await page.locator('#tools.shortage [data-act=next]').isVisible())
   await page.click('[data-act=next]')
   assert.equal(await page.locator('#tools.shortage').count(),0)
  }else{
   await page.click('[data-act=ways]')
   await page.click('[data-act="choose:path"]')
   await page.mouse.click(...await point(0))
   await page.mouse.move(...await point(2))
   await page.waitForTimeout(250)
   console.log(mode,await page.locator('.estimate').textContent())
   await page.mouse.click(...await point(2))
   await page.mouse.move(5,5)
   await page.keyboard.press('Escape')
   await shot(mode)
   assert.equal(await page.locator('.bridge-labels span:visible').count(),0)
   await page.click('[data-act=ways]')
   await page.click('[data-act="span:wood"]')
   await page.waitForSelector('.bridge-labels span:visible')
   assert.equal(await page.locator('.bridge-labels span').first().textContent(),mode==='bridge'?'1':'T1')
   await page.keyboard.press('Escape')
   if(mode==='bridge'){
    await page.click('.weather summary')
    await page.locator('.hours button').first().click()
    if(await page.locator('.hours').isVisible())await page.click('.weather summary')
    await page.waitForTimeout(1250)
    await shot('night')
   }
  }
 }
 assert.deepEqual(errors,[])
 console.log('Bridge, tunnel, mountain and resource hints passed.')
}finally{await browser.close()}
