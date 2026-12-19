import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shape,ids} from '../src/land.js'
import {townMesh} from '../src/mesh.js'
import {initial,defaults} from '../src/game.js'

const field={water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length),h:new Float32Array(ids.length)}
const site=shape(field,defaults)
const camp=()=>({center:[2,47],field,site,cells:{},pop:4,stock:[100,100,100,0,0],gridVersion:3})
const grid=townMesh(camp()),hub=grid.lots[grid.hubs[0]]
const lot=(x,z=0)=>grid.lotAt(hub.col+x,hub.row+z)
import {alongStreet,buildingDraft,guidedLot} from '../src/freebuild.js'

const path=(...lots)=>new Map(lots.map(l=>[l.i,l]))
test('le tracé courbe reste un aperçu et ses sommets sont reproductibles',()=>{
 const c=camp(),g=initial(),stroke=path(lot(-1),hub,lot(0,1),lot(1,1))
 const before=hub.corners.map(p=>[p.x,p.z])
 const draft=buildingDraft(g,c,grid,'home',stroke,true)
 assert.deepEqual(draft.offsets,{})
 assert.deepEqual(hub.corners.map(p=>[p.x,p.z]),before)
 assert.deepEqual(c.cells,{})
 assert.equal(c.stock[0],100)
 assert.equal(draft.next.stock[0],76)
 const saved=townMesh({...c,corners:draft.offsets})
 for(const i of stroke.keys())assert.deepEqual(saved.at(i,.5,.5),draft.grid.at(i,.5,.5))
})
test('un trait centré reste droit et une surélévation ne touche pas au sol',()=>{
 const c=camp(),g=initial()
 const first=buildingDraft(g,c,grid,'home',path(lot(-1),hub,lot(1)),true)
 assert.deepEqual(first.offsets,{})
 const second=buildingDraft(g,first.next,grid,'home',path(hub),true)
 assert.equal(second.next.cells[hub.i].h,2)
 assert.equal(first.next.cells[hub.i].h,1)
 assert.deepEqual(second.offsets,{})
})
test('la rue attire le trait près du bord sans déplacer sa façade',()=>{
 const c=camp(),street=lot(1),outer=lot(-1)
 c.cells[street.i]={id:'roman',h:1}
 const hit={i:outer.i,x:.51*outer.x+.49*hub.x,z:.51*outer.z+.49*hub.z}
 assert.equal(guidedLot(grid,c.cells,hit).i,hub.i)
 assert.equal(guidedLot(grid,c.cells,outer).i,outer.i)
 const draft=buildingDraft(initial(),c,grid,'home',path({...hub,x:hub.x+.32}),true)
 for(const p of street.corners)assert.equal(draft.offsets[p.id],undefined)
})
test('un tracé trop coûteux ne prélève rien',()=>{
 const c=camp()
 c.stock[0]=6
 assert.ok(buildingDraft(initial(),c,grid,'home',path(hub,lot(1)),true).error)
 assert.equal(c.stock[0],6)
 assert.deepEqual(c.cells,{})
})

test('le geste sur la chaussée reste du côté de la façade',()=>{
 const cells={}
 for(let x=-2;x<=2;x++)cells[lot(x).i]={id:'roman'}
 let previous=lot(-2,1).i
 for(let x=-1;x<=2;x++){
  const hit=guidedLot(grid,cells,lot(x),previous)
  assert.equal(hit.i,lot(x,1).i)
  previous=hit.i
 }
})
test('une façade peut contourner un virage extérieur',()=>{
 const cells={[hub.i]:{id:'roman'},[lot(1).i]:{id:'roman'},[lot(0,1).i]:{id:'roman'}}
 const path=alongStreet(grid,cells,lot(-1).i,lot(0,-1).i,j=>!cells[j])
 assert.deepEqual(path,[lot(-1,-1).i,lot(0,-1).i])
})

