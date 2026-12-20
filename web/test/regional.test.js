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
import {X,Y,ids} from '../src/land.js'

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
