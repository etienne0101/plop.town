import test from 'node:test'
import assert from 'node:assert/strict'
import {houseStyles} from '../src/houseStyles.js'
import {styles,options,optionsOf,era} from '../src/styles.js'
import {houseMesh,code} from '../src/houseMesh.js'
import {modelKey,modelFor,modelOptions} from '../src/houses.js'
import {areas} from '../src/registry.js'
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

// The local region catalogue includes English counties and boroughs, and the
// legacy Northern Irish districts plus Scottish and Welsh areas. Require an
// exact partition, rather than a latitude cutoff that includes other nations.
test('Every English code in the local region catalogue has a new default and no other nation does',()=>{
 const local=JSON.parse(readFileSync(new URL('../src/localRegions.json',import.meta.url),'utf8'))
 const scotland='ABD ABE AGB ANS CLK DGY DND EAY EDH EDU ELN ELS ERW FAL FIF GLG HLD IVC MLN MRY NAY NLK ORK PKN RFW SAY SCB SLK STG WDU WLN ZET'
 const wales='AGY BGE BGW CAY CGN CMN CRF CWY DEN FLN GWN MON MTY NTL NWP PEM POW RCT SWA TOF VGL WRX'
 const northernIreland='ANT ARD ARM BFS BLA BLY BNB CGV CKF CKT CLR CSR DGN DOW DRY FER LMV LRN LSB MFT MYL NDN NTA NYM OMH STB'
 const other=new Set([scotland,wales,northernIreland].flatMap(s=>s.split(' ')).map(k=>'GB-'+k))
 const england=Object.keys(local).filter(k=>k.startsWith('GB-')&&!other.has(k))
 assert.equal(england.length,151)
 assert.deepEqual(Object.keys(areas.third).filter(k=>k==='GB'||k.startsWith('GB-')).sort(),england.sort())
 for(const code of england){const [x,y]=local[code];assert.ok(families.includes(options(code,y,x,era)[0]),code)}
 for(const code of other){const [x,y]=local[code];assert.deepEqual(options(code,y,x,era),options(code,y,x,2),code)}
 assert.equal(options('GB-BRC',51.4,-.77,era)[0],'englandStock')
})
test('Distant English meshes share party wall combinations without changing placement metrics',()=>{
 for(const id of families){
  const v=houseStyles[id].variants[0],opts={variant:v,width:6.4,depth:9,reach:9,storeys:v.storeys,sides:[true,false],rear:false,villa:false}
  const a={key:id+'-one',style:{id},k:0,options:opts}
  const b={...a,key:id+'-two',options:{...opts,sides:[false,true],rear:true}}
  assert.equal(modelKey(a,2),modelKey(b,2))
  assert.equal(modelKey(a,1),modelKey(b,1));assert.notEqual(modelKey(a,0),modelKey(b,0))
  assert.deepEqual(modelOptions(a,1).sides,[true,true]);assert.equal(modelOptions(b,1).rear,true)
  assert.strictEqual(modelFor(a,1),modelFor(b,1))
  assert.deepEqual(modelOptions(a,2).sides,[false,false]);assert.equal(modelOptions(b,2).rear,false)
  const lazy=modelFor(a,2)
  assert.strictEqual(lazy,modelFor(b,2))
  assert.equal(typeof Object.getOwnPropertyDescriptor(lazy,'position').get,'function')
  const direct=houseMesh(houseStyles[id],0,modelOptions(a,2),2)
  for(const field of ['position','normal','color','uv','index'])assert.deepEqual(lazy[field],direct[field],id)
  assert.strictEqual(lazy.index,modelFor(b,2).index)
  const dims=m=>[m.w,m.D,m.H,m.R]
  assert.deepEqual(dims(modelFor(a,2)),dims(modelFor(a,0)),id)
  assert.deepEqual(dims(modelFor(b,2)),dims(modelFor(b,1)),id)
  const med=modelFor(a,1),glassNormals=[]
  for(let i=0;i<med.color.length;i+=4)if(med.color[i+3]===code.glass)glassNormals.push([med.normal[i],med.normal[i+1]])
  assert.ok(glassNormals.some(([x])=>Math.abs(x)>100),id+' medium side windows')
  assert.ok(glassNormals.some(([,y])=>y>100),id+' medium rear windows')
  assert.ok(med.position.filter((_,i)=>i%4===1).every(y=>y<=(med.D+1.2)*1000),id+' no rear extension crosses a neighbour at medium distance')
  for(const modified of [{width:7},{depth:8},{storeys:5},{variant:{...v,steps:'none'}},{variant:{...v,bays:4}},{form:'flat'},{villa:true}]){
   const next={...a,options:{...opts,...modified}}
   if(JSON.stringify(next.options)!==JSON.stringify(a.options))assert.notEqual(modelKey(a,2),modelKey(next,2),id)
  }
 }
 const old={key:'england-one',style:{id:'england'},k:0,options:{sides:[true,true],rear:true}}
 assert.equal(modelKey(old,2),'england-one/2')
 assert.strictEqual(modelOptions(old,2),old.options)
})