import {porchDraft} from '../src/freebuild.js'
import {clearance,usableFloors} from '../src/commerce.js'
import {cornerCourts} from '../src/courtyard.js'

test('porche sans alignement, extension horizontale puis reconstruction par le bas',()=>{
 const g=initial(),c=camp()
 c.cells[hub.i]={id:'home',h:4}
 let next=c
 for(let n=1;n<=3;n++){
  next=porchDraft(g,next,grid,'home',path(hub)).next
  assert.equal(clearance(next.cells[hub.i]),n)
  assert.equal(usableFloors(next.cells[hub.i]),4-n)
 }
 assert.ok(porchDraft(g,next,grid,'home',path(hub)).error)
 next=porchDraft(g,next,grid,'home',path(hub,lot(1),lot(2))).next
 const end=lot(2)
 assert.equal(next.cells[end.i].h,4)
 assert.equal(clearance(next.cells[end.i]),3)
 assert.equal(next.stock[0],88)
 for(let n=2;n>=0;n--){
  next=porchDraft(g,next,grid,'home',path(end),true).next
  assert.equal(clearance(next.cells[end.i]),n)
  assert.equal(next.cells[end.i].h,4)
 }
 assert.equal(next.cells[end.i].porch,undefined)
 assert.equal(c.stock[0],100)
})
test('une terrasse seulement dans une poche fermée de une à quatre cases',()=>{
 for(const [w,h] of [[1,1],[2,1],[2,2],[3,2]]){
  const cells={}
  for(let x=0;x<w;x++){
   cells[lot(x,-1).i]={id:'roman'}
   cells[lot(x,h).i]={id:'home',h:1}
  }
  for(let z=0;z<h;z++){
   cells[lot(-1,z).i]={id:'roman'}
   cells[lot(w,z).i]={id:'home',h:1}
  }
  assert.deepEqual(cornerCourts(grid,cells).map(c=>c.lots.length),w*h<=4?[w*h]:[])
  delete cells[lot(w,0).i]
  assert.deepEqual(cornerCourts(grid,cells),[])
 }
})

import {terraceGroups,outlineLot,furnishTerrace} from '../src/roadside.js'
import {traceStreet} from '../src/lines.js'
import {architecture} from '../src/architecture.js'

test('quatre modules de bois contigus partagent une seule table',()=>{
 const cells={}
 for(const i of [hub.i,lot(1).i,lot(0,1).i,lot(1,1).i])cells[i]={id:'woodDeck',finish:1}
 const groups=terraceGroups(grid,cells)
 assert.equal(groups.length,1)
 let tables=0
 furnishTerrace(groups[0],(k,x,h)=>{if(h===.13)tables++})
 assert.equal(tables,1)
 cells[hub.i].finish=2
 assert.equal(terraceGroups(grid,cells).length,2)
})

test('un commerce épouse la même diagonale que sa terrasse',()=>{
 const c=camp()
 c.style='loire'
 c.cells=traceStreet(grid,{},lot(-1),lot(0,1),'cycleway').patch
 c.cells[hub.i]={id:'grocer',h:1}
 const ring=outlineLot(hub,c.cells)
 assert.equal(ring.length,5)
 const geo=architecture(c,grid.lots.map(()=>0),()=>{},()=>{},grid)
 assert.equal(geo.attributes.position.count,ring.length*3)
 geo.dispose()
})

test('une petite bosse intérieure est accessible à vélo, sans ouvrir l’eau ni une falaise',()=>{
 const c=camp(),r=hub.r
 c.site={...site,mask:site.mask.slice()}
 c.site.mask[r]=0
 c.field={...field,h:field.h.slice(),water:field.water.slice()}
 c.field.h[r]=2.6
 const g=townMesh(c)
 assert.ok(g.lots[hub.i].gentle)
 assert.equal(traceStreet(g,{},g.lots[hub.i],g.lots[lot(1).i],'cycleway').count,2)
 c.field.h[r]=8
 assert.ok(!townMesh(c).lots[hub.i].gentle)
 c.field.h[r]=0;c.field.water[r]=1
 assert.ok(!townMesh(c).lots[hub.i].gentle)
})

