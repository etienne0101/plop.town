import test from 'node:test'
import assert from 'node:assert/strict'
import {insights} from '../src/insights.js'

function setup(overrides={}){
 const calls=[],storage=new Map()
 const store={
  getItem:key=>storage.get(key)??null,
  setItem:(key,value)=>storage.set(key,value),
  removeItem:key=>storage.delete(key)
 }
 const options={store,language:'fr',token:'phc_example',region:'us',production:false,
  gameState:()=>({returning:false,day:1,name:'private'}),
  send:async(url,request)=>{
   calls.push({url,...request,...(request.body?JSON.parse(request.body):{})})
   return {ok:true}
  },...overrides}
 return {metrics:insights(options),calls,options}
}

test('consent starts one measured visit, without backfilling earlier actions',async()=>{
 const {metrics:m,calls,options}=setup({production:true,search:'?utm_source=reddit'})
 m.build('home',true,1)
 m.track('day_advanced',{day:2})
 m.optIn(true);m.optIn(true)
 await m.flush()
 const {batch,url,credentials,referrerPolicy,keepalive}=calls[1]
 assert.equal(url,'https://us.i.posthog.com/batch/')
 assert.deepEqual([credentials,referrerPolicy,keepalive],['omit','no-referrer',true])
 assert.deepEqual(batch.map(row=>row.event),['metrics_enabled','game_opened'])
 assert.equal(calls[0].url,'/_audience')
 assert.equal(new Set(batch.map(row=>row.uuid)).size,2)
 const opening=batch[1].properties
 assert.match(opening.$session_id,/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
 const started=parseInt(opening.$session_id.slice(0,13).replace('-',''),16)
 assert.equal(started,Date.parse(batch[0].timestamp))
 for(const {properties:p} of batch){
  assert.equal(p.$session_id,opening.session_id)
  assert.equal(p.$geoip_disable,true)
  assert.equal(p.$ip,'0.0.0.0')
  assert.equal(p.$process_person_profile,false)
  assert.equal(p.app,'plop.town')
  assert.equal(p.environment,'production')
  assert.equal(p.name,undefined)
 }
 const next=insights({...options,gameState:()=>({returning:true,day:2})})
 await next.flush()
 assert.deepEqual(calls[2].batch.map(row=>row.event),['game_opened','$pageview'])
 assert.equal(calls[2].batch[1].properties.$current_url,'https://plop.town/')
 assert.equal(calls[2].batch[1].properties.entry_source,'reddit')
 const again=calls[2].batch[0].properties
 assert.equal(again.distinct_id,opening.distinct_id)
 assert.equal(again.returning,true)
 assert.notEqual(again.$session_id,opening.$session_id)
})

test('build counts respect outcomes, modes and inactivity boundaries',async()=>{
 let time=100
 const {metrics:m,calls}=setup({now:()=>time})
 m.optIn(true)
 m.build('remove',true,1)
 m.build('home',false,1)
 time+=900
 m.build('home',true,1)
 m.build('home',true,1)
 m.build('home',true,1,'free')
 time+=1800000
 m.build('home',true,1,'free')
 await m.flush()
 const events=calls[0].batch
 const first=events.filter(row=>row.event==='first_build')
 assert.deepEqual(first.map(row=>row.properties.elapsed_ms),[900,0])
 assert.notEqual(first[0].properties.$session_id,first[1].properties.$session_id)
 assert.deepEqual(events.filter(row=>row.event==='build_action').map(({properties:p})=>[p.result,p.mode,p.count]),
  [['ok','grid',1],['blocked','grid',1],['ok','grid',2],['ok','free',1],['ok','free',1]])
})

test('untrusted strings and exception details never enter gameplay metrics',async()=>{
 const {metrics:m,calls}=setup({production:false})
 m.optIn(true)
 m.track('private',{message:'private'})
 m.track('camp_entered',{load_ms:43,source:'private',center:[1,2],name:'private'})
 m.track('day_advanced',{day:'private',population:5,mail:'private'})
 m.track('weather_changed',{weather:'private'})
 m.build('private',true,1)
 m.exception('script',new TypeError('private'))
 m.exception('script',new TypeError('another failure'))
 await m.flush()
 const {body,batch}=calls[0]
 assert.doesNotMatch(body,/private|another failure|center|mail|stack|\$current_url/)
 assert.deepEqual(batch.map(row=>row.event),['metrics_enabled','game_opened','camp_entered','day_advanced','$exception'])
 assert.equal(batch.at(-1).properties.$exception_list[0].type,'TypeError')
 assert.equal(batch[2].properties.load_ms,43)
 assert.equal(batch[0].properties.environment,'development')
})

test('temporary failures retry once with the original event IDs, permanent failures stop',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 for(const status of [400,429,503]){
  const sent=[]
  const {metrics:m}=setup({send:async(_,request)=>{sent.push(request.body);return {ok:false,status}}})
  m.optIn(true)
  await m.flush()
  t.mock.timers.tick(5000)
  await Promise.resolve()
  t.mock.timers.tick(20000)
  assert.equal(sent.length,status===400?1:2)
  assert.equal(new Set(sent).size,1)
 }
})

