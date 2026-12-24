import test from 'node:test'
import assert from 'node:assert/strict'
import {shape,ids,X,Y,N,S} from '../src/land.js'
import {townMesh} from '../src/mesh.js'
import {initial} from '../src/game.js'
import {draft,commitFree} from '../src/drawing.js'
import {edits} from '../src/history.js'
import {district,portionsPerLot} from '../src/provisions.js'
import {riverbed} from '../src/rivers.js'
import {sidePaths} from '../src/sideView.js'
import {nearShores,outlines,validShores} from '../src/shores.js'
import {readFileSync} from 'node:fs'
import {BufferGeometry,Group,Mesh,MeshBasicMaterial} from 'three'
import {releaseGroup} from '../src/batches.js'
import {brittany} from '../src/brittany.js'
import {readSave} from '../src/saves.js'
import {canalDraft,dig,fillIn,waterworks,waterTable,waterBridges,archway,validCanals,waterways,reachOf,navigable,irrigated} from '../src/waterways.js'

const pt=(x,z)=>({x,z})
const stroke=(...ps)=>ps.flatMap((p,i)=>i?Array.from({length:21},(_,k)=>pt(ps[i-1].x+(p.x-ps[i-1].x)*k/20,ps[i-1].z+(p.z-ps[i-1].z)*k/20)):[])
// A town on a plane that falls towards the east, with or without a river, or
// down to the sea in the east. `plain` is the height of the ground instead.
function town({fall=0,river=false,sea=false,plain=x=>100-fall*x*S}={}){
 const h=Float32Array.from(ids,i=>sea&&X(i)>=20?0:plain(X(i))),water=Uint8Array.from(ids,i=>+(sea?X(i)>=20:river&&X(i)>=20&&X(i)<=23))
 const field={h,water,cover:new Uint8Array(N*N),ground:Uint8Array.from(water,v=>sea&&v?9:0)},game=initial()
 const c={name:'Water',style:'loire',center:[2,47],site:shape(field,game.rules),field,stock:Array(5).fill(5000),pop:6,gridVersion:3,cells:{}}
 game.camps=[c]
 const base=h[c.site.anchor],bed=riverbed(field,base),ground=(x,z)=>bed.bank(((sea&&x>=20?0:plain(x))-base)/S,x,z)
 const ctx={ground,shore:bed.shore,top:bed.top,wild:bed.wild,runs:[]},grid=townMesh(c);grid.syncFree(c)
 const plan=(k,...ps)=>canalDraft(c,grid,stroke(...ps),{id:k},{...ctx,runs:waterworks(c,ctx)})
 return {c,game,grid,ctx,base,ground,plan,build(k,...ps){const d=plan(k,...ps);assert.equal(d.error,'',k);dig(c,d);return d}}
}
const falls=run=>run.level.every((v,i)=>!i||v<=run.level[i-1]+1e-6)

