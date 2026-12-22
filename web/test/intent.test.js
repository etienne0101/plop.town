import test from 'node:test'
import assert from 'node:assert/strict'
import {draft,commitFree,farmAccess} from '../src/drawing.js'
import {initial} from '../src/game.js'
import {townMesh} from '../src/mesh.js'
import {shape,ids,X} from '../src/land.js'
import {mix,distance,overlaps,validQuad} from '../src/stroke.js'
import {edits} from '../src/history.js'
import {buildings} from '../src/roof.js'
import {backyards} from '../src/backyards.js'
import {reshapeCourt} from '../src/courtDrawing.js'
import {trafficIslands,circulate,ringAt} from '../src/roundabouts.js'
import {streetGraph} from '../src/traffic.js'
import {squareNodes,squareRadius,squareKey,roundabout} from '../src/streetNet.js'
import {readSave} from '../src/saves.js'
import {validFree,crossings} from '../src/footprints.js'
import {bridgeClear} from '../src/shoreBuilding.js'

const p=(x,z)=>({x,z})
const line=(a,b,bow=0,n=30)=>Array.from({length:n+1},(_,k)=>{
 const t=k/n,v=bow*Math.sin(Math.PI*t),q=mix(a,b,t)
 return p(q.x+(b.z-a.z)*v,q.z-(b.x-a.x)*v)
})
const sides=(bow,angle=0)=>{
 const v=[p(0,0),p(5,0),p(5,5),p(0,5),p(0,0)].map(({x,z})=>p(x*Math.cos(angle)-z*Math.sin(angle),z*Math.cos(angle)+x*Math.sin(angle)))
 return v.slice(1).map((q,k)=>line(v[k],q,bow))
}
const game=initial(),field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
const c={name:'Ink',style:'loire',center:[1,48],code:'FR',site:shape(field,game.rules),field,pop:600,gridVersion:3,cells:{}}
game.camps=[c]
const grid=townMesh(c)
const reset=()=>{
 c.cells={};delete c.free;delete c.squares;delete c.yards
 c.stock=[1200,800,300,200,200];c.plans=['library','kiln']
 field.water.fill(0);grid.syncFree(c)
}
const plan=(id,path,opts={},sample)=>draft(game,c,grid,path,{id,...opts},sample)
function place(d){
 assert.equal(d.error,'')
 assert.ok(commitFree(c,d))
 grid.syncFree(c,d.remove.size?null:d.lots)
 assert.ok(validFree(c,grid.base))
}
function disjoint(quads){
 for(const [k,q] of quads.entries()){
  assert.ok(validQuad(q,.025,.9999))
  for(const r of quads.slice(k+1))assert.ok(!overlaps(q,r),'shared edges only')
 }
}
function closed(){
 const group=buildings(c.cells,grid)
 assert.equal(group.length,1)
 for(const i of group[0])assert.equal(grid.lots[i].neighbors.filter(j=>j>=0).length,2,'no open wall')
 disjoint(group[0].map(i=>grid.lots[i].corners))
}

