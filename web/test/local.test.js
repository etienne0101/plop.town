import test from 'node:test'
import assert from 'node:assert/strict'
import {generateLand,localStyles} from '../src/localLand.js'
import {C,shape,enlarge,neighbours} from '../src/land.js'
import {defaults} from '../src/game.js'
import {DataUtils} from 'three'
import {density,groundFog} from '../src/groundFog.js'
import {insights} from '../src/insights.js'
import regions from '../src/localRegions.json' with {type:'json'}
import source from '../public/regions.json' with {type:'json'}
import countrySource from '../public/architecture-countries.json' with {type:'json'}

test('every regional code is available without downloading the atlas',()=>{
 const legacy=new Set(source.map(r=>r[0])),country=new Set([...legacy].map(code=>code.split('-')[0]))
 const extra=countrySource.countries.map(r=>r[0]).filter(code=>!country.has(code))
 assert.deepEqual(Object.keys(regions).sort(),[...new Set([...legacy,...extra])].sort())
})
test('country choices keep a local climate and suggest each regional style once',()=>{
 const france=localStyles('FR')
 assert.deepEqual(france.entries().next().value,['breton','FR-29'])
 assert.equal(france.get('alsace'),'FR-67')
 assert.equal(localStyles('CA').get('quebec'),'CA-QC')
 assert.ok(localStyles('IT').has('tuscan'))
 for(const country of new Set(Object.keys(regions).map(code=>code.split('-')[0]))){
  const choices=localStyles(country)
  assert.ok(choices.size>0)
  for(const code of choices.values()){
   assert.ok(regions[code])
   assert.equal(code.split('-')[0],country)
  }
 }
})
test('all nine local layouts support founding and expansion, with isolated sites',()=>{
 for(let coast=0;coast<3;coast++)for(let relief=0;relief<3;relief++){
  const c=generateLand('FR-29',relief,coast,.3)
  assert.equal(c.field.ground.includes(9),coast!==0)
  c.site=shape(c.field,defaults)
  assert.ok(enlarge(c,[c],defaults).area>c.site.area)
  assert.equal(neighbours(c,[c,{...c}]).blocked.some(Boolean),false)
 }
})
test('fog samples the terrain, softens in town and continues offshore without geometry',()=>{
 const grid={lots:[{x:1.5,z:1.5}],hubs:[0]},cells={0:{id:'home',h:2}}
 const out=new Float32Array(2)
 density(grid,cells,[1.5,0,1.5,10,0,10],out)
 assert.ok(out[0]>out[1])
 const fog=groundFog(grid,{cells},x=>x/3,{[C+9]:0})
 const {data}=fog.map.image
 const sample=(i,channel)=>DataUtils.fromHalfFloat(data[2*i+channel])
 assert.equal(sample(C+9,0),3)
 assert.equal(sample(C+9,1),1)
 assert.ok(sample(C,1)<0)
 delete cells[0]
 fog.update()
 assert.equal(sample(C,1),0)
 assert.equal(sample(C+9,1),1)
 fog.dispose()
})
test('metrics are off until configured and opted in, batched and revocable',async()=>{
 const calls=[],store={getItem(){},setItem(){},removeItem(){}}
 const opts={store,language:'en',region:'eu',send:async(url,options)=>{calls.push([url,JSON.parse(options.body)]);return {ok:true}}}
 for(const config of [{},{token:'phx_example'},{token:'phc_example',privacy:true},{token:'phc_example',region:''}]){
  const m=insights({...opts,...config})
  m.optIn(true);m.track('test');m.flush()
  assert.equal(calls.length,0)
 }
 const m=insights({...opts,token:'phc_example'})
 m.track('game_opened');m.flush()
 assert.equal(calls.length,0)
 m.optIn(true)
 for(let i=0;i<30;i++)m.build('home',true,1)
 m.flush()
 assert.equal(calls[0][0],'https://eu.i.posthog.com/batch/')
 assert.deepEqual(calls[0][1].batch.map(e=>e.event),['metrics_enabled','first_build','build_action'])
 assert.equal(calls[0][1].batch.at(-1).properties.count,30)
 m.track('game_opened');m.optIn(false);m.flush()
 assert.equal(calls.length,1)
 await m.feedback('idea','hello')
 const idea=calls[1][1].batch[0]
 assert.equal(idea.event,'feature_requested')
 assert.notEqual(idea.properties.distinct_id,calls[0][1].batch[0].properties.distinct_id)
 assert.equal(idea.properties.message,'hello')
 assert.equal(idea.properties.session_id,undefined)
})
