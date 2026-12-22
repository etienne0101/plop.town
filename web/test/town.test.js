import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,defaults,advance,build,capacity,reason,migrate,pave,passage,production} from '../src/game.js'
import {ids,shape,project} from '../src/land.js'
import {townMesh} from '../src/mesh.js'
import {streetGraph,trafficPlan,gatesFor,position} from '../src/traffic.js'
import {edits} from '../src/history.js'
import {architecture} from '../src/architecture.js'

const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
const site=shape(field,defaults)
const camp=(center=[2,47])=>({center,field,site,pop:6,style:'loire',stock:[500,500,500,500,500],cells:{},gridVersion:3})
const grid=townMesh(camp()),hub=grid.lots[grid.hubs[0]]
const lot=(x,z=0)=>grid.lotAt(hub.col+x,hub.row+z).i

test('manoir et château accessibles dans le camp à 500, sept niveaux au maximum',()=>{
 const g=initial(),c=camp()
 for(const id of ['manor','castle']){
  c.pop=499
  assert.match(reason(g,c,id),/500/)
  c.pop=500
  const i=lot(id==='castle'?1:0)
  for(let k=0;k<7;k++)assert.equal(build(g,c,i,id,false,grid),'')
  const before=c.stock.slice()
  assert.match(build(g,c,i,id,false,grid),/Hauteur/)
  assert.deepEqual(c.stock,before)
 }
 assert.equal(capacity(g,c),6+8*4)
 delete g.sevenLevels
 g.rules.floors=5
 assert.equal(migrate(g).rules.floors,7)
 g.rules.floors=5
 assert.equal(migrate(g).rules.floors,5)
})
test('un porche traverse trois cases, conserve les étages et refuse le passage à travers les piliers',()=>{
 const c=camp(),g=initial(),log=edits(c)
 for(let z=-1;z<=1;z++)for(let x=-1;x<=1;x++)c.cells[lot(x,z)]={id:'home',h:3}
 for(const z of [-2,2])c.cells[lot(0,z)]={id:'roman',h:1}
 assert.equal(passage(grid,c.cells,lot(-1,-1)),undefined)
 const before=capacity(g,c)
 log.begin()
 assert.equal(build(g,c,lot(0,1),'remove',false,grid),'')
 log.end()
 assert.equal(capacity(g,c),before-12)
 for(const z of [-1,0,1])assert.deepEqual(c.cells[lot(0,z)],{id:'home',h:3,porch:1})
 assert.equal(streetGraph(grid,c.cells).route(lot(0,-2),lot(0,2)).length,5)
 assert.ok(log.move())
 assert.equal(capacity(g,c),before)
 assert.equal(streetGraph(grid,c.cells).route(lot(0,-2),lot(0,2)).length,0)
 assert.ok(log.move(true))
 assert.equal(build(g,c,lot(0),'home',false,grid),'')
 assert.deepEqual(c.cells[lot(0)],{id:'home',h:4,porch:1})
 for(let k=0;k<3;k++)build(g,c,lot(0),'remove',false,grid)
 assert.equal(c.cells[lot(0)],undefined)
})
test('Some isolated third floors carry a turret, and widening merges the roof',()=>{
 const c=camp()
 c.cells[lot(0)]={id:'home',h:3}
 c.cells[lot(1)]={id:'home',h:2}
 function spires(){
  let count=0
  const geo=architecture(c,new Float32Array(grid.lots.length),shape=>{if([1,8,19].includes(shape))count++},()=>{},grid)
  geo?.dispose()
  return count
 }
 // One property in a few gets a tower, so a street never lines them up.
 const crowned=[]
 for(let x=-8;x<8;x+=2){
  c.cells={[lot(x)]:{id:'home',h:3},[lot(x+1)]:{id:'home',h:2}}
  crowned.push(spires()>0)
 }
 assert.ok(crowned.includes(true)&&crowned.includes(false))
 const x=2*crowned.indexOf(true)-8
 c.cells={[lot(x)]:{id:'home',h:3},[lot(x+1)]:{id:'home',h:2}}
 assert.ok(spires()>0)
 c.style='red';assert.equal(spires(),0);c.style='local'
 c.cells[lot(x+1)].h++
 assert.equal(spires(),0)
})
test('échanges des deux côtés, livraisons différées et retour des visiteurs après suspension',()=>{
 const g=initial(),a=camp(),b=camp(project(a.center,160,0))
 g.camps.push(a,b)
 a.name='Loire';b.name='Val';a.stock=[180,240,200,0,0];b.stock=[100,120,0,200,0]
 const r={a:0,b:1,path:[project(a.center,39,0),project(b.center,-39,0)],km:20}
 assert.equal(pave(g,r),'')
 assert.equal(g.transit.length,2)
 assert.ok(g.transit.every(m=>m.visitors===1&&m.due===3))
 const totals=()=>a.stock.map((n,j)=>n+b.stock[j]+g.transit.reduce((v,m)=>v+(m.due>g.day?m.goods[j]:0),0))
 const before=totals()
 advance(g)
 const income=production(g,a).map((v,j)=>v+production(g,b)[j])
 assert.deepEqual(totals(),before.map((n,j)=>n+income[j]))
 assert.equal(g.transit.find(m=>m.a===0&&m.sent===2).goods[2],8)
 assert.equal(g.transit.find(m=>m.a===1&&m.sent===2).goods[3],8)
 const gates=gatesFor(g,a,grid),plan=trafficPlan(a,grid,g,gates)
 const departing=plan.trips.filter(t=>t.gate===1&&!t.inbound)
 assert.ok(departing.some(t=>t.cargo?.trade==='Val'&&t.cargo.qty===8))
 assert.ok(departing.some(t=>!t.cargo))
 for(const t of departing){
  assert.ok(t.points.length>t.path.length)
  assert.ok(Object.values(position(t,t.start+t.crossing)).every(Number.isFinite))
 }
 r.paused=true
 advance(g)
 assert.ok(g.transit.some(m=>m.returning))
 assert.equal(b.stock[2],0)
 advance(g)
 assert.equal(b.stock[2],8)
 assert.equal(a.stock[3],8)
 const arrivals=trafficPlan(a,grid,g,gates).trips.filter(t=>t.gate===1&&t.inbound)
 assert.ok(arrivals.some(t=>t.cargo))
 for(let k=0;k<4;k++)advance(g)
 assert.equal(g.transit.length,0)
 assert.equal(b.stock[2],8)
 assert.equal(a.pop+b.pop,12)
})

