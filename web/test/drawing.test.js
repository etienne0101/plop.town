import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {interpret,segments,distance,heading,turn,append,validQuad,box,flatten,overlaps} from '../src/stroke.js'
import {draft,commitFree} from '../src/drawing.js'
import {townMesh} from '../src/mesh.js'
import {shape,ids,X,Y} from '../src/land.js'
import {initial,capacity,quoteLine} from '../src/game.js'
import {edits} from '../src/history.js'
import {readSave} from '../src/saves.js'
import {brittany} from '../src/brittany.js'
import {architecture} from '../src/architecture.js'
import {streetGraph} from '../src/traffic.js'
import {streetDoor} from '../src/streets.js'
import {crossings,validFree} from '../src/footprints.js'

const pt=(x,z)=>({x,z})
const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
const game=initial()
const c={name:'Sketch',style:'loire',center:[2,47],site:shape(field,game.rules),field,stock:[2000,2000,2000,2000,2000],pop:6,gridVersion:3,cells:{}}
game.camps=[c]
const grid=townMesh(c)
const build=(id,points,args={})=>draft(game,c,grid,points,{id,...args})
const place=d=>{
 assert.equal(d.error,'')
 assert.ok(commitFree(c,d))
 grid.syncFree(c,d.remove.size?null:d.lots)
 assert.ok(validFree(c,grid.base))
}
function reset(){
 c.cells={};delete c.free;grid.syncFree(c)
}
const square=[pt(0,0),pt(2,.09),pt(5,.1),pt(5.1,4.9),pt(.05,5.2),pt(.08,0)]
test('Hand drawn square, unequal rectangle, deliberate 70 degree corner and Alt',()=>{
 const q=interpret(square,0)
 assert.equal(q.length,5)
 assert.ok(Math.abs(distance(q[0],q[1])-distance(q[1],q[2]))<1e-8)
 assert.equal(q[1].z,0)
 assert.ok(interpret(square,0,true)[1].z>0)
 const rect=interpret([pt(0,0),pt(8,.1),pt(8,4),pt(-.1,4),pt(0,.1)],0)
 assert.equal(rect[1].z,0);assert.ok(distance(rect[0],rect[1])>7)
 const t=70*Math.PI/180,corner=interpret([pt(0,0),pt(4,0),pt(4+3*Math.cos(t),3*Math.sin(t))],0)
 assert.ok(Math.abs(heading(corner[1],corner[2])-t)<.001)
 const ring=segments(q)
 assert.equal(ring.length,20)
 for(const [i,r] of ring.entries()){
  assert.ok(validQuad(r))
  assert.ok(distance(r[0],r[1])>=.45)
  assert.ok(!ring.slice(i+1).some(b=>overlaps(r,b)))
 }
})
test('A regular arc keeps its radius and a retreat shortens the stroke',()=>{
 const arc=Array.from({length:32},(_,i)=>pt(6*Math.sin(i/20),6*Math.cos(i/20)))
 for(const p of interpret(arc))assert.ok(Math.abs(Math.hypot(p.x,p.z)-6)<1e-5)
 const s=[pt(0,0),pt(1,0),pt(2,0)]
 append(s,pt(1.02,0));assert.equal(s.length,2)
})
test('House rows follow a street, isolated placement keeps a gap and a shared setback',()=>{
 reset()
 place(build('roman',[pt(-6,0),pt(6,0)]))
 const path=[pt(-5,-1),pt(5,-1)]
 const row=build('home',path),alone=build('home',path,{isolated:true})
 assert.equal(row.good.length,10);assert.equal(row.bad.length,0)
 for(const q of row.good)assert.ok(Math.abs(q[2].z+.46)<1e-5)
 assert.ok(alone.good.length<row.good.length)
 assert.ok(Math.abs(distance(alone.good[0][1],alone.good[1][0])-.32)<.001)
 place(row)
 for(const key in row.patch)assert.ok(streetDoor(grid,c.cells,+key)!=null)
})
test('A 9 m infill uses one bay and blocked plots split the preview',()=>{
 reset()
 c.free={v:1,lots:{}}
 for(const x of [-.86,.86]){
  const key=grid.base+Object.keys(c.cells).length
  c.cells[key]={id:'home',h:1};c.free.lots[key]=flatten(box(pt(x,0),0,1,.88))
 }
 grid.syncFree(c)
 const d=build('home',[pt(0,0)])
 assert.equal(d.good.length,1);assert.ok(Math.abs(distance(...d.good[0])*12.5-9)<1e-6)
 const before=JSON.stringify(c.cells)
 const street=build('path',[pt(-6,0),pt(6,0)])
 assert.ok(street.bad.length>0&&street.good.length>0)
 assert.equal(before,JSON.stringify(c.cells))
})
test('Free intersections connect and retracing does not stack roads',()=>{
 reset()
 const first=build('roman',[pt(-5,0),pt(5,0)])
 place(first)
 const again=build('roman',[pt(-5,0),pt(5,0)])
 assert.equal(again.remove.size,first.good.length)
 place(again)
 assert.equal(Object.keys(c.cells).length,first.good.length)
 const branch=build('path',[pt(.1,-5),pt(.1,5)])
 place(branch)
 const graph=streetGraph(grid,c.cells)
 assert.equal(new Set(graph.component.values()).size,1)
})
test('Free courtyard survives history, simulation, architecture and strict save loading',()=>{
 reset()
 const history=edits(c),before=capacity(game,c)
 const d=build('home',square)
 history.begin();place(d);history.end()
 assert.equal(capacity(game,c),before+4*d.good.length)
 assert.ok(history.move());assert.equal(c.free,undefined);assert.equal(capacity(game,c),before)
 assert.ok(history.move(true))
 const exported=JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
 const saved=readSave(exported).camps[0]
 assert.deepEqual(saved.free,c.free)
 const restored=townMesh(saved)
 for(const key in d.lots)assert.deepEqual(restored.at(+key),grid.at(+key))
 const parts=[]
 const roof=architecture(saved,restored.lots.map(()=>0),(...v)=>parts.push(v),(...v)=>parts.push(v),restored)
 assert.ok(parts.length>100)
 assert.ok(roof.attributes.position.array.every(Number.isFinite))
 const broken=JSON.parse(exported)
 broken.camps[0].cells[grid.base].id='missing'
 assert.throws(()=>readSave(JSON.stringify(broken)))
 broken.camps[0].cells[grid.base].id='home'
 broken.camps[0].free.lots[grid.base][0]=800
 assert.throws(()=>readSave(JSON.stringify(broken)))
})
test('Brittany survey positions and architectural pieces stay unchanged after removing an overlay',()=>{
 const data=readFileSync(new URL('../src/brittany.bin',import.meta.url))
 const b={...brittany(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)),cells:{}}
 const mesh=townMesh(b),hub=mesh.hubs[0]
 b.cells[hub]={id:'home',h:2}
 function parts(){
  const list=[]
  const roof=architecture(b,mesh.lots.map(()=>0),(...v)=>list.push(v),(...v)=>list.push(v),mesh)
  return [list,Array.from(roof.attributes.position.array),mesh.at(hub,.5,.5)]
 }
 const before=parts()
 b.free={v:1,lots:{[mesh.base]:flatten(box(pt(8,8),.4,1,1))}}
 b.cells[mesh.base]={id:'home',h:1};mesh.syncFree(b)
 delete b.cells[mesh.base];delete b.free;mesh.syncFree(b)
 assert.deepEqual(parts(),before)
})

