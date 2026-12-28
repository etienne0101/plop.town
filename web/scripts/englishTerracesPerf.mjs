// A reproducible CPU and buffer comparison for instanced architecture buckets.
// Use separately for each style in a fresh Node process (there is no GPU).
// node scripts/englishTerracesPerf.mjs england
// node scripts/englishTerracesPerf.mjs mixed
import assert from 'node:assert/strict'
import * as T from 'three'
import {performance} from 'node:perf_hooks'
import {townFixture} from './townFixture.mjs'
import {architecture} from '../src/architecture.js'
import {houses,modelFor,FLOATS} from '../src/houses.js'
const style=process.argv[2]??'mixed',families=['englandStock','englandGeorgian','englandVictorian','englandPolychrome','englandStucco']
assert.ok(style==='england'||style==='mixed'||families.includes(style))
const {c,grid,cells}=townFixture(18,24)
c.style=style==='mixed'?'englandVictorian':style;c.code='GB-HCK';c.center=[-.05,51.54]
if(style==='mixed'){let n=0;for(const cell of Object.values(c.cells))if(cell.id==='home')cell.style=families[n++%families.length]}
const scene=new T.Scene(),renderer=houses(scene,{dark:{value:0},frost:{value:0}})
const specs=[],start=performance.now()
architecture(c,new Float32Array(grid.lots.length),()=>{},()=>{},grid,()=>{},null,()=>0,new Map(),null,h=>{
 const m=modelFor(h,2),data=new Float32Array(FLOATS)
 h.quad.forEach((p,k)=>data.set(p,2*k))
 data.set([h.level,(h.top-h.level)/m.H,m.w,m.D,h.seed,m.H,h.tone,h.low],8)
 specs.push({...h,data})
})?.dispose()
const placementMs=Math.round(performance.now()-start),hub=grid.lots[grid.hubs[0]]
renderer.set(specs)
function measure(name,x,z,reach,level,walk=false){
 const before=performance.now()
 renderer.look({x,z,right:reach,top:reach,bottom:-reach,level,walk})
 const ms=Math.round((performance.now()-before)*10)/10
 const buckets=scene.getObjectByName('houses').children.filter(m=>m.visible),buffers=new Set()
 for(const m of buckets){
  if(m.geometry.index)buffers.add(m.geometry.index.array.buffer)
  for(const a of Object.values(m.geometry.attributes)){
   const array=a.array??a.data?.array
   if(array)buffers.add(array.buffer)
  }
 }
 return {name,ms,buckets:buckets.length,MB:Math.round([...buffers].reduce((n,b)=>n+b.byteLength,0)/1e4)/100}
}
try{
 const {x,z}=hub
 const checks=[measure('far',x,z,18,2),measure('mid',x,z,18,1),measure('mid-move',x+3,z+2,18,1),
  measure('near',x+3,z+2,11,0),measure('near-move',x-3,z-2,11,0),measure('return',x,z,18,2)]
 console.log(JSON.stringify({style,cells,houses:specs.length,placementMs,checks}))
}finally{renderer.dispose()}
