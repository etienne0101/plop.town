import test from 'node:test'
import assert from 'node:assert/strict'
import {shape,ids} from '../src/land.js'
import {initial} from '../src/game.js'
import {townMesh} from '../src/mesh.js'
import {draft,commitFree} from '../src/drawing.js'
import {borders} from '../src/plotFit.js'
import {plotBorder} from '../src/plotBorder.js'
import {reserve} from '../src/zones.js'
import {readSave} from '../src/saves.js'
import {edits} from '../src/history.js'
import {distance,flatten,overlaps,validQuad} from '../src/stroke.js'
import {streetGraph} from '../src/traffic.js'
import {square,furniture} from '../src/squares.js'
import {crossings,textiles} from '../src/festoons.js'

const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
const game=initial()
const c={name:'Valmont',code:'FR',style:'loire',center:[2,47],site:shape(field,game.rules),field,gridVersion:3,pop:650,plans:['kiln','library'],stock:Array(5).fill(2000),cells:{}}
game.camps=[c]
const grid=townMesh(c)
function reset(){
 c.cells={};c.stock.fill(2000);c.zones={};delete c.free;grid.syncFree(c)
}
const pt=(x,z)=>({x,z})
const curve=Array.from({length:41},(_,k)=>pt(-7+.35*k,.04*(-7+.35*k)**2))
const build=(id,path,params={})=>draft(game,c,grid,path,{id,...params})
function place(d){
 assert.equal(d.error,'')
 if(d.projectPlan)assert.equal(reserve(c,d.projectPlan),'')
 assert.ok(commitFree(c,d))
 grid.syncFree(c,d.lots)
 const indices=Object.keys(d.patch).map(Number)
 assert.deepEqual(indices.map(i=>c.free.lots[i]),d.good.map(flatten))
 indices.forEach((i,k)=>assert.ok(grid.lots[i].corners.every((p,j)=>distance(p,d.good[k][j])<.0001)))
 return indices
}
const roundTrip=()=>readSave(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v)).camps[0]

test('All flexible surfaces keep a connected footprint between a curve and a facade',()=>{
 for(const tool of ['formal','wild','vineyard','vegetable','plaza','pasture','woodDeck','flowerDeck']){
  reset()
  place(build('pedestrian',curve))
  place(build('home',[pt(3.7,-5),pt(3.7,-.9)]))
  const id=['pasture','woodDeck','flowerDeck'].includes(tool)?tool:tool==='plaza'?'monument':'garden'
  const path=[pt(-3,-4),pt(3.65,-.2)]
  const d=build(id,path,{kind:tool})
  assert.ok(d.snap.edge,tool)
  assert.equal(d.good.length,d.area.width*d.area.depth)
  for(const q of d.good){
   assert.ok(validQuad(q,.2,.9999))
   assert.ok(!grid.space.near(q[0],o=>overlaps(q,o.q)))
  }
  const history=edits(c)
  history.begin()
  const lots=place(d)
  history.end()
  const edges=borders(grid,new Set(lots))
  assert.deepEqual(edges.filter(e=>e.gate).map(e=>e.kind).sort(),['house','street'])
  assert.ok(edges.filter(e=>e.kind==='street').length>=6)
  const vertices=[]
  for(const edge of edges)plotBorder(edge,x=>.05*x,{setHex(){}},(...p)=>vertices.push(...p))
  assert.ok(vertices.length>0&&vertices.every(Number.isFinite))
  if(tool==='formal'){
   const saved=roundTrip()
   assert.deepEqual(saved.free,c.free)
   assert.ok(history.move()&&!c.cells[lots[0]])
   assert.ok(history.move(true))
   assert.deepEqual(c.free,saved.free)
  }
 }
})

test('A wall follows either side of a curved kerb in both directions',()=>{
 reset()
 place(build('pedestrian',curve))
 for(const z of [-.1,.85])for(const sign of [1,-1]){
  const d=build('wall',[pt(-3*sign,z),pt(3*sign,z)])
  assert.equal(d.error,'')
  assert.ok(d.path.length>4&&d.snap.edge)
  assert.ok(d.good.every(q=>!grid.space.near(q[0],o=>overlaps(q,o.q))))
 }
})

