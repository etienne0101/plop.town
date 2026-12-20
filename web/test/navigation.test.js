import test from 'node:test'
import assert from 'node:assert/strict'
import {channelPath,roundPath} from '../src/navigation.js'
const W=120
function river(centre,width,blocked=()=>false){
 const m=new Uint8Array(W*W)
 for(let y=0;y<W;y++)for(let x=0;x<W;x++)if(Math.abs(x-centre(y))<=width&&!blocked(x,y))m[x+y*W]=1
 return m
}
const bend=y=>60+30*Math.sin(y/19)
test('le chenal suit un fleuve sinueux par le milieu, sans toucher la terre',()=>{
 const m=river(bend,9)
 const path=channelPath(m,W,Math.round(bend(2))+2*W,Math.round(bend(117))+117*W)
 for(const [x,y] of path)assert.equal(m[x+y*W],1)
 const off=path.reduce((s,[x,y])=>s+Math.abs(x-bend(y)),0)/path.length
 assert.ok(off<4,'écart moyen au milieu '+off.toFixed(1))
 for(const [x,y] of roundPath(path))assert.equal(m[Math.round(x)+Math.round(y)*W],1,'lissé hors de l’eau en '+x+','+y)
})
test('une langue de terre étroite est franchie, une large ne l’est pas',()=>{
 const thin=river(bend,9,(x,y)=>y===60||y===61)
 const path=channelPath(thin,W,Math.round(bend(2))+2*W,Math.round(bend(117))+117*W,2)
 assert.ok(path.length>100)
 const wide=river(bend,9,(x,y)=>y>=55&&y<=65)
 assert.throws(()=>channelPath(wide,W,Math.round(bend(2))+2*W,Math.round(bend(117))+117*W,2))
})
test('le tracé arrondi ne fait plus d’angle vif',()=>{
 const pts=roundPath([[0,0],[10,0],[10,10],[20,10]])
 for(let i=1;i<pts.length-1;i++){
  const [a,b]=pts[i-1],[c,d]=pts[i],[e,f]=pts[i+1]
  const u=[c-a,d-b],v=[e-c,f-d],cos=(u[0]*v[0]+u[1]*v[1])/Math.hypot(...u)/Math.hypot(...v)
  assert.ok(cos>Math.cos(Math.PI/3),'angle en '+i)
 }
})
test('sur un fleuve sinueux, le tracé arrondi reste sur l’eau',async()=>{
 const {channelPath,roundPath}=await import('../src/navigation.js')
 const w=120,mask=new Uint8Array(w*w)
 // A meandering river two pixels wide.
 const centre=x=>Math.round(60+22*Math.sin(x/9))
 for(let x=0;x<w;x++)for(let d=-1;d<=1;d++)mask[x+(centre(x)+d)*w]=1
 for(let x=1;x<w;x++)for(let y=Math.min(centre(x-1),centre(x));y<=Math.max(centre(x-1),centre(x));y++)mask[x+y*w]=1
 const path=channelPath(mask,w,2+centre(2)*w,117+centre(117)*w)
 const wet=([x,y])=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(mask[Math.round(x)+a+(Math.round(y)+b)*w])return true;return false}
 const round=roundPath(path,7,wet)
 for(let k=1;k<round.length;k++){
  const [x,y]=round[k-1],[u,v]=round[k],n=Math.ceil(Math.hypot(u-x,v-y))
  for(let t=0;t<=n;t++)assert.ok(wet([x+(u-x)*t/n,y+(v-y)*t/n]),'segment '+k+' quitte le fleuve')
 }
 const loose=roundPath(path,7)
 let dry=0
 for(let k=1;k<loose.length;k++){
  const [x,y]=loose[k-1],[u,v]=loose[k],n=Math.ceil(Math.hypot(u-x,v-y))
  for(let t=0;t<=n;t++)if(!wet([x+(u-x)*t/n,y+(v-y)*t/n]))dry++
 }
 assert.ok(dry>0,'sans masque, le lissage coupait les méandres')
})

import {traceRiver} from '../src/channel.js'
test('River routes recover subpixel bends from reversed vector lines and keep exact endpoints',()=>{
 const centre=x=>60+10*Math.sin(x/5)
 const line=Array.from({length:W},(_,x)=>[x,centre(x)])
 const m=river(centre,3)
 // Transpose the river so that it runs from left to right.
 const mask=m.map((_,i)=>m[Math.floor(i/W)+i%W*W])
 const wet=([x,y])=>!!mask[Math.round(x)+Math.round(y)*W]
 const pts=channelPath(mask,W,60*W,119+Math.round(centre(119))*W)
 const traced=traceRiver(pts,[line.toReversed()],50,wet)
 assert.deepEqual(traced[0],pts[0])
 assert.deepEqual(traced.at(-1),pts.at(-1))
 assert.ok(traced.length<pts.length)
 for(let i=1;i<traced.length;i++){
  const [x,y]=traced[i-1],[u,v]=traced[i]
  assert.ok(u>=x)
  for(let j=x;j<u;j+=.25){
   const h=y+(v-y)*(j-x)/(u-x)
   assert.ok(wet([j,h]))
   if(j>3&&j<116)assert.ok(50*Math.abs(h-centre(j))<10)
  }
 }
})

