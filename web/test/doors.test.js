import test from 'node:test'
import assert from 'node:assert/strict'
import {C,ids} from '../src/land.js'
import {architecture,doorPaint,doorPaints} from '../src/architecture.js'

const share=style=>{let n=0;for(let lead=0;lead<6000;lead++)if(doorPaint(style,lead))n++;return n/6000}

test('most Irish front doors and about half of Georgian ones are painted',()=>{
 assert.ok(share('thatch')>.7&&share('thatch')<.86)
 assert.ok(share('england')>.42&&share('england')<.58)
 assert.equal(share('red'),0)
 assert.equal(share(undefined),0)
 const used=new Set()
 for(let lead=0;lead<6000;lead++){const c=doorPaint('thatch',lead);if(c!=null)used.add(c)}
 assert.equal(used.size,doorPaints.length)
})

test('painted doors get their colour and a brass knocker',()=>{
 let painted=0,plain=0
 for(const style of ['thatch','england'])for(let i=C;i<C+30;i++){
  const parts=[],height=new Float32Array(ids.length)
  const geo=architecture({style,code:style==='thatch'?'IE-D':'GB-ENG',cells:{[i]:{id:'home',h:1}}},height,(...a)=>parts.push(a),(...a)=>parts.push([0,...a]))
  geo.dispose()
  const colors=new Set(parts.map(p=>p[7]))
  const paint=doorPaint(style,i)
  if(paint==null){
   plain++
   assert.ok(colors.has(0x643b26))
   assert.ok(!colors.has(0xd8b25a))
  }else{
   painted++
   assert.ok(colors.has(paint))
   assert.ok(colors.has(0xd8b25a))
   assert.ok(!colors.has(0x643b26))
  }
 }
 assert.ok(painted>=10&&plain>=5)
})
