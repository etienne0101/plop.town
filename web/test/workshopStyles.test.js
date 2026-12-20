import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {materialColor,newDesign,partStyle,settingsFor,addVariant,variantAt,tierFor,validDesigns,choices} from '../src/designs.js'
import {cityName} from '../src/labels.js'
import {architecture} from '../src/architecture.js'
import {urbanPlan,attendance} from '../src/urban.js'
import {styles,ring} from '../src/styles.js'
import {townFixture} from '../scripts/townFixture.mjs'
import {packGame,unpackGame} from '../src/designArchive.js'

test('numbered legacy names follow the language without changing the save',()=>{
 const old={name:'Camp 3'}
 assert.equal(cityName(old,'fr'),'Cité 3')
 assert.equal(cityName(old,'en'),'Town 3')
 assert.equal(old.name,'Camp 3')
 assert.equal(cityName({name:'Camp du Nord'},'en'),'Camp du Nord')
})

test('the workshop map covers continental Australia, New Zealand and sub-Saharan Africa',()=>{
 const polygons=JSON.parse(readFileSync(new URL('../public/region-coverage.json',import.meta.url))).map(ring)
 function inside(x,y){
  return polygons.some(p=>{
   let hit=false
   for(let i=2;i<p.length;i+=2){
    const a=p[i-2],b=p[i-1],c=p[i],d=p[i+1]
    if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))hit=!hit
   }
   return hit
  })
 }
 for(const [lon,lat] of [[134,-25],[175,-39],[20,0],[26,-28],[8,9]])assert.ok(inside(lon,lat),[lon,lat].join(','))
 assert.ok(!inside(-24,2))
})

test('five reproducible variants stay independent and round-trip with named districts',()=>{
 const d=newDesign('Coastal',styles.paris)
 assert.equal(d.parts.default.roofType,'mansard')
 assert.ok(d.parts.default.dormers)
 d.districts=[{name:'Docks'},{name:'Market'},{name:'Park'}]
 for(let i=1;i<=4;i++){
  assert.equal(addVariant(d,0),i)
  const v=variantAt(d,i)
  assert.notEqual(v.parts.default.roof,d.parts.default.roof)
  assert.notEqual(v.parts.default.wall,d.parts.default.wall)
 }
 addVariant(d,2)
 assert.equal(d.variants.length,4)
 const colors=new Set()
 for(let i=1;i<=100;i++){
  const p=partStyle(d,'home',i,45)
  assert.deepEqual(p,partStyle(d,'home',i,45))
  colors.add(p.roof)
 }
 assert.equal(colors.size,5)
 d.variants[1].levels={2:{default:{kind:'frame'},bakery:{roofType:'flat',dormers:false}}}
 assert.equal(settingsFor(d.variants[1],'bakery',2).roofType,'flat')
 assert.equal(settingsFor(d.variants[1],'home',2).kind,'frame')
 assert.equal(settingsFor(d.variants[1],'bakery',1).roofType,'mansard')
 assert.ok(validDesigns([d]))
 const text=JSON.stringify({designs:[d]})
 assert.deepEqual(JSON.parse(unpackGame(packGame(text))),JSON.parse(text))
 d.variants.push(structuredClone(d.variants[0]))
 assert.ok(!validDesigns([d]))
 d.variants.pop()
 d.variants[1].levels[2].bakery.rise=100
 assert.ok(!validDesigns([d]))
})

test('legacy styles support automatic district details and targeted overrides',()=>{
 const d=newDesign('Old')
 delete d.parts.default.towerType
 delete d.parts.default.doubleDormers
 delete d.parts.default.dormers
 assert.ok(validDesigns([d]))
 assert.deepEqual([0,34,35,59,60,100].map(tierFor),[0,0,1,1,2,2])
 const low=partStyle(d,'home',0,10),high=partStyle(d,'home',0,70)
 assert.ok(low.width<high.width)
 assert.equal(high.lintel,'pediment')
 assert.notEqual(partStyle(d,'cafe').roof,partStyle(d,'bank').roof)
 d.levels={2:{home:{width:.21}}}
 d.parts.cafe={roof:123}
 d.parts.default.frames=456
 assert.equal(partStyle(d,'home',2,63).width,.21)
 assert.equal(partStyle(d,'cafe').roof,materialColor('roof',123))
 assert.equal(partStyle(d,'cafe').frames,materialColor('frames',456))
})

test('district renown changes with neighbours but ignores daily traffic',()=>{
 const {grid,c,lot}=townFixture(6,8)
 const i=lot(0,0).i
 c.cells={[i]:{id:'home',h:1}}
 const start=urbanPlan(c,grid).areas.get(i).renown
 for(const j of grid.lots[i].neighbors)c.cells[j]={id:'college',h:2}
 const plan=urbanPlan(c,grid),p=plan.areas.get(i)
 const after=p.renown
 assert.ok(after>start)
 attendance(plan,new Map([[i,{foot:300,carts:20}]]))
 assert.equal(p.renown,after)
})

test('each custom roof fits single, courtyard and elbow plans with bounded geometry',()=>{
 const {grid,c,lot}=townFixture(6,8)
 c.draftDesign=newDesign('Test')
 const p=c.draftDesign.parts.default
 for(const type of choices.roofType)for(const id of ['home','college','bakery'])for(const shape of ['1','11/1','111/1.1/111']){
  c.cells={}
  shape.split('/').forEach((row,z)=>[...row].forEach((v,x)=>{
   if(v==='1')c.cells[lot(x,z).i]={id,h:3}
  }))
  p.roofType=type
  function sample(dormers){
   p.dormers=dormers
   const parts=[]
   const put=(...a)=>parts.push(a)
   const geo=architecture(c,new Float32Array(grid.lots.length),put,put,grid)
   assert.ok(parts.length>0&&parts.every(a=>a.every(x=>x==null||Number.isFinite(x))))
   if(geo)assert.ok(geo.attributes.position.array.every(Number.isFinite))
   geo?.dispose()
   return parts.length
  }
  p.doubleDormers=false
  const plain=sample(false),decorated=sample(true)
  p.doubleDormers=true
  assert.equal(sample(true)-plain,2*(decorated-plain))
  if(shape==='1'&&id==='home'&&type!=='flat')assert.ok(decorated>plain,type)
  if(type==='flat')assert.equal(decorated,plain)
 }
})