test('Both sides of a bend share the exact pavement edge without sliver bays',()=>{
 reset()
 const arc=r=>Array.from({length:38},(_,i)=>pt(r*Math.sin(i*.04-.74),r*Math.cos(i*.04-.74)))
 const street=build('roman',arc(6));place(street)
 for(const r of [5,7]){
  const d=build('home',arc(r))
  assert.equal(d.bad.length,0)
  assert.equal(d.good.length,street.good.length)
  for(const q of d.good){
   assert.ok(validQuad(q))
   assert.ok(Math.min(distance(q[0],q[1]),distance(q[2],q[3]))>=.45)
   assert.ok(street.good.some(road=>q.filter(p=>road.some(v=>distance(p,v)<.0001)).length===2))
  }
 }
})
test('A six metre offset across an avenue aligns both approaches',()=>{
 reset()
 place(build('avenue',[pt(-6,0),pt(6,0)]))
 place(build('path',[pt(0,-5),pt(0,0)]))
 const approach=build('path',[pt(.48,5),pt(.48,0)])
 assert.ok(Math.abs(approach.path.at(-1).x)<.001)
 assert.equal(approach.bad.length,0)
 place(approach)
 assert.deepEqual(crossings(grid,c.cells).map(n=>n.arms.length),[4])
 assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,1)
})
test('Repainting a road replaces a bounded run, undo restores its geometry and cost',()=>{
 reset()
 place(build('path',[pt(-6,0),pt(6,0)]))
 const before=structuredClone(c.free),stock=c.stock.slice()
 const history=edits(c),d=build('path',[pt(-4,0),pt(-2,-.6),pt(0,-1),pt(2,-.6),pt(4,0)])
 assert.ok(d.remove.size>0&&d.remove.size<Object.keys(c.cells).length)
 history.begin([...Object.keys(d.patch),...d.remove]);place(d);history.end()
 assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,1)
 assert.ok(history.move());assert.deepEqual(c.free,before);assert.deepEqual(c.stock,stock)
 assert.ok(history.move(true));assert.notDeepEqual(c.free,before)
})
test('A field blocks a stroke, water blocks houses and an empty stock cannot spend',()=>{
 reset()
 place(build('pasture',[pt(0,0)]))
 const d=build('home',[pt(-4,0),pt(4,0)])
 assert.ok(d.bad.length&&d.good.length)
 assert.equal(c.cells[grid.base].id,'pasture')
 reset()
 const water=field.water.slice()
 try{
  field.water.fill(1)
  const wet=build('home',[pt(0,0)])
  assert.equal(wet.error,'On water')
  assert.equal(commitFree(c,wet),false)
 }finally{field.water.set(water)}
 const stock=c.stock
 c.stock=[0,0,0,0,0]
 assert.equal(commitFree(c,build('home',[pt(0,0)])),false)
 assert.equal(c.free,undefined)
 c.stock=stock
})
test('A road crossing a river creates a straight deck and charges approaches',()=>{
 reset()
 const hub=grid.lots[grid.hubs[0]],at=x=>grid.lotAt(hub.col+x,hub.row)
 const saved=field.water.slice()
 try{
  for(let x=-1;x<=1;x++)field.water[at(x).r]=1
  const d=build('roman',[at(-5),at(5)])
  const bend=build('roman',[at(-5),grid.lotAt(hub.col,hub.row+6),at(5)])
  assert.equal(bend.work,undefined)
  assert.equal(d.work.kind,'stone')
  assert.ok(d.work.approaches>0)
  assert.equal(d.error,'')
  const deck=Object.values(d.work.patch).filter(p=>p.id==='bridge')
  assert.ok(deck.length>=3)
  for(const p of deck)assert.ok(Math.abs(turn(heading(deck[0].point,deck.at(-1).point)-heading(deck[0].point,p.point)))<.001||p===deck[0])
 }finally{field.water.set(saved)}
})

