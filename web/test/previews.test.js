import test from 'node:test'
import assert from 'node:assert/strict'
import {preview,lookOf} from '../src/previews.js'
import {styles} from '../src/styles.js'
import {newDesign} from '../src/designs.js'
import {categories,toolsFor} from '../src/toolbox.js'
import {profiles} from '../src/urban.js'
import {modules} from '../src/defence.js'
import {bridgeTypes} from '../src/waterfront.js'
import {initial} from '../src/game.js'

const center=[-3,48]
const catalog=structuredClone(initial().catalog)
for(const b of Object.values(catalog)){b.enabled=true;b.open=true}
const tools=Object.keys(categories).flatMap(tab=>toolsFor(tab,{center,code:'FR'},catalog))
const options=[
 ...Object.entries(profiles).flatMap(([id,names])=>names.map((_,profile)=>[id,{profile}])),['boulevard',{profile:2}],
 ...modules.map((_,k)=>['module',{k}]),...Object.keys(bridgeTypes).map(k=>['bridge',{k}]),
 ...['elevated','fillSlope','bore','place'].flatMap(id=>Object.keys(profiles).map(street=>[id,{street}])),
 ...['wall','placement','mode','quay','port'].flatMap(id=>[0,1].map(k=>[id,{k}])),
 ['passage',{k:1}],['passage',{k:2}],['forecourts',{shop:'cafe'}],['trail',{}],['pasture',{herd:['cow','sheep','goat']}]
]
test('every tool and option has a sound drawing in every regional style',()=>{
 for(const id of Object.keys(styles)){
  const look=lookOf(styles[id],center)
  for(const [tool,o] of [...tools.map(k=>[k,{}]),...options]){
   const svg=preview(tool,look,o)
   assert.match(svg,/^<svg class="vista" aria-hidden="true"/)
   assert.ok(!/NaN|undefined|null|Infinity/.test(svg),id+' '+tool)
   assert.ok(svg.length>800&&svg.length<22000,id+' '+tool+' '+svg.length)
  }
 }
})
test('tools and options are told apart by their drawing',()=>{
 const look=lookOf(styles.breton,center),seen=new Map()
 for(const tool of tools){
  const svg=preview(tool,look)
  assert.ok(!seen.has(svg),tool+' looks like '+seen.get(svg))
  seen.set(svg,tool)
 }
 for(const id of ['pedestrian','roman','path','avenue','boulevard'])
  assert.equal(new Set(profiles[id].map((_,profile)=>preview(id,look,{profile}))).size,profiles[id].length,id)
})
test('drawings take the colours and the roof of the town',()=>{
 const drawn=Object.values(styles).map(s=>preview('home',lookOf(s,center)))
 assert.equal(new Set(drawn).size,drawn.length)
 assert.equal(lookOf(styles.maghreb,[5,33]).roofType,'flat')
 assert.equal(lookOf(styles.paris,center).roofType,'mansard')
 const design=newDesign('Mine',styles.breton)
 design.parts.default.wall=0x123456
 assert.match(preview('home',lookOf(design,center)),/#123456/)
})
