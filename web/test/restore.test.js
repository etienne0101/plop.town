import test from 'node:test'
import assert from 'node:assert/strict'
import {initial} from '../src/game.js'
import {ids,shape} from '../src/land.js'
import {generateLand} from '../src/localLand.js'
import {readSave} from '../src/saves.js'
import {personalStyle} from '../src/atlasKey.js'

function fixture(){
 const game=initial(), land=generateLand('AD',1,false,.42)
 game.camps.push({...land,name:'Camp 1',site:shape(land.field,game.rules),cells:{},pop:6})
 return JSON.parse(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
}
test('old exports restore terrain arrays and migrate shared stock',()=>{
 const game=readSave(JSON.stringify(fixture()))
 const c=game.camps[0]
 assert.ok(c.field.h instanceof Float32Array)
 assert.ok(c.site.mask instanceof Uint8Array)
 assert.equal(c.field.water.length,ids.length)
 assert.deepEqual(c.stock,game.stock)
})
test('Solar settings survive a round trip and older exports use automatic light',()=>{
 const g=fixture()
 delete g.solarCycle
 g.solarHour=25
 const legacy=readSave(JSON.stringify(g))
 assert.equal(legacy.solarCycle,true)
 assert.equal(legacy.solarHour,undefined)
 g.solarCycle=false
 g.solarHour=19.25
 g.southernStart=true
 const manual=readSave(JSON.stringify(g))
 assert.equal(manual.solarCycle,false)
 assert.equal(manual.solarHour,19.25)
 assert.equal(manual.southernStart,true)
})
test('reject incomplete saves before changing browser storage',()=>{
 const g=fixture()
 g.camps[0].field.h.pop()
 for(const value of [g,{},null,[],{...initial(),camps:[{}]}])assert.throws(()=>readSave(JSON.stringify(value)))
})
test('personal globe uses only public tile endpoints with the supplied key',()=>{
 const style=personalStyle('test_key')
 for(const source of Object.values(style.sources)){
  const url=new URL(source.url)
  assert.equal(url.origin,'https://api.maptiler.com')
  assert.equal(url.searchParams.get('key'),'test_key')
 }
})

import {townFixture} from '../scripts/townFixture.mjs'
test('dense exports keep all plots and zones',()=>{
 const {game,c,cells}=townFixture(18,24)
 c.name='Montréal'
 const text=JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
 const loaded=readSave(text).camps[0]
 assert.equal(Object.keys(loaded.cells).length,cells)
 assert.deepEqual(loaded.zones,c.zones)
})

test('pace and complete activity samples round trip without inventing older observations',()=>{
 const g=fixture(),c=g.camps[0]
 g.day=104;g.pace=4;c.zone='Europe/Paris'
 c.activityHistory=Array.from({length:100},(_,i)=>({day:i+1,flow:i,cycles:2,deliveries:0,employed:4,home:34,shop:20,visit:30,central:60,score:28}))
 const restored=readSave(JSON.stringify(g))
 assert.equal(restored.pace,4)
 assert.equal(restored.camps[0].zone,c.zone)
 assert.deepEqual(restored.camps[0].activityHistory,c.activityHistory)
 g.pace=55;c.activityHistory=[null,{day:6},{...c.activityHistory[1],day:104}]
 const invalid=readSave(JSON.stringify(g))
 assert.equal(invalid.pace,0)
 assert.deepEqual(invalid.camps[0].activityHistory,[])
})

test('Older paces move to the new scale once and early towns receive a starter reserve',()=>{
 const g=fixture()
 delete g.paces;delete g.starterGiven;g.day=12;g.camps[0].stock=[50,50,0,0,0]
 for(const [old,next] of [[0,1],[1,0],[2,2],[3,2],[4,4]]){
  g.pace=old
  assert.equal(readSave(JSON.stringify(g)).pace,next)
 }
 const once=readSave(JSON.stringify(g))
 assert.deepEqual(once.camps[0].stock.slice(0,3),[400,300,120])
 once.camps[0].stock[2]=3
 assert.equal(readSave(JSON.stringify(once,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)).camps[0].stock[2],3)
 g.day=900
 assert.equal(readSave(JSON.stringify(g)).camps[0].stock[2],0)
})
