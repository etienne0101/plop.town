import test from 'node:test'
import assert from 'node:assert/strict'
import {amounts,foliageTurn,naturalSkies,rainbow,spell,spellNames,wintryAt} from '../src/skies.js'

test('Natural weather is repeatable, varied and never jumps between two spells',()=>{
 const run=seed=>{
  const sky=naturalSkies(seed),kinds=[],last={...sky.state}
  let jump=0
  for(let t=0;t<3600;t+=.5){
   const now=sky.step(.5)
   for(const key of amounts){
    assert.ok(Number.isFinite(now[key])&&now[key]>=0)
    jump=Math.max(jump,Math.abs(now[key]-last[key]));last[key]=now[key]
   }
   if(kinds.at(-1)!==sky.kind)kinds.push(sky.kind)
  }
  return {kinds,jump}
 }
 const a=run(11),b=run(11),c=run(12)
 assert.deepEqual(a.kinds,b.kinds)
 assert.notDeepEqual(a.kinds,c.kinds)
 assert.ok(new Set([...a.kinds,...c.kinds]).size>=6)
 assert.ok(a.kinds.every(k=>spellNames[k]))
 assert.ok(Math.max(a.jump,c.jump)<.12)
})
test('Cold places get snow instead of rain',()=>{
 const sky=naturalSkies(5,()=>true),seen=new Set()
 for(let t=0;t<4000;t++){sky.step(1);seen.add(sky.kind)}
 assert.ok(seen.has('snow'))
 for(const kind of ['rain','drizzle','shower'])assert.ok(!seen.has(kind))
 assert.ok(wintryAt(46,-.409)&&!wintryAt(46,.409))
 assert.ok(wintryAt(-50,.409)&&!wintryAt(5,-.409))
})
test('A rainbow needs moist air, a sun that is up and gaps in the cloud',()=>{
 const clear=spell('clearing')
 assert.ok(rainbow(.9,clear,28)>.25)
 assert.equal(rainbow(0,clear,28),0)
 assert.equal(rainbow(.9,clear,-4),0)
 assert.ok(rainbow(.9,spell('rain'),28)<.1)
})
test('Leaves turn in the autumn of each hemisphere and never in the tropics',()=>{
 const on=(month,day)=>new Date(Date.UTC(2026,month-1,day))
 assert.ok(foliageTurn(46,on(10,25))>.9)
 assert.equal(foliageTurn(46,on(7,1)),0)
 assert.ok(foliageTurn(-42,on(4,25))>.9)
 assert.equal(foliageTurn(8,on(10,25)),0)
})
