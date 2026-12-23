import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {plates} from '../../3d-models-registries/scripts/compile.mjs'
import {houseStyles} from '../src/houseStyles.js'
import {houseMesh} from '../src/houseMesh.js'
import {rowCorners} from '../src/rows.js'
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
