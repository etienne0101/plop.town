import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {brittany} from '../src/brittany.js'
import {initial} from '../src/game.js'
import {readSave} from '../src/saves.js'
import {C,N,shape,suitability,project,overlaps} from '../src/land.js'

test('The Brittany starter keeps its shoreline and original building mask across an export',()=>{
 const bytes=readFileSync(new URL('../src/brittany.bin',import.meta.url))
 const land=brittany(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 assert.equal(land.code,'FR-29')
 assert.equal(land.site.mask.reduce((a,b)=>a+b),6405)
 assert.equal(land.site.mask.some((v,i)=>v&&land.field.water[i]),false)
 assert.equal(land.field.ground[0],9)
 assert.equal(land.cells,undefined)
 const g=initial()
 g.camps.push({...land,name:'Bretagne Nord',stock:[...g.stock],books:0,plans:[],pop:g.rules.settlers,cells:{}})
 const loaded=readSave(JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)).camps[0]
 for(const key of Object.keys(land))assert.deepEqual(loaded[key],land[key])
 assert.deepEqual(loaded.cells,{})
 assert.equal(loaded.pop,6)
})

test('A verified site marks only the accepted ground, excluding steep slopes and water',()=>{
 const {rules}=initial(),size=N*N
 const field={h:new Float32Array(size),water:new Uint8Array(size),cover:new Uint8Array(size)}
 field.h[C+11]=20
 field.water[C-10]=1
 const site=shape(field,rules)
 const {colors,alternative}=suitability([0,0],field,rules,[],site)
 assert.equal(alternative,null)
 assert.equal(colors[C+10],2)
 assert.equal(colors[C-10],0)
 assert.deepEqual(colors.map(v=>Number(v===1)),site.mask)
})

test('The survey accepts exactly a 30 percent grade and separates a steeper basement plot',()=>{
 const {rules}=initial(),size=N*N
 const field={h:new Float32Array(size),water:new Uint8Array(size),cover:new Uint8Array(size)}
 field.h[C-1]=-3.75
 field.h[C+1]=3.75
 assert.equal(shape(field,rules).mask[C],1)
 field.h[C+1]=3.8
 const site=shape(field,rules)
 assert.equal(site.mask[C],0)
 assert.equal(suitability([0,0],field,rules,[],site).colors[C],4)
})

test('Rejected sites suggest vacant gentle ground without promising a valid camp',()=>{
 const {rules}=initial(),size=N*N,center=[0,0]
 const field={h:new Float32Array(size),water:new Uint8Array(size),cover:new Uint8Array(size)}
 const camp={center,site:shape(field,rules),cells:{}}
 const guide=suitability(center,field,rules,[camp])
 assert.equal(guide.colors[C],2)
 assert.ok(!guide.colors.includes(1))
 assert.equal(guide.alternative,null)
 const edge=suitability(project(center,45,0),field,rules,[camp])
 assert.ok(edge.alternative)
 assert.equal(overlaps(edge.alternative,shape(field,rules),camp),false)
 field.water.fill(1)
 assert.equal(suitability(center,field,rules,[]).alternative,null)
})