test('trois niveaux de café, puis Maison, puis suppression du logement',()=>{
 const g=initial(),c=camp(),i=lot(0)
 for(let n=0;n<3;n++)assert.equal(build(g,c,i,'cafe',false,grid),'')
 assert.deepEqual(c.cells[i],{id:'cafe',h:3})
 assert.equal(capacity(g,c),6)
 const before=c.stock.slice()
 assert.ok(build(g,c,i,'bakery',false,grid))
 assert.deepEqual(c.stock,before)
 assert.equal(build(g,c,i,'home',false,grid),'')
 assert.deepEqual(c.cells[i],{id:'cafe',h:4,homes:1})
 assert.equal(capacity(g,c),10)
 assert.equal(build(g,c,i,'remove',false,grid),'')
 assert.deepEqual(c.cells[i],{id:'cafe',h:3})
})
test('un seul dôme, des galeries et deux pavillons pour une université élargie',()=>{
 const c=camp(),parts=[]
 for(let x=-3;x<=3;x++)c.cells[lot(x)]={id:'college',h:2}
 const geo=architecture(c,new Float32Array(grid.lots.length),(...p)=>parts.push(p),()=>{},grid)
 assert.equal(parts.filter(([s,,,,w])=>s===2&&w>1).length,1)
 assert.ok(parts.filter(([s])=>s===7).length>6)
 assert.equal(parts.filter(([,,,,w])=>w===.272).length,2)
 assert.ok(geo.attributes.position.array.every(Number.isFinite))
 geo.dispose()
})

test('porche dès trois cases de large et deux niveaux, dans les deux orientations',()=>{
 for(const axis of [0,1])for(const id of ['home','cafe','college']){
  const c=camp(),g=initial(),i=lot(0)
  for(const k of [-1,0,1])c.cells[lot(k*axis,k*(1-axis))]={id,h:2}
  assert.equal(build(g,c,i,'remove',false,grid),'')
  assert.deepEqual(c.cells[i],{id,h:2,porch:axis})
  const geo=architecture(c,new Float32Array(grid.lots.length),()=>{},()=>{},grid)
  geo?.dispose()
 }
})
test('une façade mixte peut être percée sans démolir une annexe basse à l’arrière',()=>{
 const g=initial(),c=camp()
 c.cells[lot(0)]={id:'home',h:2}
 c.cells[lot(1)]={id:'bakery',h:1}
 c.cells[lot(-1)]={id:'cafe',h:1}
 c.cells[lot(0,-1)]={id:'home',h:1}
 assert.deepEqual(passage(grid,c.cells,lot(0)),[[lot(0),1]])
 assert.equal(build(g,c,lot(0),'remove',false,grid),'')
 assert.equal(c.cells[lot(0)].porch,1)
 assert.deepEqual(c.cells[lot(0,-1)],{id:'home',h:1})
})

