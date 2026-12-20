// Opt-in integration check. Uses the same MapTiler requests as the globe.
// Run with the local Vite server on port 5180 and PLAYWRIGHT_MODULE set.
import assert from 'node:assert/strict'
import {loadEnv} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const styleUrl=loadEnv('development',process.cwd()).VITE_MAPTILER_STYLE
assert.ok(styleUrl,'Set VITE_MAPTILER_STYLE in the local environment')
const browser=await chromium.launch()
try{
 const page=await browser.newPage()
 await page.route('**/water-test.html',r=>r.fulfill({contentType:'text/html',body:'<title>Waterways</title>'}))
 await page.goto('http://127.0.0.1:5180/water-test.html')
 const rows=await page.evaluate(async url=>{
  const {json}=await import('/src/tiles.js')
  const {waterSurvey,solveChannel,waterRoute}=await import('/src/navigation.js')
  const {RIVER}=await import('/src/channel.js')
  const style=await json(url),rows=[]
  async function check(name,input,expected){
   const {mask,w,meters}=input
   let path
   const t=performance.now()
   try{path=await solveChannel(input)}
   catch(error){if(!error.message.includes('Pas de chenal'))throw error}
   const ms=Math.round(performance.now()-t)
   let km=0,dry=0
   const gaps=[]
   for(let i=1;i<(path?.length??0);i++){
    const [x,y]=path[i-1],[u,v]=path[i],length=Math.hypot(u-x,v-y)
    const n=Math.ceil(length*8)
    km+=length*meters/1000
    for(let j=0;j<n;j++){
     const index=Math.round(x+(u-x)*j/n)+w*Math.round(y+(v-y)*j/n)
     if(!mask[index])dry+=length*meters/n
     else if(dry){gaps.push(Math.round(dry));dry=0}
    }
   }
   if(dry)gaps.push(Math.round(dry))
   const ok=expected<0?!path:!!path&&gaps.length===expected&&gaps.every(g=>g<=200)
   rows.push({name,ok,km:+km.toFixed(2),points:path?.length??0,gaps:gaps.join(', '),ms})
  }
  for(const [name,a,b,expected] of [
   ['Nærøyfjord',[6.845,60.885],[6.952,60.96],0],
   ['Geirangerfjord',[7.195,62.105],[7.065,62.096],0],
   ['Gudvangen to Flåm',[6.845,60.885],[7.126,60.872],0],
   ['Seine at Suresnes',[2.22425,48.843],[2.24564,48.88],0],
   ['Vilaine at Arzal',[-2.41372,47.4928],[-2.35643,47.51],0],
   ['Canal de l’Ourcq',[2.3854601,48.8939328],[2.4129581,48.8949415],0],
   ['Upper Rhône',[8.1647515,46.4169436],[8.1799006,46.4263215],-2],
   ['Cergy ponds',[2.048,49.032],[2.04273,49.02712],-1],
   ['Cergy pond to Oise',[2.048,49.032],[2.06208,49.028],-1]
  ]){
   if(expected===0||expected===-2){
    try{
     const route=await waterRoute(a,b,style)
     rows.push({name:name+' with relief',ok:expected===0&&route.km>0,km:route.km.toFixed(2),points:route.path.length})
    }catch(e){rows.push({name:name+' with relief',ok:expected===-2&&e.message.includes('Pente trop forte'),error:e.message.split('?')[0]})}
   }
   const {input}=await waterSurvey(a,b,style)
   const {mask,w,start,end,meters}=input
   if(!mask[start]||!mask[end])throw Error(name+' needs new endpoints on water')
   await check(name,input,expected===-2?0:expected)
   input.strict=false // Exercise legacy gap handling separately from new continuous routes.
   // Negative control. Removing water classes should reproduce the false link.
   if(name==='Cergy ponds')await check('Cergy without lake protection',{...input,mask:mask.map(v=>v?RIVER:0)},1)
   if(name!=='Nærøyfjord'&&name!=='Seine at Suresnes')continue
   // Cut full-width horizontal strips on a copy, leaving the original
   // vector centrelines intact to test the final smoothing as well.
   for(const [label,widths,first,stride,expected] of [
    ['two nearby',[110,190],410,170,2],
    ['three nearby',[110,130,120],370,110,-1],
    ['too wide',[240],500,0,-1],
    ['three spaced',[110,130,120],245,254,name==='Nærøyfjord'?3:-1]
   ]){
    const copy=mask.slice()
    widths.forEach((width,k)=>{
     const row=Math.round((first+stride*k)*w/1024)
     copy.fill(0,row*w,(row+Math.floor(width/meters))*w)
    })
    await check(name+' / '+label,{...input,mask:copy},expected)
   }
  }
  const cassis=[5.5351,43.2123]
  for(const [from,to] of [[cassis,[-3.8436816,48.69558024]],[[-3.849975,48.6835653],cassis]]){
   const {path,km,corridor}=await waterRoute(from,to,style)
   const toulouse=path.some(([x,y])=>Math.hypot(x-1.4183,y-43.61096)<.001)
   const ok=corridor==='deux-mers'&&km>1100&&km<1600&&toulouse&&path[0]===from&&path.at(-1)===to
   rows.push({name:from===cassis?'Cassis to Brittany':'Brittany to Cassis',ok,km:km.toFixed(2),points:path.length})
  }
  return rows
 },styleUrl)
 console.table(rows)
 assert.ok(rows.every(r=>r.ok),'Review unexpected routes and current map coverage')
}finally{await browser.close()}