test('B-9 and I-3. Bowed and rotated blocks close in one gesture and four, including shops',()=>{
 for(const a of [0,.53])for(const bow of [.1,.15,-.15])for(const id of ['home','cafe']){
  reset()
  const strokes=sides(bow,a)
  const one=plan(id,strokes.flat().slice(0,-4))
  assert.equal(one.intent.kind,'rectangle')
  assert.equal(one.path.length,5)
  assert.ok(Math.abs(distance(...one.path)-distance(one.path[1],one.path[2]))<1e-6)
  place(one);closed()
  reset()
  for(const s of strokes)place(plan(id,s))
  closed()
 }
})
test('B-12. An irregular circle stays round and a square has individual gardens. Both can change shape without changing inventory',()=>{
 for(const round of [false,true]){
  reset()
  const circle=Array.from({length:91},(_,k)=>{
   const a=2*Math.PI*k/90,r=3+.19*Math.cos(3*a)
   return p(r*Math.cos(a),r*Math.sin(a))
  })
  place(plan('home',round?circle:sides(.1).flat()))
  const y=backyards(grid,c.cells)
  assert.equal(y.courts.length,1)
  const court=y.courts[0]
  assert.equal(court.kind,round?'shared':'lane')
  assert.equal(court.round,round)
  const change=reshapeCourt(c,grid,court,()=>0)
  assert.ok(change)
  assert.deepEqual(Object.keys(change),Object.keys(c.cells))
  c.free.lots=change;grid.syncFree(c)
  closed()
  assert.equal(backyards(grid,c.cells).courts[0].round,!round)
 }
})
test('B-6. A short wing shares the wall in both directions and stays separate outside one bay',()=>{
 for(const reverse of [false,true])for(const gap of [.98,1.03]){
  reset()
  place(plan('bakery',[p(0,0),p(4,0)]))
  const stroke=[p(4+gap,0),p(8,0)]
  place(plan('bakery',reverse?stroke.reverse():stroke))
  assert.equal(buildings(c.cells,grid).length,gap<1?1:2)
 }
})
test('R-5 and R-6. Short gaps, dead ends and turns have connected, non-degenerate ribbons',()=>{
 for(const id of ['roman','pedestrian','avenue','path','boulevard']){
  for(const gap of [.3,.92,1.08]){
   reset()
   place(plan(id,[p(-5,0),p(0,0)]))
   const d=plan(id,line(p(gap,0),p(4,.2)))
   place(d)
   const graph=streetGraph(grid,c.cells)
   assert.equal(new Set(graph.component.values()).size,gap<1?1:2,id+' '+gap)
  }
  reset()
  place(plan(id,[p(-6,0),p(-.45,0)]))
  place(plan(id,[p(6,0),p(.65,0)]))
  place(plan(id,[p(-.23,0),p(.4,0)]))
  assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,1)
 }
})
test('R-12 to R-14. A tap or a neighbouring parallel stroke opens a square without duplicating the road',()=>{
 reset()
 const empty=plan('roman',[p(0,0)])
 assert.ok(empty.hint&&empty.cursor.length)
 assert.equal(commitFree(c,empty),false)
 place(plan('path',[p(-5,0),p(5,0)]))
 const history=edits(c),count=Object.keys(c.cells).length
 for(const stroke of [[p(1,.85)],line(p(-3,.76),p(3,.72))]){
  const d=plan('avenue',stroke)
  assert.ok(d.square)
  history.begin();place(d);history.end()
  assert.equal(Object.keys(c.cells).length,count)
  assert.equal(squareNodes(grid,c.squares,[]).length,1)
  assert.ok(history.move())
  assert.equal(squareNodes(grid,c.squares,[]).length,0)
 }
 const parallel=plan('roman',line(p(-3,1.5),p(3,1.5)))
 assert.ok(parallel.alternative)
 assert.ok(parallel.good.every(q=>q.every(v=>v.z>1.75)))
})
test('P3. Undo reveals the priced, raw stroke and then removes it. Redo restores both versions',()=>{
 reset()
 const original=c.stock.slice(),history=edits(c)
 const tidy=plan('home',sides(.1).flat())
 const raw=plan('home',tidy.rough,{rough:true})
 assert.equal(raw.error,'')
 assert.notDeepEqual(raw.lots,tidy.lots)
 history.begin(Object.keys(tidy.patch).map(Number),raw);place(tidy);history.end()
 assert.ok(history.move());assert.deepEqual(c.free.lots,raw.lots)
 assert.equal(c.stock[0],original[0]-raw.quote.cost[0])
 assert.ok(history.move());assert.equal(c.free,undefined);assert.deepEqual(c.stock,original)
 assert.ok(history.move(true));assert.deepEqual(c.free.lots,raw.lots)
 assert.ok(history.move(true));assert.deepEqual(c.free.lots,tidy.lots)
})
test('B-18. Large buildings occupy a single oriented compound and keep their original catalogue',()=>{
 for(const id of ['college','market','manor','castle','fortress']){
  reset()
  place(plan('roman',[p(-6,-2),p(6,2)]))
  const d=plan(id,[p(0,.8)],{isolated:true})
  assert.equal(d.intent.kind,'estate',id+' '+d.error)
  assert.ok(d.good.length>=5)
  disjoint(d.good)
  place(d)
  assert.equal(buildings(c.cells,grid).length,1)
 }
})
test('J-6 and E-2. A field still costs the full building price, a quay needs land behind it and saves reopen',()=>{
 reset()
 place(plan('pasture',[p(-3,0)]))
 const d=plan('home',[p(-3,0)])
 assert.equal(d.remove.size,1)
 assert.deepEqual(d.quote.cost,game.catalog.home.cost)
 place(d)
 for(const i of ids)if(X(i)>0)field.water[i]=1
 const quay=plan('home',[p(.8,0)])
 assert.ok(Object.values(quay.patch).some(cell=>cell.apron?.deep))
 place(quay)
 assert.ok(plan('home',[p(8,0)]).error)
 const saved=readSave(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
 assert.deepEqual(saved.camps[0].free,c.free)
})
test('R-20. Two bridges need thirty metres between their centre lines',()=>{
 const space={near:(p,test)=>test({cell:{id:'bridge',point:{x:0,z:0}}})}
 for(const z of [2.39,2.41])assert.equal(bridgeClear(space,[p(-1,z),p(1,z)]),z>2.4)
})

test('R-6. Five street widths, three gaps, seven headings and five approaches to a Roman dead end',()=>{
 const refusals=[]
 for(const id of ['path','pedestrian','roman','avenue','boulevard']){
  for(const gap of [.12,.5,.92])for(const heading of [0,.3,1,1.57,2,2.6,3])for(const angle of [0,.6,1.2,1.57,-.6]){
   reset()
   place(plan('roman',[p(-6,0),p(0,0)]))
   const a=p(gap*Math.cos(angle),gap*Math.sin(angle))
   const b=p(a.x+5*Math.cos(heading),a.z+5*Math.sin(heading))
   const d=plan(id,[a,b])
   if(d.error){refusals.push({id,gap,heading,angle,error:d.error});continue}
   disjoint(d.good)
   place(d)
   assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,1,JSON.stringify({id,gap,heading,angle}))
  }
 }
 assert.deepEqual(refusals,[])
})