test('Water never climbs, whatever the way the stroke was drawn',()=>{
 const t=town({fall:.03})
 for(const [k,z] of [['ditch',-20],['leat',-10],['smallCanal',0],['canal',10],['grandCanal',20]])for(const way of [1,-1]){
  const d=t.plan(k,pt(-10*way,z),pt(10*way,z))
  assert.equal(d.error,'',k)
  assert.ok(falls(d.run),k)
  assert.ok(d.run.points[0].x<d.run.points.at(-1).x,k+' runs down to the east')
  assert.ok(d.run.level[0]>d.run.level.at(-1),k)
  assert.equal(d.feed,'spring')
 }
})
test('Boats keep level water between locks, ditches follow the slope',()=>{
 const t=town({fall:.05}),canal=t.plan('canal',pt(-12,0),pt(12,0)),ditch=t.plan('ditch',pt(-12,0),pt(12,0))
 assert.ok(canal.locks>=1);assert.equal(ditch.locks,0)
 const steps=[...canal.run.level].filter((v,i,a)=>i&&a[i-1]-v>1e-4).length
 assert.equal(steps,canal.locks)
 assert.ok(navigable('smallCanal')&&!navigable('leat'))
})
test('A canal draws from the river it touches, and a branch from the canal',()=>{
 const t=town({river:true}),d=t.build('canal',pt(21,0),pt(0,0))
 assert.equal(d.feed,'river')
 assert.ok(Math.abs(d.run.level[0]-t.ctx.top(20,0))<.02)
 const branch=t.build('ditch',pt(8,0),pt(8,14))
 assert.equal(branch.feed,'canal')
 const [main,side]=waterworks(t.c,t.ctx)
 assert.ok(side.level[0]<=main.level[0]+1e-6&&falls(side))
})
test('The sea feeds nothing: water runs down to it',()=>{
 const t=town({sea:true,plain:x=>Math.max(1,(20-x)*.6)}),metres=v=>v*S+t.base
 for(const k of Object.keys(waterways))for(const ps of [[pt(21.5,0),pt(2,0)],[pt(2,0),pt(21.5,0)]]){
  const d=t.plan(k,...ps),L=d.run.level
  assert.equal(d.error,'',k);assert.equal(d.feed,'spring');assert.equal(d.run.to,'sea');assert.ok(falls(d.run),k)
  assert.ok(Math.abs(metres(L.at(-1)))<.1,k+' ends level with the sea')
  assert.ok(metres(L[0])>4,k+' starts on the hill');assert.ok(Math.min(...L)*S+t.base>-.1,k+' stays above the sea')
  // The water keeps close to the ground all the way, never at its foot.
  for(const [i,p] of d.run.points.entries()){
   const depth=t.ground(p.x,p.z)-L[i]
   assert.ok(depth<waterways[k].cut+waterways[k].free+.02&&depth>-.3,k+' '+depth)
  }
 }
})
test('A low coast lets the sea in, level and still',()=>{
 const t=town({sea:true,plain:()=>2}),d=t.build('canal',pt(21.5,0),pt(6,0))
 assert.equal(d.feed,'basin');assert.ok(d.run.still&&!d.locks)
 assert.ok(d.run.level.every(v=>Math.abs(v*S+t.base)<.1))
 assert.ok(!irrigated(t.c,pt(10,1)),'sea water does not help the fields')
 // Fresh water cannot come out of it either.
 const ditch=t.plan('ditch',pt(10,0),pt(10,12))
 assert.equal(ditch.error,'');assert.equal(ditch.feed,'spring');assert.ok(ditch.run.points[0].z>ditch.run.points.at(-1).z)
 fillIn(t.c,'1');t.build('ditch',pt(21.5,0),pt(6,0));assert.ok(irrigated(t.c,pt(10,1)))
})
test('A canal stops where the ground refuses, and a cliff is named',()=>{
 const wall=town({sea:true,plain:x=>x<4?60:Math.max(1,(20-x)*.35)}),d=wall.plan('canal',pt(21.5,0),pt(-6,0))
 assert.equal(d.error,'');assert.match(d.reason,/^Stops/);assert.ok(d.bad.length&&d.good.length)
 assert.ok(Math.min(...d.run.points.map(p=>p.x))>2&&d.run.to==='sea')
 const cliff=town({sea:true,plain:()=>30}).plan('canal',pt(21.5,0),pt(2,0))
 assert.match(cliff.error,/^Cliff/)
})
test('The side view shows locks as steps and both altitudes',()=>{
 const t=town({fall:.05}),d=t.plan('canal',pt(-12,0),pt(12,0)),{ground,water}=sidePaths(d.profile,v=>v*S+t.base)
 assert.equal(d.profile.length,49);assert.ok(d.profile[0].water>d.profile.at(-1).water)
 assert.equal(water.split('H').length-1,d.locks);assert.ok(!/NaN|undefined/.test(ground+water))
})
test('Quays and banks of a river are never left behind on a slanting shore',()=>{
 const t=town({river:true}),d=t.plan('grandCanal',pt(2,-12),pt(21,6)),ps=d.run.points,end=d.run.from==='river'?0:ps.length-1
 assert.equal(d.error,'')
 const p=ps[end],q=ps[end?end-1:1],a=Math.atan2(p.z-q.z,p.x-q.x)+Math.PI/2,r=reachOf('grandCanal')
 for(const o of [r,-r])assert.ok(t.ctx.shore(p.x+Math.cos(a)*o,p.z+Math.sin(a)*o)<=.05)
})
test('Plots leave the water alone and streets cross it on a bridge',()=>{
 const t=town();t.build('canal',pt(0,-10),pt(0,10))
 assert.equal(draft(t.game,t.c,t.grid,stroke(pt(-1,-4),pt(-1,4)),{id:'home'}).good.length,0)
 assert.equal(draft(t.game,t.c,t.grid,stroke(pt(-5,0),pt(0,0)),{id:'pedestrian'}).error,'Reach the far bank')
 const d=draft(t.game,t.c,t.grid,stroke(pt(-5,0),pt(5,0)),{id:'pedestrian'})
 assert.equal(d.error,'');commitFree(t.c,d);t.grid.syncFree(t.c,d.lots)
 const bridges=waterBridges(t.grid,t.c.cells,waterworks(t.c,t.ctx))
 assert.equal(bridges.length,1)
 const lift=archway(bridges,t.ground)
 assert.ok(lift(0,0)>.05,'a boat passes below')
 assert.equal(lift(4.9,0),0)
 // The other way round: a canal dug across an existing street, not along it.
 assert.equal(t.plan('smallCanal',pt(-3,-6),pt(-3,6)).error,'')
 assert.notEqual(t.plan('smallCanal',pt(-4.8,0),pt(-1.6,0)).error,'')
})
test('Digging, filling in, undo and saved lists',()=>{
 const t=town(),log=edits(t.c)
 log.begin();t.build('leat',pt(0,0),pt(10,0));log.end()
 const [key]=Object.keys(t.c.canals)
 assert.ok(validCanals(t.c.canals)&&validCanals(JSON.parse(JSON.stringify(t.c.canals))))
 log.move();assert.ok(!t.c.canals||!Object.keys(t.c.canals).length)
 log.move(true);assert.ok(t.c.canals[key])
 assert.ok(waterTable(t.c).on(5,0))
 assert.ok(fillIn(t.c,key));assert.equal(t.c.canals,undefined);assert.equal(fillIn(t.c,key),false)
 for(const bad of [null,[],{a:{k:'ditch',p:[0,0,1,1]}},{1:{k:'sea',p:[0,0,1,1]}},{1:{k:'ditch',p:[0,0,1]}},{1:{k:'ditch',p:[0,0,900,1]}}])assert.equal(validCanals(bad),false)
 assert.ok(validCanals(undefined),'older saves have no canals')
})
test('A field near the water gives a quarter more',()=>{
 const t=town(),near=ids.find(i=>X(i)===5&&Y(i)===2),far=ids.find(i=>X(i)===5&&Y(i)===30)
 const zone=i=>({kind:'crops',lots:[i],days:1,done:1})
 t.c.cells={[near]:{id:'garden',zone:'1'},[far]:{id:'garden',zone:'2'}};t.c.zones={1:zone(near),2:zone(far)}
 assert.equal(district(t.c).yieldToday,2*portionsPerLot)
 dig(t.c,{canal:{key:'1',value:{k:'ditch',p:[0,0,10,0]}}})
 assert.ok(irrigated(t.c,pt(5,2))&&!irrigated(t.c,pt(5,30)))
 assert.equal(district(t.c).yieldToday,2*portionsPerLot+portionsPerLot/4)
})
test('Five sizes, each wider and deeper than the last',()=>{
 const all=Object.values(waterways)
 for(let i=1;i<all.length;i++){assert.ok(all[i].half>all[i-1].half);assert.ok(all[i].depth>all[i-1].depth)}
})

