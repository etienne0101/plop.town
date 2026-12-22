import test from 'node:test'
import assert from 'node:assert/strict'
import {C,N,ids} from '../src/land.js'
import {architecture,gasshoRoof,gasshoRoofs} from '../src/architecture.js'

const hida={code:'JP',center:[136.906,36.257]}
const share=camp=>{let n=0;for(let lead=0;lead<6000;lead++)if(gasshoRoof(camp,lead))n++;return n/6000}
const field=h=>{const a=new Float32Array(N*N).fill(h);return {h:a}}

test('gassho roofs are common in the Hida mountains and rarer in other Japanese uplands',()=>{
 assert.ok(share(hida)>.43&&share(hida)<.57)
 const upland={code:'JP',center:[138.2,36.6],field:field(600)}
 assert.ok(share(upland)>.14&&share(upland)<.26)
 assert.equal(share({code:'JP',center:[139.8,35.7],field:field(20)}),0)
 assert.equal(share({code:'KR',center:[136.906,36.257]}),0)
 assert.equal(share({}),0)
 assert.equal(share(undefined),0)
 const used=new Set()
 for(let lead=0;lead<6000;lead++){const r=gasshoRoof(hida,lead);if(r)used.add(r)}
 assert.equal(used.size,gasshoRoofs.length)
})

test('gassho roofs are much steeper and thatched',()=>{
 let checked=0
 for(let i=C;i<C+40;i++){
  const cells={[i]:{id:'home',h:1}}
  const build=camp=>{
   const parts=[],height=new Float32Array(ids.length)
   const geo=architecture({style:'jp',cells,...camp},height,(...a)=>parts.push(a),(...a)=>parts.push([0,...a]))
   const p=geo.getAttribute('position').array,c=geo.getAttribute('color').array
   let top=-Infinity,low=Infinity
   for(let k=1;k<p.length;k+=3){top=Math.max(top,p[k]);low=Math.min(low,p[k])}
   const out={top:top-low,c:[...c],parts:parts.length}
   geo.dispose()
   return out
  }
  const farm=build(hida),city=build({code:'JP',center:[139.8,35.7]})
  if(!gasshoRoof(hida,i)){assert.deepEqual(farm,city);continue}
  checked++
  assert.ok(farm.top>city.top+.3)
  assert.ok(farm.parts<city.parts)
  const straw=[]
  for(let k=0;k<farm.c.length;k+=3){const [r,g,b]=farm.c.slice(k,k+3);if(r>g&&g>b*1.2&&r<.8)straw.push(r)}
  assert.ok(straw.length>=6)
  assert.ok(Math.max(...straw)-Math.min(...straw)>.08)
 }
 assert.ok(checked>=8)
})
