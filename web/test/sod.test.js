import test from 'node:test'
import assert from 'node:assert/strict'
import {C,ids} from '../src/land.js'
import {architecture,sodRoof,sodRoofs} from '../src/architecture.js'

const share=code=>{let n=0;for(let lead=0;lead<6000;lead++)if(sodRoof(code,lead))n++;return n/6000}

test('some Norwegian homes and more Faroese homes have turf roofs',()=>{
 assert.ok(share('NO')>.25&&share('NO')<.4)
 assert.ok(share('FO')>.48&&share('FO')<.62)
 assert.equal(share('SE'),0)
 assert.equal(share(''),0)
 assert.equal(share(undefined),0)
 const used=new Set()
 for(let lead=0;lead<6000;lead++){const r=sodRoof('NO',lead);if(r)used.add(r)}
 assert.equal(used.size,sodRoofs.length)
})

test('turf roofs are green, lower and brighter towards the ridge',()=>{
 let checked=0
 for(let i=C;i<C+40;i++){
  const cells={[i]:{id:'home',h:1}}
  const turf=sodRoof('NO',i)
  const build=code=>{
   const parts=[],height=new Float32Array(ids.length)
   const geo=architecture({style:'red',code,cells},height,(...a)=>parts.push(a),(...a)=>parts.push([0,...a]))
   const p=geo.getAttribute('position').array,c=geo.getAttribute('color').array
   let top=-Infinity,low=Infinity
   for(let k=1;k<p.length;k+=3){top=Math.max(top,p[k]);low=Math.min(low,p[k])}
   const out={top:top-low,c:[...c]}
   geo.dispose()
   return out
  }
  const norway=build('NO-03'),sweden=build('SE-AB')
  if(!turf){assert.deepEqual(norway,sweden);continue}
  checked++
  assert.ok(norway.top<sweden.top)
  const greens=[]
  for(let k=0;k<norway.c.length;k+=3){const [r,g,b]=norway.c.slice(k,k+3);if(g>r&&g>b*1.6)greens.push(g)}
  assert.ok(greens.length>=6)
  assert.ok(Math.max(...greens)-Math.min(...greens)>.08)
 }
 assert.ok(checked>=5)
})
