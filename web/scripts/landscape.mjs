// Detect jumps between the static terrain and the cached background.
// Readbacks are confined to this test, never used by the renderer.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']})
const base='http://127.0.0.1:'+(process.env.PORT||5180)
try{
 const page=await browser.newPage({viewport:{width:1250,height:780},deviceScaleFactor:1.5})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.goto(base+'/?essai&lang=fr')
 await page.waitForFunction(()=>window.mapzeroTest)
 await page.waitForTimeout(1200)
 const stats=await page.evaluate(async()=>{
  const {renderer,scene,draw}=mapzeroTest
  const canvas=document.createElement('canvas'),w=canvas.width=220,h=canvas.height=140
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const render=renderer.render
  let old,prev,switches=0,frames=0,maxPercent=0
  renderer.render=function(s,c){
   render.call(this,s,c)
   if(this.getRenderTarget()||!this.autoClear)return
   ctx.drawImage(this.domElement,0,0,w,h)
   const pixels=ctx.getImageData(0,0,w,h).data
   if(old){
    let n=0
    for(let k=1;k<pixels.length;k+=4)if(Math.abs(pixels[k]-old[k])>=12)n++
    maxPercent=Math.max(maxPercent,n*100/(w*h))
    if(prev!==(s===scene))switches++
    frames++
   }
   old=pixels
   prev=s===scene
  }
  for(let i=0;i<6;i++){
   draw()
   await new Promise(r=>setTimeout(r,450))
  }
  renderer.render=render
  return {frames,switches,maxPercent}
 })
 console.log('Brittany coast',stats)
 assert.ok(stats.frames>=6)
 assert.equal(stats.switches,0)
 assert.ok(stats.maxPercent<2)
 if(process.env.SHOTS){
  const shoot=name=>page.screenshot({path:process.env.SHOTS+'-'+name+'.png'})
  await page.keyboard.press('Escape')
  await shoot('coast')
  await page.evaluate(()=>{
   const {look,scene}=mapzeroTest
   const trees=[]
   scene.traverseVisible(m=>{
    const ids=m.geometry?.attributes.lotIndex?.array
    if(m.userData.detail!=='near'||!ids)return
    for(let i=0;i<ids.length;i++)if(ids[i]<-1&&Number.isInteger(ids[i])){
     const a=m.instanceMatrix.array
     if(a[i*16+5]>.4)trees.push([a[i*16+12],a[i*16+14]])
    }
   })
   const p=trees.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))[0]
   look(...p,2.6,[.5,.43,.73])
  })
  await page.waitForTimeout(1150)
  await shoot('branches')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
