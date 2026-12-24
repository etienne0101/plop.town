import test from 'node:test'
import assert from 'node:assert/strict'
import {ids,shape} from '../src/land.js'
import {townMesh} from '../src/mesh.js'
import {defaults,initial,build,catalog} from '../src/game.js'
import {zonePlan,reserve,gardens,monuments} from '../src/zones.js'
import {landscapes} from '../src/landmarks.js'
import {categories,toolsFor,toolId} from '../src/toolbox.js'
import {architecture} from '../src/architecture.js'
import {styles} from '../src/styles.js'
import {shopLevel,shopTitle,shops} from '../src/commerce.js'
import {traceStreet,traceLine} from '../src/lines.js'
import {furniture} from '../src/squares.js'
import {trafficPlan,cycle,position} from '../src/traffic.js'
import {readSave} from '../src/saves.js'
import {district} from '../src/provisions.js'
import {census} from '../src/society.js'

const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
const site=shape(field,defaults)
const camp=()=>({name:'Test',center:[2,47],code:'FR-37',field,site,pop:40,stock:[500,500,500,500,500],cells:{},gridVersion:3})
const grid=townMesh(camp()),hub=grid.lots[grid.hubs[0]]
const lot=(x,z=0)=>grid.lotAt(hub.col+x,hub.row+z)
const point=(x,z)=>lot(x,z).corners.find(p=>p.col===hub.col+x&&p.row===hub.row+z)
const height=new Float32Array(grid.lots.length)
const put=(c,x,z,id,h=1)=>c.cells[lot(x,z).i]={id,h}

test('the toolbar covers every tool once and separates crops from gardens',()=>{
 const c=camp(),list=Object.keys(categories).flatMap(t=>toolsFor(t,c,catalog))
 assert.equal(new Set(list).size,list.length)
 assert.deepEqual(new Set(list.map(toolId)),new Set(Object.keys(catalog)))
 for(const k of [...Object.keys(gardens),...Object.keys(monuments)])assert.ok(list.includes(k))
 assert.deepEqual(toolsFor('garden',c,catalog),['wild','formal','flowerDeck','woodDeck'])
 assert.deepEqual(toolsFor('farms',c,catalog),['crops','vegetable','pasture','vineyard'])
 assert.ok(toolsFor('services',c,catalog).includes('parish'))
 assert.ok(!toolsFor('services',{...c,code:'JP'},catalog).includes('abbey'))
 assert.ok(toolsFor('farms',{...c,center:[-71,-34]},catalog).includes('vineyard'))
 assert.ok(!toolsFor('farms',{...c,center:[16,78]},catalog).includes('vineyard'))
})

test('an avenue keeps trees on both diagonal bearings and protects its flanks',()=>{
 for(const s of [-1,1]){
  const c=camp()
  c.cells=traceStreet(grid,{},lot(-3,-3*s),lot(3,3*s),'avenue',true).patch
  const trees=furniture(grid,c.cells,hub.i).filter(f=>f.type==='tree')
  assert.equal(trees.length,2)
  for(const id of ['garden','monument']){
   const z=zonePlan(grid,c.cells,lot(1),lot(1),id,id==='garden'?'formal':'arch',[])
   assert.ok(reserve(c,z))
   assert.equal(c.cells[lot(1).i],undefined)
  }
 }
})

test('the outer quadrant of a boulevard bend is reserved in both building orders',()=>{
 const c=camp(),g=initial()
 const a=traceLine(grid,c.cells,point(-3,0),point(0,0),'boulevard')
 Object.assign(c.cells,a.patch)
 const b=traceLine(grid,c.cells,point(0,0),point(0,3),'boulevard')
 assert.ok(!b.error)
 const corner=lot(0,-1)
 assert.equal(b.patch[corner.i],undefined)
 const merged={...c.cells,...b.patch}
 assert.ok(zonePlan(grid,merged,corner,corner,'garden','wild',[]).error)
 assert.ok(build(g,{...c,cells:merged},corner.i,'home',false,grid))
 put(c,0,-1,'home')
 const edge=point(0,0).edges.find(e=>[e.p,e.q].includes(point(0,1)))
 assert.ok(build(g,c,hub.i,'boulevard',false,grid,edge))
})

test('arch piers span the long axis on three lots in either direction',()=>{
 for(const [x,z] of [[2,0],[0,2]]){
  const c=camp(),end=lot(x,z)
  const plan=zonePlan(grid,c.cells,hub,end,'monument','arch',[])
  plan.done=plan.days;assert.equal(reserve(c,plan),'')
  const projections=[],length=Math.hypot(end.x-hub.x,end.z-hub.z)
  landscapes(c,grid,height,(shape,u,y,v)=>{
   if(shape===6)projections.push(((u-hub.x)*(end.x-hub.x)+(v-hub.z)*(end.z-hub.z))/length)
  },()=>{})
  assert.equal(projections.length,6)
  assert.ok(Math.max(...projections)-Math.min(...projections)>length)
 }
})

