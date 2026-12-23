import test from 'node:test'
import assert from 'node:assert/strict'
import {architecture} from '../src/architecture.js'
import {backyards,gardenStyle} from '../src/backyards.js'
import {commitFree,draft} from '../src/drawing.js'
import {initial} from '../src/game.js'
import {edits} from '../src/history.js'
import {ids,shape} from '../src/land.js'
import {baseStyle,buildingsIn,lookFor,plotSize,setStyle,styleOf} from '../src/localStyles.js'
import {townMesh} from '../src/mesh.js'
import {beds,furnishPlot,plotFrame,plotPlan} from '../src/plotLife.js'
import {buildings} from '../src/roof.js'
import {readSave} from '../src/saves.js'
import {outline} from '../src/stylePerimeter.js'
import {distance,overlaps} from '../src/stroke.js'
import {styles} from '../src/styles.js'

const pt=(x,z)=>({x,z})
const line=(a,b,n=20)=>Array.from({length:n+1},(_,i)=>pt(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))
function town(style='montreal'){
 const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
 const game=initial()
 const c={name:'Plateau',style,code:'CA-QC',center:[-73.58,45.52],site:shape(field,game.rules),field,stock:[9e5,9e5,9e5,9e5,9e5],books:0,pop:6,gridVersion:3,cells:{}}
 game.camps=[c]
 const grid=townMesh(c)
 const build=(id,points,tool)=>{const d=draft(game,c,grid,points,{id,...tool});assert.equal(d.error,'');commitFree(c,d);grid.syncFree(c,d.remove.size?null:d.lots);return d}
 return {game,c,grid,build}
}
const block=t=>{
 t.build('avenue',line(pt(-6,0),pt(6,0)));t.build('avenue',line(pt(-6,6),pt(6,6)))
 return [t.build('home',line(pt(-4,1.2),pt(4,1.2))),t.build('home',line(pt(-4,4.8),pt(4,4.8)))]
}
const habit=c=>cell=>{const {design,standard}=lookFor(c,cell);return gardenStyle(c.code,c.center[1],design??standard)}

