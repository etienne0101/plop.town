import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {locate,locateLegacy,regionForCamp,warmRegions,region,ring,styles,options,optionsOf,era,recommended,recommendedFor,regionalCountry} from '../src/styles.js'
import {chosenStyles,defaultChoices,initialConstructionStyle,setChoices,exposedStyles} from '../src/architectureChoices.js'
import {lookFor,styleOf} from '../src/localStyles.js'
import {parseLocalSave,readSave} from '../src/saves.js'
import {townFixture} from '../scripts/townFixture.mjs'
import {places} from '../../3d-models-registries/scripts/geo.mjs'
import {load,folder,json} from '../../3d-models-registries/scripts/lib/registry.mjs'
import {regionalSets} from '../src/registry.js'
const data={...JSON.parse(readFileSync(new URL('../public/architecture-regions.json',import.meta.url))),...JSON.parse(readFileSync(new URL('../public/architecture-countries.json',import.meta.url)))}
const near=(x,y)=>locate([x,y],data.fine,0)||locate([x,y],data.countries,0)||locate([x,y],data.fine)||locate([x,y],data.countries)
const checks=[
 ['Bangladesh',90.4,23.8,'BD','local',['provence']],
 ['Georgia',44.8,41.7,'GE','local',['provence']],
 ['Indonesia',106.8,-6.2,'ID','local',['provence','jp']],
 ['Peru',-71.9,-13.5,'PE','andes',['provence']],
 ['Jamaica',-77.3,18.1,'JM','creole',['cottage','adobe']],
 ['Swiss Alps',7.4,46.9,'CH','alpine',['breton']],
 ['Edinburgh',-3.2,55.95,'GB-EDH','edinburgh',['breton']],
 ['Belfast',-5.94,54.6,'GB-BFS','thatch',['breton']],
 ['London',-.05,51.54,'GB-HCK','englandStock',['local','provence']],
 ['Montréal',-73.6,45.5,'CA-QC','montreal',[]],
 ['Québec',-71.2,46.81,'CA-QC','quebec',[]],
 ['Vancouver',-123.1,49.3,'CA-BC','westcoast',['maritime']],
 ['San Francisco',-122.44,37.76,'US-CA','painted',['maritime']],
 ['Amsterdam',4.9,52.37,'NL','amsterdam',[]],
 ['Aomori',140.74,40.82,'JP','jp',[]],
 ['Hakodate',140.73,41.77,'JP','hokkaido',[]],
 ['Okinawa',127.68,26.21,'JP','okinawa',[]],
 ['Sydney',151.2,-33.9,'AU','local',['provence']],
 ['New Zealand',174.76,-36.85,'NZ','local',['provence']],
 ['Sanaa',44.21,15.35,'YE','yemen',[]],
 ['Djenne',-4.55,13.91,'ML','savanna',['provence']],
 ['Singapore',103.82,1.35,'SG','shophouse',[]],
 ['Lille near Belgium',3.16,50.68,'FR-59','flamand',[]],
 ['Belgian side near Lille',3.22,50.72,'BE','brique',[]],
 ['Martinique',-61.02,14.64,'FR-MQ','creole',['loire','provence']],
 ['French Guiana',-52.33,4.92,'FR-GF','local',['loire','provence']],
 ['Reunion',55.5,-21.1,'FR-RE','local',['loire','provence']]
]
test('Representative points use the finer region, supported local families and neutral fallbacks',()=>{
 for(const [name,x,y,code,id,excluded] of checks){
  const actual=near(x,y)
  assert.equal(actual,code,name)
  const list=recommended(actual,y,x)
  assert.equal(list[0],id,name)
  for(const wrong of excluded)assert.ok(!list.includes(wrong),name+' '+wrong)
 }
 assert.equal(near(-140,-30),'')
 assert.deepEqual(recommended('',-30,-140),['local'])
})
test('Overlaps are deterministic and boundary and island lookup do not depend on feature order',()=>{
 const inside=[['AA',0,0,10,10,[0,0,10,0,10,10,0,10,0,0]],['BB',1,1,2,2,[1,1,2,1,2,2,1,2,1,1]]]
 assert.equal(locate([1.5,1.5],inside,0),'BB')
 assert.equal(locate([1.5,1.5],[...inside].reverse(),0),'BB')
 for(const [name,x,y] of checks){
  assert.equal(locate([x,y],data.fine,0),locate([x,y],[...data.fine].reverse(),0),name)
  assert.equal(locate([x,y],data.countries,0),locate([x,y],[...data.countries].reverse(),0),name)
 }
})
test('Every country and subdivision contour has a valid ranked catalogue of up to five recognized choices',()=>{
 for(const row of [...data.fine,...data.countries]){
  const [code,w,s,e,n,encoded,[x,y]]=row,points=ring(encoded)
  assert.match(code,/^[A-Z]{2}(?:-[A-Z0-9]+)?$/)
  assert.ok(w>=-180&&e<=180&&s>=-90&&n<=90&&e>w&&n>s,code)
  assert.ok(points.length>=8&&points.length%2===0&&points.every(Number.isFinite),code)
  const list=recommended(code,y,x),rule=regionalSets[regionalCountry(code)]
  assert.ok(list.length>=1&&list.length<=5,code)
  assert.equal(new Set(list).size,list.length)
  assert.ok(list.every(id=>styles[id]),code)
  if(rule)assert.ok(list.every(id=>rule[1].includes(id)||id==='local'),code)
  else assert.deepEqual(list,['local'],code)
 }
})
test('All 73 GeoJSON maps show alternatives with explicit rank, valid rings and match generated regional memberships',async()=>{
 const where=await places(),expected=new Set()
 for(const [code,p] of where)for(const [key,rings] of p.coverage)expected.add(code+':'+key)
 const actual=new Set()
 for(const s of load()){
  const map=json(folder(s.id)+s.id+'.geojson')
  assert.equal(map.type,'FeatureCollection');assert.ok(map.features.length,s.id)
  for(const f of map.features){
   const {code,rank,role}=f.properties
   assert.ok(rank>=1&&rank<=5,s.id)
   if(code)actual.add(code+':'+s.id+':'+(rank-1))
   assert.ok(['default','fallback','alternative','city'].includes(role))
   const polygons=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates
   for(const [r] of polygons){assert.ok(r.length>=4);assert.deepEqual(r[0],r.at(-1));assert.ok(r.every(q=>q.length===2&&q.every(Number.isFinite)&&Math.abs(q[0])<=180&&Math.abs(q[1])<=90))}
  }
 }
 assert.deepEqual(actual,expected)
})
test('Settings affect future style only, preserve old inherited and explicit architecture and round trip save',()=>{
 const old={name:'Old',code:'GB-HCK',center:[-.05,51.54],era:3,style:'england',cells:{1:{id:'home',h:1},2:{id:'home',h:2,style:'englandVictorian'}}}
 const untouched=structuredClone(old.cells)
 assert.equal(options(old.code,51.54,-.05,3)[0],'englandStock')
 assert.equal(options(old.code,51.54,-.05,2)[0],'england')
 assert.equal(era,5)
 assert.equal(initialConstructionStyle(old),'england')
 assert.ok(defaultChoices(old).includes('england'))
 assert.equal(setChoices(old,[]),false)
 assert.equal(setChoices(old,['englandGeorgian','montreal','montreal','unknown']),true)
 assert.deepEqual(chosenStyles(old),['englandGeorgian','montreal'])
 assert.equal(initialConstructionStyle(old),'englandGeorgian')
 assert.equal(styleOf(old,old.cells[1]),'england');assert.equal(styleOf(old,old.cells[2]),'englandVictorian')
 assert.equal(lookFor(old,old.cells[1]).standard.id,'england')
 assert.deepEqual(old.cells,untouched)
 const restored=parseLocalSave(JSON.stringify({camps:[old]})).camps[0]
 assert.deepEqual(chosenStyles(restored),['englandGeorgian','montreal'])
 assert.equal(setChoices(restored,defaultChoices(restored)),true)
 assert.equal(restored.architectureChoices,undefined)
 assert.equal(initialConstructionStyle(restored),'england')
 assert.deepEqual(restored.cells,untouched)
 assert.deepEqual(chosenStyles({...old,architectureChoices:['__proto__','not-a-style']}),defaultChoices(old))
})

