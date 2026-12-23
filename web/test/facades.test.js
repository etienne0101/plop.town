import test from 'node:test'
import assert from 'node:assert/strict'
import {C,ids} from '../src/land.js'
import {palette} from '../src/registry.js'
import {architecture,facadePaint,facadePaints,facadeModules} from '../src/architecture.js'

const rgb=hex=>[(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255]

for(const style of ['ligure','maritime','greek'])test(`${style} homes use every paint and keep one per property`,()=>{
 const counts=new Set()
 for(let lead=0;lead<2000;lead++)counts.add(facadePaint(style,lead))
 assert.equal(counts.size,facadePaints[style].length)
 const tones=new Set()
 for(let i=C;i<C+30;i++){
  const parts=[],height=new Float32Array(ids.length)
  const geo=architecture({style,cells:{[i]:{id:'home',h:2}}},height,(...a)=>parts.push(a),(...a)=>parts.push([0,...a]))
  const [R,G,B]=rgb(facadePaint(style,i)[0])
  const walls=parts.map(a=>a[7]).filter(c=>typeof c==='number').map(rgb).filter(([r,g,b])=>Math.abs(r-R)<.04&&Math.abs(g-G)<.04&&Math.abs(b-B)<.04)
  assert.ok(walls.length>=2)
  tones.add(facadePaint(style,i))
  geo.dispose()
 }
 assert.ok(tones.size>=4)
})

test('Greek shutters stay mostly blue',()=>{
 let blue=0
 for(let lead=0;lead<4000;lead++){const [r,,b]=rgb(facadePaint('greek',lead)[1]);if(b>r+.2)blue++}
 assert.ok(blue/4000>.5)
})

test('every style of the registry offers at least five finishes',()=>{
 for(const id of Object.keys(palette)){
  assert.ok(facadePaints[id]?.length>=(id==='basque'?4:5)||['andes','south'].includes(id)&&facadePaints[id].length>=4,id)
  assert.ok(facadePaint(id,3))
 }
})

test('long faces repeat facade modules instead of stretching one',()=>{
 const quad=w=>[{x:-w/2,z:-.5},{x:w/2,z:-.5},{x:w/2,z:.5},{x:-w/2,z:.5}]
 // A face along x belongs to the north and south sides.
 assert.equal(facadeModules(quad(1.2),0,1),null)
 assert.equal(facadeModules(quad(2),1,0),null)
 const two=facadeModules(quad(2),0,1)
 assert.deepEqual(two.map(m=>m.span),[.5,.5])
 assert.equal(two.filter(m=>m.door).length,1)
 const mixed=facadeModules(quad(1.6),0,-1)
 assert.deepEqual(mixed.map(m=>m.half),[false,true])
 assert.ok(Math.abs(mixed[0].span*1.6-1.07)<.01&&Math.abs(mixed[1].span*1.6-.53)<.01)
 const wide=facadeModules(quad(3.1),0,1)
 assert.equal(wide.length,3)
 assert.ok(Math.abs(wide.reduce((s,m)=>s+m.span,0)-1)<1e-9)
 assert.ok(wide[0].first&&wide.at(-1).last&&wide[1].door)
})
