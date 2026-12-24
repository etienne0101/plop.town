import test from 'node:test'
import assert from 'node:assert/strict'
import {centreLine,readStroke,squareRadius,squareRoom,squareKey} from '../src/streetNet.js'
import {streetGraph} from '../src/traffic.js'
import {network} from '../src/junctions.js'
import {draft,commitFree} from '../src/drawing.js'
import {readSave} from '../src/saves.js'
import {townMesh,sample} from '../src/mesh.js'
import {riverbed} from '../src/rivers.js'
import {shape,ids,X,Y,S,surfaceHeight,average} from '../src/land.js'
import {initial} from '../src/game.js'
import {roadbed,embankment,boreThrough} from '../src/earthworks.js'
import {edits} from '../src/history.js'
import {crossings} from '../src/footprints.js'
import {appendRoad,flatten,distance,heading,turn,overlaps} from '../src/stroke.js'

const pt=(x,z)=>({x,z})
const line=(a,b,n=20)=>Array.from({length:n+1},(_,i)=>pt(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))
function town(){
 const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
 const game=initial()
 const c={name:'Streets',style:'loire',center:[2,47],site:shape(field,game.rules),field,stock:[9e5,9e5,9e5,9e5,9e5],pop:6,gridVersion:3,cells:{}}
 game.camps=[c]
 const grid=townMesh(c)
 const build=(id,points)=>{const d=draft(game,c,grid,points,{id});assert.equal(d.error,'');commitFree(c,d);grid.syncFree(c,d.remove.size?null:d.lots);return d}
 return {c,grid,build,game}
}
// Largest heading change per unit of length along a polyline.
function sharpest(ps){
 let worst=0
 for(let i=1;i<ps.length-1;i++){
  const d=(distance(ps[i-1],ps[i])+distance(ps[i],ps[i+1]))/2
  if(d>.02)worst=Math.max(worst,Math.abs(turn(heading(ps[i],ps[i+1])-heading(ps[i-1],ps[i])))/d)
 }
 return worst
}

test('A hand drawn bend flows as one curve, a deliberate corner stays a corner',()=>{
 const wobbly=Array.from({length:40},(_,i)=>{const a=i/39*Math.PI*.9;return pt(Math.cos(Math.PI-a)*2.2+Math.sin(i*1.7)*.03,-Math.sin(a)*2.6)})
 const curve=centreLine(wobbly)
 assert.ok(sharpest(curve.points)<1.1)
 const corner=centreLine([...line(pt(0,0),pt(4,0),12),...line(pt(4,0),pt(4,4),12).slice(1)])
 const bends=corner.points.slice(1,-1).map((p,i)=>Math.abs(turn(heading(p,corner.points[i+2])-heading(corner.points[i],p))))
 assert.ok(bends.reduce((a,b)=>a+b,0)>1.4)
 assert.ok(distance(corner.points[0],pt(0,0))<.01&&distance(corner.points.at(-1),pt(4,4))<.01)
})

test('Retracing a street straightens it and a tee gets rounded kerbs',()=>{
 const {c,grid,build}=town()
 build('roman',[pt(-5,0),pt(-2,-.5),pt(0,-.7),pt(2,-.5),pt(5,0)])
 const again=build('roman',[pt(-5,0),pt(-2,-.2),pt(0,-.25),pt(2,-.2),pt(5,0)])
 assert.ok(again.remove.size>0)
 for(const q of again.good)for(const p of q)assert.ok(Math.abs(p.z)<.6)
 build('roman',line(pt(1,5),pt(1,.6)))
 const [node]=network(grid,c.cells,c.squares).nodes
 assert.equal(node.arms.length,3)
 assert.ok(node.corners.filter(c=>c.gap<2.7&&c.outer.length>6).length===2)
})

