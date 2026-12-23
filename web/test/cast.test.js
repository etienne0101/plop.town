import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readCast,rowOf,steps} from '../src/cast.js'
import {wardrobe} from '../src/townsfolk.js'

const raw=readFileSync(new URL('../src/people.bin',import.meta.url))
const data=readCast(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length))

test('Baked characters hold complete meshes and poses that stay inside the texture',()=>{
 assert.equal(data.pixels.length,data.texels*data.rows*4)
 for(const p of data.parts){
  assert.ok(p.index%3===0&&p.count>0)
  let last=0
  for(const i of p.indices)last=Math.max(last,i)
  assert.ok(last<p.count)
 }
 for(const rig of Object.keys(data.rigs))for(const clip of [...Object.keys(data.rigs[rig].clips),'missing'])for(const t of [0,.37,.999,14.5]){
  const row=rowOf(data,rig,clip,t)
  assert.ok(row>=0&&row<data.rows,rig+' '+clip)
 }
})
test('Heels click once per landing, however the walk is cut into frames',()=>{
 for(const rig of Object.keys(data.rigs)){
  if(!data.rigs[rig].beats?.length)continue
  const whole=steps(data,rig,0,10)
  let parts=0
  for(let k=0;k<600;k++)parts+=steps(data,rig,k/60,(k+1)/60)
  assert.equal(parts,whole);assert.ok(whole>=10)
  assert.equal(steps(data,rig,3.2,3.2),0)
 }
})
test('People keep their looks, differ from each other and dress for the cold',()=>{
 const looks=new Set(),models=new Set(data.parts.map(p=>p.name??p.id))
 for(let id=0;id<200;id++){
  const w=wardrobe(id)
  assert.deepEqual(w,wardrobe(id))
  assert.ok(w.ink.length===6&&w.ink.every(Number.isInteger))
  looks.add(JSON.stringify([w.model,w.ink,w.things]))
  assert.ok(wardrobe(id,undefined,true).things.some(t=>t[0]==='scarf'))
 }
 assert.ok(looks.size>190);assert.ok(models.size>3)
 assert.equal(wardrobe(4,'guard').things[0][0],'kepi')
})
