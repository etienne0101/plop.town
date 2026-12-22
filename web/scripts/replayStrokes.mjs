// Replay an opt-in trial recording in the same order on three sites.
// The fixture includes no map, weather, player identity or network calls.
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {initial} from '../src/game.js'
import {townMesh} from '../src/mesh.js'
import {shape,ids,X} from '../src/land.js'
import {draft,commitFree} from '../src/drawing.js'
import {validFree} from '../src/footprints.js'

const files=process.argv.slice(2)
assert.ok(files.length,'Pass the JSON files from mapzeroTest.takeStrokes()')
for(const path of files){
 const {device,traces}=JSON.parse(await readFile(path,'utf8'))
 assert.ok(['mouse','trackpad','touch','automated'].includes(device))
 assert.ok(traces.length>0&&traces.length<=120)
 for(const {points,id} of traces){
  assert.ok(['home','cafe','bakery','roman','pedestrian','path','boulevard','avenue','cycleway'].includes(id))
  assert.ok(points.length>1&&points.length<=512)
  for(const point of points)assert.ok(point.length===2&&point.every(n=>Number.isFinite(n)&&Math.abs(n)<=145))
 }
 const right=Math.max(...traces.map(t=>Math.max(...t.points.map(p=>p[0]))))
 for(const site of ['flat','hill','bank']){
  const game=initial(),field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
  for(const i of ids){
   if(site==='bank'&&X(i)>right+.4)field.water[i]=1
   if(site==='hill')field.h[i]=X(i)*1.125
  }
  const c={style:'loire',code:'FR',center:[1,48],field,site:shape(field,game.rules),pop:600,plans:['library','kiln'],stock:Array(5).fill(1e6),cells:{},gridVersion:3}
  game.camps=[c]
  const grid=townMesh(c),blocked=[]
  let partial=0
  for(const [index,{id,isolated,points}] of traces.entries()){
   const raw=points.map(([x,z])=>({x,z,i:grid.nearest(x,z,l=>!l.free)}))
   const d=draft(game,c,grid,raw,{id,isolated},x=>site==='hill'?x*.09:0)
   if(d.error){blocked.push({index,id,error:d.error});continue}
   if(d.bad.length)partial++
   if(d.work){Object.assign(c.cells,d.work.patch);if(d.work.lots)Object.assign((c.free??={v:1,lots:{}}).lots,d.work.lots)}
   else assert.ok(commitFree(c,d))
   grid.syncFree(c)
   assert.ok(validFree(c,grid.base))
  }
  console.log({device,site,count:traces.length,partial,refused:blocked.length,percent:100*blocked.length/traces.length,blocked})
 }
}
