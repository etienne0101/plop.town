import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shape,ids} from '../src/land.js'
import {townMesh} from '../src/mesh.js'
import {initial,defaults,quoteLine} from '../src/game.js'
import {composeStreet,improveTrail} from '../src/lines.js'

const field={water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length),h:new Float32Array(ids.length)}
const site=shape(field,defaults)
const camp=()=>({center:[2,47],field,site,cells:{},pop:4,stock:[100,100,100,0,0],gridVersion:3})
const grid=townMesh(camp()),hub=grid.lots[grid.hubs[0]]
const lot=(x,z=0)=>grid.lotAt(hub.col+x,hub.row+z)
import {urbanPlan,attendance,wornPaths,occupiedSeat,restyle} from '../src/urban.js'

test('attractivité locale, fête hebdomadaire et recalcul sans cumul',()=>{
 const c=camp()
 c.cells[hub.i]={id:'market',h:1}
 const score=urbanPlan(c,grid).areas.get(hub.i).visit
 c.cells[lot(1).i]={id:'avenue',h:1}
 const plan=urbanPlan(c,grid,6),p=plan.areas.get(hub.i)
 assert.equal(plan.event,'Grande foire')
 assert.equal(urbanPlan(c,grid,13).event,plan.event)
 assert.ok(p.visit>score)
 const flow=new Map([[hub.i,{foot:100,carts:14}]])
 attendance(plan,flow)
 const snapshot={...p}
 attendance(plan,flow)
 assert.deepEqual(snapshot,p)
 assert.equal(p.passages,114)
 assert.ok(p.shop<=100)
 const seats=Array.from({length:100},(_,seed)=>({score:70,demand:5,seed}))
 const count=h=>seats.filter(s=>occupiedSeat(s,h)).length
 assert.ok(count(13)>count(16))
 assert.equal(count(22),0)
})

test('les sentiers résistent aux recalculs, se pavent ou disparaissent',()=>{
 const c=camp(),path=[lot(-1).i,hub.i,lot(1).i]
 const trails=[{path,count:2}]
 const first=wornPaths(c,grid,trails,1)
 assert.equal(first.length,2)
 assert.deepEqual(wornPaths(c,grid,trails,1),first)
 assert.equal(improveTrail(c,grid,hub.i).count,3)
 assert.equal(wornPaths(c,grid,[],2)[0].count,3)
 assert.deepEqual(wornPaths(c,grid,[],5),[])
 assert.ok(improveTrail(c,grid,hub.i).error)
})

test('rond-point fermé, courbes opposées et voies parallèles facturées une fois',()=>{
 const c=camp()
 for(const mode of ['round','parallel','left','right']){
  const plan=composeStreet(grid,c.cells,hub,lot(5),'roman',mode)
  assert.ok(!plan.error,plan.error)
  assert.equal(plan.count,new Set(plan.path).size)
  if(mode==='round'){
   assert.equal(plan.path[0],plan.path.at(-1))
   assert.ok(!plan.patch[hub.i])
  }else if(mode==='parallel')assert.equal(plan.count,12)
  else assert.ok(plan.path.some(i=>Math.sign(grid.lots[i].row-hub.row)===(mode==='left'?-1:1)))
  for(const [i,c] of Object.entries(plan.patch))for(const j of c.oblique??[])assert.ok(plan.patch[j].oblique.includes(+i))
  const g=initial(),town=camp()
  town.stock.fill(5000)
  const before=town.stock[1]
  assert.ok(!quoteLine(g,town,'roman',plan,true).error)
  assert.equal(before-town.stock[1],plan.count*g.catalog.roman.cost[1])
 }
})

test('les plantations s’arrêtent au carrefour et les marches évitent l’eau',()=>{
 const c=camp()
 for(const l of [lot(-2),lot(-1),hub,lot(1),lot(0,1)])c.cells[l.i]={id:'cycleway',h:1}
 assert.equal(restyle(c.cells,grid,lot(-2).i,1).length,2)
 assert.equal(c.cells[hub.i].profile,undefined)
 const end={...lot(1),open:false,stair:false}
 assert.ok(composeStreet(grid,{},hub,end,'pedestrian','',false,true).error)
 end.stair=true
 const lots=grid.lots.slice()
 lots[end.i]=end
 assert.equal(composeStreet({...grid,lots},{},hub,end,'pedestrian','',false,true).count,2)
})

import {guidePlan} from '../src/advice.js'
import {bikeRoad} from '../src/streets.js'
import {traceLine} from '../src/lines.js'
import {trafficPlan} from '../src/traffic.js'

test('les conseils respectent les réserves et proposent des emplacements libres sans modifier le camp',()=>{
 const c=camp(),g=initial()
 c.cells[hub.i]={id:'home',h:1}
 const before=JSON.stringify(c.cells)
 const {ideas}=guidePlan(g,c,grid,urbanPlan(c,grid))
 assert.equal(ideas.length,3)
 assert.ok(ideas.some(p=>p.id==='saw'))
 const lots=ideas.flatMap(p=>p.lots)
 assert.equal(lots.length,new Set(lots).size)
 assert.ok(lots.every(i=>grid.lots[i].open&&!c.cells[i]))
 assert.equal(JSON.stringify(c.cells),before)
 c.stock.fill(0)
 assert.equal(guidePlan(g,c,grid,urbanPlan(c,grid)).ideas.length,0)
})

test('le bruit suggère le retrait ciblé d’un atelier redondant entre deux maisons',()=>{
 const c=camp()
 for(const x of [-1,1])c.cells[lot(x).i]={id:'home',h:1}
 for(const x of [0,5])c.cells[lot(x).i]={id:'saw',h:1}
 const advice=()=>guidePlan(initial(),c,grid,urbanPlan(c,grid)).ideas.find(p=>p.id==='remove')
 assert.deepEqual(advice().lots,[hub.i])
 delete c.cells[lot(5).i]
 assert.equal(advice(),undefined)
})

test('le boulevard cyclable dessert deux rangées et donne accès aux vélos',()=>{
 const g=initial(),c=camp()
 g.camps.push(c)
 const edge=hub.edges[0]
 const end=grid.lots.flatMap(l=>l.corners).find(v=>v.col===edge.p.col+4&&v.row===edge.p.row)
 const route=traceLine(grid,c.cells,edge.p,end,'boulevard')
 assert.equal(route.count,4)
 assert.equal(Object.keys(route.patch).length,8)
 c.cells=route.patch
 for(const cell of Object.values(c.cells)){
  assert.ok(!bikeRoad(cell))
  cell.profile=2
  assert.ok(bikeRoad(cell))
 }
 assert.ok(trafficPlan(c,grid,g).trips.some(t=>t.vehicle==='bike'))
})
