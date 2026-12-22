import {porchDraft} from '../src/freebuild.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {interpret,segments,distance,heading,turn,append,validQuad,box,flatten,overlaps} from '../src/stroke.js'
import {draft,commitFree} from '../src/drawing.js'
import {townMesh,sample as elevate,raster} from '../src/mesh.js'
import {shape,ids,X,Y,average} from '../src/land.js'
import {initial,capacity,quoteLine} from '../src/game.js'
import {edits} from '../src/history.js'
import {readSave} from '../src/saves.js'
import {brittany} from '../src/brittany.js'
import {architecture} from '../src/architecture.js'
import {buildings} from '../src/roof.js'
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
 // Each facade stands on the pavement edge.
 for(const q of row.good)assert.ok(Math.abs(q[0].z+.46)<1e-5&&Math.abs(q[1].z+.46)<1e-5)
 assert.ok(alone.good.length<row.good.length)
 const gap=(a,b)=>Math.min(...a.flatMap(p=>b.map(q=>distance(p,q))))
 for(let k=1;k<alone.good.length;k++)assert.ok(gap(alone.good[k-1],alone.good[k])>=.3)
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
 // A street through houses is a proposal: it names every plot it takes.
 const street=build('path',[pt(-6,0),pt(6,0)])
 assert.ok(street.rework);assert.equal(street.remove.size+street.refit.length,2)
 // A castle never gives way: the path is offered around it instead.
 const keep=Object.keys(c.cells)[0]
 c.cells[keep].id='castle';grid.syncFree(c)
 const detour=build('path',[pt(-6,0),pt(6,0)])
 assert.equal(detour.error,'');assert.ok(detour.alternative&&detour.good.length)
 assert.ok(!detour.remove.has(+keep)&&!detour.refit?.some(r=>r.i===+keep))
 assert.ok(!detour.good.some(q=>overlaps(q,grid.lots[keep].corners)))
 c.cells[Object.keys(c.cells)[0]].id='home';grid.syncFree(c)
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

