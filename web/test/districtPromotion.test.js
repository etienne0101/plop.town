import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,defaults} from '../src/game.js'
import {N,C,M,ids,X,Y,shape} from '../src/land.js'
import {stageDistrict,districtOrigin,commitDistrict,districtGrid} from '../src/districtPromotion.js'
import {parseLocalSave,readSave} from '../src/saves.js'
const field=()=>({h:new Float32Array(N*N),water:new Uint8Array(N*N),cover:new Uint8Array(N*N)})
function fixture(direction='east'){
 const game=initial(),f=field(),site=shape(f,defaults)
 const vec={east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]}[direction]
 for(let i=0;i<=M-2;i++)site.mask[C+i*vec[0]+N*i*vec[1]]=1
 const c={name:'Original',center:[179.999,70],site,field:f,cells:{[C]:{id:'home',h:1}},stock:[150,50,10,0,20],pop:6,plans:[],books:0}
 game.camps.push(c);return {game,c}
}
const save=g=>JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
test('All cardinal districts have stable roots, one cost, existing cells and saves retained',async()=>{
 for(const dir of ['east','west','north','south']){
  const {game,c}=fixture(dir),before=save(game);let calls=0
  const next=await stageDistrict(game,c,dir,(center,opts)=>{calls++;assert.equal(opts.latitude,70);return field()})
  assert.equal(calls,1);assert.equal(save(game),before)
  assert.equal(next.game.camps.length,2);assert.equal(next.game.camps[0].stock[4],10)
  assert.equal(next.district.site.area,.2);assert.deepEqual(next.game.camps[0].cells,c.cells)
  assert.deepEqual(next.game.camps[0].site.mask,c.site.mask);assert.deepEqual(next.game.camps[0].field,c.field)
  const old=parseLocalSave(before);assert(!old.camps[0].district)
  const loaded=readSave(save(next.game));assert.equal(loaded.camps[0].stock[4],10)
  assert.deepEqual(loaded.camps[0].field.h,c.field.h)
  await assert.rejects(stageDistrict(loaded,loaded.camps[0],dir,()=>assert.fail()),e=>e.code==='already-claimed')
 }
 assert(districtOrigin([179.999,70],1,0).center[0]<0)
})
test('No charge or claim on no contact, insufficient funds, failed source, wet seam or cancelled survey',async()=>{
 const {game,c}=fixture(),before=save(game)
 await assert.rejects(stageDistrict(game,c,'north',()=>assert.fail()),e=>e.code==='boundary-not-reached')
 const controller=new AbortController()
 await assert.rejects(stageDistrict(game,c,'east',()=>{controller.abort();return field()},{signal:controller.signal}),e=>e.code==='cancelled')
 await assert.rejects(stageDistrict(game,c,'east',()=>Promise.reject(Error('quota'))),/quota/)
 await assert.rejects(stageDistrict(game,c,'east',()=>{const f=field();f.water.fill(1);return f}),e=>e.code==='no-dry-seam')
 assert.equal(save(game),before)
 c.stock[4]=0
 await assert.rejects(stageDistrict(game,c,'east',()=>assert.fail()),e=>e.code==='insufficient-gold')
})
test('Other camp overlap and changed survey source refuse the staged purchase',async()=>{
 const {game,c}=fixture()
 const promoted=await stageDistrict(game,c,'east',()=>field())
 const other={...promoted.district,district:undefined};game.camps.push(other)
 await assert.rejects(stageDistrict(game,c,'east',()=>field()),e=>e.code==='overlap')
 game.camps.pop()
 await assert.rejects(stageDistrict(game,c,'east',()=>{c.site={...c.site,mask:c.site.mask.slice()};return field()}),e=>e.code==='stale')
 assert.equal(game.camps.length,1);assert.equal(c.stock[4],20)
})

test('Atomic compare-and-swap permits only one concurrent claim and failed persistence leaves old save',async()=>{
 const {game,c}=fixture(),before=save(game)
 const [a,b]=await Promise.all([stageDistrict(game,c,'east',()=>field(),{revision:1}),stageDistrict(game,c,'east',()=>field(),{revision:1})])
 let current=game,revision=1,fail=true
 // This is a fake transactional store, not the actual local/cloud slot.
 const store={async compareAndSwap(expected,next){
  if(expected!==revision)return false
  if(fail)throw Error('quota')
  current=next;revision++;return true
 }}
 await assert.rejects(commitDistrict(a,store),/quota/)
 assert.equal(save(current),before)
 fail=false
 assert.equal(await commitDistrict(a,store),current)
 await assert.rejects(commitDistrict(b,store),e=>e.code==='stale')
 assert.equal(current.camps[0].stock[4],10)
 assert.equal(current.camps.length,2)
 assert.equal(save(game),before)
})

