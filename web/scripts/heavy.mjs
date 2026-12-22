// Heavier benchmark: large towns, Retina DPR, uncapped frame rate,
// edit (redraw) cost, save cost and animated traffic.
// SYNC=1 keeps the display cadence and also measures rotation with people.
// Start Vite on :5180. SIZES=18x24,36x40 sets the towns (lots wide x rows).
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const dpr=+(process.env.DPR||2)
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal',...(process.env.SYNC?[]:['--disable-gpu-vsync','--disable-frame-rate-limit']),'--ignore-gpu-blocklist']})
const sizes=(process.env.SIZES||'6x8,12x16,18x24').split(',').map(s=>s.split('x').map(Number))
const out=[]
for(const [W,n] of sizes){
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:dpr})
 page.on('pageerror',e=>console.error('pageerror',e))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await page.route('**/bench.html*',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0"><div id="root" style="height:100vh"></div></body>'}))
 await page.goto('http://127.0.0.1:'+(process.env.PORT||5180)+'/bench.html')
 const result=await page.evaluate(async ([W,n,sync])=>{
  const [{village},{townFixture}]=await Promise.all([import('/src/village.js'),import('/scripts/townFixture.mjs')])
  const {game,c,lot,cells}=townFixture(W,n)
  const gl=WebGL2RenderingContext.prototype
  let calls=0,triangles=0
  for(const f of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
   const o=gl[f];gl[f]=function(...a){calls++;triangles+=(f.includes('Elements')?a[1]:a[2])*(f.includes('Instanced')?a.at(-1):1)/3;return o.apply(this,a)}
  }
  const raf=()=>new Promise(r=>requestAnimationFrame(r))
  let t0=performance.now()
  const view=window.view=village(root,c,()=>{},false,()=>({id:'home',price:({cost})=>cost.filter(Boolean).join('  ')}),{game,save(){}})
  const build=performance.now()-t0
  await raf();await raf()
  const canvas=root.querySelector('canvas')
  canvas.setPointerCapture=canvas.releasePointerCapture=()=>{}
  const ev=(type,x,y,button)=>canvas.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,pointerId:1,pointerType:'mouse',button,buttons:type==='pointerup'?0:button===2?2:1,bubbles:true}))
  async function measure(kind,frames=60){
   // kind: rotate (right drag), hover (pointer move without button)
   if(kind==='rotate')ev('pointerdown',700,450,2)
   for(let i=0;i<5;i++){ev('pointermove',700+i,450,2);await raf()}
   const times=[];let cpu=0
   let s=performance.now()
   for(let i=0;i<frames;i++){
    calls=triangles=0
    const a=performance.now()
    if(kind==='rotate')ev('pointermove',705+i*3,450,2)
    else canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:400+i*9,clientY:300+i*5,pointerId:1,pointerType:'mouse',buttons:0,bubbles:true}))
    cpu+=performance.now()-a
    await raf()
    const now=performance.now();times.push(now-s);s=now
   }
   if(kind==='rotate')ev('pointerup',900,450,2)
   times.sort((a,b)=>a-b)
   return {median:+times[frames>>1].toFixed(1),p95:+times[Math.floor(frames*.95)].toFixed(1),handler:+(cpu/frames).toFixed(2),calls,triangles:Math.round(triangles)}
  }
  // pause traffic for static measures
  root.querySelector('.run').click();await raf()
  const rotate=await measure('rotate')
  const hover=await measure('hover')
  // Cost to regenerate the scene after a single edit, excluding persistence.
  const edits=[]
  for(let i=0;i<5;i++){
   const free=lot(0,(Math.floor(n/2)+2+i)*3)??lot(i,-(Math.floor(n/2)+2)*3)
   c.cells[free.i]={id:'home',h:1}
   const a=performance.now();view.redraw('home');edits.push(performance.now()-a)
   await raf()
  }
  edits.sort((a,b)=>a-b)
  const streetEdit=[]
  for(let i=0;i<3;i++){
   const free=lot(W+1,(i-1)*3+1);if(free)c.cells[free.i]={id:'roman',h:1}
   const a=performance.now();view.redraw('roman');streetEdit.push(performance.now()-a)
   await raf()
  }
  const a=performance.now();const json=JSON.stringify(game,(k,v)=>ArrayBuffer.isView(v)?Array.from(v,x=>Math.round(x*10)/10):v);const save=performance.now()-a
  // traffic: resume and measure uncapped overlay cost
  root.querySelector('.run').click()
  await raf();await raf()
  const moving=sync?await measure('rotate',90):undefined
  const ctx=canvas.getContext('webgl2'),ext=ctx.getExtension('WEBGL_debug_renderer_info')
  const gpu=ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
  return {gpu,moving,cells,build:Math.round(build),rotate,hover,edit:Math.round(edits[2]),streetEdit:Math.round(streetEdit[1]),save:Math.round(save),saveKB:Math.round(json.length/1024)}
 },[W,n,!!process.env.SYNC])
 const session=await page.context().newCDPSession(page)
 await session.send('HeapProfiler.collectGarbage')
 const {usedSize,backingStorageSize}=await session.send('Runtime.getHeapUsage')
 Object.assign(result,{usedSize,backingStorageSize})
 await page.evaluate(()=>window.view.dispose())
 console.log(W+'x'+n,JSON.stringify(result))
 out.push(result)
 await page.close()
}
await browser.close()