test('Both sides of a bend stand on the exact pavement edge without sliver bays',()=>{
 reset()
 const arc=r=>Array.from({length:38},(_,i)=>pt(r*Math.sin(i*.04-.74),r*Math.cos(i*.04-.74)))
 const street=build('roman',arc(6));place(street)
 const onEdge=p=>street.good.some(q=>[[q[0],q[1]],[q[3],q[2]]].some(([a,b])=>{
  const t=Math.max(0,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/distance(a,b)**2))
  return distance(p,{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})<.001
 }))
 for(const r of [5,7]){
  const d=build('home',arc(r))
  assert.equal(d.bad.length,0)
  assert.ok(d.good.length>=7&&d.good.length<=11)
  for(const q of d.good){
   assert.ok(validQuad(q))
   assert.ok(Math.min(distance(q[0],q[1]),distance(q[2],q[3]))>=.45)
   assert.ok(onEdge(q[0])&&onEdge(q[1]))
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
test('Houses replace a field, water blocks houses and an empty stock cannot spend',()=>{
 reset()
 place(build('pasture',[pt(0,0)]))
 const d=build('home',[pt(-4,0),pt(4,0)])
 assert.equal(d.bad.length,0);assert.ok(d.good.length)
 assert.ok(d.remove.has(grid.base))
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
  // About a storey per bay: each bay steps.
  for(let i=0;i<field.h.length;i++)field.h[i]=(i%145-72)*3.2
  const plan=draft(game,c,grid,[pt(-3,0),pt(3,0)],{id:'home'},x=>x*.256)
  place(plan)
  const bases=new Map()
  architecture(c,grid.lots.map(l=>l.x*.256),()=>{},()=>{},grid,()=>{},null,x=>x*.256,bases)
  assert.ok(new Set(bases.values()).size>=4)
  // About a metre per bay: the row steps only every few bays.
  reset()
  for(let i=0;i<field.h.length;i++)field.h[i]=(i%145-72)*1.1
  place(draft(game,c,grid,[pt(-3,0),pt(3,0)],{id:'home'},x=>x*.088))
  const gentle=new Map()
  architecture(c,grid.lots.map(l=>l.x*.088),()=>{},()=>{},grid,()=>{},null,x=>x*.088,gentle)
  const floors=new Set(gentle.values()).size
  assert.ok(floors>=2&&floors<=3,floors)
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
 assert.ok(validFree(town,mesh.base))
 assert.ok(Object.keys(town.free.lots).length>4)
 mesh.syncFree(town)
 assert.equal(new Set(streetGraph(mesh,town.cells).component.values()).size,1)
 assert.deepEqual(mesh.lots.slice(mesh.base).map(l=>flatten(l.corners)),d.good.map(flatten))
 const saved=readSave(JSON.stringify({...game,camps:[town]},(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
 assert.deepEqual(saved.camps[0].free,town.free)
 const after=structuredClone(town.cells)
 assert.ok(history.move())
 assert.deepEqual(town.cells,{})
 assert.deepEqual(town.stock,[1000,1000,1000,1000,1000])
 assert.ok(history.move(true))
 assert.deepEqual(town.cells,after)
})

test('A row stopped less than a house short of a corner runs on to it, and a stroke on the street keeps one side',()=>{
 reset()
 const line=(a,b,n=30)=>Array.from({length:n+1},(_,i)=>pt(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))
 place(build('roman',line(pt(-6,0),pt(6,0),40)))
 place(build('roman',line(pt(3,-4),pt(3.05,4),40)))
 const row=build('home',line(pt(-4,.9),pt(1.9,.9)))
 assert.equal(row.error,'')
 const xs=row.good.flat().map(p=>p.x)
 assert.ok(Math.max(...xs)>2.3,'the last house reaches the corner')
 assert.ok(Math.min(...xs)>-4.2,'the free end stays where the stroke began')
 // Four houses in a straight line, drawn wavering over the carriageway.
 const wobble=Array.from({length:31},(_,i)=>pt(-5+4*i/30,.06*Math.sin(i*1.3)))
 const on=build('home',wobble)
 assert.equal(on.error,'')
 const sides=new Set(on.good.map(q=>Math.sign(q[2].z+q[3].z)))
 assert.equal(sides.size,1)
 assert.ok(on.good.length>=3)
})

test('A stroke or a tap from the side or the end of a house extends that very building',()=>{
 reset()
 const line=(a,b,n=20)=>Array.from({length:n+1},(_,k)=>pt(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n))
 const one=()=>buildings(c.cells,grid).filter(g=>g.length>1)
 place(build('home',line(pt(0,0),pt(4,0))))
 assert.equal(one().length,1)
 // A T from the middle of the roof, an L from the far end, a bay tapped
 // against the front and a stroke along the back.
 for(const next of [()=>build('home',line(pt(2,0),pt(2.1,3.2))),()=>build('home',line(pt(4.2,.1),pt(4.3,-2.6))),()=>build('home',[pt(.5,.9)]),()=>build('home',line(pt(.3,-.75),pt(3.6,-.8)))]){
  const d=next()
  assert.equal(d.error,'');assert.equal(d.reason,'Extends the building')
  place(d)
  assert.equal(one().length,1)
 }
 assert.ok(validFree(c,grid.base))
 // Further away, a new building of its own.
 const apart=build('home',line(pt(0,4.6),pt(1.5,4.6)))
 assert.notEqual(apart.reason,'Extends the building')
})

test('Four rough strokes around a court close into one building',()=>{
 const line=(a,b,n=20)=>Array.from({length:n+1},(_,k)=>pt(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n))
 for(const sides of [[[0,0,4.6,.2],[4.9,.4,5.2,4.8],[4.9,5.4,.3,5.2],[-.2,4.8,-.3,.9]],[[0,0,4.6,0],[4.9,.4,5,4.2],[4.7,4.6,.4,4.7],[-.2,4.3,-.1,1.4]]]){
  reset()
  for(const [ax,az,bx,bz] of sides)place(build('home',line(pt(ax,az),pt(bx,bz))))
  assert.equal(buildings(c.cells,grid).length,1)
 }
})

test('R-19. A descent keeps its hairpins onto the valley floor on the North Finistère survey',()=>{
 const data=readFileSync(new URL('../src/brittany.bin',import.meta.url))
 const game=initial()
 const town={...brittany(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)),cells:{},stock:game.stock.slice()}
 const mesh=townMesh(town),{field,site:{mask,anchor}}=town
 const heights=field.h.map((h,i)=>((mask[i]?average(field.h,i)*.68+h*.32:h)-field.h[anchor])/12.5)
 const sample=(x,z)=>elevate(heights,x,z)
 const road=raw=>draft(game,town,mesh,raw,{id:'roman'},sample)
 let first
 for(let length=7;length<=20;length++){
  const d=road(Array.from({length:length+1},(_,j)=>pt(28+j,-48)))
  assert.equal(d.error,'')
  assert.equal(d.reason,'Switchbacks')
  const turn=d.good.slice(0,20)
  first??=turn
  assert.deepEqual(turn,first)
  assert.equal(d.path.at(-1).x,28+length)
 }
 // Two perpendicular 200 m strokes at each sample, skipping water.
 let count=0
 for(let x=-50;x<49;x+=3)for(let z=-48;z<49;z+=3)for(const dx of [0,1]){
  const raw=Array.from({length:17},(_,j)=>pt(x+j*dx,z+j*(1-dx)))
  if(raw.some(p=>field.water[raster(p.x,p.z)]))continue
  const d=road(raw)
  assert.ok(!d.error&&!d.bad.length&&d.good.length>0,JSON.stringify({x,z,dx,error:d.error}))
  count++
 }
 assert.equal(count,1395)
})

test('B-4. A slit between shops widens the original bay without charging for a miniature shop',()=>{
 for(const gap of [.08,.23,.46]){
  reset()
  const i=grid.base
  c.free={v:1,lots:{}}
  for(const [k,x] of [[i,-.5-gap/2],[i+1,.5+gap/2]]){
   c.cells[k]={id:'butcher',h:3,homes:1}
   c.free.lots[k]=flatten(box(pt(x,0),0,1,.88))
  }
  grid.syncFree(c)
  const stock=c.stock.slice(),before=structuredClone(c.free),history=edits(c)
  const d=build('butcher',[pt(0,0)])
  assert.equal(d.intent.kind,'widen')
  assert.deepEqual(c.free,before)
  history.begin()
  place(d)
  history.end()
  assert.equal(Object.keys(c.cells).length,2)
  assert.deepEqual(c.stock,stock)
  assert.equal(buildings(c.cells,grid).length,1)
  assert.deepEqual(c.cells[i],{id:'butcher',h:3,homes:1})
  assert.ok(history.move())
  assert.deepEqual(c.free,before)
  assert.ok(history.move(true))
  assert.deepEqual(c.free.lots[i],d.lots[i])
 }
})

test('B-3 and B-4. Both gables reach an oblique kerb without crossing it',()=>{
 for(const side of [-1,1]){
  reset()
  place(build('pedestrian',[pt(-7,0),pt(7,0)]))
  place(build('pedestrian',[pt(3.25,-4),pt(1.9,3)]))
  const row=build('home',[pt(-3,side*.9),pt(1.62,side*.9)])
  const last=row.good.at(-1),edge=last.filter(p=>p.x>1.75)
  assert.equal(edge.length,2)
  for(const v of edge)assert.ok(Math.abs(v.x+v.z*1.35/7-(3.25-4*1.35/7-.29*Math.hypot(1,1.35/7)))<.001)
  for(const l of grid.lots.slice(grid.base))assert.ok(!overlaps(last,l.corners))
  place(row)
 }
})

test('B-4 and P6. A later street reshapes the end in preview, commit, undo and redo',()=>{
 reset()
 place(build('home',[pt(-4,0),pt(0,0)]))
 const before=structuredClone(c.free),history=edits(c)
 const d=build('roman',[pt(.9,-4),pt(1.6,4)])
 assert.equal(d.refit?.length,1)
 const [{i,q}]=d.refit
 assert.deepEqual(c.free,before)
 history.begin()
 assert.ok(commitFree(c,d))
 history.end()
 assert.deepEqual(c.free.lots[i],flatten(q))
 assert.ok(d.good.every(r=>!overlaps(q,r)))
 assert.ok(history.move())
 assert.deepEqual(c.free,before)
 assert.ok(history.move(true))
 assert.deepEqual(c.free.lots[i],flatten(q))
})

test('R-19. Fill follows the stroke on either side of a 56 percent hillside and stops mid-slope',()=>{
 for(const sign of [-1,1]){
  reset()
  const height=(x,z)=>sign*(.56*z+.144*x)
  for(const [a,b] of [[pt(-6,-1),pt(1,.15)],[pt(1,.15),pt(6,.65)]]){
   const d=draft(game,c,grid,[a,b],{id:'roman',fillSlope:true},height)
   assert.equal(d.reason,'Embankment')
   assert.ok(distance(d.path.at(-1),b)<.001)
   assert.ok(Object.values(d.patch).every(cell=>Number.isFinite(cell.point.deck)))
   place(d)
  }
  assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,1)
 }
})

test('B-16. Sweeping along free roofs opens one passage perpendicular to the street',()=>{
 reset()
 place(build('roman',[pt(-6,0),pt(6,0)]))
 const row=build('home',[pt(-4,.9),pt(4,.9)])
 place(row)
 const path=new Map(Object.keys(row.patch).slice(2,5).map(i=>[+i,{}]))
 const draft=porchDraft(game,c,grid,'home',path)
 assert.equal(draft.levels.size,1)
 assert.equal(draft.next.cells[path.keys().next().value].porch,1)
})

test('R-16. A circular plaza follows the loop and a wall leaves its centre open',()=>{
 reset()
 const loop=Array.from({length:65},(_,k)=>pt(3*Math.cos(k*Math.PI/32),3*Math.sin(k*Math.PI/32)))
 const plaza=build('monument',loop,{kind:'plaza'}),wall=build('wall',loop)
 for(const d of [plaza,wall])assert.equal(d.error,'')
 assert.ok(plaza.good.length>20&&plaza.good.flat().every(p=>Math.hypot(p.x,p.z)<3.1))
 assert.ok(wall.good.length>12&&wall.good.flat().every(p=>Math.hypot(p.x,p.z)>2.7))
})

test('R-20. Diagonal approaches meet both ends of the deck at 17 bearings in both directions',()=>{
 const terrain={...field,water:Uint8Array.from(ids,i=>Number(Math.abs(X(i))<=1))}
 const town={...c,center:[1,48],meshSeed:undefined,meshAngle:undefined,hubs:undefined,field:terrain,free:undefined,cells:{}}
 const mesh=townMesh(town)
 const at=(x,z)=>({x,z,i:mesh.nearest(x,z)})
 for(const id of ['roman','pedestrian','avenue','path','boulevard'])for(let n=-8;n<=8;n++)for(const sign of [1,-1]){
  town.cells={};delete town.free;town.stock=Array(5).fill(1e4);mesh.syncFree(town)
  const d=draft(game,town,mesh,[at(-7*sign,-n*sign),at(7*sign,n*sign)],{id})
  assert.equal(d.error,'')
  assert.ok(d.work.approaches>=8)
  assert.equal(quoteLine(game,town,id,d.work,true).error,'')
  mesh.syncFree(town)
  assert.ok(validFree(town,mesh.base))
  assert.equal(new Set(streetGraph(mesh,town.cells).component.values()).size,1)
  const points=Object.values(d.work.patch).filter(o=>o.id==='bridge').map(o=>o.point)
  const extent=k=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k]))
  assert.ok(extent('z')<=extent('x')*Math.tan(Math.PI/9))
  for(const [k,q] of d.good.entries())assert.ok(!d.good.slice(k+1).some(r=>overlaps(q,r)))
 }
})

test('R-20. A manual span accepts a diagonal pedestrian street from either landing',()=>{
 reset()
 const water=field.water.slice()
 try{
  const hub=grid.lots[grid.hubs[0]],at=x=>grid.lotAt(hub.col+x,hub.row)
  for(let j=-1;j<=1;j++)field.water[at(j).r]=1
  const bridge=build('bridge',[at(-2),at(2)],{kind:'stone',alt:true})
  assert.equal(quoteLine(game,c,'bridge',bridge.work,true).error,'')
  grid.syncFree(c)
  for(const sign of [1,-1]){
   const a=at(sign*2),t=heading(at(-2*sign),a)+.63
   const b=pt(a.x+4*Math.cos(t),a.z+4*Math.sin(t))
   const street=build('pedestrian',sign>0?[a,b]:[b,a])
   assert.equal(street.error,'')
   assert.ok(distance(sign>0?street.path[0]:street.path.at(-1),a)<.001)
   place(street)
   assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,1)
  }
 }finally{field.water.set(water)}
})