test('A four way crossing opens into a square that undo can close again',()=>{
 const {c,grid,build}=town()
 build('roman',line(pt(-6,0),pt(6,0)));build('roman',line(pt(0,-6),pt(.1,6)))
 const [node]=crossings(grid,c.cells)
 assert.equal(node.arms.length,4)
 assert.equal(squareRadius(node),.6)
 build('home',line(pt(2,1),pt(5,1)))
 const room=squareRoom(grid.space,node.p)
 assert.ok(room>1&&room<2.6)
 const history=edits(c)
 history.begin();c.squares={...c.squares,[squareKey(node.p)]:1.5};history.end()
 assert.equal(squareRadius(node,c.squares),1.5)
 assert.ok(history.move())
 assert.equal(squareRadius(node,c.squares),.6)
})

test('Undo after a retrace brings back the old line, a second undo removes the street',()=>{
 const {c,grid,game}=town()
 const history=edits(c)
 const step=points=>{history.begin();const d=draft(game,c,grid,points,{id:'roman'});assert.equal(d.error,'');commitFree(c,d);history.end();grid.syncFree(c,null);return d}
 step([pt(-5,0),pt(-2,-.5),pt(0,-.7),pt(2,-.5),pt(5,0)])
 const curved=JSON.stringify(c.free.lots)
 step([pt(-5,0),pt(-2,-.2),pt(0,-.25),pt(2,-.2),pt(5,0)])
 assert.notEqual(JSON.stringify(c.free.lots),curved)
 assert.ok(history.move());grid.syncFree(c,null)
 assert.equal(JSON.stringify(c.free.lots),curved)
 assert.ok(history.move())
 assert.ok(!c.free||!Object.keys(c.free.lots).length)
})

const jitter=(ps,a=.04)=>ps.map((p,i)=>pt(p.x+Math.sin(i*2.3)*a,p.z+Math.cos(i*1.7)*a))
test('A rough square becomes a true square and a rough ring a circle',()=>{
 const sq=jitter([...line(pt(0,0),pt(4,.3),30),...line(pt(4,.3),pt(4.2,4),30).slice(1),...line(pt(4.2,4),pt(.1,3.8),30).slice(1),...line(pt(.1,3.8),pt(0,.1),30).slice(1)])
 const square=readStroke(sq,{radius:.68})
 assert.equal(square.kind,'rectangle');assert.ok(square.perfect)
 const v=square.control
 for(let k=0;k<4;k++){
  const bend=Math.abs(turn(heading(v[k+1],v[(k+2)%4])-heading(v[k],v[k+1])))
  assert.ok(Math.abs(bend-Math.PI/2)<1e-6)
  assert.ok(Math.abs(distance(v[k],v[k+1])-distance(v[0],v[1]))<1e-6)
 }
 const ring=Array.from({length:80},(_,i)=>{const a=i/79*2*Math.PI;return pt(Math.cos(a)*2*(1+.08*Math.sin(3*a)),Math.sin(a)*2*(1+.05*Math.cos(2*a)))})
 const circle=readStroke(ring,{radius:.68})
 assert.equal(circle.kind,'ring')
 const o=circle.control.reduce((m,p)=>({x:m.x+p.x/circle.control.length,z:m.z+p.z/circle.control.length}),{x:0,z:0})
 const radii=circle.control.map(p=>distance(p,o))
 assert.ok(Math.max(...radii)-Math.min(...radii)<.05)
})

test('Going back over a stroke rubs it out, a curl vanishes and a short last move still turns',()=>{
 const back=readStroke([...line(pt(0,0),pt(5,0),40),...line(pt(5,0),pt(3,0),20).slice(1),...line(pt(3,0),pt(3,3),20).slice(1)],{radius:.68})
 assert.equal(back.control.length,3);assert.ok(distance(back.control[1],pt(3,0))<.05)
 const curl=readStroke([...line(pt(0,0),pt(3,0),20),...Array.from({length:20},(_,i)=>{const a=i/19*2*Math.PI;return pt(3+Math.sin(a)*.3,.3-Math.cos(a)*.3)}),...line(pt(3,0),pt(6,0),20)],{radius:.68})
 assert.equal(curl.kind,'line')
 const ell=readStroke(jitter([...line(pt(0,0),pt(5,0),40),...line(pt(5,0),pt(5.1,.8),8).slice(1)],.02),{radius:.68})
 assert.equal(ell.control.length,3)
 const street=centreLine([...line(pt(0,0),pt(5,0),40),...line(pt(5,0),pt(5.1,.8),8).slice(1)])
 assert.ok(Math.abs(turn(heading(street.points.at(-2),street.points.at(-1))-Math.PI/2))<.05)
 const skew=readStroke(jitter([...line(pt(0,0),pt(5,0),40),...line(pt(5,0),pt(5.8,4),30).slice(1)],.03),{radius:.68})
 assert.ok(Math.abs(turn(heading(skew.control[1],skew.control[2])-heading(skew.control[0],skew.control[1]))-Math.PI/2)<1e-6)
})

