import test from 'node:test'
import assert from 'node:assert/strict'
import {townFixture} from '../scripts/townFixture.mjs'
import {draft,commitFree} from '../src/drawing.js'

test('The nearest lot matches a full scan after drawing, moving a corner and erasing',()=>{
 const {game,c,grid}=townFixture(2,1)
 const scan=(x,z,accept=()=>true)=>{
  let min=Infinity,id=-1
  for(const l of grid.lots)if(!l.empty){const d=(x-l.x)**2+(z-l.z)**2;if(d<min&&accept(l)){min=d;id=l.i}}
  return id
 }
 const check=()=>{
  for(let k=0;k<160;k++){
   const x=Math.sin(k*12.9)*78,z=Math.cos(k*7.7)*78
   assert.equal(grid.nearest(x,z),scan(x,z))
   if(k%8===0){const far=l=>l.free||l.i%997===0;assert.equal(grid.nearest(x,z,far),scan(x,z,far))}
  }
  for(const l of grid.lots.slice(grid.base))if(!l.empty)for(const p of [l,...l.corners])assert.equal(grid.nearest(p.x,p.z),scan(p.x,p.z))
  assert.equal(grid.nearest(0,0,()=>false),-1)
 }
 check()
 const hub=grid.lots[grid.hubs[0]],row=dz=>[[-3,dz],[0,dz],[3,dz]].map(([x,z])=>({x:hub.x+x+14,z:hub.z+z,i:grid.nearest(hub.x+x+14,hub.z+z)}))
 for(const dz of [0,4]){
  const d=draft(game,c,grid,row(dz),{id:'home'})
  assert.ok(d.good.length>2)
  commitFree(c,d);grid.syncFree(c,d.lots);check()
 }
 const p=hub.corners[0]
 grid.reshape({[p.id]:[.3,-.25]});check()
 for(const key of Object.keys(c.free.lots).slice(0,3)){delete c.cells[key];delete c.free.lots[key]}
 grid.syncFree(c,null);check()
})