test('withdrawal across tabs cancels outstanding requests, retries and queued actions',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const signals=[]
 const {metrics:m,options}=setup({send:async(_,request)=>{signals.push(request.signal);throw Error('offline')}})
 m.optIn(true)
 const other=insights(options)
 await other.flush()
 other.track('stats_opened')
 m.optIn(false)
 other.storageChanged({key:'mapzero.metrics',storageArea:options.store})
 assert.equal(other.enabled(),false)
 assert.equal(signals[0].aborted,true)
 t.mock.timers.tick(30000)
 assert.equal(signals.length,1)
})

test('storage failures, invalid IDs and privacy preferences fail closed',()=>{
 for(const config of [
  {store:{getItem(){throw Error()},setItem(){throw Error()}}},
  {store:{getItem:()=>'private'}},
  {privacy:true,store:{getItem:()=>crypto.randomUUID()}}
 ]){
  const {metrics:m,calls}=setup(config)
  m.optIn(true);m.track('game_opened');m.flush()
  assert.equal(m.enabled(),false)
  assert.equal(calls.length,0)
 }
})

test('active sessions rotate at 24 hours and short batches flush after 20 seconds',t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 let time=0
 const {metrics:m,calls}=setup({now:()=>time})
 m.optIn(true)
 t.mock.timers.tick(19999)
 assert.equal(calls.length,0)
 t.mock.timers.tick(1)
 assert.equal(calls.length,1)
 for(let i=0;i<72;i++){
  time+=20*60000
  m.track('stats_opened')
 }
 assert.deepEqual(calls.map(c=>c.batch.length),[2,24,24,24])
 const last=calls[3].batch
 assert.equal(last.at(-2).properties.$session_id,calls[0].batch[0].properties.$session_id)
 assert.notEqual(last.at(-1).properties.$session_id,last.at(-2).properties.$session_id)
})

test('basic opens are independent of gameplay and never send a browser ID or raw URL',async()=>{
 const {metrics:m,calls,options}=setup({production:true,referrer:'https://www.reddit.com/r/private',
  search:'?utm_source=private&email=private'})
 m.track('day_advanced',{day:3})
 m.build('home',true,1)
 m.exception('script',Error('private'))
 await m.flush()
 assert.deepEqual(calls,[{url:'/_audience',method:'POST',credentials:'omit',referrerPolicy:'origin',
  mode:'same-origin',redirect:'error',keepalive:true,headers:{'X-Plop-Source':'reddit'}}])
 assert.equal(options.store.getItem('mapzero.metrics'),null)
 assert.equal(options.store.getItem('mapzero.audience'),null)
 m.setAudience(false)
 const next=insights(options)
 assert.equal(next.audienceEnabled(),false)
 assert.equal(calls.length,1)
 next.setAudience(true)
 assert.equal(calls.length,1)
 insights(options)
 await Promise.resolve()
 assert.equal(calls.length,2)
})

test('trial, development, privacy signals and storage failures suppress basic opens',async()=>{
 for(const override of [{token:''},{production:false},{privacy:true},{store:{getItem(){throw Error()}}}]){
  const {calls}=setup({production:true,...override})
  await Promise.resolve()
  assert.equal(calls.length,0)
 }
})

test('a failed relay never falls back to direct capture',async()=>{
 const urls=[]
 const {metrics}=setup({production:true,send:url=>{urls.push(url);throw Error('offline')}})
 await metrics.flush()
 assert.deepEqual(urls,['/_audience'])
})

test('an unconfirmed sharing proposal stays local and a refusal survives reload',async()=>{
 const {metrics,calls,options}=setup()
 assert.equal(metrics.undecided(),true)
 metrics.track('stats_opened')
 await metrics.flush()
 assert.equal(calls.length,0)
 metrics.optIn(false)
 const next=insights(options)
 assert.equal(next.undecided(),false)
 assert.equal(next.enabled(),false)
 assert.equal(calls.length,0)
})