test('A tidied street keeps its stroke so undo can give back the rough version',()=>{
 const {c,grid,game}=town()
 const ring=Array.from({length:80},(_,i)=>{const a=i/79*2*Math.PI;return pt(Math.cos(a)*3*(1+.06*Math.sin(3*a)),Math.sin(a)*3)})
 const d=draft(game,c,grid,ring,{id:'roman'})
 assert.equal(d.error,'');assert.ok(d.rough)
 const rough=draft(game,c,grid,d.rough,{id:'roman',rough:true})
 assert.equal(rough.error,'');assert.ok(!rough.rough)
 assert.notDeepEqual(rough.lots,d.lots)
 assert.ok(distance(rough.path[0],rough.path.at(-1))<.01)
})

test('Drawing over a street of another kind replaces it, and a street can carry on from any dead end',()=>{
 const {c,grid,build}=town()
 build('roman',line(pt(-5,0),pt(5,0)))
 const avenue=build('avenue',line(pt(-5,.1),pt(5,-.1),30))
 assert.ok(avenue.remove.size>0)
 assert.ok(Object.values(c.cells).every(cell=>cell.id==='avenue'))
 const next=build('pedestrian',line(pt(5.3,0),pt(5.4,4),20))
 assert.equal(next.error,'')
 assert.ok(Object.values(c.cells).some(cell=>cell.id==='pedestrian'))
})

test('A street too steep for the slope is offered as switchbacks that climb gently',()=>{
 const {c,grid,game}=town()
 const slope=(x,z)=>.32*x
 const d=draft(game,c,grid,line(pt(-4,0),pt(4,0),40),{id:'roman'},slope)
 assert.equal(d.error,'')
 assert.equal(d.reason,'Switchbacks')
 assert.equal(d.alternative,true)
 assert.equal(d.bad.length,0)
 assert.ok(d.good.length>20)
 assert.ok(Object.values(d.patch).every(c=>c.graded&&Number.isFinite(c.point.deck)))
 for(let k=1;k<d.good.length;k++)assert.equal(roadbed(d.good[k-1],slope)[1],roadbed(d.good[k],slope)[0])
 // On a contour, every post and both rails must be on the downhill side.
 for(const sign of [-1,1]){
  const shapes=[],at=(u,v)=>pt(v-.5,u),height=(x,z)=>sign*.32*x
  const deck=roadbed([at(0,0),at(1,0),at(1,1),at(0,1)],height)
  assert.deepEqual(deck,[.16,.16])
  embankment(at,deck,height,ps=>shapes.push(ps),4)
  assert.ok(shapes.length>16)
  assert.ok(shapes.flat().every(([x,y,z])=>sign*x<0&&[x,y,z].every(Number.isFinite)))
 }
 // Long legs follow the contour; the path still ends where the stroke did.
 assert.ok(distance(d.path[0],pt(-4,0))<.05&&distance(d.path.at(-1),pt(4,0))<.05)
 assert.ok(sharpest(d.path)<1/.55)
 commitFree(c,d)
 assert.equal(Object.keys(c.cells).length,d.good.length)
 // A cliff stays refused.
 const cliff=draft(game,c,grid,line(pt(-4,6),pt(4,6),40),{id:'roman'},(x,z)=>.7*x)
 assert.equal(cliff.error,'Too steep')
})

