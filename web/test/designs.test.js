import test from 'node:test'
import assert from 'node:assert/strict'
import {zipSync,unzipSync} from 'fflate'
import {newDesign,polygon,applies,validDesigns,installDesigns,partStyle,maxAreas} from '../src/designs.js'
import {packGame,unpackGame} from '../src/designArchive.js'
import {styles} from '../src/styles.js'
import {architecture} from '../src/architecture.js'
import {readSave} from '../src/saves.js'
import {townFixture} from '../scripts/townFixture.mjs'

const west=polygon([[-5,47],[-2,47],[-2,49],[-5,49]])
const east=polygon([[179,45],[-179,45],[-179,47],[179,47]])

test('styles match separate regions including the date line and boundary points',()=>{
 const d=newDesign('Coastal')
 assert.equal(applies(d,[0,0]),false)
 d.areas.features.push(west,east)
 assert.ok(validDesigns([d]))
 for(const center of [[-3,48],[-2,48],[179.4,46],[-179.4,46]])assert.ok(applies(d,center))
 for(const center of [[0,46],[-10,48],[0,48],[178,46]])assert.ok(!applies(d,center))
 assert.equal(polygon([[2,5],[4,7],[4,5],[2,7]]),null)
 assert.equal(polygon([[1,1],[1,2],[1,3]]),null)
 assert.equal(polygon([[1,1],[2,90],[4,2]]),null)
 d.areas.features=Array(maxAreas).fill(west)
 assert.ok(validDesigns([d]))
 d.areas.features.push(west)
 assert.ok(!validDesigns([d]))
})

test('regional starting palettes and style settings are validated without changing presets',()=>{
 for(const s of Object.values(styles))assert.ok(validDesigns([newDesign('Regional',s)]),s.name)
 const d=newDesign('Test',styles.loire)
 assert.ok(!validDesigns([d,d]))
 for(const [key,value] of Object.entries({width:-1,wall:0x1000000,windows:'other',shutters:1,arbitrary:2})){
  const copy=structuredClone(d)
  copy.parts.default[key]=value
  assert.ok(!validDesigns([copy]))
 }
 assert.equal(d.parts.default.wall,styles.loire.wall)
})

test('a building override reaches the renderer without changing the shared palette',()=>{
 const {c,grid,lot}=townFixture(6,8)
 c.cells={[lot(0,0).i]:{id:'home',h:2},[lot(3,0).i]:{id:'school',h:2}}
 const d=newDesign('Coastal')
 d.parts.default.frames=0x373750
 d.parts.home={...d.parts.default,frames:0x123abc,windows:'wide',shutters:true,lintel:'pediment'}
 c.style=d.id
 assert.equal(partStyle(d,'school').frames,0x373750)
 const panes=[]
 const put=(shape,x,y,z,w,h,depth,color)=>{
  if(shape===15)panes.push({color,w})
 }
 installDesigns([d])
 try{
  const geometry=architecture(c,new Float32Array(grid.lots.length),put,put,grid)
  geometry?.dispose()
  assert.ok(panes.some(p=>p.color===materialColor('frames',0x123abc)&&p.w>.32))
  assert.ok(panes.some(p=>p.color===0x373750&&p.w<.32))
 }finally{installDesigns([])}
})

test('ZIP round trip keeps game, styles and footprints separate and rejects incomplete archives',()=>{
 const {game,c}=townFixture(6,8)
 c.name='Test'
 const d=newDesign('Maison & mer')
 d.areas.features.push(west,east)
 game.designs=[d,newDesign('Global')]
 c.style=d.id
 const text=JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
 const bytes=packGame(text)
 const files=unzipSync(bytes)
 assert.equal(Object.keys(files).length,5)
 const raw=JSON.parse(new TextDecoder().decode(files['game.json']))
 assert.equal(raw.designs,undefined)
 assert.throws(()=>readSave(JSON.stringify(raw)))
 const saved=readSave(unpackGame(bytes))
 assert.deepEqual(saved.designs,game.designs)
 assert.equal(saved.camps[0].style,d.id)
 assert.equal(saved.camps[0].field.h.length,c.field.h.length)
 delete files['styles/'+d.id+'.geojson']
 assert.throws(()=>unpackGame(zipSync(files,{level:0})))
})