test('Rivers keep the surveyed mask, run down and lie level across',()=>{
 // A winding river, noisy heights, falling to the south.
 const wet=(x,z)=>Math.abs(x-9*Math.sin(z/14))<2.2
 const h=Float32Array.from(ids,i=>200-.6*Y(i)+(wet(X(i),Y(i))?0:6)+Math.sin(i*12.9898)*1.5),water=Uint8Array.from(ids,i=>+wet(X(i),Y(i)))
 for(const shores of [undefined,{areas:[],lines:[{kind:'river',at:Array.from({length:59},(_,k)=>k*5-145).flatMap(z=>[Math.round(180*Math.sin(z/2/14)),z*10])}]}]){
  if(shores)assert.ok(validShores(shores))
  const before=water.slice(),bed=riverbed({h,water,ground:new Uint8Array(N*N),shores},180)
  assert.deepEqual(water,before)
  const mid=z=>bed.top(9*Math.sin(z/14),z)
  for(let z=-60;z<60;z+=4)assert.ok(mid(z+4)<=mid(z)+1e-4,'surface falls at '+z)
  assert.ok(mid(-60)-mid(60)>2)
  for(const z of [-40,0,40]){const x=9*Math.sin(z/14);assert.ok(Math.abs(bed.top(x-1,z)-bed.top(x+1,z))<.06);assert.ok(bed.shore(x,z)<0&&bed.shore(x+6,z)>0)}
 }
})
// A vector tile layer holding lines, in tile units.
const tileOf=(...parts)=>({layers:{waterway:{length:1,feature:()=>({extent:4096,type:2,properties:{class:'stream'},
 loadGeometry:()=>parts.map(part=>part.map(([x,y])=>({x,y})))})}}})