test('A street through a ridge becomes a tunnel between two portals',()=>{
 const {c,grid,game}=town()
 const ridge=(x,z)=>Math.max(0,1.6-Math.abs(x)*.55)
 const d=draft(game,c,grid,line(pt(-6,0),pt(6,0),40),{id:'roman'},ridge)
 assert.equal(d.error,'')
 assert.equal(d.reason,'Tunnel through the hill')
 const inside=Object.values(d.patch).filter(cell=>cell.tunnel)
 assert.ok(inside.length>=3&&inside.length<d.good.length)
 // Walkers inside keep to the level of the portals, under the hill.
 for(const cell of inside)assert.ok(Math.abs(cell.point.deck)<.01&&ridge(cell.point.x,cell.point.z)>cell.point.deck)
 const history=edits(c)
 history.begin(Object.keys(d.patch).map(Number),null,d.tunnel)
 commitFree(c,d);history.end();grid.syncFree(c,d.lots)
 assert.ok(history.move())
 assert.equal(Object.keys(c.cells).length,0)
 assert.equal(history.restore.id,'roman')
 assert.deepEqual(history.restore.raw,line(pt(-6,0),pt(6,0),40))
 assert.ok(history.move(true))
 assert.equal(history.restore,null)
 grid.syncFree(c)
 // The hill above has no frontage: a house there does not join the tunnel.
 const house=draft(game,c,grid,line(pt(-.5,.9),pt(.5,.9),10),{id:'home'},ridge)
 assert.ok(!house.snap)
})

test('A street drawn across a tunnel keeps the same line and paving as on an empty ridge',()=>{
 for(const z of [1.4,1]){
  const {c,grid,game}=town()
  const ridge=x=>Math.min(1.6,Math.max(0,4.2-Math.abs(x)*.8))
  const stroke=line(pt(-2,-z),pt(2,z),40)
  const across=()=>draft(game,c,grid,stroke,{id:'roman'},ridge)
  const before=across()
  assert.equal(before.error,'')
  const tunnel=draft(game,c,grid,line(pt(-9,0),pt(9,0),60),{id:'roman'},ridge)
  assert.equal(tunnel.error,'')
  assert.ok(Object.values(tunnel.patch).some(cell=>cell.tunnel))
  commitFree(c,tunnel)
  grid.syncFree(c,tunnel.lots)
  const after=across()
  assert.equal(after.error,'')
  assert.equal(after.remove.size,0)
  assert.deepEqual(after.path,before.path)
  assert.deepEqual(after.good,before.good)
  commitFree(c,after)
  grid.syncFree(c,after.lots)
  for(const added of [true,false]){
   if(!added)grid.syncFree(c)
   assert.equal(crossings(grid,c.cells).length,0)
   for(const i of Object.keys(after.patch)){
    const lot=grid.lots[i]
    assert.ok(!lot.links?.some(j=>c.cells[j].tunnel))
   }
   // The shared ends between the bore and its approaches still connect.
   assert.ok(Object.keys(tunnel.patch).some(i=>c.cells[i].tunnel&&
    grid.lots[i].neighbors.some(j=>c.cells[j]&&!c.cells[j].tunnel)))
  }
 }
})

test('The side of a tunnel gives neither a shortcut nor a front door on the ridge',()=>{
 for(const [id,z] of [['roman',.92],['home',1],['roman',0]]){
  const {c,grid,game}=town()
  const ridge=x=>Math.min(1.6,Math.max(0,4.2-Math.abs(x)*.8))
  function lay(id,from,to){
   const d=draft(game,c,grid,line(from,to,60),{id},ridge)
   assert.equal(d.error,'')
   commitFree(c,d)
   grid.syncFree(c,d.lots)
   return Object.keys(d.patch).map(Number)
  }
  // Reuse early lot IDs so a reload interleaves the two streets.
  const spare=z===0?lay('roman',pt(-2,10),pt(0,10)):[]
  const lower=lay('roman',pt(-9,0),pt(9,0))
  if(spare.length){
   for(const i of spare){delete c.cells[i];delete c.free.lots[i]}
   grid.syncFree(c)
  }
  const upper=lay(id,pt(-2,z),pt(2,z))
  assert.ok(lower.some(i=>c.cells[i].tunnel))
  assert.ok(upper.length>1)
  function check(){
   const graph=streetGraph(grid,c.cells)
   assert.equal(graph.route(lower[0],lower.at(-1)).length,lower.length)
   if(id==='home')assert.equal(graph.entrances(upper).size,0)
   else{
    assert.equal(graph.route(upper[0],upper.at(-1)).length,upper.length)
    assert.deepEqual(graph.route(upper[0],lower[0]),[])
   }
  }
  check()
  grid.syncFree(c)
  check()
 }
})