test('Montréal plexes turn their short side to the street on deep plots',()=>{
 const t=town(),[row]=block(t)
 assert.ok(row.good.length>=9)
 for(const q of row.good){
  const front=distance(q[0],q[1]),side=distance(q[1],q[2])
  assert.ok(front<.95&&side>1.4&&side>front*1.6,front+' by '+side)
 }
 const breton=town('breton'),[other]=block(breton)
 for(const q of other.good)assert.ok(distance(q[1],q[2])<1)
 assert.equal(plotSize(t.c,'bakery'),null)
})
test('A back lane separates two rows of plexes and clears every garden and house',()=>{
 const t=town();block(t)
 const y=backyards(t.grid,t.c.cells,habit(t.c)())
 assert.ok(y.lanes.length>=16&&y.lanes.every(l=>l.alley))
 const lots=t.grid.lots.slice(t.grid.base).filter(l=>t.c.cells[l.i])
 for(const l of y.lanes){
  for(const p of y.plots)assert.ok(!overlaps(l.quad,p.quad),'garden')
  for(const o of lots)assert.ok(!overlaps(l.quad,o.corners),'house')
 }
 const shared=backyards(t.grid,t.c.cells,habit(t.c)(),{[y.courts[0].key]:'shared'})
 assert.equal(shared.lanes.length,0)
})
test('Gardens vary between kitchen plots, terraces and lawns, and most mix two',()=>{
 const kinds={},plans=[]
 for(let i=0;i<600;i++){
  const plan=plotPlan(i,.72)
  assert.deepEqual(plan,plotPlan(i,.72))
  assert.equal(plan[0].from,0);assert.equal(plan.at(-1).to,1)
  for(const z of plan)kinds[z.kind]=(kinds[z.kind]??0)+1
  plans.push(plan.length)
 }
 for(const k of ['potager','terrace','lawn'])assert.ok(kinds[k]>120,k)
 const mixed=plans.filter(n=>n===2).length/600
 assert.ok(mixed>.5&&mixed<.75)
 assert.ok(plotPlan(3,.72,false).every(z=>z.kind!=='lawn'))
 const plot={i:0,quad:[pt(0,0),pt(.75,0),pt(.75,.72),pt(0,.72)],depth:.72}
 for(let i=0;i<80;i++){
  plot.i=i
  const n=furnishPlot(plot,()=>0,(shape,x,y,z,w,h,d)=>{
   assert.ok([x,y,z,w,h,d].every(Number.isFinite))
   assert.ok(x>-.05&&x<.8&&z>-.05&&z<.77&&y>-.05&&y<.4,'garden '+i+' keeps its furniture')
  },()=>{},{lane:true})
  assert.ok(n<110)
  for(const zone of plotPlan(i,.72))if(zone.kind==='potager')for(const b of beds(plotFrame(plot),zone))assert.ok(b.u1>b.u0&&b.v1>b.v0)
 }
})
test('Several styles share a town: own style, base style, undo and saves',()=>{
 const t=town();block(t)
 const row=t.build('home',line(pt(-4,-1.2),pt(4,-1.2)),{style:'plateau'})
 const list=Object.keys(row.patch).map(Number)
 for(const i of list)assert.equal(t.c.cells[i].style,'plateau')
 const plain=Object.keys(t.c.cells).find(i=>t.c.cells[i].id==='home'&&!t.c.cells[i].style)
 assert.equal(styleOf(t.c,t.c.cells[plain]),'montreal')
 // The base style leaves no trace, and an unknown one follows the town.
 assert.equal(setStyle(t.c,t.c.cells[list[0]],'montreal'),true)
 assert.ok(!('style' in t.c.cells[list[0]]))
 assert.equal(styleOf(t.c,{id:'home',style:'custom-gone'}),'montreal')
 // Party walls of two styles stay two buildings.
 for(const g of buildings(t.c.cells,t.grid))assert.equal(new Set(g.map(i=>t.c.cells[i].style)).size,1)
 const log=edits(t.c),before=JSON.stringify(t.c.cells)
 log.begin();for(const i of list)setStyle(t.c,t.c.cells[i],'quebec');log.end()
 assert.ok(list.every(i=>t.c.cells[i].style==='quebec'))
 log.move();assert.equal(JSON.stringify(t.c.cells),before)
 log.move(true);assert.ok(list.every(i=>t.c.cells[i].style==='quebec'))
 const back=readSave(JSON.stringify(t.game,(k,v)=>ArrayBuffer.isView(v)?[...v]:v))
 assert.deepEqual(list.map(i=>back.camps[0].cells[i].style),list.map(()=>'quebec'))
 let parts=0
 const geo=architecture(t.c,new Float32Array(t.grid.lots.length),(...a)=>{parts++;assert.ok(a.slice(1).every(v=>v==null||Number.isFinite(v)))},()=>parts++,t.grid)
 assert.ok(parts>500&&geo)
})
test('An outline selects the buildings inside it and ignores streets and scribbles',()=>{
 const t=town();block(t)
 assert.equal(outline([pt(0,0),pt(.01,0),pt(.02,.01)]),null)
 assert.equal(outline([pt(0,0),pt(3,0)]),null)
 const ring=outline([pt(-5,.5),pt(0,.5),pt(0,2.6),pt(-5,2.6),pt(-5,.55)])
 const list=buildingsIn(t.c,t.grid,[ring])
 assert.ok(list.length>=4&&list.length<=7)
 for(const i of list)assert.ok(t.c.cells[i].id==='home'&&t.grid.lots[i].x<0&&t.grid.lots[i].z<3)
 assert.equal(buildingsIn(t.c,t.grid,[ring,ring]).length,list.length)
 assert.ok(styles[baseStyle({code:'CA-QC',center:[-73.58,45.52]})])
})
