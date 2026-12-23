import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {crops,farming} from '../src/fields.js'
import {STONES,stoneShapes} from '../src/stones.js'
import {CROWN,foliageShapes} from '../src/foliage.js'

const share=(farm,crop)=>farm.pool[crop]/Object.values(farm.pool).reduce((a,b)=>a+b)
test('Farmland follows its region, with a fallback elsewhere',()=>{
 const provence=farming('mediterranean',5.4,43.5),beauce=farming('temperate',1.5,48.2),iowa=farming('temperate',-93,42)
 assert.equal(provence.hedge,'cypress');assert.ok(share(provence,'lavender')>0)
 assert.equal(beauce.hedge,'oak');assert.ok(!beauce.pool.lavender)
 assert.ok(share(iowa,'corn')>.5)
 const other=farming('temperate',116,40)
 assert.ok(other.hedge&&Object.keys(other.pool).every(k=>crops[k]))
})
test('The landscape never grows a field that no player sowed',()=>{
 for(const [k,file] of [['biomes','../src/biomes.js'],['village','../src/village.js']]){
  const text=readFileSync(new URL(file,import.meta.url),'utf8')
  assert.ok(!/\b(sow|hedgerow|parcelColor)\b/.test(text),k)
 }
})
test('Plants share a few light shapes with texture coordinates',()=>{
 const shapes=foliageShapes()
 assert.equal(shapes.length+CROWN,STONES)
 assert.ok(STONES+stoneShapes().length<=128,'the batch key keeps seven bits for the shape')
 for(const g of shapes){
  assert.ok(g.attributes.uv&&g.attributes.normal)
  assert.ok(g.attributes.position.count<1100)
  assert.ok(g.attributes.position.array.every(Number.isFinite));g.dispose()
 }
})