test('A tunnel meets its approach on a carved riverbank in either drawing direction',()=>{
 const {c,game}=town()
 const {h,water}=c.field
 for(const i of ids){
  water[i]=+(Y(i)===1&&X(i)<=6)
  h[i]=water[i]?0:S*(1.5+Math.min(1.6,Math.max(0,4.2-Math.abs(X(i)-10)*.8)))
 }
 c.site=shape(c.field,{...game.rules,area:.5})
 const bed=riverbed(c.field,h[c.site.anchor])
 const heights=bed.settle(h.map((v,i)=>surfaceHeight(h,c.site,i)))
 const ground=(x,z)=>bed.bank(sample(heights,x,z),x,z)
 for(const [a,b] of [[-5,25],[25,-5]]){
  c.cells={}
  delete c.free
  const grid=townMesh(c)
  const d=draft(game,c,grid,line(pt(a,-.7),pt(b,-.7),60),{id:'roman'},ground)
  assert.equal(d.error,'')
  assert.ok(d.tunnel)
  commitFree(c,d)
  grid.syncFree(c,d.lots)
  const road=Object.keys(d.patch).map(Number)
  assert.equal(road.length,30)
  // Saves made before per-bay slopes were recorded.
  for(const i of road)if(c.cells[i].tunnel)delete c.cells[i].point.halfRise
  const saved=readSave(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)).camps[0]
  for(const [g,cells] of [[grid,c.cells],[townMesh(saved),saved.cells]]){
   const graph=streetGraph(g,cells)
   assert.deepEqual(graph.route(road[0],road.at(-1)),road)
   assert.deepEqual(graph.route(road.at(-1),road[0]),road.slice().reverse())
  }
 }
})

test('A street above a cut bore cannot turn its buried end into a portal',()=>{
 const {c,grid,game}=town()
 const h=c.field.h
 for(const i of ids)h[i]=12.5*Math.min(1.6,Math.max(0,4.2-Math.abs(X(i)-10)*.8))
 const heights=h.map((v,i)=>((c.site.mask[i]?average(h,i)*.68+v*.32:v)-h[c.site.anchor])/12.5)
 function lay(a,b){
  const d=draft(game,c,grid,line(pt(a,0),pt(b,0),60),{id:'roman'},(x,z)=>sample(heights,x,z))
  assert.equal(d.error,'')
  commitFree(c,d)
  grid.syncFree(c,d.lots)
  return Object.keys(d.patch).map(Number)
 }
 const lower=lay(1,19)
 const mid=lower.length/2
 assert.ok(c.cells[lower[mid-1]].tunnel)
 assert.equal(streetGraph(grid,c.cells).route(lower[0],lower.at(-1)).length,lower.length)
 for(const i of lower.splice(mid)){delete c.cells[i];delete c.free.lots[i]}
 grid.syncFree(c)
 const upper=lay(10,12)
 function check(g,cells){
  const graph=streetGraph(g,cells)
  assert.equal(graph.route(lower[0],lower.at(-1)).length,lower.length)
  assert.equal(graph.route(upper[0],upper.at(-1)).length,upper.length)
  assert.deepEqual(graph.route(lower[0],upper.at(-1)),[])
  assert.deepEqual(graph.route(upper.at(-1),lower[0]),[])
 }
 check(grid,c.cells)
 const saved=readSave(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)).camps[0]
 check(townMesh(saved),saved.cells)
})