test('I-2. Replay the same short, shaky and overshooting gestures on flat ground, a slope and a bank',()=>{
 const traces=[
  [p(-3,0),p(3,.05)],line(p(-4,-1),p(4,-1),.035,45),
  line(p(-3,0),p(3,0),.22),
  [...line(p(-4,0),p(1,.08)),...line(p(1,.08),p(1.1,.91))],
  sides(.1,.27).flat().slice(0,-4),sides(.12).flat().concat([p(.21,-.25)]),
  Array.from({length:120},(_,k)=>p(-4+8*k/119,Math.sin(k*1.23)*.059))
 ]
 let runs=0,refused=0
 for(const terrain of ['flat','hill','coast'])for(const raw of traces)for(const id of ['home','cafe','roman']){
  reset()
  if(terrain==='coast')for(const i of ids)field.water[i]=Number(X(i)>6)
  const d=plan(id,raw,{},x=>terrain==='hill'?x*.09:0)
  runs++
  if(d.error){refused++;continue}
  disjoint(d.good)
  place(d)
 }
 assert.equal(refused,0,'Rejected '+refused+' of '+runs)
})

test('B-13. A loop drawn over four kerbs fits the whole block and closes the corner houses',()=>{
 for(const angle of [0,.43]){
  reset()
  const v=(x,z)=>p(x*Math.cos(angle)-z*Math.sin(angle),z*Math.cos(angle)+x*Math.sin(angle))
  for(const i of [-4,4])place(plan('path',[v(i,-6),v(i,6)]))
  for(const i of [-4,4])place(plan('path',[v(-6,i),v(6,i)]))
  const loop=[v(-3.8,-3.9),v(3.6,-3.8),v(3.9,3.8),v(-3.9,3.9),v(-3.8,-3.9)]
  const d=plan('home',loop)
  assert.equal(d.intent.kind,'block')
  assert.equal(d.bad.length,0)
  disjoint(d.good)
  for(const q of d.good)for(const r of q)assert.ok(Math.max(Math.abs(r.x*Math.cos(angle)+r.z*Math.sin(angle)),Math.abs(r.z*Math.cos(angle)-r.x*Math.sin(angle)))<=3.771)
  place(d)
  assert.equal(backyards(grid,c.cells).courts.length,1)
 }
})

test('R-15. Five, six and eight approaches share one island, including radial cycleways and boulevards',()=>{
 const errors=[]
 for(const count of [5,6,8])for(const kind of ['roman','avenue','path','pedestrian','boulevard','cycleway','mixed'])for(const direction of [1,-1]){
  reset()
  for(let k=0;k<count;k++){
   const t=k*2*Math.PI/count+.17
   const id=kind==='mixed'?['path','cycleway','roman','avenue','boulevard'][k%5]:kind
   const trace=line(p(7*Math.cos(t),7*Math.sin(t)),p(.12*Math.sin(3*k),.16*Math.cos(2*k)))
   const d=plan(id,direction===1?trace:trace.reverse())
   if(d.error||d.remove.size||d.square){errors.push([count,kind,direction,k,d.error||'replaced']);break}
   place(d)
   if(k>=4){
    const node=crossings(grid,c.cells)[0]
    assert.ok(d.island&&distance(d.island.p,node.p)<.01)
    assert.ok(Math.abs(d.island.r-squareRadius(node))<.001)
   }
  }
  const nodes=crossings(grid,c.cells)
  if(nodes.length!==1||nodes[0].arms.length!==count||squareRadius(nodes[0])<1){
   errors.push([count,kind,direction,nodes.map(n=>n.arms.length)])
  }
  assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,1)
 }
 assert.deepEqual(errors,[],JSON.stringify(errors))
})

