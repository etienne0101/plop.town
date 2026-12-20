import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shape,ids} from '../src/land.js'
import {townMesh,guidedCorner} from '../src/mesh.js'
import {initial,defaults,quoteLine,build} from '../src/game.js'
import {traceStreet} from '../src/lines.js'
import {streetGraph,trafficPlan,position} from '../src/traffic.js'
import {edits} from '../src/history.js'

const field={water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length),h:new Float32Array(ids.length)}
const site=shape(field,defaults)
const camp=()=>({center:[2,47],field,site,cells:{},pop:4,stock:[100,100,100,0,0],gridVersion:3})
const grid=townMesh(camp()),hub=grid.lots[grid.hubs[0]]
const lot=(x,z=0)=>grid.lotAt(hub.col+x,hub.row+z)

test('diagonales explicites, continuité, coût et suppression',()=>{
 const c=camp(),g=initial()
 const a=lot(-2,-2),b=lot(2,2)
 assert.equal(traceStreet(grid,{},a,b,'roman').count,9)
 assert.equal(traceStreet(grid,{},a,b,'roman',true).count,5)
 const plan=traceStreet(grid,c.cells,a,b,'cycleway')
 assert.equal(plan.count,5)
 assert.equal(quoteLine(g,c,'cycleway',plan,true).error,'')
 assert.deepEqual(c.stock.slice(0,2),[95,90])
 assert.deepEqual(streetGraph(grid,c.cells).route(a.i,b.i),plan.path)
 assert.equal(build(g,c,hub.i,'remove',false,grid),'')
 assert.deepEqual(streetGraph(grid,c.cells).route(a.i,b.i),[])
 assert.ok(!c.cells[lot(1,1).i].oblique.includes(hub.i))
 const blocked=traceStreet(grid,{[lot(1,0).i]:{id:'home',h:1}},hub,lot(1,1),'cycleway')
 assert.equal(blocked.count,3)
})

test('trajets plus rapides sur piste, tricycles et remorques',()=>{
 const c=camp(),g=initial()
 g.camps.push(c)
 c.cells[lot(-4,-1).i]={id:'home',h:1}
 c.cells[lot(3,-1).i]={id:'saw',h:1}
 function commute(id){
  for(let x=-4;x<=3;x++)c.cells[lot(x).i]={id,h:1}
  return trafficPlan(c,grid,g).trips
 }
 const before=commute('roman'),after=commute('cycleway')
 assert.ok(after[0].duration<before[0].duration*.6)
 for(const kind of ['bike','trike','trailer'])assert.ok(after.some(t=>t.vehicle===kind))
 for(const t of after)assert.ok(Object.values(position(t,t.start+t.duration/2)).every(Number.isFinite))
})

test('un coin partagé reste borné, sauvegardé et annulable',()=>{
 const c=camp(),g=townMesh(c),p=g.lots[hub.i].corners[0],start=p.x
 const log=edits(c)
 log.begin()
 const offset=guidedCorner(g,p,p.x+5,p.z)
 assert.ok(offset[0]>0&&offset[0]<=.41)
 c.corners={[p.id]:offset}
 assert.equal(g.reshape(c.corners).size,4)
 log.end()
 assert.equal(townMesh(c).lots[hub.i].corners[0].x,p.x)
 assert.ok(log.move())
 g.reshape(c.corners)
 assert.equal(p.x,start)
 assert.ok(log.move(true))
 assert.equal(g.reshape(c.corners).size,4)
})

test('une piste isolée accueille des promenades sans créer de livraison',()=>{
 const c=camp(),g=initial()
 g.camps.push(c)
 const plan=traceStreet(grid,c.cells,lot(-2,2),lot(2,-2),'cycleway')
 quoteLine(g,c,'cycleway',plan,true)
 const trips=trafficPlan(c,grid,g).trips
 assert.ok(trips.some(t=>t.leisure))
 assert.ok(trips.every(t=>!t.cargo&&t.path.every(i=>c.cells[i]?.id==='cycleway')))
})

