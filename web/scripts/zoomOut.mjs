// What a slow zoom out, a move and a zoom back in cost in a large town, and
// whether every home in the picture is really drawn. Exits with an error when
// one is missing. Start Vite on :5180. SIZE=18x24 sets the town (lots x rows).
// SOFTWARE_WEBGL=1 and CHROMIUM=/path/to/chromium work without a GPU: compare
// calls and triangles there, frame times mean little.
// SHOT=name adds pictures. STEPS=overview,move keeps only these steps.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const [W,n]=(process.env.SIZE||'18x24').split('x').map(Number),software=process.env.SOFTWARE_WEBGL==='1'
const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:software?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:software?{width:480,height:300}:{width:1440,height:900},deviceScaleFactor:+(process.env.DPR||1)})
 page.on('pageerror',e=>{console.error('pageerror',e.message);process.exitCode=1})
 await page.route('**/bench.html*',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0"><div id="root" style="height:100vh"></div></body>'}))
 await page.goto('http://127.0.0.1:'+(process.env.PORT||5180)+'/bench.html?essai')
 await page.evaluate(async([W,n])=>{
  const gl=WebGL2RenderingContext.prototype,spent=window.spent={calls:0,triangles:0,js:0}
  for(const f of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
   const o=gl[f];gl[f]=function(...a){spent.calls++;spent.triangles+=(f.includes('Elements')?a[1]:a[2])*(f.includes('Instanced')?a.at(-1):1)/3;return o.apply(this,a)}
  }
  // Script time of every frame callback of the game.
  const raf=window.plainFrame=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=run=>raf(t=>{const a=performance.now();run(t);spent.js+=performance.now()-a})
  const [{village},{townFixture}]=await Promise.all([import('/src/village.js'),import('/scripts/townFixture.mjs')])
  const {game,c,grid}=townFixture(W,n)
  window.hub=grid.lots[grid.hubs[0]]
  window.view=village(root,c,()=>{},false,()=>({id:'home',price:()=>''}),{game,save(){}})
 },[W,n])
 await page.waitForTimeout(4000)
 await page.evaluate(()=>root.querySelector('.run')?.click())
 const run=(name,from,to,move=0,view)=>page.evaluate(async([name,from,to,move,view,steps])=>{
  const {scene,camera,look}=mapzeroTest,rows=[],next=()=>new Promise(r=>plainFrame(()=>setTimeout(r)))
  let missing=0
  for(let k=0;k<=steps;k++){
   const t=k/steps
   Object.assign(spent,{calls:0,triangles:0,js:0})
   look(hub.x+move*t,hub.z+move*t,from*(to/from)**t,view)
   await next()
   rows.push({...spent})
   // Instances past the drawn ones only throw shadows: none may be in view.
   let hidden=0
   for(const mesh of scene.getObjectByName('houses').children){
    if(!mesh.visible)continue
    const g=mesh.geometry
    mesh.onBeforeShadow();const all=g.instanceCount
    mesh.onBeforeRender();const {plotA,plotB,plotC}=g.attributes
    for(let i=g.instanceCount;i<all;i++){
     const v=camera.position.clone().set((plotA.getX(i)+plotB.getZ(i))/2,plotC.getX(i),(plotA.getY(i)+plotB.getW(i))/2).project(camera)
     if(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1)hidden++
    }
   }
   missing=Math.max(missing,hidden)
  }
  const of=k=>rows.map(r=>r[k]).sort((a,b)=>a-b),mid=k=>Math.round(of(k)[rows.length>>1]),top=k=>Math.round(of(k).at(-1))
  return {name,missing,calls:mid('calls'),callsMax:top('calls'),triangles:mid('triangles'),trianglesMax:top('triangles'),js:+of('js')[rows.length>>1].toFixed(1),jsMax:top('js')}
 },[name,from,to,move,view,software?8:24])
 for(const step of [['town',.9,.35],['district',.33,.25],['overview',.24,.05],['move',.2,.2,24],['return',.1,.9],
  ['low',1.6,1,0,[.2,.11,1]]].filter(([name])=>!process.env.STEPS||process.env.STEPS.split(',').includes(name))){
  const result=await run(...step)
  console.log(JSON.stringify(result))
  if(result.missing)process.exitCode=1
  if(process.env.SHOT)await page.screenshot({path:process.env.SHOT+'-'+step[0]+'.png'})
 }
}finally{await browser.close()}