test('R-15. Four diameters form eight exits and the island radius survives undo and redo',()=>{
 reset()
 for(let i=0;i<4;i++){
  const t=i*Math.PI/4
  place(plan('cycleway',line(p(-7*Math.cos(t),-7*Math.sin(t)),p(7*Math.cos(t),7*Math.sin(t)))))
 }
 const nodes=crossings(grid,c.cells)
 assert.deepEqual(nodes.map(n=>n.arms.length),[8])
 assert.equal(roundabout(squareRadius(nodes[0]),nodes[0].arms).lanes,1)
 const history=edits(c)
 history.begin()
 c.squares={[squareKey(nodes[0].p)]:2.1}
 history.end()
 const ring=()=>roundabout(squareRadius(nodes[0],c.squares),nodes[0].arms)
 assert.equal(ring().lanes,2)
 assert.ok(ring().cycle)
 const path=Object.keys(c.cells).map(Number).filter(i=>Math.abs(grid.lots[i].z)<.04)
 const route=circulate(path.map(i=>grid.lots[i]),path,trafficIslands(grid,c.cells,c.squares),2)
 assert.ok(route.length>path.length)
 for(const q of route)assert.ok(distance(p(0,0),q)>ring().island)
 history.move()
 assert.equal(ring().lanes,1)
 history.move(true)
 assert.equal(ring().lanes,2)
})

test('B-21. Detached farms follow the contour and offer a separately priced dry path',()=>{
 reset()
 const slope=(x,z)=>.13*x+.08*z
 place(plan('roman',[p(-6,0),p(6,0)]))
 const home=plan('home',[p(0,6)],{isolated:true},slope)
 assert.equal(home.reason,'Farmhouse')
 const [a,b]=home.good[0]
 assert.ok(Math.abs(slope(a.x,a.z)-slope(b.x,b.z))<1e-6)
 place(home)
 const i=Object.keys(home.patch)[0],stock=c.stock.slice()
 const path=farmAccess(game,c,grid,i,slope)
 assert.ok(path?.access&&path.alternative&&path.good.length>=4)
 assert.deepEqual(c.stock,stock)
 for(const q of path.good)assert.ok(!overlaps(q,home.good[0]))
 field.water.fill(1)
 assert.equal(farmAccess(game,c,grid,i,slope),undefined)
 field.water.fill(0)
 place(path)
 assert.ok(Object.values(c.cells).some(c=>c.id==='path'))
 assert.equal(farmAccess(game,c,grid,i,slope),undefined)
})

test('R-15. New tracks join the outside kerb of a resized island from either direction',()=>{
 reset()
 const radial=(k,r)=>p(Math.cos(k*Math.PI/5)*r,Math.sin(k*Math.PI/5)*r)
 for(let k=0;k<10;k+=2)place(plan('cycleway',line(radial(k,7),p(0,0))))
 c.squares={'0,0':2.45}
 for(let k=1;k<10;k+=2){
  const points=line(radial(k,7),radial(k,2.52))
  const arm=plan('cycleway',k%4===1?points:points.reverse())
  assert.ok(!arm.square&&!arm.error&&arm.island?.r===2.45)
  place(arm)
 }
 const nodes=squareNodes(grid,c.squares,crossings(grid,c.cells))
 assert.equal(nodes.length,1)
 assert.equal(nodes[0].arms.length,10)
 assert.equal(ringAt(grid.space,p(2.48,0)).r,2.45)
 assert.equal(plan('cycleway',[p(2.3,0)]).square.key,'0,0')
})
test('R-15. Three overlapping saved roundabouts share the same clearance for traffic and dragging',()=>{
 reset()
 place(plan('cycleway',line(p(-9,0),p(9,0))))
 const original={'-29,0':2.05,'0,0':2.49,'31,0':1.65}
 for(const saved of [original,Object.fromEntries(Object.entries(original).reverse())]){
  c.squares={...saved}
  const nodes=squareNodes(grid,c.squares,crossings(grid,c.cells))
  assert.equal(nodes.length,1)
  assert.equal(nodes[0].r,2.49)
  assert.deepEqual(original,c.squares)
  const tracks=trafficIslands(grid,c.cells,c.squares)
  assert.equal(new Set(tracks.values()).size,1)
 }
 for(let step=0;step<=45;step++){
  const key=(10+step)+',0'
  c.squares={'0,0':1.37,[key]:2.3}
  const nodes=squareNodes(grid,c.squares,crossings(grid,c.cells))
  if(nodes.length===2)for(const [a,b] of [nodes,nodes.slice().reverse()]){
   assert.ok(a.limit+b.r+.25<distance(a.p,b.p))
   assert.ok(a.r<=a.limit+.0001)
  }
 }
})
