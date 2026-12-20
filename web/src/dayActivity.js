import {convert,townMesh} from './mesh.js'
import {activitySample} from './rhythm.js'
import {gatesFor,trafficPlan} from './traffic.js'

// Keep the same travel model away from the camera. There is no need to
// send the archive, styles or the thousands of vertices of a shipping lane.
export function dayInput(game,recorded){
 const {day,rules,rates,catalog,roads,trails,transit,mail}=game
 const camps=game.camps.map(c=>{
  if(c===recorded)return {name:c.name}
  const {activityHistory,populationHistory,...town}=c
  return town
 })
 const shipping=game.shipping?.map(({a,b,sea})=>({a,b,sea}))
 return structuredClone({day,rules,rates,catalog,roads,trails,transit,mail,shipping,camps})
}
export function measureDay(game){
 return game.camps.map(c=>{
  if(!c.cells)return null
  const grid=townMesh(c)
  convert(c,grid)
  const gates=gatesFor(game,c,grid)
  return activitySample(trafficPlan(c,grid,game,gates),c,game.day)
 })
}
