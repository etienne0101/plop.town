import test from 'node:test'
import assert from 'node:assert/strict'
import {draft,commitFree} from '../src/drawing.js'
import {townMesh} from '../src/mesh.js'
import {shape,ids} from '../src/land.js'
import {initial} from '../src/game.js'
import {edits} from '../src/history.js'
import {buildings} from '../src/roof.js'
import {validFree} from '../src/footprints.js'
import {distance} from '../src/stroke.js'
import {guards} from '../src/defence.js'

const pt=(x,z)=>({x,z})
const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
const game=initial()
for(const item of Object.values(game.catalog)){item.open=true;item.requires=null}
const c={name:'Keep',style:'loire',center:[2,47],site:shape(field,game.rules),field,stock:Array(5).fill(1e5),pop:900,gridVersion:3,cells:{}}
game.camps=[c]
const grid=townMesh(c)
// The palette sends isolated:true for these buildings unless told otherwise.
const plan=(id,points,args={})=>draft(game,c,grid,points,{id,isolated:true,...args})
const place=d=>{
 assert.equal(d.error,'')
 assert.ok(commitFree(c,d))
 grid.syncFree(c,d.remove.size?null:d.lots)
 assert.ok(validFree(c,grid.base))
}
const reset=()=>{c.cells={};delete c.free;grid.syncFree(c)}
const line=(a,b,n=20)=>Array.from({length:n+1},(_,k)=>pt(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n))
const groups=()=>buildings(c.cells,grid)
const square=q=>{
 for(let k=0;k<4;k++)assert.ok(Math.abs(distance(q[k],q[(k+1)%4])-1)<.02,'side '+distance(q[k],q[(k+1)%4]))
}
const compounds=['castle','manor','fortress','college']

test('A tap beside a castle, on any side and up to two bays away, extends that castle',()=>{
 for(const id of compounds)for(const [x,z] of [[2,0],[2.4,1],[3.2,1],[-2,1],[-3.3,0],[0,2],[1,2.6],[-1,3.3],[1,-1],[-1,-1.6],[0,.2]]){
  reset();place(plan(id,[pt(0,0)]))
  const before=Object.keys(c.cells).length,d=plan(id,[pt(x,z)])
  assert.equal(d.error,'',id+' '+x+','+z)
  assert.equal(d.reason,'Extends the building',id+' '+x+','+z)
  d.good.forEach(square)
  place(d)
  assert.ok(Object.keys(c.cells).length-before<=3)
  assert.equal(groups().length,1,id+' '+x+','+z)
 }
})
test('Drawn wings join the castle, stay square and close a court',()=>{
 for(const id of compounds){
  reset();place(plan(id,line(pt(0,0),pt(4.1,.1))))
  assert.equal(groups().length,1,id+' first range')
  for(const [a,b] of [[pt(4.2,.6),pt(4.3,3.8)],[pt(-.1,.7),pt(.2,3.9)],[pt(.5,4.1),pt(3.7,4)]]){
   const d=plan(id,line(a,b));place(d)
   assert.equal(groups().length,1,id)
  }
  const quads=Object.values(c.free.lots)
  assert.ok(quads.length>=10)
 }
})
test('A castle away from the first remains its own building and undo gives back every part',()=>{
 reset();place(plan('castle',[pt(0,0)]))
 const first=structuredClone(c.cells),stock=c.stock.slice(),history=edits(c)
 const d=plan('castle',[pt(2.2,0)])
 history.begin(Object.keys(d.patch).map(Number),d);place(d);history.end()
 assert.ok(history.move());grid.syncFree(c)
 assert.deepEqual(c.cells,first);assert.deepEqual(c.stock,stock)
 place(plan('castle',[pt(9,0)]))
 assert.equal(groups().length,2)
})
test('A new wing takes the usual height, not the height of the keep, and counts its guards',()=>{
 reset();place(plan('fortress',[pt(0,0)]))
 for(const cell of Object.values(c.cells)){cell.h=2;cell.parts=[0,0]}
 const keep=Object.values(c.cells)[0];keep.h=4;keep.parts=[1,1,1,1]
 const d=plan('fortress',[pt(2.1,0)],{fortPart:1})
 for(const cell of Object.values(d.patch)){
  assert.equal(cell.h,2);assert.deepEqual(cell.parts,[1,1]);assert.equal(guards(cell),2)
 }
 assert.deepEqual(d.quote.cost,game.catalog.fortress.cost.map(v=>v*2*d.good.length))
})
test('Older castles drawn as separate parts can be joined, and a fortress leans on a castle',()=>{
 reset();place(plan('castle',[pt(0,0)]))
 for(const cell of Object.values(c.cells))cell.detached=true
 place(plan('castle',[pt(2.2,0)]));assert.equal(groups().length,1)
 const d=plan('fortress',[pt(-2.2,0)]);assert.equal(d.reason,'Extends the building');place(d)
 assert.ok(grid.lots.some(l=>l.free&&c.cells[l.i]?.id==='castle'&&l.neighbors.some(j=>c.cells[j]?.id==='fortress')))
})
test('A knoll does not cut one castle into two buildings',()=>{
 reset()
 for(const i of ids)field.h[i]=0
 place(plan('castle',[pt(0,0)]))
 for(const [n,i] of Object.keys(c.cells).entries())field.h[grid.lots[i].r]=n*1.2
 grid.syncFree(c)
 assert.equal(groups().length,1)
 for(const i of ids)field.h[i]=0
})