import {channelRoute,RIVER,SEA,LAKE} from '../src/channel.js'

function crossing(breaks,kind=RIVER,meters=20){
 const w=420,mask=new Uint8Array(w*w)
 for(let y=205;y<=215;y++){
  mask.fill(kind,w*y,w*(y+1))
  for(const [x,length] of breaks)mask.fill(0,w*y+x,w*y+x+length)
 }
 return {w,mask,meters,start:w*210+5,end:w*210+405}
}

test('River and fjord breaks use a metric limit, with both banks preserved after smoothing',()=>{
 for(const type of [RIVER,SEA]){
  const input=crossing([[105,5],[170,10]],type)
  const path=channelRoute(input)
  for(const bank of [104,110,169,180])assert.ok(path.some(([x])=>x===bank))
  assert.throws(()=>channelRoute(crossing([[170,11]],type)),/chenal/)
  assert.throws(()=>channelRoute(crossing([[170,1]],type,201)),/chenal/)
 }
})

test('Three interruptions in five kilometres are blocked, while spaced clusters are allowed',()=>{
 for(const breaks of [[[20,6],[150,8],[268,5]],[[20,6],[271,6],[301,8],[351,6]]]){
  const input=crossing(breaks)
  assert.throws(()=>channelRoute(input),/chenal/)
  assert.throws(()=>channelRoute({...input,start:input.end,end:input.start}),/chenal/)
 }
 assert.ok(channelRoute(crossing([[20,6],[150,8],[310,5]])).length>=8)
})

test('Never leap from one lake to another or use a pond to relay a river crossing',()=>{
 assert.throws(()=>channelRoute(crossing([[110,1]],LAKE)),/chenal/)
 assert.ok(channelRoute(crossing([],LAKE)).length>=2)
 const input=crossing([[110,3],[125,3]])
 for(let y=205;y<=215;y++)input.mask.fill(LAKE,y*input.w+113,y*input.w+125)
 assert.throws(()=>channelRoute(input),/chenal/)
})

test('An open detour around a long peninsula beats even a one-cell land shortcut',()=>{
 const w=200,mask=new Uint8Array(w*w).fill(SEA)
 for(let y=0;y<180;y++)mask[y*w+100]=0
 const input={mask,w,start:10*w+92,end:10*w+108,meters:20}
 const route=channelRoute(input)
 assert.ok(route.some(([,y])=>Math.round(y)>=180))
 for(let i=1;i<route.length;i++){
  const [x,y]=route[i-1],[u,v]=route[i]
  if(x<=100&&u>=100&&u>x)assert.ok(y+(v-y)*(100-x)/(u-x)>=179.5)
 }
})

test('Diagonal dry cells count at their full physical length',()=>{
 const w=32,mask=new Uint8Array(w*w)
 for(let i=0;i<w;i++)if(i!==12)mask[i*w+i]=RIVER
 const input={mask,w,start:0,end:w*w-1,meters:150}
 assert.throws(()=>channelRoute(input),/chenal/)
 assert.ok(channelRoute({...input,meters:140}).length>=4)
})

import {gentleWater} from '../src/navigation.js'
import {CANAL} from '../src/channel.js'

test('New surveys require continuous water and reject narrow rivers but allow mapped canals',()=>{
 const w=90,mask=new Uint8Array(w*w),row=45*w
 const route=()=>channelRoute({mask,w,start:row+4,end:row+85,meters:4,strict:true})
 mask.fill(RIVER,row,row+w)
 assert.throws(route,/chenal/)
 mask.fill(CANAL,row,row+w)
 assert.ok(route().length>=2)
 mask[row+30]=0
 assert.throws(route,/chenal/)
 mask.fill(RIVER,row-w,row+2*w)
 assert.ok(route().length>=2)
})

test('Gradient limits work uphill and downhill, tolerate a flat high lake and distinguish locks',()=>{
 const profile=(rise,locked=false)=>Array.from({length:91},(_,i)=>({at:i*100,height:800+i*rise/10,canal:locked?i*100:0}))
 for(const direction of [1,-1]){
  assert.equal(gentleWater(profile(2*direction)),true)
  assert.equal(gentleWater(profile(5*direction)),false)
  assert.equal(gentleWater(profile(9*direction,true)),true)
  assert.equal(gentleWater(profile(18*direction,true)),false)
 }
 assert.equal(gentleWater(profile(0)),true)
 const cliff=profile(0)
 cliff[16].height+=14
 assert.equal(gentleWater(cliff),false)
 cliff[16].height=NaN
 assert.equal(gentleWater(cliff),false)
})