test('la porte privilégie la rue libre puis la piste si la rue est bâtie',()=>{
 const cells={[hub.i]:{id:'home'},[lot(1).i]:{id:'cycleway'},[lot(-1).i]:{id:'roman'}}
 const access=()=>[...streetGraph(grid,cells).entrances([hub.i]).values()]
 assert.deepEqual(access(),[{i:hub.i,j:lot(-1).i}])
 cells[lot(-1).i]={id:'home'}
 assert.deepEqual(access(),[{i:hub.i,j:lot(1).i}])
})

test('un vélo accélère en quittant la voie pavée pour la piste',()=>{
 const c=camp(),g=initial()
 g.camps.push(c)
 c.cells[lot(-4,-1).i]={id:'home',h:1}
 c.cells[lot(3,-1).i]={id:'saw',h:1}
 for(let x=-4;x<=3;x++)c.cells[lot(x).i]={id:x<0?'roman':'cycleway',h:1}
 const trip=trafficPlan(c,grid,g).trips.find(t=>t.path[0]===lot(-4).i&&t.path.at(-1)===lot(3).i&&t.vehicle==='bike')
 assert.ok(trip)
 const speed=k=>(trip.lengths[k]-trip.lengths[k-1])/(trip.times[k]-trip.times[k-1])
 assert.ok(speed(6)>speed(2)*1.4)
})

test('les marcheurs empruntent les trottoirs et les charrettes restent hors piste',()=>{
 const c=camp(),g=initial()
 g.camps.push(c)
 for(let x=-4;x<=3;x++)c.cells[lot(x).i]={id:'cycleway',h:1}
 c.cells[lot(-4,-1).i]={id:'home',h:1}
 c.cells[lot(3,-1).i]={id:'saw',h:1}
 const trips=trafficPlan(c,grid,g).trips
 assert.ok(trips.every(t=>!['cart','barrow'].includes(t.vehicle)))
 const walk=trips.find(t=>t.sidewalk&&t.path.length===8)
 assert.ok(walk)
 const m=walk.points[4],l=grid.lots[walk.path[3]]
 const d=Math.hypot(m.x-l.x,m.z-l.z)
 assert.ok(d>.27&&d<.48)
})

import {overpass} from '../src/overpass.js'
test('pont cyclable indépendant, pente bornée, circulation et démontage',()=>{
 const c=camp(),g=initial()
 g.camps.push(c)
 for(let z=-3;z<=3;z++)c.cells[lot(0,z).i]={id:'roman',h:1}
 c.stock[0]=200
 const plan=n=>overpass(c,grid,lot(-n),lot(n),'cycleway',500,()=>0,g.rules)
 assert.equal(g.rules.bridgeGrade,25)
 g.rules.bridgeGrade=20
 assert.match(plan(2).error,/20 %/)
 assert.ok(plan(4).deck)
 const p=plan(8)
 assert.equal(p.kind,'wood',p.error)
 for(const [i,a] of p.deck.points.entries()){
  const b=p.deck.points[i+1]
  if(b)assert.ok(Math.abs(b.deck-a.deck)<=.20001*Math.hypot(a.x-b.x,a.z-b.z))
  if(a.under)assert.ok(a.deck>=.43)
 }
 assert.equal(quoteLine(g,c,'cycleway',p,true).error,'')
 const graph=streetGraph(grid,c.cells)
 assert.equal(graph.route(lot(-8).i,lot(0).i).length,0)
 assert.ok(graph.route(lot(0,-3).i,lot(0,3).i).length)
 c.cells[lot(-9).i]={id:'home',h:1}
 c.cells[lot(9).i]={id:'saw',h:1}
 const trip=trafficPlan(c,grid,g).trips.find(t=>t.elevated)
 assert.ok(position(trip,trip.start+trip.duration*.5).deck>.3)
 assert.equal(build(g,c,lot(0).i,'remove',false,grid),'')
 assert.deepEqual(c.cells[lot(0).i],{id:'roman',h:1})
 assert.equal(c.cells[lot(-8).i],undefined)
})
test('passage diagonal court en pierre',()=>{
 const p=overpass(camp(),grid,lot(-1,-1),lot(1,1),'path',500,()=>0)
 assert.equal(p.kind,'stone',p.error)
})

