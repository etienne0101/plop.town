import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build,paths,statuses} from '../scripts/roadmap.mjs'

test('the public roadmap names no one',()=>{
 for(const text of Object.values(build()))assert.doesNotMatch(text,/etienne(?!0101\/plop\.town)/i)
})

test('ROADMAP.md and all roadmap and update pages match web/roadmap.json',()=>{
 for(const [path,text] of Object.entries(build()))
  assert.equal(readFileSync(path,'utf8'),text,path+' is out of date: run npm run roadmap in web/')
})

test('every roadmap entry has English and French text and valid metadata',()=>{
 const {categories,items}=JSON.parse(readFileSync(paths.data,'utf8'))
 const ids=new Set(),areas=new Set(categories.map(c=>c.id))
 for(const i of items){
  assert.ok(!ids.has(i.id),'duplicate id '+i.id);ids.add(i.id)
  assert.ok(areas.has(i.category),i.id+' needs a known category')
  assert.ok(statuses.includes(i.status),i.id)
  assert.ok(i.text&&i.text.length<=110,i.id+' needs a short text')
  assert.ok(i.fr?.trim(),i.id+' needs a French translation')
  assert.ok(!/[—–]/.test(i.text+i.fr),i.id+' uses a dash')
  assert.ok(i.by==null||i.by==='player',i.id+' names someone')
  if(i.status==='done')assert.match(i.done+' '+i.commit,/^\d{4}-\d\d-\d\d [0-9a-f]{7,}$/,i.id)
  else if(i.asked!=null)assert.match(i.asked,/^\d{4}-\d\d-\d\d$/,i.id)
 }
})

test('roadmap categories stay few and described',()=>{
 const {categories}=JSON.parse(readFileSync(paths.data,'utf8'))
 assert.ok(categories.length>=2&&categories.length<=6,'keep between 2 and 6 categories')
 assert.equal(new Set(categories.map(c=>c.id)).size,categories.length,'duplicate category')
 for(const c of categories)assert.ok(c.title&&c.fr&&c.scope&&!/[—–]/.test(c.title+c.scope),c.id+' needs a title and a scope')
})

test('About links to a separate roadmap beside Play in both languages',()=>{
 for(const lang of ['en','fr']){
  const url=lang==='fr'?'/fr/roadmap/':'/roadmap/'
  const html=readFileSync(paths[lang].replace('/roadmap/','/about/'),'utf8')
  assert.ok(!html.includes('<!-- roadmap:start -->'))
  assert.ok(html.includes('</a><a class="road" href="'+url+'">'))
  for(const page of [html,readFileSync(paths[lang],'utf8')]){
   const tabs=page.match(/<nav class="tabs">(.*?)<\/nav>/)[1]
   assert.equal(new Set([...tabs.matchAll(/href="(.*?)"/g)].map(m=>m[1])).size,5)
   assert.equal(tabs.split('aria-current="page"').length,2)
  }
 }
})

test('updates contain completed work while the roadmap contains future plans',()=>{
 const files=build()
 for(const [plans,news] of [[paths.en,paths.newsEn],[paths.fr,paths.newsFr]]){
  assert.match(files[plans],/Cloud edition|Version cloud/)
  assert.doesNotMatch(files[news],/Cloud edition|Version cloud/)
  assert.match(files[news],/<time datetime=/)
  assert.doesNotMatch(files[plans],/<time datetime=/)
 }
})

test('Only waitlisted features invite players to register in their language',()=>{
 const {items}=JSON.parse(readFileSync(paths.data,'utf8'))
 const count=items.filter(i=>i.status==='waitlist').length
 assert.ok(count>=2)
 const pages=build()
 for(const lang of ['fr','en']){
  const html=pages[paths[lang]]
  const links=html.split('<li class="waitlisted"><a href="/?lang='+lang+'&amp;cloud=waitlist">')
  assert.equal(links.length,count+1)
  for(const link of links.slice(1))assert.doesNotMatch(link.split('</a>')[0],/Requested by a player|Idée de joueur/)
  assert.equal(html.split('cloud=waitlist').length,count+1)
 }
})
