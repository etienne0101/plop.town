import {test} from 'node:test'
import assert from 'node:assert/strict'
import {townDays} from '../src/townDays.js'
import {snapshot} from '../src/visits.js'

const sample=day=>({day,flow:3,cycles:1,deliveries:2,employed:4,home:0,shop:1,visit:2,central:3,score:4})
const create=()=>({cloudId:crypto.randomUUID(),populationHistory:[2,4],activityHistory:[sample(1),sample(2)]})
test('Completed town days survive a new session without exposing history to visitors',async()=>{
 const town=create(),g={day:3,camps:[town]},store=[]
 const session=()=>townDays(async()=>store,async rows=>store.push(...rows),()=>{})
 const push=session()
 await push(g,town)
 assert.deepEqual(store.map(r=>r.day),[1,2])
 assert.deepEqual(Object.keys(store[0]).sort(),['activity','day','population','town'])
 assert.doesNotMatch(snapshot(g,town),/cloudId|activityHistory|populationHistory/)
 town.populationHistory=[4]
 town.activityHistory=[sample(2)]
 await session()(g,town)
 assert.deepEqual(town.populationHistory,[2,4])
 assert.deepEqual(town.activityHistory,[sample(1),sample(2)])
 assert.equal(store.length,2)
})

test('Failures retry and rapid advances serialize without resending a whole archive',async()=>{
 const town=create(),g={day:3,camps:[town]},writes=[]
 let failed=false
 const push=townDays(async()=>[],async rows=>{
  if(!failed){failed=true;throw Error('Offline')}
  writes.push(rows.map(r=>r.day))
 },()=>{})
 await assert.rejects(push(g,town))
 const saving=push(g,town)
 town.populationHistory.push(8);town.activityHistory.push(sample(g.day++))
 await Promise.all([saving,push(g,town)])
 await push(g,town)
 assert.deepEqual(writes,[[1,2],[3]])
})

test('Restore pages for an older town without inventing missing days or replacing local values',async()=>{
 const town=create(),g={day:505,camps:[town]},writes=[]
 const push=townDays(async(id,after,today,size)=>{
  assert.equal(id,town.cloudId)
  return Array.from({length:Math.min(503-after,size)},(_,i)=>({day:after+i+1,population:1}))
 },async rows=>writes.push(...rows),()=>{})
 await push(g,town)
 assert.equal(town.populationHistory.length,504)
 assert.deepEqual(town.populationHistory.slice(-2),[2,4])
 assert.deepEqual(writes.map(r=>r.day),[504])
})
