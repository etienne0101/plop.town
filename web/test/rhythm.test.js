import test from 'node:test'
import assert from 'node:assert/strict'
import {activitySample,hoursPerSecond,localTime} from '../src/rhythm.js'
import {places} from '../src/places.js'

test('Clock paces increase in order, slow shows one minute a second and real time one second a second',()=>{
 const speeds=[0,1,2].map(pace=>hoursPerSecond(pace,180))
 assert.deepEqual(speeds,[...speeds].sort((a,b)=>a-b))
 assert.equal(hoursPerSecond(0,180)*60,1)
 assert.equal(hoursPerSecond(4,180)*3600,1)
 assert.equal(hoursPerSecond(undefined,180),hoursPerSecond(0,180))
})
test('preset cities have distinct coordinates and time zones follow daylight saving',()=>{
 assert.equal(new Set(places.map(([,x,y])=>x+','+y)).size,10)
 const winter=new Date('2026-01-15T12:00:00Z'),summer=new Date('2026-07-15T12:00:00Z')
 for(const [,lon,lat,code,zone] of places){
  assert.ok(Math.abs(lon)<=180&&Math.abs(lat)<=90&&code.length===2)
  assert.ok(new Intl.DateTimeFormat('en',{timeZone:zone}))
 }
 const ny={zone:'America/New_York'}
 assert.equal(localTime(ny,winter),7)
 assert.equal(localTime(ny,summer),8)
 assert.equal(localTime({center:[-30,0]},winter),10)
})
test('activity combines daily street passages and averages only occupied plots',()=>{
 const flow=new Map([[1,{foot:4,carts:3,bikes:1}],[3,{foot:5,carts:0}]])
 const areas=new Map([[1,{score:50,home:60}],[2,{score:60,home:90}],[3,{score:100}]])
 const sample=activitySample({urban:{areas},flow,employed:4},{cells:{1:{},2:{}}},3)
 assert.deepEqual(sample,{day:3,flow:12,cycles:1,deliveries:3,employed:4,home:75,score:55,shop:0,central:0,visit:0})
})
