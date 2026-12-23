import test from 'node:test'
import assert from 'node:assert/strict'
import {C,X,ids,shape} from '../src/land.js'
import {defaults} from '../src/game.js'
import {generateLand} from '../src/localLand.js'
import {shoreline} from '../src/coast.js'
import {surfaceUniforms} from '../src/surface.js'
import {biomes,landscape,drawTree} from '../src/biomes.js'
import {townMesh} from '../src/mesh.js'
import {limestoneSites,ledges} from '../src/limestone.js'

test('depth is monotone offshore, explicit soundings take priority, rivers stay separate',()=>{
 const water=Uint8Array.from(ids,i=>X(i)>0||X(i)===-5)
 const coast=Uint8Array.from(ids,i=>X(i)>0?0:9)
 const t=shoreline(water,coast,{depth:{[C+5]:18,[C+6]:0}})
 const sample=x=>t.image.data[(C+x)*2+1]
 assert.equal(sample(-5),0)
 assert.ok(sample(1)<sample(4)&&sample(4)<sample(12))
 assert.equal(sample(5),255)
 assert.equal(sample(6),128)
 t.dispose()
})
test('all landscapes supply the same finite surface uniforms',()=>{
 const c=generateLand('FR-13',1,2,.38)
 c.site=shape(c.field,defaults)
 const s=landscape(c)
 assert.equal(s.id,'mediterranean')
 const keys=Object.keys(surfaceUniforms(c,s))
 for(const id of Object.keys(biomes)){
  const u=surfaceUniforms(c,{...s,id})
  assert.deepEqual(Object.keys(u),keys)
  for(const {value} of Object.values(u))assert.ok(value.toArray().every(Number.isFinite))
 }
})
test('chalk sectors reserve disjoint lots, with one silhouette at distance',()=>{
 const c=generateLand('FR-13',1,2,.38)
 c.site=shape(c.field,defaults);c.cells={};c.gridVersion=3
 const grid=townMesh(c),s=landscape(c)
 const {sites,taken}=limestoneSites(grid,s,new Set(),grid.lots[grid.hubs[0]])
 const near=[...sites.values()].flatMap(p=>p.near)
 assert.equal(taken.size,near.length)
 const p=[...sites.values()].find(p=>p.near.length===9)
 assert.ok(p)
 const parts=[]
 for(const detailed of [false,true]){
  parts.length=0
  ledges((...args)=>parts.push(args),p,()=>0,()=>.65,detailed)
  assert.equal(parts.filter(a=>a[10]==='far').length,1)
  assert.ok(parts[0][4]*parts[0][6]>=8)
  assert.ok(parts.every(a=>a.slice(0,10).every(Number.isFinite)&&a[5]<.75))
  if(!detailed)assert.equal(parts.length,1)
 }
})
test('umbrella pine branches and crowns vary, with one distant instance',()=>{
 const tree=(s,d)=>{const parts=[];drawTree((...args)=>parts.push(args),'stonePine',0,0,0,1,s,d);return parts}
 assert.equal(tree(.3,false).length,1)
 assert.ok(tree(.3,true).filter(a=>(a[0]===5||a[0]===20)&&a[10]==='near').length>=4)
 assert.notEqual(tree(.3,false)[0][4],tree(.7,false)[0][4])
})

test('regional reserves vary deterministically and only ponds contain water',async()=>{
 const {wildDesign,landscapeField,garden}=await import('../src/gardens.js')
 const c=generateLand('FR-13',0,0,.38)
 c.site=shape(c.field,defaults);c.cells={};c.gridVersion=3
 const grid=townMesh(c),s=landscape(c),modes=new Set(),sizes=new Set()
 for(let i=0;i<120;i++){
  const zone={kind:'wild',width:4,depth:4,lots:Array.from({length:16},(_,j)=>i+j)}
  const design=wildDesign(zone,s,c.code)
  modes.add(design.mode)
  assert.deepEqual(wildDesign(zone,s,c.code),design)
  assert.equal(landscapeField(zone,design)(2,2).shore<0,design.mode==='pond')
  const small={...zone,width:2,depth:2,lots:[i,i+1,i+2,i+3],days:8,done:8}
  if(wildDesign(small,s,c.code).mode!=='rock')continue
  let count=0
  garden(small,grid,[],(shape,x,y,z,w)=>{if(shape===5&&w===1.24)count++},{scape:s,code:c.code,sample:()=>0,add:g=>g.dispose()})
  sizes.add(count)
 }
 assert.deepEqual(modes,new Set(['grove','rock','meadow','pond']))
 assert.deepEqual(sizes,new Set([2,3]))
})
