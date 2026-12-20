import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {C,N,X,Y,ids,shape,outline,enlarge,overlaps,territory,project,extendToward} from '../src/land.js'
import {migrate,initial,defaults,pave,send,advance,reason,build} from '../src/game.js'
import {smallRoad,network} from '../src/routes.js'
import {locate,options,styles} from '../src/styles.js'
import {deck,roofCell,buildings} from '../src/roof.js'
import {architecture} from '../src/architecture.js'
function camp(center=[0,0]){
 const field={water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length),h:new Float32Array(ids.length)}
 return {center,site:shape(field,defaults),field,cells:{},pop:20}
}
test('relief interne compris dans la propriété, sans droit de construire',()=>{
 const c=camp()
 c.field.h[C+10]=120
 c.site=shape(c.field,defaults)
 assert.equal(territory(c.site)[C+10],1)
 assert.equal(c.site.mask[C+10],0)
 assert.ok(build(initial(),c,C+10,'home'))
 const rings=outline(c.site)
 assert.equal(rings.length,1)
 assert.ok(rings[0].length<60)
 const mask=new Uint8Array(ids.length);mask[C]=1
 assert.ok(overlaps(project(c.center,10,0),{mask},c))
})
test('extension additive et refus si un voisin occupe la couronne',()=>{
 const c=camp(),other=camp(project(c.center,89,0))
 const bigger=enlarge(c,[c],defaults)
 assert.equal(bigger.anchor,c.site.anchor)
 assert.ok(Math.abs(bigger.area-c.site.area-.2)<1e-6)
 assert.ok(c.site.mask.every((v,i)=>!v||bigger.mask[i]))
 assert.equal(overlaps(c.center,c.site,other),false)
 assert.throws(()=>enlarge(c,[c,other],defaults),/autre territoire/)
})
test('migration des stocks sans création, même après rechargement',()=>{
 const g=initial();g.camps=[camp(),camp(),camp()]
 g.stock=[13,2,6,9,4]
 migrate(migrate(g))
 assert.deepEqual(g.stock.map((_,j)=>g.camps.reduce((n,c)=>n+c.stock[j],0)),g.stock)
})
test('frais de route, livraison unique, courrier et apprentissage différé',()=>{
 const g=initial(),a=camp(),b=camp()
 g.camps=[a,b];migrate(g)
 const road={a:0,b:1,path:[[0,0],[1,1]],km:14}
 a.stock=[100,100,0,0,0]
 // Keep the camps close enough in stock to isolate mail from automatic trade.
 b.stock=[18,15,0,0,0]
 assert.equal(pave(g,road),'');assert.deepEqual(a.stock,[44,16,0,0,0])
 assert.ok(pave(g,road))
 a.cells[C]={id:'paper',h:1};a.cells[C+1]={id:'library',h:1}
 advance(g);assert.equal(a.books,1)
 const old=b.stock[0]
 assert.ok(send(g,0,1,[150,0,0,0,0],1,'library',''))
 assert.equal(send(g,0,1,[6,0,0,0,0],1,'library','Bonjour'),'')
 assert.equal(a.books,0);assert.equal(b.stock[0],old)
 advance(g);assert.equal(b.books,0);assert.match(reason(g,b,'college'),/Bibliothèque/)
 advance(g);assert.equal(b.books,1);assert.equal(b.stock[0],old+10)
 assert.equal(reason(g,b,'college'),'30 hab.');assert.equal(g.mail[0].letter,'Bonjour')
 b.pop=30;assert.equal(reason(g,b,'college'),'')
 advance(g);assert.equal(b.books,1)
})
test('le réseau ne franchit pas de tronçon absent ou de grande route',()=>{
 const a=camp(),b=camp([.02,0])
 const graph=network(a,b)
 for(const k of ['motorway','primary','secondary','tertiary','path'])assert.equal(smallRoad('road',{class:k}),false)
 assert.ok(smallRoad('pathway',{class:'track'}))
 assert.equal(smallRoad('road',{class:'minor',access:'private'}),false)
 const segment=(x,y,kind)=>({layers:{road:{length:1,feature:()=>({extent:4096,type:2,properties:{class:kind},loadGeometry:()=>[[{x,y:0},{x:y,y:0}]]})}}})
 graph.add(segment(0,800,'minor'),4096,4096)
 graph.add(segment(800,1864,'primary'),4096,4096)
 assert.equal(graph.search(),null)
 const complete=network(a,b)
 complete.add(segment(0,800,'minor'),4096,4096)
 complete.add(segment(800,1864,'service'),4096,4096)
 const r=complete.search()
 assert.ok(r.path.length>5&&r.km>1&&r.km<1.5)
})
test('styles géographiques dans les régions cibles',()=>{
 const regions=JSON.parse(readFileSync(new URL('../public/regions.json',import.meta.url)))
 for(const [x,y,expected] of [[1.3165,47.5741,'loire'],[7.75,48.58,'alsace'],[-73.57,45.52,'quebec'],[11.58,48.14,'bavaria'],[10,53.55,'baltic'],[2.17,41.38,'catalan'],[-5.99,37.39,'south'],[10.32,45.12,'po'],[11.25,43.77,'tuscan']]){
  assert.equal(options(locate([x,y],regions),y)[0],expected)
 }
})
test('noue en L, sommet unique du carré, terrasse et patio',()=>{
 const shape=new Set([C,C+1,C+N])
 const top=i=>roofCell(i,j=>shape.has(j),true)
 const heights=()=>[...shape].flatMap(i=>top(i).triangles.flat()).filter(([x,,z])=>x===.5&&z===.5).map(p=>p[1])
 assert.deepEqual([...new Set(heights())],[0])
 assert.equal(top(C+1).ends.length,1)
 shape.add(C+N+1)
 assert.deepEqual([...new Set(heights())],[2])
 const cells=Object.fromEntries(ids.filter(i=>Math.max(Math.abs(X(i)),Math.abs(Y(i)))<=1).map(i=>[i,{id:'home',h:1}]))
 assert.ok(Object.keys(cells).every(i=>deck(cells,Number(i))))
 for(const i in cells)if(+i!==C)cells[i].h++
 assert.ok(deck(cells,C));assert.ok(!deck(cells,C+1))
 assert.equal(buildings(cells).length,1)
 for(const style of Object.keys(styles)){
  const g=architecture({cells,style},new Float32Array(ids.length),()=>{},()=>{})
  assert.ok(g.attributes.position.array.every(Number.isFinite));g.dispose()
 }
})

