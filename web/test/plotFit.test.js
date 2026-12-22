import {waterfront} from '../src/shoreBuilding.js'
import {roadbed,timberSpan} from '../src/earthworks.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {shape,ids,X} from '../src/land.js'
import {initial} from '../src/game.js'
import {townMesh,raster} from '../src/mesh.js'
import {draft,commitFree} from '../src/drawing.js'
import {borders} from '../src/plotFit.js'
import {plotBorder} from '../src/plotBorder.js'
import {reserve} from '../src/zones.js'
import {readSave} from '../src/saves.js'
import {edits} from '../src/history.js'
import {distance,mix,flatten,overlaps,validQuad} from '../src/stroke.js'
import {streetGraph} from '../src/traffic.js'
import {square,furniture} from '../src/squares.js'
import {crossings,textiles} from '../src/festoons.js'

const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
const game=initial()
const c={name:'Valmont',code:'FR',style:'loire',center:[2,47],site:shape(field,game.rules),field,gridVersion:3,pop:650,plans:['kiln','library'],stock:Array(5).fill(2000),cells:{}}
game.camps=[c]
const grid=townMesh(c)
function reset(){
 field.water.fill(0)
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

test('Paving spans skipped bays up to both kerbs, with a walkable link after a reload',()=>{
 reset()
 place(build('avenue',[pt(-8,-1.15),pt(8,-1.15)],{alt:true}))
 const opposite=place(build('boulevard',[pt(-8,1.18),pt(8,1.58)],{alt:true}))
 assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,2)
 const [a,b]=[-2.35,-.28].map(x=>place(build('roman',[pt(x,-.22)],{place:true}))[0])
 const check=(g,cells)=>{
  const seams=g.lots[a].paving
  assert.ok(seams.some(s=>s.i===b&&distance(s.strip[0],s.strip[1])>.85))
  assert.ok(seams.some(s=>opposite.includes(s.i)))
  assert.equal(new Set(streetGraph(g,cells).component.values()).size,1)
 }
 check(grid,c.cells)
 const copy=roundTrip()
 check(townMesh(copy),copy.cells)
 const occupied=build('home',[pt(-1.5,-.12)],{alt:true})
 place(occupied)
 assert.ok(!grid.lots[a].paving.some(s=>s.i===b))
})

function ocean(){
 reset()
 for(const i of ids)field.water[i]=Number(X(i)<0)
}
const quay=i=>waterfront(c,grid.lots[i].corners,c.cells[i].apron,grid.space)

test('Every exposed facade has a quay. A pontoon reaches dry land up to 50 metres offshore',()=>{
 ocean()
 const [i]=place(build('home',[pt(-4.5,0)],{alt:true}))
 const {sides,pier}=quay(i)
 assert.equal(sides.length,4)
 assert.equal(field.water[raster(pier.b.x,pier.b.z)],0)
 assert.ok(distance(pier.a,pier.b)>3)
 const far=build('home',[pt(-4.51,2)])
 assert.equal(far.offshore,true)
 assert.equal(commitFree(c,far),false)
 const saved=roundTrip(),g=townMesh(saved)
 assert.deepEqual(waterfront(saved,g.lots[i].corners,saved.cells[i].apron,g.space),{sides,pier})
})

test('Party walls share the quay perimeter and an obstructed pier finds another landing',()=>{
 ocean()
 const row=place(build('home',[pt(-2.8,-1.5),pt(-2.8,1.5)],{alt:true}))
 assert.deepEqual(row.map(i=>quay(i).sides.length),[3,2,3])
 assert.ok(row.every(i=>quay(i).pier))
 ocean()
 place(build('home',[pt(-1.5,0)],{alt:true}))
 const [outer]=place(build('home',[pt(-3.5,0)],{alt:true}))
 const {pier}=quay(outer)
 assert.ok(pier&&Math.abs(pier.b.z)>.5)
 assert.equal(field.water[raster(pier.b.x,pier.b.z)],0)
})

test('All six free street tools carry traffic over the sea, with continuous decks and wooden rails',()=>{
 for(const id of ['path','roman','pedestrian','avenue','cycleway','boulevard']){
  ocean()
  const d=build(id,[pt(2,1),pt(-6,1.5)])
  const history=edits(c)
  history.begin()
  const road=place(d)
  history.end()
  const spans=road.filter(i=>c.cells[i].trestle)
  assert.ok(spans.length>=5,id)
  assert.ok(spans.every(i=>c.cells[i].id===id&&c.cells[i].graded&&Number.isFinite(c.cells[i].point.deck)))
  assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,1)
  let previous
  for(const i of spans){
   const l=grid.lots[i],[a,b,c,d]=l.corners
   const deck=roadbed(l.corners,()=>0,grid.wet)
   if(previous)assert.equal(previous[1],deck[0])
   previous=deck
   const parts=[]
   timberSpan((u,v)=>mix(mix(a,d,v),mix(b,c,v),u),deck,grid,l,(...piece)=>parts.push(piece))
   for(const colour of [0xa47244,0xd29c61])assert.ok(parts.filter(piece=>piece[7]===colour).length>=2)
  }
  assert.deepEqual(roundTrip().cells,c.cells)
  assert.ok(history.move())
  assert.deepEqual(c.cells,{})
  assert.ok(history.move(true))
  assert.ok(c.cells[spans[0]].trestle)
 }
})

test('A stroke at sea can receive a pier before it reaches the beach',()=>{
 ocean()
 place(build('pedestrian',[pt(-1.6,-4),pt(-1.6,4)]))
 const [i]=place(build('home',[pt(-3.8,0)],{alt:true}))
 assert.ok(quay(i).pier.road.cell.trestle)
})
