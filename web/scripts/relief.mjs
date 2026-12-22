// Local browser integration, using an isolated synthetic valley and ridge.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
// Wide enough to keep every stroke clear of the tool card on the left.
const page=await browser.newPage({viewport:{width:1560,height:830}})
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
 for(const mode of ['brittany','slope','ridge','mild','bridge','mountain','shortage']){
  await page.goto(base+'/guide/')
  const spots=await page.evaluate(async mode=>{
   const {ids,X,Y,shape}=await import('/src/land.js')
   const {initial}=await import('/src/game.js')
   const {townMesh}=await import('/src/mesh.js')
   if(mode==='brittany'){
    const {brittany}=await import('/src/brittany.js')
    const site=brittany(await (await fetch('/src/brittany.bin')).arrayBuffer())
    const game=initial()
    game.camps.push({...site,stock:game.stock.slice(),pop:130,books:0,plans:[],name:'Finistère',cells:{}})
    sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
    sessionStorage.setItem('mapzero.view.1','{"camp":0}')
    return []
   }
   const h=Float32Array.from(ids,i=>{
    const x=X(i),z=Y(i)
    if(mode==='mild')return 90+Math.max(0,3.4-.92*Math.abs(x))
    if(mode==='slope')return 90+4*Math.max(-8,Math.min(8,x))
    if(mode==='mountain'){
     const shoulder=-z-5+1.8*Math.sin(.23*x)+1.4*Math.cos(.47*x)
     return 2610+Math.max(0,Math.min(265,shoulder*(10+3*Math.sin(x*.225)+1.7*Math.cos(.49*z))))
    }
    return 90+(mode==='ridge'?Math.max(0,20-7*Math.abs(x)):0)
   })
   const ground=Uint8Array.from(ids,i=>mode==='mountain'&&Y(i)<-11&&Math.abs(X(i)+6+2*Math.cos(Y(i)*.3))<3.5?8:0)
   const field={h,ground,water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
   const game=initial(),c={code:'FR',field,center:[6,45],site:shape(mode==='ridge'||mode==='slope'?{...field,h:new Float32Array(ids.length).fill(90)}:field,game.rules),cells:{},stock:mode==='shortage'?[0,0,0,0,0]:game.stock.slice(),pop:40,name:'Valmont',gridVersion:3,meshAngle:0,plans:[]}
   const grid=townMesh(c),l=grid.lots[grid.hubs[0]]
   const lot=(x,y)=>grid.lotAt(l.col+x,l.row+y)
   if(mode==='bridge')for(const i of ids)if(Math.abs(X(i))<=1)field.water[i]=1
   game.camps.push(c)
   sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
   sessionStorage.setItem('mapzero.view.1','{"camp":0}')
   return [-4,0,4].map(k=>[lot(k,0).x,lot(k,0).z])
  },mode)
  await page.goto(base+'/?local&essai&lang=fr')
  await page.waitForFunction(()=>window.mapzeroTest)
  await page.evaluate(([mode,spots])=>{
   if(mode==='brittany')mapzeroTest.look(36,-48,.38,[0,1,.015])
   else if(mode==='mountain')mapzeroTest.look(0,-10,.25,[.27,.78,1])
   else if(mode==='shortage')mapzeroTest.look(...spots[1],.66,[.6,1,1])
   else mapzeroTest.look(0,0,.51,[0,1,.05])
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
   await page.click(mode==='slope'||mode==='brittany'?'[data-act="choose:roman"]':'[data-act="choose:path"]')
   assert.equal(await page.locator('#dock .items:visible').count(),0)
   const xy=(x,z=0)=>page.evaluate(v=>mapzeroTest.screen(...v),[x,z])
   const bore=page.locator('[data-act=bore]')
   assert.ok(await bore.isVisible())
   if(mode==='brittany'){
    await page.mouse.move(...await xy(28,-48))
    await page.mouse.down()
    for(const x of [34,37,39,41,43,44]){
     await page.mouse.move(...await xy(x,-48),{steps:6})
     await page.waitForTimeout(140)
     const message=await page.locator('.estimate').textContent()
     console.log('Finistère',x,message)
     assert.match(message,/Lacets/)
    }
    await page.mouse.up()
    assert.ok(await page.evaluate(()=>Object.values(mapzeroTest.camp.cells).some(c=>c.graded)))
    await page.keyboard.press('Escape')
    await page.click('.weather summary')
    await page.locator('.hours button').nth(2).click()
    if(await page.locator('.hours').isVisible())await page.click('.weather summary')
    await page.evaluate(()=>mapzeroTest.look(34,-48,.57,[.78,.96,.8]))
    await shot('brittany')
    continue
   }
   if(mode==='mild')await bore.click()
   const [a,b]=mode==='slope'?[await xy(7),await xy(0)]:[await xy(-6),await xy(6)]
   const draw=async()=>{
    await page.mouse.move(...a)
    await page.mouse.down()
    await page.mouse.move(...b,{steps:36})
    console.log(mode,await page.locator('.estimate').textContent())
    await page.mouse.up()
   }
   await draw()
   const count=()=>page.evaluate(()=>Object.keys(mapzeroTest.camp.cells).length)
   if(mode==='slope'){
    const graded=()=>page.evaluate(()=>Object.values(mapzeroTest.camp.cells).filter(c=>c.graded&&Number.isFinite(c.point.deck)).length)
    const size=await graded()
    assert.ok(size>20, 'Expected a graded switchback, got '+size+' bays')
    await page.mouse.move(...await xy(.25,.19))
    await page.mouse.down()
    await page.mouse.move(...await xy(-7,.08),{steps:26})
    await page.waitForTimeout(350)
    for(const [x,z] of [[-6.91,-.07],[-6.7,.16],[-6.3,.19],[-5.8,.16],[-5,.13],[-5.14,.33]]){
     await page.mouse.move(...await xy(x,z))
     await page.waitForTimeout(70)
     assert.match(await page.locator('.estimate').textContent(),/Lacets/)
    }
    await page.mouse.up()
    const total=await graded()
    assert.ok(total>size+10)
    const joins=await page.evaluate(()=>{
     const {camp,grid}=mapzeroTest
     const bays=Object.keys(camp.cells).map(i=>grid.lots[i])
     return [bays.filter(l=>l.neighbors.filter(i=>camp.cells[i]?.graded).length===1).length,
      Math.min(...bays.map(l=>l.x)),Math.max(...bays.map(l=>l.x))]
    })
    console.log('Downhill',joins)
    assert.equal(joins[0],2)
    assert.ok(joins[1]>-5.55&&joins[1]<-4.6)
    await page.keyboard.press('Escape')
    await page.evaluate(()=>mapzeroTest.look(1,1,.56,[-.8,.9,1]))
    await shot(mode)
    await page.click('[data-act=undo]')
    assert.equal(await graded(),size)
    await page.click('[data-act=redo]')
    assert.equal(await graded(),total)
    continue
   }
   if(mode==='mild'){
    await page.getByRole('button',{name:'Tunnel ?',exact:true}).waitFor()
    await shot('mild')
    await page.getByRole('button',{name:'En surface',exact:true}).click()
    assert.ok(await count()>0)
    assert.ok(await page.evaluate(()=>Object.values(mapzeroTest.camp.cells).every(c=>!c.tunnel)))
    continue
   }
   if(mode==='ridge'){
    const offer=page.getByRole('button',{name:'Tunnel ?',exact:true})
    await offer.waitFor()
    assert.equal(await count(),0)
    await shot('offer')
    await page.keyboard.press('Escape')
    assert.equal(await count(),0)
    await draw()
    await offer.click()
    assert.ok(await page.evaluate(()=>Object.values(mapzeroTest.camp.cells).some(c=>c.tunnel)))
    await page.click('[data-act=undo]')
    await offer.waitFor()
    assert.equal(await count(),0)
    await page.click('[data-act=undo]')
    assert.equal(await offer.count(),0)
    await page.click('[data-act=redo]')
    assert.ok(await count()>0)
   }else assert.ok(await page.evaluate(()=>Object.values(mapzeroTest.camp.cells).some(c=>c.id==='bridge')))
   await page.mouse.move(5,5)
   await page.keyboard.press('Escape')
   if(mode==='ridge'){
    await page.click('.weather summary')
    await page.locator('.hours button').nth(2).click()
    if(await page.locator('.hours').isVisible())await page.click('.weather summary')
    await page.evaluate(()=>mapzeroTest.look(-3.25,0,1.28,[-1,.53,-.34]))
    await page.waitForTimeout(1100)
   }
   await shot(mode)
   assert.equal(await page.locator('.bridge-labels span:visible').count(),0)
   await page.click('[data-act=ways]')
   await page.click('[data-act="span:wood"]')
   assert.equal(await page.locator('.bridge-labels span:visible').count(),0)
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
 console.log('Bridge, tunnel, switchbacks, mountain and resource hints passed.')
}finally{await browser.close()}