test('A drag crossing the middle of a street cannot reserve half a garden',()=>{
 reset()
 place(build('avenue',[pt(-6,0),pt(6,0)]))
 const d=build('garden',[pt(-3,-4),pt(3,4)],{kind:'formal'})
 assert.ok(d.error)
 assert.equal(commitFree(c,d),false)
 assert.deepEqual(c.zones,{})
})

test('Square mode uses pedestrian pricing and keeps the street intact, even after reload',()=>{
 reset()
 assert.ok(build('roman',[pt(1,1)],{place:true}).error)
 const street=place(build('avenue',[pt(-7,0),pt(7,0)]))
 const before=structuredClone(c.cells)
 for(const [j,id] of ['path','pedestrian','roman','avenue','cycleway'].entries()){
  const p=pt(-5+j*2,.94)
  const d=build(id,[p],{place:true})
  assert.deepEqual(d.quote.cost,game.catalog.pedestrian.cost)
  const [i]=place(d)
  assert.ok(square(grid,c.cells,i))
  const seats=furniture(grid,c.cells,i)
  for(const type of ['bench','table','lamp'])assert.ok(seats.some(s=>s.type===type))
  assert.equal(c.cells[i].id,'pedestrian')
  assert.ok(build(id,[p],{place:true}).error)
 }
 for(const i of street)assert.deepEqual(c.cells[i],before[i])
 const restored=roundTrip()
 assert.equal(Object.values(restored.cells).filter(v=>v.plaza).length,5)
 assert.equal(new Set(streetGraph(townMesh(restored),restored.cells).component.values()).size,1)
})

test('Free streets and boulevards connect opposite facades, diners use the neighbouring venue',()=>{
 for(const id of ['pedestrian','boulevard']){
  reset()
  const w=id==='boulevard'?.74:.29
  place(build(id,[pt(-6,0),pt(6,0)]))
  const shops=['cafe','bar','restaurant']
  for(const [k,venue] of shops.entries())place(build(venue,[pt(-4+k*3,w+1.55),pt(-1.5+k*3,w+1.55)],{alt:true}))
  assert.equal(crossings(grid,c.cells).length,0)
  place(build('home',[pt(-5,-w-.6),pt(5,-w-.6)]))
  for(const [k,venue] of shops.entries()){
   const [i]=place(build('roman',[pt(-3.2+3*k,w+.5)],{place:true}))
   assert.equal(furniture(grid,c.cells,i).filter(s=>s.venue===venue&&s.dining).length,3)
  }
  const spans=crossings(grid,c.cells)
  assert.ok(spans.length>=2)
  for(const {hooks} of spans)assert.ok(distance(...hooks)>2*w)
  const types=new Set()
  textiles(grid,c.cells,grid.lots.map(()=>0),[],(a,b,c,color,mode)=>types.add(mode))
  assert.ok(types.has(1)&&types.has(2))
 }
})

test('Both drag directions work across rotated bends, straight streets and wide roads',()=>{
 for(const [road,half] of [['pedestrian',.29],['avenue',.46],['boulevard',.74]]){
  for(const angle of [0,.37,1.1])for(const bend of [-.055,0,.055]){
   reset()
   const rotate=(x,z)=>pt(x*Math.cos(angle)-z*Math.sin(angle),z*Math.cos(angle)+x*Math.sin(angle))
   place(build(road,curve.map(({x})=>rotate(x,bend*x*x))))
   for(const sign of [-1,1])for(const offset of [-.08,.18,.38]){
    const a=rotate(-3,-4.5*sign),b=rotate(3,-(half+offset)*sign)
    for(const path of [[a,b],[b,a]]){
     const d=build('garden',path,{kind:'formal'})
     assert.equal(d.error,'')
     assert.equal(d.good.length,d.area.width*d.area.depth)
     for(const q of d.good)assert.ok(!grid.space.near(q[0],o=>overlaps(q,o.q)))
    }
   }
  }
 }
})
