import test from 'node:test'
import assert from 'node:assert/strict'
import {ids,X,Y,shape} from '../src/land.js'
import {townMesh} from '../src/mesh.js'
import {initial} from '../src/game.js'
import {readSave} from '../src/saves.js'

for(const site of ['estuary','river','mountain'])test('Contour grid keeps near-right angles and stable lots on a '+site,()=>{
 const g=initial()
 const bank=i=>Y(i)-.37*X(i)-3*Math.sin(.12*X(i))
 const water=Uint8Array.from(ids,i=>site==='estuary'?bank(i)>17:site==='river'?Math.abs(bank(i)-14)<2:false)
 const h=Float32Array.from(ids,i=>water[i]?0:site==='mountain'?190+1.4*bank(i):1.7)
 const field={h,water,cover:new Uint8Array(ids.length)}
 const camp={field,center:[10,44],site:shape(field,g.rules),cells:{},pop:6,name:'Test',gridVersion:3,contourGrid:1}
 g.camps.push(camp)
 const grid=townMesh(camp)
 let maxTurn=0,maxSkew=0
 for(const lot of grid.lots){
  for(let j=0;j<4;j++){
   const a=lot.corners[j],b=lot.corners[(j+1)%4],d=lot.corners[(j+3)%4]
   const x=b.x-a.x,y=b.z-a.z,u=d.x-a.x,v=d.z-a.z
   const span=Math.hypot(x,y)
   assert.ok(x*v-y*u>0&&span>.78&&span<1.23)
   const skew=Math.abs(Math.asin((x*u+y*v)/span/Math.hypot(u,v)))
   maxSkew=Math.max(maxSkew,skew)
   if(!j)maxTurn=Math.max(maxTurn,Math.abs(Math.atan2(y,x)-camp.meshAngle))
  }
 }
 assert.ok(maxSkew<12*Math.PI/180)
 assert.ok(Math.abs(camp.meshAngle-Math.atan(.37))<.14)
 assert.ok(maxTurn>.02&&maxTurn<.25)
 const address=grid.hubs[0]
 camp.cells[address]={id:'home',h:2}
 const save=JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v,n=>Math.round(n*10)/10):v)
 const copy=readSave(save).camps[0]
 assert.deepEqual(copy.cells,camp.cells)
 const restored=townMesh(copy)
 assert.equal(restored.lots.length,grid.lots.length)
 for(let i=0;i<grid.lots.length;i+=31)assert.deepEqual(restored.at(i,.3,-.3),grid.at(i,.3,-.3))
})
