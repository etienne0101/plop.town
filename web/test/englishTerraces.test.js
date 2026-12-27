import test from 'node:test'
import assert from 'node:assert/strict'
import {houseStyles} from '../src/houseStyles.js'
import {styles,options,optionsOf,era} from '../src/styles.js'
import {houseMesh,code} from '../src/houseMesh.js'
import {plateIndex} from '../src/rows.js'
import {parseLocalSave} from '../src/saves.js'
import {townFixture} from '../scripts/townFixture.mjs'
import {lookFor} from '../src/localStyles.js'
import {readFileSync} from 'node:fs'
const families=['englandStock','englandGeorgian','englandVictorian','englandPolychrome','englandStucco']
test('New English boroughs offer five families and legacy Georgian brick, without changing old towns',()=>{
 const examples=[['GB-HCK',51.54,-.05],['GB-CMD',51.53,-.16],['GB-MAN',53.48,-2.24],['GB-BNH',50.84,-.11],['GB-WSM',51.5,-.13]]
 for(const [i,args] of examples.entries()){
  assert.equal(options(...args,era)[0],families[i])
  assert.deepEqual(new Set(options(...args,era)),new Set([...families,'england']))
  for(const age of [1,2])assert.equal(options(...args,age)[0],'england')
 }
 for(const args of [['GB-EDH',55.91,-3.26],['GB-CRF',51.5,-3.18],['GB-BFS',54.6,-5.94],['FR-29',48.2,-4],['CA-QC',45.5,-73.6]])assert.deepEqual(options(...args,era),options(...args,2))
})
test('English terrace variants have true geometry, localised labels and bounded LOD',()=>{
 const en=JSON.parse(readFileSync(new URL('../src/en.json',import.meta.url),'utf8'))
 const mesh=(id,k,level,variant)=>houseMesh(houseStyles[id],k,{width:6.4,depth:9,storeys:houseStyles[id].variants[k].storeys,...(variant?{variant}:{})},level)
 const glassFaces=m=>{const directions=new Set();let maxDepth=0
  for(let i=0;i<m.position.length;i+=4)if(m.color[i+3]===code.glass&&m.position[i+1]<-200){directions.add([m.normal[i],m.normal[i+1]].join());maxDepth=Math.max(maxDepth,-m.position[i+1])}
  return {directions,maxDepth}
 }
 for(const id of families){
  assert.ok(en[styles[id].name],id)
  assert.equal(houseStyles[id].variants.length,5)
  const keys=new Set()
  for(let k=0;k<5;k++){
   const near=mesh(id,k,0),far=mesh(id,k,1),distant=mesh(id,k,2)
   for(const m of [near,far,distant])assert.ok(m.position.every(Number.isFinite)&&m.index.length<78000,id)
   assert.ok(near.index.length>=far.index.length&&far.index.length>=distant.index.length,id)
   keys.add(JSON.stringify([...near.position.slice(0,100),...near.color.slice(0,100),near.index.length]))
  }
  assert.ok(keys.size>=4,id)
 }
 for(const k of [0,1]){
  const full=mesh('englandVictorian',k,0),v=houseStyles.englandVictorian.variants[k]
  const flat=mesh('englandVictorian',k,0,{...v,details:[]})
  const projecting=glassFaces(full)
  assert.ok(projecting.maxDepth>300,'bay glass projects from the wall')
  assert.ok(projecting.directions.size>=2,'bay is not a flat facade')
  assert.ok(projecting.maxDepth>glassFaces(flat).maxDepth,'removing the bay changes its depth')
 }
 assert.ok(glassFaces(mesh('englandVictorian',1,0)).directions.size>=glassFaces(mesh('englandVictorian',0,0)).directions.size)
})
test('Saved English style identifiers and edition survive reload and row variants are deterministic',()=>{
 const {game,c}=townFixture(12,16)
 c.code='GB-HCK';c.center=[-.05,51.54];c.era=2
 const pack=g=>JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
 delete c.style
 assert.equal(lookFor(parseLocalSave(pack(game)).camps[0],{}).standard.id,'england')
 c.style='englandVictorian';c.era=3
 const key=Object.keys(c.cells)[0];c.cells[key].style='englandStucco'
 const restored=parseLocalSave(pack(game)).camps[0]
 assert.equal(restored.era,3);assert.equal(restored.style,'englandVictorian')
 assert.equal(lookFor(restored,restored.cells[key]).standard.id,'englandStucco')
 assert.equal(optionsOf(restored)[0],'englandStock')
 const grid={lots:Array.from({length:100},(_,i)=>({neighbors:[i-1,i<99?i+1:-1]}))}
 const cells=Object.fromEntries(grid.lots.map((_,i)=>[i,{id:'home',h:2}]))
 for(const id of families){const a=grid.lots.map((_,i)=>plateIndex(i,grid,cells,houseStyles[id]))
  assert.equal(new Set(a).size,5)
  assert.deepEqual(a,grid.lots.map((_,i)=>plateIndex(i,grid,cells,houseStyles[id])))
 }
})
