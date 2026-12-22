import test from 'node:test'
import assert from 'node:assert/strict'
import {townFixture} from '../scripts/townFixture.mjs'
import {pastures,drawPasture,herdFor,layout} from '../src/pastures.js'
import {flocks,stroll,drawAnimal,maxHerd} from '../src/herds.js'

const flat=()=>0,hill=(x,z)=>x*.16+z*.05
function farm(w,d,region,sample=flat,profile=0){
 const {grid,lot}=townFixture(w+4,d+4),cells={}
 for(let x=0;x<w;x++)for(let z=0;z<d;z++)cells[lot(x,z).i]={id:'pasture',...(profile&&{profile})}
 return {grid,cells,farms:pastures(grid,cells).map(f=>layout(f,grid,sample,region))}
}
test('Dry land keeps goats, slopes keep sheep, a temperate plain keeps cattle and a manual choice wins',()=>{
 for(const region of ['desert','semiarid','americanDesert','coldDesert'])for(const slope of [flat,hill]){
  const [f]=farm(4,3,region,slope).farms
  assert.deepEqual(f.stock,['goat']);assert.equal(f.land,'dry')
 }
 for(const region of ['temperate','alpine','mediterranean','boreal']){
  const [f]=farm(4,3,region,hill).farms
  assert.deepEqual(f.stock,['sheep']);assert.equal(f.land,'hill')
 }
 const [plain]=farm(4,3,'temperate').farms
 assert.deepEqual(plain.stock,['cow']);assert.equal(plain.land,'meadow')
 assert.deepEqual(farm(4,3,'desert',flat,1).farms[0].stock,['cow'])
 assert.deepEqual(herdFor(3,'temperate',0,.3),['goat'])
})
test('Animals stay inside their field, off the barn and apart from each other for ten minutes',()=>{
 for(const [w,d,region,sample] of [[1,1,'temperate',flat],[5,4,'temperate',flat],[7,6,'temperate',hill],[6,4,'desert',flat]]){
  const {grid,farms}=farm(w,d,region,sample),[f]=farms,herd=flocks(farms,grid),at={}
  assert.ok(herd.length>=1&&herd.length<=w*d*3)
  const inside=(q,p,pad)=>q.every((a,k)=>{const b=q[(k+1)%4];return ((b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x))/Math.hypot(b.x-a.x,b.z-a.z)>=-pad})
  const fields=f.lots.filter(i=>w*d===1||!f.shed.has(i)).map(i=>grid.lots[i].corners)
  let moved=0
  const first=herd.map(a=>({...stroll(a,0)}))
  for(let t=0;t<600;t+=1.7){
   const now=herd.map(a=>({...stroll(a,t,at)}))
   for(const [k,p] of now.entries()){
    assert.ok([p.x,p.z,p.yaw,p.walk,p.stride].every(Number.isFinite))
    assert.ok(fields.some(q=>inside(q,p,.03)),region+' '+w+'x'+d+' leaves the field')
    moved=Math.max(moved,Math.hypot(p.x-first[k].x,p.z-first[k].z))
   }
  }
  if(w>1)assert.ok(moved>.5)
 }
})
test('A stroll has no jump, neither in position nor in heading',()=>{
 const {grid,farms}=farm(6,5,'temperate',hill)
 for(const a of flocks(farms,grid)){
  let last={...stroll(a,0)}
  for(let t=1/30;t<a.period+2;t+=1/30){
   const p={...stroll(a,t)}
   assert.ok(Math.hypot(p.x-last.x,p.z-last.z)<.02)
   const turn=Math.abs(Math.atan2(Math.sin(p.yaw-last.yaw),Math.cos(p.yaw-last.yaw)))
   assert.ok(turn<.12,'turn '+turn)
   last=p
  }
 }
})
test('Hillside and dry enclosures stay whole and light, animals use few parts',()=>{
 const parts=region=>{
  const {grid,farms}=farm(6,5,region,region==='temperate'?hill:flat),out=[],tri=[]
  drawPasture(farms[0],grid,flat,(...a)=>out.push(a),()=>{},(...a)=>tri.push(a),region,false)
  assert.ok(out.every(p=>p.every(Number.isFinite)&&p[4]>0&&p[5]>0&&p[6]>0))
  assert.ok(farms[0].lots.every(i=>grid.lots[i].neighbors.every(j=>!farms[0].members.has(j)||farms[0].open(i,j))))
  return tri.length
 }
 // The ground alone: one tile per corner, no hedge.
 assert.equal(parts('temperate'),120);assert.equal(parts('desert'),120)
 for(const kind of ['sheep','goat','cow']){
  let n=0,round=0
  drawAnimal(shape=>shape?round++:n++,{kind,id:4,seed:2},{})
  assert.ok(n<=15&&round<=2,kind+' '+n)
 }
 assert.ok(maxHerd<=160)
})
test('One field drawn freely on a slope is one farm with one barn',async()=>{
 const {draft,commitFree}=await import('../src/drawing.js'),{townMesh}=await import('../src/mesh.js')
 const {shape,ids,X,Y}=await import('../src/land.js'),{initial}=await import('../src/game.js')
 const field={h:Float32Array.from(ids,i=>40+X(i)*2.2),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)},game=initial()
 const c={name:'Slope',style:'loire',center:[6,45],site:shape({...field,h:new Float32Array(ids.length)},game.rules),field,stock:Array(5).fill(1e5),pop:6,gridVersion:3,cells:{}}
 game.camps=[c]
 const grid=townMesh(c),square=[[0,0],[7,2],[5.3,8],[-1.7,6],[0,0]].flatMap(([x,z],k,all)=>k?Array.from({length:8},(_,j)=>({x:all[k-1][0]+(x-all[k-1][0])*(j+1)/8,z:all[k-1][1]+(z-all[k-1][1])*(j+1)/8})):[{x,z}])
 const d=draft(game,c,grid,square,{id:'pasture'})
 assert.equal(d.error,'');assert.ok(d.good.length>=30)
 commitFree(c,d);grid.syncFree(c)
 const farms=pastures(grid,c.cells)
 assert.equal(farms.length,1);assert.ok(farms[0].shed.size>=4)
 const plan=layout(farms[0],grid,(x)=>x*.176,'temperate')
 assert.equal(plan.land,'hill')
 for(const a of flocks([plan],grid))for(let t=0;t<200;t+=5)assert.ok(Object.values(stroll(a,t)).every(Number.isFinite))
})
