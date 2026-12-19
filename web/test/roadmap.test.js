import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build,paths,statuses} from '../scripts/roadmap.mjs'

test('the public roadmap names no one',()=>{
 for(const text of Object.values(build()))assert.doesNotMatch(text,/etienne(?!0101\/plop\.town)/i)
})

test('ROADMAP.md and both About pages match web/roadmap.json',()=>{
 for(const [path,text] of Object.entries(build()))
  assert.equal(readFileSync(path,'utf8'),text,path+' is out of date: run npm run roadmap in web/')
})

test('every roadmap entry is short, complete and in English',()=>{
 const {categories,items}=JSON.parse(readFileSync(paths.data,'utf8'))
 const ids=new Set(),areas=new Set(categories.map(c=>c.id))
 for(const i of items){
  assert.ok(!ids.has(i.id),'duplicate id '+i.id);ids.add(i.id)
  assert.ok(areas.has(i.category),i.id+' needs a known category')
  assert.ok(statuses.includes(i.status),i.id)
  assert.ok(i.text&&i.text.length<=110,i.id+' needs a short text')
  assert.ok(!/[—–]/.test(i.text),i.id+' uses a dash')
  assert.ok(i.by==null||i.by==='player',i.id+' names someone')
  if(i.status==='done')assert.match(i.done+' '+i.commit,/^\d{4}-\d\d-\d\d [0-9a-f]{7,}$/,i.id)
  else if(i.asked!=null)assert.match(i.asked,/^\d{4}-\d\d-\d\d$/,i.id)
 }
})

test('roadmap categories stay few and described',()=>{
 const {categories}=JSON.parse(readFileSync(paths.data,'utf8'))
 assert.ok(categories.length>=2&&categories.length<=6,'keep between 2 and 6 categories')
 assert.equal(new Set(categories.map(c=>c.id)).size,categories.length,'duplicate category')
 for(const c of categories)assert.ok(c.title&&c.scope&&!/[—–]/.test(c.title+c.scope),c.id+' needs a title and a scope')
})