test('la gomme ne perce pas une université fermée, même avec un porche ailleurs',()=>{
 const c=camp()
 for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)
  if(Math.max(Math.abs(x),Math.abs(z))===2)c.cells[lot(x,z)]={id:'college',h:2}
 const i=lot(0,2)
 assert.equal(passage(grid,c.cells,i),undefined)
 c.cells[lot(0,-2)].porch=1
 assert.equal(passage(grid,c.cells,i),undefined)
 build(initial(),c,i,'remove',false,grid)
 assert.deepEqual(c.cells[i],{id:'college',h:1})
})

test('sur une pente, le mur descend sous le terrain et les portes suivent le sol',()=>{
 for(const id of ['college','home']){
  const c=camp(),height=grid.lots.map(()=>0),parts=[],bases=new Map()
  for(let x=-3;x<=3;x++){
   c.cells[lot(x)]={id,h:2}
   height[lot(x)]=-x*.22
  }
  let active
  const put=(...p)=>parts.push([active,...p])
  const geo=architecture(c,height,put,(...p)=>put(0,...p),grid,i=>active=i,null,null,bases)
  const down=parts.filter(([i])=>i===lot(3))
  const walls=down.filter(([,s,,,,w,,d])=>s===0&&w===1&&d===1)
  assert.equal(walls[0][8],walls[1][8])
  assert.ok(walls[0][3]<height[lot(3)])
  assert.ok(down.some(p=>p[8]===0x593325&&p[3]===height[lot(3)]))
  assert.ok(parts.every(p=>p.slice(1,9).every(Number.isFinite)&&p[5]>0&&p[6]>0&&p[7]>0))
  if(id==='college'){
   const steps=parts.filter(p=>p[0]===lot(0)&&p[1]===0&&p[5]>=.91&&p[7]>=.22&&p[7]<.33&&p[3]<0)
   assert.equal(steps.length,3)
   assert.ok(steps.every(p=>p[3]+p[6]>0))
  }
  geo?.dispose()
 }
})

test('single-lot history restores a new house and a floor above a shop without touching other lots',()=>{
 const g=initial(),c=camp(),history=edits(c)
 const shop=lot(1),home=lot(0)
 c.cells[shop]={id:'bakery',h:1}
 c.cells[lot(-1)]={id:'home',h:1}
 const other=c.cells[lot(-1)]
 const stock=c.stock.slice()
 for(const i of [home,shop]){
  history.begin(i)
  assert.equal(build(g,c,i,'home',false,grid),'')
  history.end()
 }
 assert.equal(c.cells[shop].homes,1)
 assert.ok(history.move())
 assert.deepEqual(c.cells[shop],{id:'bakery',h:1})
 assert.ok(history.move())
 assert.equal(c.cells[home],undefined)
 assert.deepEqual(c.stock,stock)
 assert.ok(history.move(true)&&history.move(true))
 assert.equal(c.cells[home].h,1)
 assert.equal(c.cells[shop].h,2)
 assert.equal(other,c.cells[lot(-1)])
})

test('incremental home painting matches fresh paving including preview clearing and street upgrades',async()=>{
 const {paving}=await import('../src/paving.js')
 const {landscape}=await import('../src/biomes.js')
 const c=camp(),street=lot(0),home=lot(1)
 const paint=paving(c,{},grid,landscape(c))
 c.cells[street]={id:'avenue',h:1}
 paint.areas=new Map([[street,{score:20}]])
 paint.repaint()
 const before=paint.texture.image.data.slice()
 paint.mark([home])
 c.cells[home]={id:'home',h:1}
 paint.areas.get(street).score=60
 paint.home(home,c.cells)
 const local=paint.texture.image.data.slice()
 assert.notEqual(local[4*home+3],before[4*home+3])
 paint.repaint()
 assert.deepEqual(local,paint.texture.image.data)
 delete c.cells[home]
 paint.areas.get(street).score=20
 paint.repaint()
 assert.deepEqual(before,paint.texture.image.data)
 paint.dispose()
})