test('un porche de soubassement conserve les niveaux et se referme sans frais',()=>{
 const c=camp(),g=initial(),i=hub.i
 c.cells[i]={id:'college',h:1}
 const draft=porchDraft(g,c,grid,'college',path(hub),false,new Map([[i,1.2]]),{[i]:0})
 assert.equal(draft.levels.get(i),-1)
 assert.equal(usableFloors(draft.next.cells[i]),1)
 assert.equal(draft.next.cells[i].gap,0)
 const filled=porchDraft(g,draft.next,grid,'college',path(hub),true)
 assert.deepEqual(filled.next.cells,c.cells)
 assert.deepEqual(filled.next.stock,c.stock)
})

test('le tracé perce plusieurs bâtiments existants sur un axe continu, même de plain-pied',()=>{
 const c=camp(),g=initial()
 for(const x of [-1,0,1])c.cells[lot(x).i]={id:'home',h:1}
 const draft=porchDraft(g,c,grid,'home',path(lot(-1),hub,lot(1)))
 for(const x of [-1,0,1]){
  const i=lot(x).i
  assert.equal(draft.next.cells[i].porch,0)
  assert.equal(usableFloors(draft.next.cells[i]),1)
  assert.deepEqual(c.cells[i],{id:'home',h:1})
 }
 c.cells[lot(0,1).i]={id:'home',h:1}
 assert.ok(porchDraft(g,c,grid,'home',path(lot(-1),hub,lot(0,1))).error)
})

test('une rue diagonale ne supprime pas la coupole et le portique des autres travées',()=>{
 const c=camp(),parts=[]
 c.style='loire'
 c.cells=traceStreet(grid,{},lot(-1),lot(0,1),'cycleway').patch
 for(let x=0;x<6;x++)c.cells[lot(x).i]={id:'college',h:2}
 assert.equal(outlineLot(hub,c.cells).length,5)
 const geo=architecture(c,grid.lots.map(()=>0),(...p)=>parts.push(p),()=>{},grid)
 assert.equal(parts.filter(([s,,,,w])=>s===2&&w>1).length,1)
 assert.equal(parts.filter(([s,,,,w])=>s===6&&w===.073).length,4)
 geo.dispose()
})

test('Basements reclaim interior ledges for buildings and monuments, keeping roads and water protected',async()=>{
 const {zonePlan}=await import('../src/zones.js')
 const {suitability}=await import('../src/land.js')
 const c=camp(),r=hub.r,g=initial()
 c.site={...site,mask:site.mask.slice()}
 c.site.mask[r]=0
 c.field={...field,h:field.h.slice(),water:field.water.slice()}
 c.field.h[r-1]=-4.5;c.field.h[r+1]=4.5
 const grid=townMesh(c),l=grid.lots.find(plot=>plot.r===r)
 assert.ok(l.basement&&!l.open&&!l.gentle)
 assert.equal(suitability(c.center,c.field,g.rules,[],c.site).colors[r],4)
 for(const id of ['home','college','cafe','saw','gold','quarry','manor','fortress']){
  g.catalog[id].open=true
  c.stock.fill(200)
  assert.equal(buildingDraft(g,c,grid,id,path(l)).error,undefined,id)
 }
 assert.equal(zonePlan(grid,{},l,l,'monument','museum',[0]).error,'')
 assert.ok(zonePlan(grid,{},l,l,'garden','wild',[0]).error)
 assert.ok(buildingDraft(g,c,grid,'roman',path(l)).error)
 c.field.water[r]=1
 assert.ok(!townMesh(c).lots[l.i].basement)
 c.field.water[r]=0;c.field.h[r]=12
 assert.ok(!townMesh(c).lots[l.i].basement)
})