test('An added street opens existing front doors without rebuilding the row',()=>{
 reset()
 place(build('home',[pt(-3,0),pt(3,0)]))
 const original=grid.lots[grid.base],before=grid.lots.length
 assert.equal(streetDoor(grid,c.cells,original.i),undefined)
 place(build('roman',[pt(-4,.92),pt(4,.92)]))
 assert.equal(grid.lots[grid.base],original)
 for(let i=grid.base;i<before;i++)assert.ok(streetDoor(grid,c.cells,i)>=before)
 const reloaded=townMesh(c)
 assert.deepEqual(grid.lots.slice(grid.base).map(l=>l.neighbors),reloaded.lots.slice(grid.base).map(l=>l.neighbors))
})
test('A closed round block stays convex bay by bay and can be reloaded',()=>{
 reset()
 const loop=Array.from({length:65},(_,k)=>pt(5*Math.cos(k*Math.PI/32),5*Math.sin(k*Math.PI/32)))
 const d=build('home',loop)
 assert.ok(d.good.length>=29)
 assert.equal(d.bad.length,0)
 place(d)
 const loaded=townMesh(c)
 assert.equal(loaded.lots.length,grid.lots.length)
 assert.ok(loaded.lots.slice(loaded.base).every(l=>l.neighbors.filter(i=>i>=loaded.base).length===2))
})
test('Grade changes split a hillside row into stepped foundations',()=>{
 reset()
 const h=field.h.slice()
 try{
  for(let i=0;i<field.h.length;i++)field.h[i]=(i%145-72)*2
  const plan=draft(game,c,grid,[pt(-3,0),pt(3,0)],{id:'home'},x=>x*.16)
  place(plan)
  const bases=new Map()
  architecture(c,grid.lots.map(l=>l.x*.16),()=>{},()=>{},grid,()=>{},null,x=>x*.16,bases)
  assert.ok(new Set(bases.values()).size>=4)
 }finally{field.h.set(h)}
})

