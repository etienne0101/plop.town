import {test} from 'node:test'
import assert from 'node:assert/strict'
import {interior} from '../src/room.js'
import {soundMap} from '../src/ambience.js'
import {conditions} from '../src/soundRules.js'
import {calendar} from '../src/solar.js'
import {initial,migrate} from '../src/game.js'
import {snapshot} from '../src/visits.js'

test('A window keeps its room, room depth and animal on every visit',()=>{
 const rooms=Array.from({length:72},(_,x)=>interior({x,y:0,z:0,kind:'home'}))
 assert.equal(rooms.filter(r=>r.far).length,36)
 assert.equal(rooms.filter(r=>r.pet).length,24)
 assert.deepEqual(rooms[1],interior({x:1,y:0,z:0,kind:'home'}))
 assert.equal(interior({x:1,y:0,z:0,kind:'library'}).kind,1)
 assert.equal(interior({x:1,y:0,z:0,kind:'school'}).kind,5)
})
test('A completed venue has one area-weighted sound centre across unequal plots',()=>{
 const lot=(left,right)=>{
  const corners=[{x:left,z:0},{x:right,z:0},{x:right,z:1},{x:left,z:1}]
  return {x:(left+right)/2,z:.5,corners,edges:corners.map((p,i)=>({p,q:corners[(i+1)%4]}))}
 }
 const camp={cells:[{zone:0},{zone:0}],zones:[{kind:'market',lots:[0,1],days:4,done:4}]}
 const grid={lots:[lot(0,1),lot(1,4)]}
 const bins=soundMap(grid,camp)
 assert.equal(bins.size,1)
 assert.equal(bins.get(0).length,1)
 const {p,id}=bins.get(0)[0]
 assert.equal(id,'market')
 assert.equal(p.x,2)
 assert.equal(p.z,.5)
 const rules={min:.1,max:4,radius:3,falloff:1,target:'some',ids:[id]}
 const gain=(x,zoom)=>conditions(rules,{zoom},camp,{x,z:.5},new Map([[id,0]]),false,p)
 assert.ok(gain(2,4)>gain(2,1)&&gain(2,4)>gain(3,4))
 assert.equal(gain(6,4),0)
 camp.zones[0].done=3
 assert.equal(soundMap(grid,camp).size,0)
})
test('Visits and saves retain the founding date, including leap days and legacy seasons',()=>{
 const g=initial()
 g.startDate=Date.UTC(2028,1,28);g.day=2
 assert.equal(calendar(g,'fr'),'29 février')
 assert.equal(calendar(JSON.parse(snapshot(g,{center:[1,45]})),'en'),'February 29')
 assert.equal(calendar(migrate(structuredClone(g)),'fr'),'29 février')
 delete g.startDate
 assert.equal(calendar(migrate(g),'fr'),'22 juin')
})
