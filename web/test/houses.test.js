import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {plates} from '../../3d-models-registries/scripts/compile.mjs'
import {houseStyles} from '../src/houseStyles.js'
import {houseMesh} from '../src/houseMesh.js'
import {rowCorners,plateIndex,frontage} from '../src/rows.js'
import {openCorners} from '../src/diorama.js'
import {shape,ids,X,Y,N} from '../src/land.js'
import {townMesh} from '../src/mesh.js'
import {initial} from '../src/game.js'

test('The town builds from the current registry plates',()=>{
 assert.equal(readFileSync(new URL('../src/houseStyles.js',import.meta.url),'utf8'),plates(),'run node 3d-models-registries/scripts/build.mjs')
})
const arrays=m=>Object.values(m).filter(v=>Array.isArray(v)||ArrayBuffer.isView(v))
for(const part of [0,1,2,3])test('Every plate makes a sound mesh, near and far, part '+(part+1),()=>{
 for(const style of Object.values(houseStyles).filter((_,i)=>i%4===part))for(let k=0;k<style.variants.length;k++){
  const options={width:style.variants[k].bays*2.4+1,depth:10,storeys:style.variants[k].storeys,sides:[!!(k%2),false],rear:true},sizes=[]
  for(const level of [0,1]){
   const m=houseMesh(style,k,options,level),lists=arrays(m)
   assert.ok(lists.length,style.id)
   for(const list of lists)for(const v of list)if(!Number.isFinite(v))assert.fail(style.id+' '+k+' has a broken number')
   sizes.push(m.index.length/3)
   assert.ok(m.index.length>30&&m.index.length/3<26000,style.id+' '+k+' '+m.index.length/3)
  }
  assert.ok(sizes[1]<=sizes[0],style.id+' '+k+' is lighter from afar')
 }
})
test('Low Breton homes are mostly limewashed, tall ones mostly granite, and both live side by side',()=>{
 const plate=houseStyles.breton,grid={lots:Array.from({length:2000},(_,i)=>({neighbors:[i-1,i+1<2000?i+1:-1]}))}
 for(const h of [1,2,4]){
  const cells=Object.fromEntries(grid.lots.map((_,i)=>[i,{id:'home',h}])),picks=grid.lots.map((_,i)=>plateIndex(i,grid,cells,plate))
  const white=picks.filter(k=>plate.variants[k].kind==='lime').length/picks.length
  assert.ok(h<3?white>.6&&white<.95:white>.1&&white<.5,h+' levels: '+white)
  assert.equal(new Set(picks).size,5)
 }
 // Styles without a preference keep the houses they had in older saves.
 const cells=Object.fromEntries(grid.lots.map((_,i)=>[i,{id:'home',h:2}]))
 for(let i=0;i<200;i++)assert.equal(plateIndex(i,grid,cells,houseStyles.loire),plateIndex(i,grid,cells))
})
test('A longere shows a broad chimney on its gable and a lower wing',()=>{
 const plate=houseStyles.breton,reach=(m,x0,x1)=>{let z=0;for(let i=0;i<m.position.length;i+=4)if(m.position[i]>=x0*1000&&m.position[i]<=x1*1000)z=Math.max(z,m.position[i+2]);return z/1000}
 for(const level of [0,1,2]){
  const m=houseMesh(plate,0,{width:14,depth:6,storeys:1,villa:true},level)
  assert.equal(m.w,14)
  assert.ok(reach(m,0,1)>m.H+m.R+1,'the chimney stands clear of the ridge')
  assert.ok(reach(m,11.5,14)<m.H+m.R-.5,'the wing stays below the house')
 }
 const long=houseMesh(plate,0,{width:6.5,depth:8,storeys:1,sides:[true,false],party:false},1)
 assert.ok(reach(long,5.5,6.5)<long.H+long.R+.3,'two low homes share one roof')
})
test('Corner plots keep four walls or stay a garden',()=>{
 const square=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
 assert.deepEqual(rowCorners(square),square)
 const cut=rowCorners([[-.5,-.5],[.5,-.5],[.5,.2],[.2,.5],[-.5,.5]])
 assert.equal(cut.length,4);assert.ok(Math.abs(cut[2][0]-.35)<1e-9)
 assert.equal(rowCorners([[-.5,-.5],[.5,-.5],[-.5,-.4]]),null)
})
test('The ground covers the whole square, however the plots are turned',()=>{
 for(const angle of [0,.5,.79]){
  const h=Float32Array.from(ids,i=>300+2*(X(i)*Math.cos(angle)+Y(i)*Math.sin(angle))),game=initial()
  const field={h,water:new Uint8Array(N*N),cover:new Uint8Array(N*N),ground:new Uint8Array(N*N)}
  const c={name:'Turned',style:'loire',center:[2,47],site:shape(field,game.rules),field,stock:[1,1,1,1,1],pop:6,gridVersion:3,cells:{}}
  game.camps=[c]
  const grid=townMesh(c),lots=grid.lots.slice(0,grid.base??grid.lots.length),filled=new Set(openCorners(lots).map(String)),bins=new Map()
  for(const l of lots)for(let u=-1;u<2;u++)for(let v=-1;v<2;v++){
   const k=[Math.floor(l.x)+u,Math.floor(l.z)+v].join();(bins.get(k)??bins.set(k,[]).get(k)).push(l.corners)
  }
  const inside=(q,x,z)=>{
   const turns=q.map((a,i)=>{const b=q[(i+1)%4];return (b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x)})
   return turns.every(d=>d>-1e-7)||turns.every(d=>d<1e-7)
  }
  for(let k=0;k<20000;k++){
   const x=71.5*(2*(k*.754877666%1)-1),z=71.5*(2*(k*.569840291%1)-1),cell=[Math.floor(x),Math.floor(z)].join()
   if(!filled.has(cell)&&!(bins.get(cell)??[]).some(q=>inside(q,x,z)))assert.fail('hole at '+x.toFixed(1)+' '+z.toFixed(1)+' for a slope of '+angle)
  }
 }
})
test('A house keeps its windows at real size on a wide plot and gains bays instead',()=>{
 for(const plate of Object.values(houseStyles))for(const v of plate.variants)for(let w=.75;w<3;w+=.05){
  const {bays,size}=frontage(w,v),usual=frontage(.8,v)
  assert.ok(w*6.1/size<=1.12,`${plate.id} stretched ${(w*6.1/size).toFixed(2)} on a plot of ${w.toFixed(2)}`)
  assert.ok(bays>=1&&bays<=9)
  if(w>=.77)assert.ok(bays>=frontage(w-.05,v).bays,`${plate.id} loses a bay on ${w.toFixed(2)}`)
  // Bays keep about the spacing of the usual house, and never get fewer on a wider plot.
  const gap=(size-.9)/bays,normal=(usual.size-.9)/usual.bays
  if(bays<9)assert.ok(gap<=normal*1.5&&gap>=normal*.7,`${plate.id} bays ${gap.toFixed(2)} m apart on ${w.toFixed(2)}`)
 }
})
test('Homes and shops on a lengthened plot are drawn wider, not stretched',async()=>{
 const {architecture}=await import('../src/architecture.js')
 const {defaults}=await import('../src/game.js')
 const field={water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length),h:new Float32Array(ids.length)}
 const site=shape(field,defaults)
 const draw=(id,grow)=>{
  const c={center:[2,47],field,site,style:'loire',cells:{},pop:4,stock:[100,100,100,0,0],gridVersion:3}
  const grid=townMesh(c),lot=grid.lots[grid.hubs[0]],[p0,p1,p2]=lot.corners
  const u=[p1.x-p0.x,p1.z-p0.z].map(v=>v/Math.hypot(p1.x-p0.x,p1.z-p0.z)*grow)
  if(grow){c.corners={[p1.id]:u,[p2.id]:u};grid.reshape(c.corners)}
  c.cells={[lot.i]:{id,h:2}}
  const specs=[]
  architecture(c,new Float32Array(grid.lots.length),()=>{},()=>{},grid,()=>{},null,()=>0,new Map(),null,s=>specs.push(s))?.dispose()
  assert.equal(specs.length,1,id)
  const [s]=specs,q=s.quad,front=Math.max(Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1]),Math.hypot(q[2][0]-q[0][0],q[2][1]-q[0][1]))
  return {stretch:Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1])*6.1/s.options.width,bays:s.options.variant.bays,front}
 }
 for(const id of ['home','bakery','grocer']){
  const plain=draw(id,0),long=draw(id,.45)
  assert.ok(long.front>1.25,`${id} plot was not lengthened`)
  assert.ok(long.stretch<=1.12,`${id} stretched ${long.stretch.toFixed(2)}`)
  assert.ok(long.bays>plain.bays,`${id} kept ${long.bays} bays`)
 }
})