test('A sloping bend keeps its portal, but an isolated flat bay under the same street does not',()=>{
 const {c,grid,game}=town()
 const z=Math.sqrt(3)/2
 const edge=(x,y)=>[pt(x,y-.1),pt(x,y+.1)]
 const section=([a,b],[d,e])=>[a,d,e,b]
 const a=edge(-1,0),b=edge(0,0),d=edge(.5,z),e=edge(1,2*z)
 const bend=[section(a,b),section(b,d)],road=section(d,e)
 const [i,j,k]=[grid.base,grid.base+1,grid.base+2]
 const save=()=>readSave(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)).camps[0]
 function check(connected){
  grid.syncFree(c)
  const saved=save()
  for(const g of [grid,townMesh(saved)])assert.equal(g.lots[k].neighbors.includes(j),connected)
 }
 // The tunnel drops 0.4 per unit along its axis to a level exit.
 const points=boreThrough(bend,[],x=>x<-.9?.8:x>.4?0:1.2,.55)
 c.free={v:1,lots:{[i]:flatten(bend[0]),[j]:flatten(bend[1]),[k]:flatten(road)}}
 c.cells[i]={id:'pedestrian',h:1,tunnel:true,point:points.get(bend[0])}
 c.cells[j]={id:'pedestrian',h:1,tunnel:true,point:points.get(bend[1])}
 c.cells[k]={id:'pedestrian',h:1}
 check(true)
 for(const id of [i,j])delete c.cells[id].point.halfRise
 check(true)
 delete c.cells[i];delete c.free.lots[i]
 check(true)
 c.cells[j].point.halfRise=-.2
 check(true)
 const uphill=boreThrough(bend,[],x=>x<-.9?-.8:x>.4?0:1.2,.55)
 c.cells[j].point=uphill.get(bend[1])
 check(true)
 const flat=boreThrough([...bend,road],[],x=>Math.abs(x)>.9?-.2:.3,.55)
 c.cells[j].point=flat.get(bend[1])
 check(false)
})

test('A house above a cut tunnel cannot use its exposed end as a door',()=>{
 const {c,grid,game}=town()
 const ridge=x=>Math.min(1.6,Math.max(0,4.2-Math.abs(x)*.8))
 const tunnel=draft(game,c,grid,line(pt(-9,0),pt(9,0),60),{id:'roman'},ridge)
 assert.equal(tunnel.error,'')
 commitFree(c,tunnel)
 const lots=Object.keys(tunnel.patch)
 for(const i of lots.slice(lots.length/2)){delete c.cells[i];delete c.free.lots[i]}
 grid.syncFree(c)
 const house=draft(game,c,grid,line(pt(.44,-.46),pt(.44,.46)),{id:'home'},ridge)
 assert.equal(house.error,'')
 commitFree(c,house)
 grid.syncFree(c)
 const homes=Object.keys(house.patch).map(Number)
 assert.ok(homes.length)
 assert.equal(streetGraph(grid,c.cells).entrances(homes).size,0)
})

test('Streets are judged on their climb: along a contour a slope is fine',()=>{
 const {c,grid,game}=town()
 const slope=(x,z)=>.3*x
 assert.equal(draft(game,c,grid,line(pt(-4,-4),pt(-4,4),30),{id:'roman'},slope).error,'')
 const up=draft(game,c,grid,line(pt(-4,-8),pt(-1,-8),30),{id:'roman'},slope)
 assert.notEqual(up.reason,'')
})

test('A street that stops a little short of another, or of a dead end, still joins it',()=>{
 const pieces=(c,grid)=>{
  const streets=Object.keys(c.cells).map(Number),seen=new Set()
  let n=0
  for(const s of streets){
   if(seen.has(s))continue
   n++;seen.add(s)
   for(const q=[s];q.length;){
    const i=q.pop()
    for(const j of [...grid.lots[i].neighbors,...(grid.lots[i].links??[])])if(j>=0&&c.cells[j]&&!seen.has(j)){seen.add(j);q.push(j)}
   }
  }
  return n
 }
 for(const id of ['avenue','pedestrian','path']){
  for(const [first,second,other] of [
   // Stopping half a bay before the kerb, on the way to it.
   [[pt(-6,0),pt(6,0)],[pt(1,6),pt(1.2,.8)]],
   // Starting near a street at a slant.
   [[pt(-6,0),pt(6,0)],[pt(1,.7),pt(-6,4)]],
   // Carrying on a dead end just inside the one-bay catchment.
   [[pt(-6,0),pt(6,0)],[pt(6.95,.2),pt(11,.5)]],
   // A short link between two dead ends.
   [[pt(-6,0),pt(0,0)],[pt(.3,.2),pt(1.8,.9)],[pt(2,1),pt(6,3)]],
  ]){
   const {c,grid,build}=town()
   build('avenue',line(...first))
   if(other)build('avenue',line(...other))
   build(id,line(second[0],second[1]))
   assert.equal(pieces(c,grid),1)
  }
  // Running alongside, a street keeps its distance.
  const {c,grid,build}=town()
  build('avenue',line(pt(-6,0),pt(6,0)))
  build(id,line(pt(-4,1.3),pt(4,1.4)))
  assert.equal(pieces(c,grid),2)
 }
})

