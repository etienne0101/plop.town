// Test the cursor on a hillside, then add six homes on their projected plots.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE)
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1140,height:820}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const base='http://127.0.0.1:'+(process.env.PORT||5180)
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.goto(base+'/guide/')
 await page.evaluate(async()=>{
  const {ids,X,Y,shape}=await import('/src/land.js')
  const {initial}=await import('/src/game.js')
  const {newDesign,addVariant}=await import('/src/designs.js')
  const d=newDesign('Slate')
  Object.assign(d.parts.default,{roofType:'mansard',dormers:true})
  for(let i=1;i<5;i++)addVariant(d,0)
  const h=Float32Array.from(ids,i=>190+2.3*(Y(i)-.37*X(i)-3*Math.sin(.12*X(i))))
  const field={h,water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
  const game=initial(),c={code:'FR',field,center:[10,44],site:shape(field,game.rules),cells:{},stock:[1e6,1e6,1e6,1e6,1e6],pop:40,name:'Montagne',gridVersion:3,contourGrid:1,style:d.id,plans:[]}
  game.camps.push(c)
  game.designs=[d]
  sessionStorage.setItem('mapzero.solo.1',JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
  sessionStorage.setItem('mapzero.view.1','{"camp":0}')
 })
 await page.goto(base+'/?local&essai&lang=fr')
 await page.waitForFunction(()=>window.mapzeroTest)
 const spots=await page.evaluate(()=>{
  const {grid,look}=mapzeroTest,l=grid.lots[grid.hubs[0]]
  look(l.x-1.8,l.z,.8,[.5,.82,1])
  return [[0,0],[-2,0],[2,0],[0,2],[2,2],[-2,2]].map(([x,y])=>{const p=grid.lotAt(l.col+x,l.row+y);return [p.x,p.z]})
 })
 await page.waitForTimeout(1200)
 for(const p of spots){
  const xy=await page.evaluate(p=>mapzeroTest.screen(...p),p)
  await page.mouse.move(...xy)
  await page.waitForTimeout(135)
  if(p===spots[0]&&process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'-grid.png'})
  await page.mouse.click(...xy)
  await page.waitForTimeout(170)
 }
 await page.waitForTimeout(1150)
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'-hill.png'})
 const total=await page.evaluate(()=>Object.keys(JSON.parse(sessionStorage['mapzero.solo.1']).camps[0].cells).length)
 assert.equal(total,spots.length)
 console.log('Hillside grid and six homes passed.')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
