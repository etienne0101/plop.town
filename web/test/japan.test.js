import test from 'node:test'
import assert from 'node:assert/strict'
import {C,ids} from '../src/land.js'
import {options,styles} from '../src/styles.js'
import {architecture,hokkaidoRoof,hokkaidoRoofs} from '../src/architecture.js'

test('Japan offers three regional styles chosen by latitude',()=>{
 assert.deepEqual(options('JP',35.01),['jp','okinawa','hokkaido'])
 assert.equal(options('JP',43.06)[0],'hokkaido')
 assert.equal(options('JP',26.21)[0],'okinawa')
 for(const id of ['jp','hokkaido','okinawa'])assert.ok(styles[id].name)
})

const build=(style,i)=>{
 const parts=[],height=new Float32Array(ids.length)
 const geo=architecture({style,cells:{[i]:{id:'home',h:2}}},height,(...a)=>parts.push(a),(...a)=>parts.push([0,...a]))
 geo.dispose()
 return parts
}

test('machiya keep straight posts and add lattices where timber frames have braces',()=>{
 const braces=parts=>parts.filter(a=>Math.abs(Math.abs(a[9]??0)-1.13)<1e-9).length
 const slats=parts=>parts.filter(a=>a[4]===.013).length
 assert.ok(braces(build('normand',C))>0)
 assert.equal(braces(build('jp',C)),0)
 assert.ok(slats(build('jp',C))>=5)
 assert.equal(slats(build('normand',C)),0)
})

test('Hokkaido houses wear tin roofs of several colours',()=>{
 const counts=new Set()
 for(let lead=0;lead<500;lead++)counts.add(hokkaidoRoof(lead))
 assert.equal(counts.size,hokkaidoRoofs.length)
})

test('Hokkaido gables vary between houses without a repeated cross',()=>{
 const designs=new Set()
 for(let i=C;i<C+18;i++){
  const parts=build('hokkaido',i)
  assert.ok(!parts.some(a=>a[4]===.163&&a[5]===.013))
  designs.add(parts.filter(a=>a[4]===.21||a[6]===.25).length)
 }
 assert.ok(designs.size>=2)
})