test('Architecture settings survive a validated file import without changing an old town',()=>{
 const {game,c}=townFixture(3,2)
 c.name='Old town';c.era=2;c.code='FR-45';c.style='loire'
 const before=structuredClone(c.cells)
 assert.equal(setChoices(c,['paris','englandGeorgian']),true)
 const raw=JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v)
 const restored=readSave(raw).camps[0]
 assert.deepEqual(restored.architectureChoices,['paris','englandGeorgian'])
 assert.equal(restored.era,2)
 assert.equal(restored.style,'loire')
 assert.deepEqual(restored.cells,before)
})

test('Published built-in and personal designs survive default recommendations, unless the player explicitly removes a built-in',()=>{
 const old={code:'GB-HCK',center:[-.05,51.54],era:2,style:'england',cells:{1:{id:'home',h:1}}}
 const candidates=[...defaultChoices(old),'montreal','alpine','custom-published','custom-personal'].map(id=>({id}))
 const list=()=>exposedStyles(old,candidates,['montreal','custom-published']).map(d=>d.id)
 assert.ok(defaultChoices(old).length>=5)
 assert.ok(list().includes('england'),'saved active base remains')
 assert.ok(list().includes('montreal'),'published regional offer remains')
 assert.ok(!list().includes('alpine'),'unrelated built-in is not shown by default')
 assert.ok(list().includes('custom-published')&&list().includes('custom-personal'))
 assert.equal(setChoices(old,['englandStock']),true)
 assert.deepEqual(list(),['englandStock','custom-published','custom-personal'])
 assert.equal(styleOf(old,old.cells[1]),'england','existing home still follows saved base')
 assert.equal(initialConstructionStyle(old),'englandStock')
 assert.equal(setChoices(old,defaultChoices(old)),true)
 assert.ok(list().includes('montreal'),'reset restores published offer')
})