test('R-19. Continue downhill from a curved graded end without a duplicate junction or seam',()=>{
 const {game,c,grid}=town(),sample=(x,z)=>x*.32+.036*Math.sin(z*1.7+x)
 const plan=(a,b)=>draft(game,c,grid,line(a,b,33),{id:'roman'},sample)
 const first=plan(pt(8,0),pt(0,0))
 assert.equal(first.reason,'Switchbacks')
 commitFree(c,first);grid.syncFree(c,first.lots)
 for(const offset of [0,.15,.42,-.32])for(const z of [0,1,2,3,-3]){
  const next=plan(pt(offset,.16),pt(-7,z))
  assert.equal(next.error,'')
  assert.equal(next.reason,'Switchbacks')
  const q=next.good[0],last=first.good.at(-1)
  assert.ok(distance(q[0],last[1])<.001&&distance(q[3],last[2])<.001)
  for(const a of first.good)for(const b of next.good)assert.ok(!overlaps(a,b))
 }
})
test('I-7. A paused pointer or a fast reversal edits the tip while retaining the first turn',()=>{
 for(const n of [2,12,60]){
  const raw=[pt(0,0)],s={raw}
  let time=0
  for(const p of [...line(pt(0,0),pt(0,4),n),...line(pt(0,4),pt(7,4),n)])appendRoad(s,p,.04,time+=15)
  time+=300
  for(const p of [pt(7.03,3.89),pt(6.74,4.1),pt(6.49,4.24),pt(5,4.09),pt(4.75,4.13)]){
   appendRoad(s,p,.04,time+=15)
   assert.ok(Math.max(...raw.map(q=>q.x))<=p.x+.05)
   assert.equal(raw.at(-1),p)
   assert.ok(raw.some(q=>distance(q,pt(0,4))<.1))
  }
 }
})
test('R-19. A ridge can begin at a portal. A mild ridge allows a surface road and a plain slope stays above ground',()=>{
 const {game,c,grid}=town()
 const points=line(pt(-4,0),pt(4,0))
 const go=(sample,opts={})=>draft(game,c,grid,points,{id:'path',...opts},sample)
 const peak=go(x=>1.9-.47*Math.abs(x))
 assert.ok(peak.tunnel&&!peak.error)
 const mild=x=>.25-.06*Math.abs(x)
 assert.ok(!go(mild).tunnel)
 assert.ok(go(mild,{bore:true}).tunnel.surface)
 assert.ok(!go(mild,{surface:true}).tunnel)
 for(const sample of [()=>0,x=>.2*x,x=>-.16*x,x=>.1*Math.abs(x)]){
  const d=go(sample,{bore:true})
  assert.ok(d.hint&&d.error&&!d.tunnel)
 }
})

test('I-7. Aiming the tip after a pause stays buildable at 37 bearings on every street width',()=>{
 const {game,c,grid}=town()
 for(const id of ['roman','avenue','path','cycleway','boulevard','pedestrian']){
  for(let j=0;j<=36;j++){
   const angle=j*Math.PI/36,s={raw:line(pt(0,0),pt(6,0),32),lastMove:0}
   for(let k=1;k<=12;k++){
    const tip=pt(6+.15*k*Math.cos(angle),.15*k*Math.sin(angle))
    appendRoad(s,tip,.04,k*20+250)
    const d=draft(game,c,grid,s.raw,{id})
    assert.equal(d.error,'',id+' angle '+j+' step '+k)
    assert.ok(d.good.length&&!d.bad.length)
   }
  }
 }
})