test('A circular garden follows the loop and can be reserved before all supplies arrive',()=>{
 reset()
 const stock=c.stock
 c.stock=[0,0,0,0,0]
 try{
  for(const sign of [-1,1]){
   const loop=Array.from({length:65},(_,k)=>pt(4*Math.cos(k*Math.PI/32),sign*4*Math.sin(k*Math.PI/32)))
   const d=build('garden',loop,{kind:'wild'})
   assert.equal(d.error,'')
   assert.ok(d.good.length>=30)
   assert.ok(d.good.flat().every(p=>Math.hypot(p.x,p.z)<4.01))
   assert.equal(d.good.length,d.projectPlan.width*d.projectPlan.depth)
  }
 }finally{c.stock=stock}
})
test('Dragging with the quay tool distinguishes a bank walk from a pier',()=>{
 const water=Uint8Array.from(ids,i=>X(i)>6+Math.cos(Y(i)*.44))
 const terrain={...field,water}
 const shore={...c,cells:{},free:undefined,center:[5,43],field:terrain,site:shape(terrain,game.rules)}
 const mesh=townMesh(shore)
 const at=(x,z)=>mesh.lots[mesh.nearest(x,z)]
 const draw=(a,b)=>draft(game,shore,mesh,[a,b],{id:'quay'})
 const walk=draw(at(9,-7),at(5,7))
 assert.equal(walk.error,'')
 assert.ok(walk.good.length>8)
 assert.ok(Object.values(walk.work.patch).every(v=>v.point.deck===.085))
 const pier=draw(at(6,0),at(12,0))
 assert.equal(pier.error,'')
 assert.ok(Object.values(pier.work.patch).some(v=>v.piers.some(p=>p.wet)))
})
test('Bridge plans preserve cost and both approaches across undo and redo',()=>{
 const water=Uint8Array.from(ids,i=>Math.abs(X(i))<=2&&Math.abs(Y(i))<18)
 const terrain={...field,water}
 const town={...c,cells:{},free:undefined,stock:[1000,1000,1000,1000,1000],field:terrain,site:shape(terrain,game.rules,[-5,0])}
 const mesh=townMesh(town)
 const at=(x,z)=>mesh.lots[mesh.nearest(x,z)]
 const d=draft(game,town,mesh,[at(-7,-6),at(7,6)],{id:'roman'})
 assert.equal(d.error,'')
 const deck=Object.values(d.work.patch).filter(v=>v.id==='bridge')
 const dx=Math.max(...deck.map(v=>v.point.x))-Math.min(...deck.map(v=>v.point.x))
 const dz=Math.max(...deck.map(v=>v.point.z))-Math.min(...deck.map(v=>v.point.z))
 assert.ok(dz<dx*.37)
 const history=edits(town)
 history.begin()
 assert.equal(quoteLine(game,town,'roman',d.work,true).error,'')
 history.end()
 const after=structuredClone(town.cells)
 assert.ok(history.move())
 assert.deepEqual(town.cells,{})
 assert.deepEqual(town.stock,[1000,1000,1000,1000,1000])
 assert.ok(history.move(true))
 assert.deepEqual(town.cells,after)
})