test('désert saoudien, reliefs variés et reproductibles par site',async()=>{
 const {landscape,plantsFor}=await import('../src/biomes.js')
 const rocks=lon=>{
  const c=camp([lon,24.7136]),scape=landscape(c)
  assert.equal(scape.id,'desert')
  return ids.flatMap(i=>plantsFor(scape,{i,x:X(i),z:Y(i)},i,0,c.field.h)).filter(p=>p.relief)
 }
 const a=rocks(46.68)
 assert.ok(new Set(a.map(p=>p.relief)).size>=3)
 assert.ok(a.some(p=>p.s>1.8))
 assert.deepEqual(a,rocks(46.68))
 assert.notDeepEqual(a.slice(0,10),rocks(46.71).slice(0,10))
})
test('extension orientée vers le point visé, et raccord au camp voisin',()=>{
 const c=camp(),east=project(c.center,60,0)
 const {site}=extendToward(c,[c],defaults,east)
 const added=ids.filter(i=>site.mask[i]&&!c.site.mask[i])
 const mean=added.reduce((s,i)=>s+X(i),0)/added.length
 assert.ok(mean>8,'centre de l’ajout '+mean.toFixed(1))
 // A neighbour whose edge lies 20 cells away: a few extensions reach it.
 const other=camp(project(c.center,108,0))
 assert.equal(overlaps(c.center,c.site,other),false)
 let link=[]
 for(let k=0;k<8&&!link.length;k++){
  const r=extendToward(c,[c,other],defaults,other.center)
  c.site=r.site;link=r.links
 }
 assert.equal(link.length,1)
 assert.equal(link[0].b,1)
})