test('An old validated import with neither code nor style uses the original contour resolver on reopen',async()=>{
 const {game,c}=townFixture(3,2)
 c.name='Old imported town';c.center=[58.4,23.6];c.era=2
 delete c.code;delete c.style
 const restored=readSave(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v)).camps[0]
 assert.equal(restored.code,undefined)
 assert.equal(restored.style,undefined)
 const base=optionsOf(restored)[0],before=structuredClone(restored.cells)
 const original=JSON.parse(readFileSync(new URL('../public/regions.json',import.meta.url)))
 const legacy=center=>locateLegacy(center,original),current=([x,y])=>near(x,y)
 assert.equal(legacy(restored.center),'')
 assert.equal(current(restored.center),'OM')
 assert.notEqual(options('OM',23.6,58.4,2)[0],base,'new information would change implicit legacy style')
 restored.code=await regionForCamp(restored,current,legacy)
 assert.equal(restored.code,'')
 assert.equal(optionsOf(restored)[0],base)
 assert.deepEqual(restored.cells,before)
 assert.equal(await regionForCamp({...restored,code:undefined,era:4},current,legacy),'OM')
 assert.equal(await regionForCamp({...restored,code:'FR-29'},current,legacy),'FR-29')
 const overlap=[['AA',0,0,10,10,[0,0,10,0,10,10,0,10,0,0]],['BB',1,1,2,2,[1,1,2,1,2,2,1,2,1,1]]]
 assert.equal(locateLegacy([1.5,1.5],overlap),'AA')
 assert.equal(locateLegacy([1.5,1.5],[...overlap].reverse()),'BB')
 assert.equal(locate([1.5,1.5],overlap,0),'BB')
})