test('Existing bridge landings and buildings survive stage and imported reload',async()=>{
 const {townMesh}=await import('../src/mesh.js')
 const {crossing}=await import('../src/waterfront.js')
 const {game,c}=fixture()
 for(const i of ids)c.field.water[i]=+(Math.abs(X(i)+Y(i))<=12)
 c.site=shape(c.field,{...defaults,area:1.3})
 const g=townMesh(c)
 const pick=(x,z,ok)=>g.lots.filter(l=>ok(l)&&Math.hypot(l.x-x,l.z-z)<2.5).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0]
 const bridge=crossing(c,g,pick(-14,-2,l=>l.open),pick(13,9,l=>!c.field.water[l.r]),'bridge',500,null,'stone')
 assert.equal(bridge.error,undefined);Object.assign(c.cells,bridge.patch)
 const home=g.lots.find(l=>l.open&&!c.field.water[l.r]&&!c.cells[l.i])
 c.cells[home.i]={id:'home',h:1}
 // Reach the east edge along the existing dry bank. This fixture only
 // models candidate boundary state, not changes to the expansion UI.
 for(let x=15;x<=M-2;x++)c.site.mask[C+x]=1
 const before=save(game),next=await stageDistrict(game,c,'east',()=>field())
 assert.equal(save(game),before)
 const restored=readSave(save(next.game)).camps[0]
 assert.deepEqual(restored.cells,JSON.parse(before).camps[0].cells)
 assert.deepEqual(restored.site.mask,c.site.mask)
 assert.deepEqual(restored.field.water,c.field.water)
})

test('Malformed versioned metadata and duplicate claimed keys are rejected on file/cloud import',async()=>{
 const {game,c}=fixture()
 const next=await stageDistrict(game,c,'east',()=>field())
 assert.equal(readSave(save(next.game)).camps.length,2)
 for(const patch of [{v:2},{x:1.5},{root:'invalid'},{origin:[0,0]},{y:70}]){
  const copy=structuredClone(next.game)
  Object.assign(copy.camps[1].district,patch)
  assert.throws(()=>readSave(save(copy)),/Invalid|survey-range/)
 }
 const duplicate=structuredClone(next.game)
 duplicate.camps.push(structuredClone(duplicate.camps[1]))
 assert.throws(()=>readSave(save(duplicate)),/Invalid/)
})

test('Private cloud import preserves district keys, paid stock and cloud IDs without resuming broadcasts',async()=>{
 const {prepareImport}=await import('../src/prepareImport.js')
 const {game,c}=fixture()
 const next=await stageDistrict(game,c,'east',()=>field())
 next.game.camps[0].cloudId='root-fixture';next.game.camps[1].cloudId='child-fixture'
 next.game.camps[0].broadcast=true;next.game.camps[1].broadcast=true
 const importResult=await prepareImport(new File([save(next.game)],'cloud.json'),true)
 const restored=JSON.parse(importResult.text)
 assert.deepEqual(restored.camps.map(c=>c.district),next.game.camps.map(c=>c.district))
 assert.deepEqual(restored.camps.map(c=>c.cloudId),['root-fixture','child-fixture'])
 assert.equal(restored.camps[0].stock[4],10)
 assert(restored.camps.every(c=>!c.broadcast))
})

test('District picker is north-up, local to the current root and read-only',async()=>{
 const {game,c}=fixture()
 assert.deepEqual(districtGrid(game,c).filter(Boolean),[])
 const next=(await stageDistrict(game,c,'east',field)).game
 const [home,east]=next.camps
 const tile=(x,y)=>({district:{...home.district,x,y}})
 const nw=tile(-1,-1),south=tile(0,1)
 next.camps.push(nw,south,tile(2,0),{district:{...east.district,origin:[0,0],root:'0.000000000,0.000000000'}},c)
 const before=save(next)
 assert.deepEqual(districtGrid(next,home).map(n=>n?.index??null),[2,null,null,null,null,1,null,3,null])
 assert.equal(districtGrid(next,east)[3].camp,home)
 assert.equal(districtGrid(next,east)[6].camp,south)
 assert.equal(save(next),before)
 next.camps.push(tile(1,0))
 assert.equal(districtGrid(next,home)[5],null)
})
