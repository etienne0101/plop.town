import test from 'node:test'
import assert from 'node:assert/strict'
import {initial} from '../src/game.js'
import {toolsFor} from '../src/toolbox.js'
import {reserve} from '../src/zones.js'
import {herdFor,pastures} from '../src/pastures.js'
import {lightModel,lighthouse} from '../src/marina.js'
import {options,styles} from '../src/styles.js'
import {landscape,plantsFor,drawRelief} from '../src/biomes.js'
import {generateLand} from '../src/localLand.js'
import {townFixture} from '../scripts/townFixture.mjs'
import {townMesh} from '../src/mesh.js'
import {harbour} from '../src/harbour.js'
import {berth} from '../src/ports.js'
import {architecture} from '../src/architecture.js'
import {newDesign} from '../src/designs.js'
import {X,Y,ids,shape} from '../src/land.js'

test('Vineyards respect broad climate limits even with the garden catalogue unlocked',()=>{
 const {catalog}=initial()
 catalog.garden.open=true
 for(const [code,center,allowed] of [['NO',[8,57.99],false],['',[5.3,60],false],['DZ',[4,25],false],['FR-33',[-.6,44.8],true],['CL',[-71,-34],true],['GB',[-1,51],true]]){
  const c={code,center,cells:{}}
  assert.equal(toolsFor('farms',c,catalog).includes('vineyard'),allowed)
  assert.equal(!reserve(c,{kind:'vineyard',id:'garden',lots:[0]}),allowed)
 }
})
test('Six stable herds keep adjacent manual selections separate',()=>{
 const {grid,lot}=townFixture(3,2)
 const variants=Array.from({length:6},(_,k)=>herdFor(k+1,'temperate',0).join())
 assert.equal(new Set(variants).size,6)
 const auto=region=>Array.from({length:30},(_,i)=>herdFor(0,region,i))
 assert.deepEqual(auto('savanna'),auto('savanna'))
 assert.notDeepEqual(auto('desert'),auto('boreal'))
 const cells={}
 for(const [x,profile] of [[0,1],[1,1],[2,5]])cells[lot(x,0).i]={id:'pasture',profile}
 assert.deepEqual(pastures(grid,cells).map(f=>f.lots.length).sort(),[1,2])
})
test('Twelve lighthouse silhouettes vary by coast at identical pier length',()=>{
 const profiles=new Set()
 for(const code of ['FR-29','GB','NL','NO','SE','PT','GR','MA','JM','JP','ZA','XX']){
  const center=code==='JM'?[-77,18]:code==='ZA'?[18,-34]:[2,47]
  const parts=[]
  lighthouse({x:0,z:0,deck:2},7,styles.local,(...a)=>parts.push(a),lightModel({code,center}))
  assert.ok(parts.every(p=>p.every(Number.isFinite)&&p[2]>1&&p.slice(4,7).every(n=>n>0)))
  profiles.add(JSON.stringify(parts.map(p=>p.slice(0,7))))
 }
 assert.equal(profiles.size,12)
})
test('Generated Sahara contains wind-shaped dunes without changing the terrain mask',()=>{
 const c=generateLand('DZ',0,0,.5),scape=landscape(c)
 const dunes=ids.flatMap(i=>plantsFor(scape,{i,x:X(i),z:Y(i)},i,0,c.field.h)).filter(p=>p.relief==='dunes')
 assert.ok(dunes.length>100)
 const parts=[]
 drawRelief((...a)=>parts.push(a),'dunes',0,0,0,1,.5,0xdcb277)
 assert.deepEqual(parts.map(p=>p[10]),['near','far'])
 assert.equal(parts[0][0],16)
 assert.equal(options('MA',32)[0],'maghreb')
 assert.equal(options('',10,-2)[0],'savanna')
 assert.ok(options('NO',61).includes('fjord'))
})

test('Main ports without a marina use the twelve coastline profiles on existing quays',()=>{
 const game=initial()
 const field={water:Uint8Array.from(ids,i=>X(i)>6),cover:new Uint8Array(ids.length),h:new Float32Array(ids.length)}
 const c={field,site:shape(field,game.rules),cells:{},gridVersion:3,center:[-4,48]}
 const grid=townMesh(c),base=grid.lots.find(l=>Math.abs(l.z)<3&&berth(c,l))
 c.cells[base.i]={id:'port',h:1,...berth(c,base)}
 const original=structuredClone(c.cells),profiles=new Set()
 function render(){
  const parts=[]
  harbour(c,grid,()=>0,(...a)=>parts.push(a))
  assert.ok(parts.flat().every(Number.isFinite))
  assert.equal(parts.filter(p=>p[7]===0xffdb78).length,1)
  return parts
 }
 for(const code of ['FR-29','GB','NL','NO','SE','PT','GR','MA','JM','JP','ZA','XX']){
  c.code=code
  c.center=code==='JM'?[-77,18]:code==='ZA'?[18,-34]:[2,47]
  const parts=render()
  profiles.add(JSON.stringify(parts.filter(a=>a[10]===1).map(a=>a.slice(0,7))))
 }
 assert.equal(profiles.size,12)
 c.code='MA'
 c.center=[-5.8,35.77]
 c.draftDesign=newDesign('Lagoon',styles.greek)
 const custom=render()
 assert.ok(custom.some(a=>a[0]===17))
 assert.ok(custom.some(a=>a[4]===.51&&a[7]===styles.greek.wall))
 assert.deepEqual(c.cells,original)
})

test('Southern arcades follow campus, library, school, shop and market locations, including custom palettes',()=>{
 const {grid,lot}=townFixture(3,2)
 for(const id of ['college','school','library','bakery','market']){
  const cells={[lot(0,0).i]:{id,h:2}}
  for(const [code,center,arch] of [['FR-13',[5.37,43.3],18],['MA',[-5.8,35.77],17],['',[3.05,36.76],17],['FR-29',[-4.49,48.4],0]]){
   const c={code,center,cells}
   if(code==='MA'&&id==='college')c.draftDesign=newDesign('Campus',styles.breton)
   const parts=[]
   const geo=architecture(c,new Float32Array(grid.lots.length),(...a)=>parts.push(a),()=>{},grid)
   geo?.dispose()
   assert.equal(parts.some(p=>p[0]===17||p[0]===18),!!arch,id+' '+code)
   if(arch)assert.ok(parts.some(p=>p[0]===arch),id+' '+code)
   assert.ok(parts.flat().every(Number.isFinite))
  }
 }
})

test('College passages keep both axes open below regional vaults',()=>{
 const {grid,lot}=townFixture(3,2),i=lot(0,0).i
 for(const axis of [0,1])for(const style of ['maghreb','provence','fjord']){
  const cells={[i]:{id:'college',h:2,porch:axis}}
  const parts=[]
  const geo=architecture({cells,style},new Float32Array(grid.lots.length),(...a)=>parts.push(a),()=>{},grid)
  geo?.dispose()
  assert.ok(parts.flat().every(Number.isFinite))
  assert.ok(parts.every(p=>p[2]>=.22||Math.abs(axis?p[1]-X(i):p[3]-Y(i))>.2))
 }
})