test('venue levels and regional roofs stay finite on single, straight and elbow plans',()=>{
 const c=camp()
 for(const id of Object.keys(shops))for(let h=1;h<=7;h++){
  assert.ok(shopTitle({id,h}));assert.ok(shopLevel(id,h-1))
 }
 for(const style of Object.keys(styles))for(const id of ['market','doctor','playhouse','brewery','manor','castle','home']){
  c.style=style;c.cells={}
  const add=(...args)=>assert.ok(args.every(Number.isFinite),style+' '+id)
  for(const [x,z] of [[0,0],[1,0],[1,1]]){
   put(c,x,z,id,['manor','castle','home'].includes(id)&&!x?3:1)
   const geo=architecture(c,height,add,add,grid)
   if(geo){assert.ok(geo.attributes.position.array.every(Number.isFinite));geo.dispose()}
  }
 }
})

test('a closed lane needs four continuous rows on both sides',()=>{
 const c=camp(),g=initial()
 for(let x=0;x<5;x++){
  put(c,x,0,'roman')
  for(const s of [-1,1])put(c,x,s,'home')
 }
 put(c,-1,0,'fence')
 const plan=trafficPlan(c,grid,g)
 assert.equal(plan.posts.size,0)
 assert.ok(plan.night.trips.some(t=>t.purpose==='furtive'))
 delete c.cells[lot(3,1).i]
 assert.equal(trafficPlan(c,grid,g).posts.size,1)
 put(c,3,1,'home');put(c,2,-1,'path')
 assert.equal(trafficPlan(c,grid,g).posts.size,1)
})

test('exposed venues deter ordinary visitors while wealthy patrons travel day and night',()=>{
 for(const id of ['fence','brothel']){
  const c=camp(),g=initial()
  for(let x=-16;x<=16;x++)put(c,x,0,'roman')
  put(c,-16,1,'home');put(c,0,-1,id);put(c,16,1,'bakery');put(c,12,1,'bar')
  const venue=lot(0,-1).i
  let plan=trafficPlan(c,grid,g)
  assert.ok(![...plan.trips,...plan.night.trips].some(t=>t.door?.i===venue))
  assert.ok(plan.trips.some(t=>t.bypass))
  const denied=plan.night.trips.find(t=>t.door?.rebuff)
  assert.ok(denied)
  assert.ok(Math.hypot(denied.points.at(-1).x-hub.x,denied.points.at(-1).z-hub.z)>.2)
  put(c,-15,-1,'manor')
  plan=trafficPlan(c,grid,g)
  assert.ok(census(g,c).elite.demand>0)
  for(const period of [plan,plan.night]){
   assert.ok(period.trips.some(t=>t.person>=300000&&t.door?.i===venue))
   for(const t of period.trips){
    const time=t.start+t.duration/2
    assert.ok(time<cycle&&period.schedule[Math.floor(time)].includes(t))
    assert.ok(Object.values(position(t,time)).every(Number.isFinite))
   }
  }
 }
})

test('a vineyard contributes to food and survives a save with missing catalogue defaults',()=>{
 const game=initial(),c=camp()
 game.camps.push(c)
 const plan=zonePlan(grid,c.cells,lot(1),lot(3,2),'garden','vineyard',[2])
 plan.done=plan.days;assert.equal(reserve(c,plan),'')
 put(c,-1,0,'distillery',2)
 delete game.catalog.doctor
 const roundTrip=g=>readSave(JSON.stringify(g,(k,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
 const restored=roundTrip(roundTrip(game))
 assert.deepEqual(restored.catalog.doctor,catalog.doctor)
 assert.deepEqual(restored.camps[0].cells,c.cells)
 assert.equal(restored.camps[0].zones[plan.lots[0]].kind,'vineyard')
 assert.ok(district(restored.camps[0]).yieldToday>0)
})

test('long commutes leave time at work and early shifts start before night shifts',()=>{
 const c=camp(),g=initial()
 for(let x=-20;x<=20;x++)put(c,x,0,'roman')
 for(let x=-20;x<-13;x++)put(c,x,1,'home',2)
 for(let x=11;x<20;x++)put(c,x,1,x%2?'bar':'bakery',2)
 const plan=trafficPlan(c,grid,g)
 for(const t of plan.trips)if(!t.cargo)assert.ok(t.start+t.duration<=t.deadline+1e-6)
 const departures=id=>plan.people.filter(p=>c.cells[p.work]?.id===id).map(p=>p.start)
 assert.ok(Math.min(...departures('bakery'))<Math.min(...departures('bar')))
})

test('paired manor towers match until one is raised',()=>{
 const c=camp()
 c.style='loire'
 put(c,-1,0,'manor',3);put(c,0,0,'manor',1);put(c,1,0,'manor',3)
 function crowns(){
  let active
  const roofs=new Map()
  const geo=architecture(c,height,(shape,x,y,z,w,h,d,color)=>{
   if(color===styles.loire.roof&&[1,3,8,19].includes(shape)){
    if(!roofs.has(active))roofs.set(active,[])
    roofs.get(active).push(shape)
   }
  },()=>{},grid,i=>active=i)
  geo?.dispose()
  return [roofs.get(lot(-1).i),roofs.get(lot(1).i)]
 }
 assert.deepEqual(...crowns())
 c.cells[lot(1).i].h++
 assert.notDeepEqual(...crowns())
})
