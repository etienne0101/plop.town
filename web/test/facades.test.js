import test from 'node:test'
import assert from 'node:assert/strict'
import {C,ids} from '../src/land.js'
import {architecture,facadePaint,facadePaints} from '../src/architecture.js'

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

test('styles without a facade palette keep their own finish',()=>{
 assert.equal(facadePaint('tuscan',3),undefined)
})