test('Saint Vincent legacy imports without location or style preserve the neutral base',async()=>{
 const {game,c}=townFixture(3,2)
 c.name='Old island town';c.center=[-61.332998,12.7105];c.era=1
 delete c.code;delete c.style
 const old=readSave(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v)).camps[0]
 const original=JSON.parse(readFileSync(new URL('../public/regions.json',import.meta.url)))
 const legacy=center=>locateLegacy(center,original),current=([x,y])=>near(x,y)
 assert.equal(legacy(old.center),'')
 assert.equal(current(old.center),'VC')
 assert.equal(optionsOf(old)[0],'local')
 assert.equal(options('VC',old.center[1],old.center[0],1)[0],'creole')
 const before=structuredClone(old.cells)
 old.code=await regionForCamp(old,current,legacy)
 assert.equal(optionsOf(old)[0],'local')
 assert.deepEqual(old.cells,before)
})
test('Idle warmup fetches fine contours only; country fallback loads on a real missing location',async()=>{
 const requests=[],load=async path=>{
  requests.push(path)
  return {ok:true,json:async()=>path==='architecture-regions.json'?{fine:data.fine}:{countries:data.countries}}
 }
 await warmRegions(load)
 assert.deepEqual(requests,['architecture-regions.json'])
 assert.equal(await region([2.35,48.86],load),'FR-75')
 assert.deepEqual(requests,['architecture-regions.json'])
 assert.equal(await region([58.4,23.6],load),'OM')
 assert.deepEqual(requests,['architecture-regions.json','architecture-countries.json'])
})

test('New Galician towns start neutral while Brittany, Asturias and Québec keep their defaults',()=>{
 for(const [x,y,code] of [[-8.644,42.431,'ES-PO'],[-8.41,43.36,'ES-C'],[-7.56,43.01,'ES-LU'],[-7.86,42.34,'ES-OR']]){
  assert.equal(near(x,y),code)
  const site={code,center:[x,y]}
  assert.deepEqual(recommendedFor(site),['local','breton'])
  assert.deepEqual(optionsOf(site),recommendedFor(site))
  const town={...site,cells:{},era,style:optionsOf(site)[0]}
  assert.equal(initialConstructionStyle(town),'local')
  assert.equal(lookFor(town,{id:'home'}).standard.id,'local')
  assert.equal(setChoices(town,['breton']),true)
  assert.equal(initialConstructionStyle(town),'breton')
  assert.equal(styleOf(town,{id:'home'}),'local')
 }
 for(const [x,y,code,first] of [[-4.33,48.092,'FR-29','breton'],[-5.85,43.36,'ES-O','breton'],[-71.2,46.81,'CA-QC','quebec']]){
  assert.equal(near(x,y),code)
  assert.equal(optionsOf({code,center:[x,y]})[0],first)
 }
})

test('Import preserves inherited and manual styles in existing Galician towns',()=>{
 const {game,c}=townFixture(3,2)
 Object.assign(c,{name:'Pontevedra',center:[-8.644,42.431],code:'ES-PO',architectureChoices:['normand']})
 delete c.style
 const homes=Object.keys(c.cells).filter(i=>c.cells[i].id==='home')
 c.cells[homes[1]].style='local'
 for(const age of [1,2,3,4]){
  c.era=age
  const saved=JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?[...v]:v)
  for(const restored of [readSave(saved),parseLocalSave(saved)]){
   const town=restored.camps[0]
   assert.equal(lookFor(town,town.cells[homes[0]]).standard.id,'breton')
   assert.equal(styleOf(town,town.cells[homes[1]]),'local')
   assert.equal(initialConstructionStyle(town),'normand')
   assert.deepEqual(town.cells,c.cells)
  }
 }
})
