import {convert,townMesh} from './mesh.js'
import {activitySample} from './rhythm.js'
import {gatesFor,trafficPlan} from './traffic.js'

// Keep the same travel model away from the camera. There is no need to
// send the archive, styles or the thousands of vertices of a shipping lane.
const meshes=new WeakMap()
let serial=0
export function dayInput(game,recorded){
 const {day,rules,rates,catalog,roads,trails,transit,mail}=game
 const camps=game.camps.map(c=>{
  if(c===recorded)return {name:c.name}
  const {activityHistory,populationHistory,field,site,...town}=c
  let identity=meshes.get(c)
  if(!identity||identity.field!==field||identity.site!==site){
   identity={field,site,id:++serial}
   meshes.set(c,identity)
  }
  return {...town,meshId:identity.id}
 })
 const shipping=game.shipping?.map(({a,b,sea})=>({a,b,sea}))
 const input=structuredClone({day,rules,rates,catalog,roads,trails,transit,mail,shipping,camps})
 // Survey arrays are immutable. Share them between queued days, never
 // clone the archive, and snapshot editable corners and cells above.
 input.camps.forEach((town,i)=>{
  if(town.cells)Object.assign(town,{field:game.camps[i].field,site:game.camps[i].site})
 })
 return input
}
export function measureTown(game,c,cache={}){
 const key=c.gridVersion===3&&c.meshId&&JSON.stringify([c.meshId,c.meshSeed,c.meshAngle,c.gridBlend??(Object.keys(c.cells).length?.32:.69),c.contourGrid,c.hubs])
 if(!key||cache.key!==key){
  cache.grid=townMesh(c)
  cache.key=key
 }else{
  cache.grid.reshape(c.corners)
  if(c.free||cache.grid.space)cache.grid.syncFree(c)
 }
 const grid=cache.grid
 convert(c,grid)
 const gates=gatesFor(game,c,grid)
 return activitySample(trafficPlan(c,grid,game,gates),c,game.day)
}
// Walk batches by town so each mesh serves multiple dates. Use the
// same path during synchronous pagehide and after a worker error.
export function measureDays(days,cache={}){
 const rows=days.map(game=>game.camps.map(()=>null))
 const count=Math.max(...days.map(game=>game.camps.length))
 for(let i=0;i<count;i++)days.forEach((game,j)=>{
  const c=game.camps[i]
  if(c?.cells)rows[j][i]=measureTown(game,c,cache)
 })
 return rows
}