test('les rampes longues rejoignent la piste sans utiliser toute la pente permise',()=>{
 const c=camp()
 for(let z=-3;z<=3;z++)c.cells[lot(0,z).i]={id:'roman',h:1}
 for(const x of [-9,-8,8,9])c.cells[lot(x).i]={id:'cycleway',h:1}
 const {deck}=overpass(c,grid,lot(-8),lot(8),'cycleway',500,()=>0)
 const slopes=deck.points.slice(1).map((p,i)=>{
  const q=deck.points[i]
  return (p.deck-q.deck)/Math.hypot(p.x-q.x,p.z-q.z)
 })
 assert.ok(slopes.every(s=>Math.abs(s)<.12))
 assert.ok(Math.abs(slopes[0])<.04&&Math.abs(slopes.at(-1))<.04)
 assert.ok(slopes.slice(1).every((s,i)=>Math.abs(s-slopes[i])<.04))
})

import {readSave} from '../src/saves.js'
import {automaticCrossing,drawOverpass} from '../src/overpass.js'

test('a through crossing gets separate routes, while a short junction stays connected',()=>{
 const g=initial(),c=camp()
 for(let z=-4;z<=4;z++)c.cells[lot(0,z).i]={id:'avenue',h:1}
 const cross=(a,b,id='path',sample=()=>0)=>automaticCrossing(c,grid,lot(a),lot(b),id,sample,g.rules,traceStreet(grid,c.cells,lot(a),lot(b),id,true))
 assert.ok(!cross(-1,3).deck)
 assert.ok(!cross(-4,0).deck)
 const ridge=(x,z)=>.8*Math.exp(-((x-lot(0).x)**2+(z-lot(0).z)**2)/5)
 const tunnel=cross(-4,4,'path',ridge)
 assert.ok(tunnel.deck?.tunnel)
 const game=initial()
 game.camps.push({...c,name:'Hills',cells:{...c.cells,...tunnel.patch}})
 const restored=readSave(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
 assert.deepEqual(restored.camps[0].cells[tunnel.deck.a].over,tunnel.deck)
 const {vertices,colors}=drawOverpass(tunnel.deck,ridge,()=>{})
 assert.equal(vertices.length,colors.length)
 assert.ok(vertices.every(Number.isFinite))
 assert.ok(!cross(-4,4,'avenue',ridge).deck?.tunnel)
 const p=cross(-9,9)
 assert.ok(p.deck&&!p.deck.tunnel)
 assert.ok(p.approaches>=8)
 const history=edits(c)
 history.begin()
 const quote=quoteLine(g,c,'path',p,true)
 history.end()
 assert.equal(quote.error,'')
 assert.deepEqual(quote.cost,[p.count,7*p.count+p.approaches,0,0,0])
 assert.deepEqual(JSON.parse(JSON.stringify(c.cells[p.deck.a].over)),p.deck)
 const graph=streetGraph(grid,c.cells)
 assert.ok(graph.route(lot(-9).i,lot(9).i).length)
 assert.equal(graph.route(lot(-9).i,lot(0).i).length,0)
 assert.ok(history.move(false))
 assert.equal(Object.keys(c.cells).length,9)
 assert.ok(history.move(true))
 assert.ok(c.cells[p.deck.a].over)
 assert.equal(build(g,c,p.deck.a,'remove',false,grid),'')
 assert.deepEqual(c.cells[lot(0).i],{id:'avenue',h:1})
 c.cells[lot(-2).i]={id:'home',h:1}
 assert.ok(!cross(-4,4).deck)
})

import {boulevardCrossing} from '../src/overpass.js'
import {traceLine} from '../src/lines.js'
test('a blocked boulevard can span a through road without erasing it',()=>{
 const c=camp()
 for(let z=-14;z<=14;z++)c.cells[lot(0,z).i]={id:'roman',h:1}
 const a=lot(-5).corners[0],b=lot(5).corners[0]
 const plan=()=>boulevardCrossing(c,grid,a,b,()=>0,defaults,traceLine(grid,c.cells,a,b,'boulevard'))
 const bridge=plan()
 assert.equal(bridge.deck?.id,'boulevard')
 assert.ok(Object.values(bridge.patch).some(p=>p.id==='roman'&&!p.added))
 for(let z=-14;z<=14;z++)c.cells[lot(0,z).i]={id:'home',h:1}
 assert.ok(plan().error)
})