test('Mapped streams stop at the edge of the survey, so the town can be saved and opened again',()=>{
 // One stream across a whole tile, far past the survey, that also comes back in.
 const scale=265.8,far=[[-9000,2048],[2000,2048],[2100,2060],[9000,2048],[9000,2300],[2048,2300]]
 const cut=outlines([{tile:tileOf(far,[[9000,9000],[9100,9000]]),x:0,y:0}],.5,.5,scale)
 assert.ok(validShores(cut));assert.equal(cut.lines.length,2)
 for(const l of cut.lines)assert.ok(l.at.every(v=>Math.abs(v)<=1560))
 // The cut keeps the direction of the current and the bends inside.
 assert.equal(cut.lines[0].at[0],-1560);assert.equal(cut.lines[0].at.at(-2),1560)
 assert.equal(cut.lines[0].at.length,8)
 // A stream that fits is not touched.
 const short=outlines([{tile:tileOf([[1500,2048],[2048,2100],[2600,2048]]),x:0,y:0}],.5,.5,scale)
 assert.equal(short.lines[0].at.length,6)
})
test('A save holding an uncut stream opens again, and a malformed outline is still refused',()=>{
 const good={areas:[],lines:[{kind:'river',at:[-100,0,100,20]}]}
 assert.equal(nearShores(good),good)
 const long={areas:[],lines:[{kind:'stream',at:[-4543,0,0,10,4543,0]}]}
 assert.ok(!validShores(long));assert.ok(validShores(nearShores(long)))
 const bytes=readFileSync(new URL('../src/brittany.bin',import.meta.url)),g=initial()
 const land=brittany(Uint8Array.from(bytes).buffer)
 const open=shores=>readSave(JSON.stringify({...g,camps:[{...land,field:{...land.field,shores},name:'Stream',stock:[...g.stock],books:0,plans:[],pop:6,cells:{}}]},(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
 assert.ok(validShores(open(long).camps[0].field.shores))
 for(const bad of [null,7,{areas:[],lines:7},{areas:[],lines:[null]},{areas:[],lines:[{kind:'stream',at:['a',0,1,2]}]},{areas:[],lines:[{kind:'road',at:[-4543,0,0,10]}]},
  {areas:[{kind:'sea',rings:[[0,0,9e9,0,1,1]]}],lines:[]}])assert.throws(()=>open(bad))
})
test('A lake and the sea lie flat',()=>{
 for(const ground of [0,9]){
  const water=Uint8Array.from(ids,i=>+(Math.hypot(X(i),Y(i))<14)),h=Float32Array.from(ids,i=>50+.2*X(i)+Math.sin(i)*.8)
  const bed=riverbed({h,water,ground:Uint8Array.from(ids,i=>water[i]?ground:0)},50),tops=[[0,0],[8,3],[-9,2],[2,-10]].map(p=>bed.top(...p))
  assert.ok(Math.max(...tops)-Math.min(...tops)<.12,String(tops))
 }
})
test('Leaving a town frees groups inside groups, such as the lamps of a quay',()=>{
 const freed=[],mesh=name=>{const m=new Mesh(new BufferGeometry(),new MeshBasicMaterial());m.geometry.addEventListener('dispose',()=>freed.push(name));return m}
 const works=new Group(),furniture=new Group()
 furniture.add(mesh('lamp'),mesh('bench'));works.add(mesh('stone'),furniture)
 releaseGroup(works)
 assert.deepEqual(freed.sort(),['bench','lamp','stone'])
 assert.equal(works.children.length+furniture.children.length,0)
})
