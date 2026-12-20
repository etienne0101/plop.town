import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {townFixture} from '../scripts/townFixture.mjs'
import {linkStats,recordRoutes} from '../src/routeStats.js'
import {removeCamp,advance} from '../src/game.js'
import {readSave} from '../src/saves.js'
import {recordDay,flushDays} from '../src/dayRecorder.js'
import {readCorridor} from '../src/deuxMers.js'
import {urbanPlan,dailyEvent} from '../src/urban.js'

test('link trends count both directions, separate land and sea and survive reindexing',()=>{
 const {game:g,c}=townFixture(3,2)
 c.name='A'
 g.camps.push({...structuredClone(c),name:'B'},{...structuredClone(c),name:'C'})
 const trip={a:1,b:2,sea:true,sent:1,due:5,goods:[1,2,0,0,0]}
 g.transit.push({...trip,food:4,visitors:3},{...trip,sea:false})
 g.mail.push({...trip,a:2,b:1,books:2})
 assert.deepEqual(linkStats(g,2,1,true).totals,[2,12,3])
 recordRoutes(g)
 g.day=3
 removeCamp(g,0)
 assert.equal(linkStats(g,1,0,true).travelling,2)
 const text=()=>JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
 const saved=readSave(text())
 assert.deepEqual(linkStats(saved,1,0,true).totals,[2,12,3])
 assert.deepEqual(Array.from(linkStats(saved,0,1,true).trends[1]),[12,0,0])
 assert.deepEqual(linkStats(saved,1,0,false).totals,[1,3,0])
 g.routeStats[0].rows.push([3,1,1,1])
 assert.throws(()=>readSave(text()))
})
test('offscreen towns keep the first day of traffic and the fair matches a fresh plan',()=>{
 const {game,c,grid}=townFixture(5,4)
 const plan=urbanPlan(c,grid)
 for(let d=2;d<=9;d++){
  dailyEvent(plan,grid,d)
  const fresh=urbanPlan(c,grid,d)
  assert.equal(plan.event,fresh.event)
  assert.deepEqual(plan.host,fresh.host)
  assert.deepEqual([...plan.areas.values()].map(p=>p.event),[...fresh.areas.values()].map(p=>p.event))
 }
 recordDay(game,null,null)
 advance(game)
 flushDays()
 assert.equal(c.activityHistory.length,1)
 assert.equal(c.activityHistory[0].day,1)
 assert.ok(c.activityHistory[0].flow>0)
})
test('the coastal and inland channel lines reach the lagoon and Garonne in sailing order',()=>{
 const file=readFileSync(new URL('../src/deuxMers.bin',import.meta.url))
 const [sete,canal]=readCorridor(file.buffer.slice(file.byteOffset,file.byteOffset+file.length))
 assert.ok(sete[0][1]<43.4&&sete.at(-1)[1]>43.42)
 assert.ok(canal[0][0]>3.53&&canal.at(-1)[0]<-.61)
 for(const [x,y] of [[1.416,43.61],[-.56,44.84]])assert.ok(canal.some(([a,b])=>Math.hypot(x-a,y-b)<.03))
 for(const line of [sete,canal])for(let i=1;i<line.length;i++){
  const [x,y]=line[i-1],[a,b]=line[i]
  assert.ok(Math.hypot(a-x,b-y)<.04)
 }
})

test('Rapid clicks stay in the worker queue and acknowledge every town day once',async t=>{
 const {game,c}=townFixture(2,2)
 const {daysPending}=await import('../src/dayRecorder.js')
 const original=globalThis.Worker
 let channel
 globalThis.Worker=class {
  constructor(){channel=this}
  postMessage(batch){this.batch=batch}
  terminate(){this.closed=true}
 }
 t.after(()=>{flushDays();if(original)globalThis.Worker=original;else delete globalThis.Worker})
 for(let i=0;i<12;i++){recordDay(game,null,null);advance(game)}
 assert.equal(c.activityHistory,undefined)
 assert.equal(channel.closed,undefined)
 while(daysPending()){
  assert.ok(channel.batch.length<=8)
  channel.onmessage({data:channel.batch.map(g=>[{day:g.day}])})
 }
 assert.deepEqual(c.activityHistory.map(r=>r.day),Array.from({length:12},(_,i)=>i+1))
})

test('Batched daily samples match fresh meshes after parcel edits',async()=>{
 const {dayInput,measureDays}=await import('../src/dayActivity.js')
 const {game,c,grid}=townFixture(3,2)
 const first=dayInput(game,null)
 advance(game)
 c.corners={[grid.lots[grid.hubs[0]].corners[0].id]:[.1,.02]}
 const second=dayInput(game,null)
 assert.deepEqual(measureDays([first,second]),[...measureDays([first]),...measureDays([second])])
})