import {regionalDesign,regionalChoices,keepStyle} from '../src/regionStyles.js'

test('Only official regional defaults lead at founding, even without a personal library',()=>{
 const a=newDesign('First'),b=newDesign('Newer'),personal=newDesign('Mine')
 a.areas.features.push(west)
 b.areas.features.push(west,east)
 const native=[styles.loire]
 const option={design:a,state:'option'},primary={design:b,state:'default',official:true}
 assert.deepEqual(regionalChoices([],[-3,48],[],native),native)
 assert.deepEqual(regionalChoices([option],[-3,48],[personal],native),[...native,a,personal])
 assert.deepEqual(regionalChoices([option,primary],[-3,48],[],native),[b,...native,a])
 assert.deepEqual(regionalChoices([primary],[0,48],[],native),native)
 assert.deepEqual(regionalChoices([{...primary,official:false}],[-3,48],[],native),[...native,b])
 assert.deepEqual(regionalChoices([{...option,state:'pending'}],[-3,48],[],native),native)
})
test('A selected cloud design has a server ID and survives an offline ZIP round trip',()=>{
 const {game,c}=townFixture(3,2)
 const source=newDesign('Terracotta')
 source.areas.features.push(west)
 const row={design:source,id:crypto.randomUUID()}
 const design=regionalDesign(row)
 assert.equal(design.id,'custom-'+row.id)
 assert.equal(regionalDesign({...row,design:{...source,areas:null}}),undefined)
 assert.ok(keepStyle(game,design.id,[{design}]))
 c.style=design.id;c.name='Saved'
 const text=JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
 const restored=readSave(unpackGame(packGame(text)))
 assert.equal(restored.camps[0].style,restored.designs[0].id)
 assert.equal(restored.designs[0].name,'Terracotta')
 assert.deepEqual(regionalChoices([],c.center,restored.designs,[styles.loire]),[styles.loire])
})

import {materialColor,colors} from '../src/designs.js'
test('material shades retain white and bound pure black and dark hues on every finish',()=>{
 for(const key of colors){
  assert.equal(materialColor(key,0xffffff),0xffffff)
  for(const v of [0,0x000019,0x2a0a07,0x0000ff]){
   const safe=materialColor(key,v)
   assert.notEqual(safe,v)
   assert.equal(materialColor(key,safe),safe)
  }
 }
 assert.ok(materialColor('wall',0)>materialColor('roof',0))
})

import {edits} from '../src/history.js'
test('style deletion keeps unrelated construction undo and redo safe',()=>{
 const c={cells:{},style:'custom-test'},log=edits(c)
 log.begin()
 c.cells[4]={id:'home',h:1}
 log.end()
 log.begin()
 c.style='paris'
 log.end()
 assert.ok(log.move(false))
 c.style='local'
 log.forgetStyle('custom-test','local')
 assert.ok(log.move(false))
 assert.deepEqual(c.cells,{})
 assert.equal(c.style,'local')
 assert.ok(log.move(true))
 assert.equal(c.cells[4].h,1)
 assert.equal(c.style,'local')
 assert.ok(log.move(true))
 assert.equal(c.style,'paris')
})

import {settingsFor} from '../src/designs.js'
test('vivid paints stay muted, and district differences extend beyond windows',()=>{
 for(const key of colors)for(const color of [0xff00ff,0xff0000,0x00ff00,0x0000ff,0xffff00]){
  const safe=materialColor(key,color),channels=[safe>>16,(safe>>8)&255,safe&255]
  const max=key==='wall'?(color===0xff00ff?21:58):88
  assert.ok(Math.max(...channels)-Math.min(...channels)<=max)
  assert.equal(materialColor(key,safe),safe)
 }
 const design=newDesign('District')
 const a=settingsFor(design,'home',0),b=settingsFor(design,'home',2)
 for(const k of ['wall','roof','rise','doorWidth','thickness'])assert.notEqual(a[k],b[k])
 design.levels={2:{home:{rise:.39}}}
 assert.equal(settingsFor(design,'home',2).rise,.39)
})
