import test from 'node:test'
import assert from 'node:assert/strict'
import {prow,recompose,wedge} from '../src/recompose.js'
import {draft,commitFree} from '../src/drawing.js'
import {edits} from '../src/history.js'
import {overlaps,validQuad,distance} from '../src/stroke.js'
import {pocketPlan,pocketKinds} from '../src/pockets.js'
import {flares} from '../src/flares.js'
import {backyards} from '../src/backyards.js'
import {ids,shape} from '../src/land.js'
import {initial} from '../src/game.js'
import {townMesh} from '../src/mesh.js'

function town(){
 const game=initial(),field={water:new Uint8Array(ids.length),h:new Float32Array(ids.length),cover:new Uint8Array(ids.length)}
 const c={name:'Test',code:'FR',gridVersion:3,field,center:[1,48],site:shape(field,game.rules),cells:{},zones:{},stock:Array(5).fill(9000),pop:9,plans:[]}
 game.camps=[c]
 const grid=townMesh(c)
 const line=(...ps)=>ps.flatMap((p,k)=>k?Array.from({length:16},(_,j)=>({x:ps[k-1][0]+(p[0]-ps[k-1][0])*(j+1)/16,z:ps[k-1][1]+(p[1]-ps[k-1][1])*(j+1)/16})):[{x:p[0],z:p[1]}]).map(p=>({...p,i:grid.nearest(p.x,p.z)}))
 const plan=(id,ps,o={})=>draft(game,c,grid,line(...ps),{id,magnet:0,...o})
 const build=(id,ps,o)=>{const d=plan(id,ps,o);assert.equal(d.error,'',id+' '+d.obstacle);commitFree(c,d);grid.syncFree(c);return d}
 return {game,c,grid,plan,build,line}
}
test('A street through a row opens it, keeps its neighbours and can be undone',()=>{
 const {c,grid,plan}=((t)=>{t.build('roman',[[-6,0],[6,0]]);t.build('home',[[-5,-1],[5,-1]]);return t})(town())
 const before=JSON.stringify([c.cells,c.free.lots]),houses=Object.keys(c.cells).filter(k=>c.cells[k].id==='home').length
 const d=plan('roman',[[.3,-5],[.3,0]])
 assert.equal(d.error,'')
 assert(d.rework,'the preview says that buildings move')
 assert(d.remove.size+d.refit.length>0&&d.remove.size<houses/2)
 assert.equal(JSON.stringify([c.cells,c.free.lots]),before,'a preview changes nothing')
 const log=edits(c)
 log.begin([...Object.keys(d.patch).map(Number),...d.remove,...d.refit.map(o=>o.i)],undefined,d.choice)
 commitFree(c,d);log.end();grid.syncFree(c)
 const streets=Object.keys(d.patch).map(i=>grid.lots[i].corners)
 for(const k in c.cells)if(c.cells[k].id==='home')assert(!streets.some(q=>overlaps(q,grid.lots[k].corners)))
 log.move()
 for(const [k,v] of Object.entries(JSON.parse(before)[0]))assert.deepEqual(c.cells[k],v)
 assert.deepEqual(c.free.lots,JSON.parse(before)[1])
})
test('Reshaped plots stay convex and share their party walls',()=>{
 const t=town()
 t.build('roman',[[-6,0],[6,0]]);t.build('home',[[-5,-1],[5,-1]])
 const d=t.plan('path',[[-5.500,-2.1],[5.500,-1.35]])
 if(d.rework)for(const {q} of d.refit){
  assert(validQuad(q,.42,.8))
  assert(!d.good.some(r=>overlaps(r,q)))
 }
 assert.equal(recompose(t.grid.space,[],true),null)
})
test('An acute crossing accepts a building with a slim prow',()=>{
 const node={p:{x:0,z:0},r:0,arms:[{t:0,width:.46},{t:1,width:.46},{t:3.4,width:.46}]}
 const place=wedge([node],{x:2*Math.cos(.5),z:2*Math.sin(.5)})
 assert(Math.abs(place.angle-1)<1e-9)
 const lots=prow(place)
 assert(lots.length>1)
 for(const q of lots)assert(validQuad(q,.3,.708))
 assert(Math.min(distance(lots[0][0],lots[0][3]),distance(lots[0][1],lots[0][2]))<.62)
 for(let k=1;k<lots.length;k++)assert.deepEqual([lots[k][0],lots[k][3]],[lots[k-1][1],lots[k-1][2]])
})
test('Leftover corners become stable pockets that never cover a street or a house',()=>{
 const t=town()
 t.build('roman',[[-6,0],[6,0]]);t.build('roman',[[0,0],[4,-4]])
 t.build('home',[[2.6,-.9],[5.5,-.9]])
 const yards=backyards(t.grid,t.c.cells,{},{})
 const run=()=>{const job=pocketPlan(t.grid,t.c,yards,[],()=>0,new Map());let s;do s=job.next();while(!s.done);return s.value}
 const {pockets}=run()
 assert(pockets.length)
 for(const p of pockets){
  assert(pocketKinds.includes(p.kind))
  assert(!t.grid.space.at(p),'the heart of a pocket is free ground')
 }
 assert.deepEqual(run().pockets.map(p=>p.key),pockets.map(p=>p.key))
 const [first]=pockets
 t.c.yards={[first.key]:'trees'}
 assert.equal(run().pockets.find(p=>p.key===first.key).kind,'trees')
})
test('Flares round every gap between the arms of a crossing',()=>{
 const arms=[0,1.3,2.6,4].map(t=>({t,width:.46,id:'roman'}))
 const {patches}=flares({p:{x:0,z:0},r:.95,arms},()=>.1)
 assert(patches.length)
 for(const f of patches)for(const p of [...f.outer,...f.inner])assert(Number.isFinite(p.x)&&Number.isFinite(p.z))
})