test('A post stretches into a wall and a second gesture can continue it around a corner',()=>{
 reset()
 const post=build('wall',[pt(-4,0)])
 assert.ok(post.hint&&post.post)
 assert.ok(!commitFree(c,post))
 assert.equal(Object.keys(c.cells).length,0)
 const short=build('wall',[pt(-4,0),pt(-3.68,0)])
 assert.ok(Math.abs(short.patch[grid.base].spans[0][1].x+3.68)<.001)
 const first=build('wall',[pt(-4,0),pt(0,0)])
 place(first)
 for(const end of [pt(3,0),pt(0,3),pt(.5,-3)]){
  const next=build('wall',[pt(-.2,.08),end])
  assert.equal(next.error,'')
  assert.ok(distance(next.path[0],pt(0,0))<.001)
  assert.equal(next.bad.length,0)
 }
 const back=build('wall',[pt(.05,0),pt(-3.9,0)])
 assert.ok(back.error)
 assert.equal(back.good.length,0)
 place(build('wall',[pt(-.2,.08),pt(0,3)]))
})

test('Walls keep corners, follow the kerb and never leave stray pieces through a house',()=>{
 reset()
 const angle=build('wall',[pt(0,0),pt(2,0),pt(2,4)])
 assert.ok(Object.values(angle.patch).some(c=>distance(c.spans[0][1],pt(2,0))<.001))
 place(build('pedestrian',[pt(-6,0),pt(6,0)]))
 const wall=build('wall',[pt(-4,.32),pt(4,.32)])
 assert.equal(wall.error,'')
 for(const q of wall.good)assert.ok(Math.abs(q[0].z-.29)<.001)
 reset()
 place(build('home',[pt(-2,0),pt(2,0)]))
 const across=build('wall',[pt(0,-4),pt(0,4)])
 assert.equal(across.obstacle,'Building in way')
 assert.ok(across.error&&!across.good.length&&!commitFree(c,across))
})

