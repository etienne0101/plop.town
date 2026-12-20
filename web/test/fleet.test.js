import test from 'node:test'
import assert from 'node:assert/strict'
import {voyages} from '../src/fleet.js'
const g={day:5,shipping:[{a:0,b:1,sea:true,path:[[0,0],[0,1],[1,1]]}],mail:[],
 transit:[{a:0,b:1,sea:true,sent:5,due:6,goods:[4,0,0,0,0]},{a:1,b:0,sea:true,sent:3,due:5,goods:[0,0,0,0,0],visitors:2},{a:0,b:1,sea:true,sent:1,due:2,goods:[0,0,0,0,0]}]}
test('les bateaux partent, naviguent le long du chenal puis accostent',()=>{
 const dawn=voyages(g,0),dusk=voyages(g,.999)
 assert.equal(dawn.length,2)
 // Leaving camp 0 at dawn, from the first point of the channel, heading north.
 assert.deepEqual(dawn[0].geometry.coordinates,[0,0])
 assert.ok(Math.abs(dawn[0].properties.bearing)<1)
 // The return trip is on its last day: two thirds done at dawn, docked by night.
 assert.ok(Math.abs(dawn[1].geometry.coordinates[0]-.0)<1e-9||dawn[1].geometry.coordinates[1]>.9)
 assert.equal(dusk[1].properties.docked,1)
 assert.deepEqual(dusk[1].geometry.coordinates.map(v=>+v.toFixed(3)),[0,0])
 assert.equal(dusk[1].properties.people,2)
})

import {along} from '../src/fleet.js'
test('Return voyages reuse the same route and turn at the same waypoints',()=>{
 const path=[[0,0],[0,1],[1,1],[1,2]]
 for(const t of [0,.25,.5,.75,1]){
  const forward=along(path,1-t),reverse=along(path,t,true)
  assert.deepEqual(reverse.at,forward.at)
  assert.ok(Math.abs(Math.abs(forward.bearing-reverse.bearing)-180)<.001)
 }
 const bend=[[0,0],[1,0],[1,1]]
 assert.equal(Math.abs(along(bend,.5,true).bearing),180)
 assert.equal(along(bend,.51,true).bearing,-90)
})

import {activeTrips} from '../src/fleet.js'
test('Simultaneous shipments have reproducible, distinct speeds and starting positions',()=>{
 const game={...g,transit:Array.from({length:50},()=>({...g.transit[0]}))}
 const fleet=activeTrips(game)
 assert.equal(new Set(fleet.map(b=>b.duration)).size,50)
 assert.equal(new Set(fleet.map(b=>b.offset)).size,50)
 assert.deepEqual(activeTrips(structuredClone(game)),fleet)
 assert.equal(activeTrips({...game,day:7}).length,0)
})
