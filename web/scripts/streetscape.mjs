// Real pointer paths on a synthetic French site, without network traffic.
import assert from 'node:assert/strict'
import {player} from './tools.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
// Wide enough to keep every stroke clear of the tool card on the left.
const page=await browser.newPage({viewport:{width:1720,height:900}})
const base='http://127.0.0.1:'+(process.env.PORT||5180)
const errors=[]
page.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)})
page.setDefaultTimeout(6000)
await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
const act=player(page)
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
 for(const name of (process.env.SCENES?.split(',')??['link','bend','wall','shops','timber','bridge','fill','block','slope','estates','gardens','zones','arch','navigation','roof','slit','refit'])){
  await page.goto(base+'/guide/')
  await page.evaluate(async name=>{
   const {ids,X,Y,shape}=await import('/src/land.js')
   const {initial}=await import('/src/game.js')
   const game=initial(),field={water:new Uint8Array(ids.length),h:new Float32Array(ids.length),cover:new Uint8Array(ids.length)}
   const c={name:'Valmont',code:'FR',style:name==='timber'?'red':'loire',gridVersion:3,field,center:[1,48],site:shape(field,game.rules),cells:{},zones:{},stock:game.stock.slice(),pop:275,plans:[]}
   for(const i of ids){
    if(name==='bridge'&&Math.abs(X(i))<=1){field.water[i]=1;field.h[i]=-.6}
    if(name==='fill')field.h[i]=Math.max(-56,Math.min(56,7*Y(i)+1.8*X(i)))
    if(name==='slope')field.h[i]=Math.max(-15,Math.min(15,1.45*X(i)))
   }
   game.camps=[c];game.day=5
   if(name==='slit'){
    const {townMesh}=await import('/src/mesh.js')
    const {flatten,box}=await import('/src/stroke.js')
    const {base}=townMesh(c)
    c.free={v:1,lots:{}}
    for(const [j,x] of [-1.65,-.65,.65,1.65].entries()){
     c.free.lots[base+j]=flatten(box({x,z:0},0,1,.88))
     c.cells[base+j]={id:'home',h:2}
    }
   }
   if(['estates','gardens','zones','arch'].includes(name)){
    const {townMesh}=await import('/src/mesh.js')
    const {draft,commitFree}=await import('/src/drawing.js')
    const {reserve}=await import('/src/zones.js')
    const {porchDraft}=await import('/src/freebuild.js')
    const grid=townMesh(c)
    c.pop=650;c.plans=['kiln','library'];c.stock=Array(5).fill(2000)
    const add=(id,points,opts={})=>{
     const d=draft(game,c,grid,points.map(([x,z])=>({x,z})),{id,...opts})
     if(d.error||d.bad.length)throw Error(id+' '+d.error+' '+d.bad.length)
     if(d.projectPlan){
      const z=d.projectPlan
      z.done=z.days
      const error=reserve(c,z)
      if(error)throw Error(error)
     }
     commitFree(c,d);grid.syncFree(c)
     return Object.keys(d.patch).map(Number)
    }
    if(name==='estates'){
     add('roman',[[-10,-1],[10,1]])
     for(const [k,id] of ['manor','castle','college','market'].entries()){
      const x=-6+4*k
      add(id,[[x,x*.1-.86]],{isolated:true})
     }
    }else if(name==='zones'){
     const circle=x=>Array.from({length:65},(_,k)=>[x+2.4*Math.cos(k*Math.PI/32),2.4*Math.sin(k*Math.PI/32)])
     add('garden',circle(-6),{kind:'formal'})
     add('monument',circle(0),{kind:'plaza'})
     add('wall',circle(6))
     add('monument',[[-6,-8],[-3,-5]],{kind:'cathedral'})
     add('monument',[[2,-8],[5,-5]],{kind:'greek'})
    }else if(name==='gardens'){
     c.code='GB';c.style='england'
     for(const z of [-2,2])add('roman',[[-6,z],[6,z]])
     for(const z of [-1,1])add('home',[[-4,z],[4,z]])
    }else{
     add('roman',[[-6,0],[6,0]])
     const row=add('home',[[-4,-1],[4,-1]])
     for(const [k,i] of row.entries())c.cells[i].h=[3,4,3,5][k%4]
     const path=new Map(row.slice(3,6).map(i=>[i,{}]))
     const arch=porchDraft(game,c,grid,'home',path)
     if(arch.levels.size!==1)throw Error('Multiple openings')
     c.cells=arch.next.cells
    }
   }
   sessionStorage.setItem('plop.firstStroke','1')
   sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v))
   sessionStorage.setItem('mapzero.view.1','{"camp":0}')
  },name)
  await page.goto(base+'/?essai&lang=fr')
  await page.waitForFunction(()=>window.mapzeroTest)
  await page.click('.weather summary')
  await page.locator('.hours button').nth(2).click()
  if(await page.locator('.hours').isVisible())await page.click('.weather summary')
  await view(0,0,.46)

  const state=()=>page.evaluate(async()=>{
   const {grid,camp,yards}=mapzeroTest
   const {streetGraph}=await import('/src/traffic.js')
   const cells=Object.values(camp.cells)
   return {roads:new Set(streetGraph(grid,camp.cells).component.values()).size,
    lots:Object.keys(camp.free?.lots??{}).length,graded:cells.filter(c=>c.graded).length,
    shops:cells.filter(c=>c.id==='butcher').length,paving:yards().paving?.length,lawns:yards().plots.length}
  })
  if(['estates','zones','gardens','arch'].includes(name)){
   await page.keyboard.press('Escape')
   if(name==='zones')await view(0,-3,.39,[.19,1,.57])
   if(name==='estates')await view(0,-1,.53,[.11,.74,1])
   if(name==='arch')await view(0,-1,.95,[.21,.49,1])
   if(name==='gardens'){
    await view(0,0,.78)
    await page.waitForFunction(()=>mapzeroTest.yards().courts.length)
    await shot('lane')
    const handle=page.locator('.court-choice').first()
    await handle.hover()
    await handle.click()
    await page.getByRole('button',{name:'Coller les jardins',exact:true}).click()
    await page.waitForFunction(()=>mapzeroTest.yards().courts[0].kind==='joined')
   }
   await page.mouse.move(10,10)
   await shot(name)
   console.log(name,await state())
   continue
  }
  if(name==='navigation'){
   for(const button of ['middle','left','right']){
    if(button==='left')await page.keyboard.down('Space')
    const start=await point([0,0])
    await page.mouse.move(...start)
    await page.mouse.down({button})
    await page.mouse.move(start[0]+100,start[1]+65,{steps:12})
    await page.mouse.up({button})
    if(button==='left')await page.keyboard.up('Space')
    await page.waitForTimeout(350)
    assert.equal((await state()).lots,0)
    assert.notDeepEqual(await point([1,0]),await view(0,0,.46).then(()=>point([1,0])))
   }
   const original=await point([1,0])
   await page.mouse.wheel(0,-100)
   await page.waitForTimeout(350)
   assert.notDeepEqual(await point([1,0]),original)
   await page.click('.tempo summary')
   const paces=page.locator('.tempo button[data-act^="pace:"]')
   assert.equal(await paces.count(),4)
   assert.equal(await paces.first().getAttribute('aria-pressed'),'true')
   await shot('clock')
   for(const k of [1,2,4,0]){
    if(!await paces.first().isVisible())await page.click('.tempo summary')
    await act('pace:'+k)
    assert.equal(await page.locator('[data-act="pace:'+k+'"]').getAttribute('aria-pressed'),'true')
   }
   console.log('Navigation',await paces.allTextContents())
   continue
  }
  if(name==='link'){
   await act('ways');await act('choose:pedestrian')
   await draw([-6,0],[0,0])
   await draw([1.4,-.3],[6,-.05])
   await act('shops');await act('choose:butcher')
   await draw([-4,-.8],[-.3,-.8])
   await act('ways');await act('choose:pedestrian')
   await view(0,0,.84,[.08,1,.45])
   assert.equal((await state()).roads,2)
   await shot('gap')
   await draw([-.24,.06],[1.65,-.34])
   console.log('Joined street',await state())
   assert.equal((await state()).roads,1)
   await page.keyboard.press('Escape')
   await shot('link')
   continue
  }
  if(name==='bend'){
   const arc=async(r,a,b)=>{
    const on=t=>point([r*Math.sin(t),r*Math.cos(t)-7])
    await page.mouse.move(...await on(a))
    await page.mouse.down()
    for(let j=1;j<=35;j++)await page.mouse.move(...await on(a+(b-a)*j/35))
    await page.mouse.up()
   }
   await act('ways');await act('choose:pedestrian')
   await arc(7,-1,1)
   await act('shops');await act('choose:butcher')
   await arc(6.18,-.53,.53)
   assert.ok((await state()).shops>=5)
   await act('forecourts')
   await page.keyboard.press('Escape')
   await view(0,-1,.78,[.04,1,-.62])
   await shot('bend-paving')
   await act('ways');await act('choose:pedestrian')
   const before=await state()
   await arc(5.73,-.82,.82)
   await page.waitForTimeout(500)
   console.log('Curved street',before,await state())
   assert.ok((await state()).lots>before.lots+6)
   await page.keyboard.press('Escape')
   await shot('bend')
   await act('shops');await act('forecourts')
   continue
  }
  if(name==='wall'){
   await act('choose:wall')
   await view(0,0,.86,[.18,1,.75])
   await page.mouse.move(...await point([-2.5,0]))
   await shot('post')
   await page.mouse.click(...await point([-2.5,0]))
   assert.equal((await state()).lots,0)
   await page.mouse.down()
   await page.mouse.move(...await point([1,0]),{steps:20})
   await shot('stretch')
   assert.equal((await state()).lots,0)
   await page.mouse.up()
   const built=await state()
   console.log('Wall',built)
   assert.ok(built.lots>=2)
   await draw([.84,.08],[1,2.3])
   const joined=await state()
   assert.ok(joined.lots>built.lots)
   await act('undo');assert.equal((await state()).lots,built.lots)
   await act('redo');assert.equal((await state()).lots,joined.lots)
   await page.keyboard.press('Escape')
   await view(0,.6,1.06,[.4,.72,1])
   await shot('wall')
   continue
  }
  if(name==='slit'){
   await view(0,0,1.38,[0,1,.2])
   const layout=()=>page.evaluate(()=>structuredClone(mapzeroTest.camp.free.lots))
   const before=await layout()
   await shot('gap')
   await page.mouse.click(...await point([0,0]))
   const after=await layout()
   assert.notDeepEqual(after,before)
   assert.equal((await state()).lots,4)
   assert.equal(await page.evaluate(()=>Object.values(mapzeroTest.camp.cells).filter(c=>c.h===2).length),4)
   await act('undo')
   assert.deepEqual(await layout(),before)
   await act('redo')
   assert.deepEqual(await layout(),after)
   await page.mouse.move(50,50)
   await shot('closed-gap')
   continue
  }
  if(name==='roof'){
   await act('ways');await act('choose:roman')
   await page.mouse.move(...await point([0,0]))
   await shot('road-cursor')
   await page.mouse.click(...await point([0,0]))
   assert.equal((await state()).lots,0,'a tap on empty land cannot start a street')
   await act('buildings')
   await draw([-5,0],[5,0])
   const base=await state()
   const raised=()=>page.evaluate(()=>Object.values(mapzeroTest.camp.cells).filter(c=>c.h>1).length)
   await page.evaluate(()=>{
    const timing=window.roofMoves=[]
    let start
    window.addEventListener('pointermove',()=>{start=performance.now()},true)
    window.addEventListener('pointermove',e=>{if(e.buttons===1)timing.push(performance.now()-start)})
   })
   await page.mouse.move(...await point([-4,0]))
   await page.mouse.down()
   await page.mouse.move(...await point([4,0]),{steps:80})
   await shot('roof-preview')
   assert.equal(await raised(),0)
   await page.mouse.up()
   const times=await page.evaluate(()=>window.roofMoves.sort((a,b)=>a-b))
   console.log('Roof pointer handlers (ms)',times.length,times[times.length>>1],times[Math.floor(.95*times.length)],times.at(-1))
   assert.ok(await raised()>=7)
   assert.equal((await state()).lots,base.lots)
   await shot('roof')
   await act('undo')
   assert.equal(await raised(),0)
   await page.mouse.move(...await point([0,0]))
   await page.mouse.down()
   await page.mouse.move(...await point([0,3.8]),{steps:32})
   await shot('wing-preview')
   await page.mouse.up()
   assert.ok((await state()).lots>=base.lots+3)
   assert.equal(await raised(),0)
   await page.keyboard.press('Escape')
   await view(0,1,.74,[.33,1,.6])
   await shot('wing')
   continue
  }
  if(name==='refit'){
   await draw([-4,0],[0,0])
   await page.waitForTimeout(500)
   const geometry=()=>page.evaluate(()=>mapzeroTest.camp.free.lots[mapzeroTest.grid.base+Object.values(mapzeroTest.camp.cells).filter(c=>c.id==='home').length-1])
   const before=await geometry()
   await act('ways');await act('choose:roman')
   await page.mouse.move(...await point([.9,-4]))
   await page.mouse.down()
   await page.mouse.move(...await point([1.6,4]),{steps:22})
   await shot('refit-preview')
   await page.mouse.up()
   const after=await geometry()
   assert.notDeepEqual(after,before)
   await act('undo');assert.deepEqual(await geometry(),before)
   await act('redo');assert.deepEqual(await geometry(),after)
   await page.keyboard.press('Escape')
   await view(-1,0,1.12,[.24,1,.61])
   await shot(name)
   console.log('Street after houses',after)
   continue
  }
  const shopRow=name==='shops'||name==='timber'
  await act('ways')
  await act('choose:'+(name==='fill'?'roman':'pedestrian'))
  if(name==='bridge'){
   await draw([-7,-5],[6,4])
   await shot('approach')
   const built=await state()
   console.log(name,built)
   assert.ok(built.lots>5)
   assert.equal(built.roads,1)
   await act('undo')
   assert.equal((await state()).lots,0)
   await act('redo')
   await draw([6,4],[8,1])
   assert.ok((await state()).lots>built.lots)
   assert.equal((await state()).roads,1)
  }else if(name==='fill'){
   await act('fillSlope')
   await draw([-6,-1],[1,.15])
   console.log(name,await state())
   assert.ok((await state()).graded>=6)
   await draw([1,.15],[6,.65])
   assert.equal((await state()).roads,1)
   assert.ok((await state()).graded>=10)
  }else{
   await draw([-7,0],[7,0])
   if(shopRow){
    await act('shops')
    await act('choose:butcher')
    await draw([-3,-.8],[-.5,-.8])
    await act('choose:cafe')
    await draw([.28,-.8],[3,-.8])
    await page.waitForTimeout(600)
    const built=await state()
    console.log(name,built)
    assert.ok(built.shops&&!built.paving&&!built.lawns)
    await act('forecourts')
    assert.ok((await state()).paving)
    assert.equal(await page.evaluate(()=>mapzeroTest.yards().material),name==='timber'?'wood':'stone')
    await act('forecourts')
    assert.equal((await state()).paving,0)
   }else{
    if(name==='block')await draw([3.25,-4],[1.9,3])
    await act('buildings')
    await draw([-4,-.85],[1.7,-.85])
    if(name==='block')await draw([-3,.9],[1.52,.9])
    console.log(name,await state())
   }
  }
  await page.keyboard.press('Escape')
  await page.mouse.move(10,10)
  if(shopRow){
   await view(0,-.7,1.18,[.14,.72,-1])
   await shot(name+'-back')
   await act('shops')
   await act('forecourts')
   await page.keyboard.press('Escape')
   await shot(name+'-paving')
   await act('ways');await act('choose:pedestrian')
   await view(0,-1,.62)
   const before=await state()
   await draw([-5,-1.26],[5,-1.26])
   await page.waitForTimeout(500)
   console.log('Rear street',await state())
   assert.ok((await state()).lots>=before.lots+8)
   assert.equal((await state()).paving,0)
   await page.keyboard.press('Escape')
   await view(0,-.9,.88,[.1,.87,-1])
   await shot(name+'-street')
   await act('undo')
   await page.waitForTimeout(450)
   assert.equal((await state()).paving,before.paving)
   await act('shops');await act('forecourts')
   await page.keyboard.press('Escape')
   if(name==='timber')continue
   await view(0,-.7,1.25,[.21,.49,1])
   await shot('storefront')
   await act('buildings')
   await view(0,-.7,.79)
   await page.mouse.click(...await point([-2.1,-.8]))
   assert.ok(await page.evaluate(()=>Object.values(mapzeroTest.camp.cells).some(c=>c.id==='butcher'&&c.homes===1)))
   await page.keyboard.press('Escape')
   await view(0,-.7,1.25,[.21,.49,1])
   await shot('upstairs')
   await act('undo')
   await view(0,-.7,1.08,[.14,.95,-1])
  }else if(name==='fill')await view(0,0,.63,[.35,.7,-1])
  else if(name==='bridge')await view(0,0,.44,[.19,1,.28])
  else await view(0,0,.8,[.17,1,.66])
  await shot(name)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