test('A short stroke joins two facing kerbs beside shops at 450 pointer positions and directions',()=>{
 const line=(a,b,u,v)=>Array.from({length:20},(_,j)=>pt(a+(u-a)*j/19,b+(v-b)*j/19))
 for(const z of [-.3,0,.3])for(const gap of [1.1,1.4,1.7,2,2.3]){
  reset()
  place(build('pedestrian',line(-6,0,0,0)))
  place(build('pedestrian',line(gap,z,6,z+.25)))
  const shops=build('butcher',line(-4,-.8,-.3,-.8))
  place(shops)
  for(const x of [-.55,-.3,0,.25,.48])for(const dz of [-.16,0,.16])for(const reverse of [true,false]){
   const pts=line(x,dz,gap-x,z+dz),d=build('pedestrian',reverse?pts.reverse():pts)
   assert.ok(!d.error&&!d.square&&!d.remove.size&&d.good.length)
   for(const q of d.good)for(const r of shops.good)assert.ok(!overlaps(q,r))
  }
  place(build('pedestrian',line(-.24,.06,gap+.25,z-.04)))
  assert.equal(new Set(streetGraph(grid,c.cells).component.values()).size,1)
 }
})

test('Both sides of a curved shopping street accept a second street or wall right behind the shops',()=>{
 const arc=(r,a,b)=>Array.from({length:27},(_,k)=>{
  const t=a+(b-a)*k/26
  return pt(r*Math.sin(t),r*Math.cos(t)-7)
 })
 for(const side of [-1,1]){
  reset()
  place(build('pedestrian',arc(7,-1.12,1.12)))
  const shops=build('butcher',arc(7+side*.82,-.55,.55))
  place(shops)
  for(const id of ['pedestrian','roman','wall'])for(const gap of [1.17,1.27,1.35,1.48,1.62,1.72]){
   const d=build(id,arc(7+side*gap,-.8,.8))
   assert.equal(d.error,'')
   assert.ok(d.good.length>5&&!d.bad.length)
   for(const q of d.good)for(const r of shops.good)assert.ok(!overlaps(q,r))
  }
 }
})
