import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseName,nameStreets} from '../src/streetNames.js'
import {draft,commitFree} from '../src/drawing.js'
import {townMesh} from '../src/mesh.js'
import {shape,ids} from '../src/land.js'
import {initial} from '../src/game.js'
import {readSave} from '../src/saves.js'

const pt=(x,z)=>({x,z})
const line=(a,b,n=20)=>Array.from({length:n+1},(_,i)=>pt(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))
const real={
 streets:[
  {local:'Rue du Port',other:'Harbour Street',lines:[[pt(-20,.3),pt(20,.4)]]},
  {local:'Rue Haute',other:'Rue Haute',lines:[[pt(-20,6),pt(20,6)]]},
  {local:'Chemin des Dames',other:'Chemin des Dames',lines:[[pt(6,-20),pt(6,20)]]}
 ],
 squares:[{local:'Place du Marché',other:'Market Square',p:pt(0,-8)}]
}

test('A street drawn over a real one takes its name, otherwise the nearest unused name',()=>{
 assert.equal(chooseName(line(pt(-5,0),pt(5,0)),real).local,'Rue du Port')
 // Used twice already: still the same street when it follows it.
 assert.equal(chooseName(line(pt(-5,0),pt(5,0)),real,{taken:new Map([['Rue du Port',2]])}).local,'Rue du Port')
 // A diagonal near nothing in particular takes the nearest name left.
 const taken=new Map([['Rue du Port',1]])
 assert.equal(chooseName(line(pt(-2,2),pt(2,4)),real,{taken}).local,'Rue Haute')
 // A ring is a square.
 const ring=Array.from({length:12},(_,i)=>pt(2*Math.cos(i/12*6.28),-8+2*Math.sin(i/12*6.28)))
 assert.equal(chooseName(ring,real,{ring:true}).local,'Place du Marché')
 // No name rather than a repeat when every real street is used.
 const all=new Map(real.streets.map(s=>[s.local,1]))
 assert.equal(chooseName(line(pt(-30,-30),pt(-26,-31)),real,{taken:all}),undefined)
})

test('Built streets keep their names in the save and continuations share them',()=>{
 const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
 const game=initial()
 const c={name:'Names',style:'loire',center:[2,47],site:shape(field,game.rules),field,stock:[9e5,9e5,9e5,9e5,9e5],pop:6,gridVersion:3,cells:{}}
 game.camps=[c]
 const grid=townMesh(c)
 const build=(id,points)=>{
  const d=draft(game,c,grid,points,{id})
  assert.equal(d.error,'')
  commitFree(c,d);grid.syncFree(c,d.remove.size?null:d.lots)
  return Object.keys(d.patch).map(Number)
 }
 const first=build('roman',line(pt(-6,0),pt(0,0)))
 assert.ok(nameStreets(c,grid,first,real))
 assert.ok(first.every(i=>c.streetNames[c.cells[i].sn][0]==='Rue du Port'))
 assert.deepEqual(c.streetNames[0],['Rue du Port','Harbour Street'])
 const next=build('roman',line(pt(0,0),pt(5,0)))
 nameStreets(c,grid,next,real)
 assert.ok(next.every(i=>c.cells[i].sn===c.cells[first[0]].sn))
 const cross=build('roman',line(pt(3,5),pt(3,.6)))
 nameStreets(c,grid,cross,real)
 assert.notEqual(c.cells[cross[0]].sn,c.cells[first[0]].sn)
 const square=draft(game,c,grid,[pt(-2,.4)],{id:'roman'})
 assert.ok(commitFree(c,square))
 assert.ok(nameStreets(c,grid,[],real,square.square))
 assert.deepEqual(c.streetNames[c.squareNames[square.square.key]],['Place du Marché','Market Square'])
 assert.equal(nameStreets(c,grid,[],real,square.square),false)
 const saved=readSave(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)).camps[0]
 assert.deepEqual(saved.streetNames,c.streetNames)
 assert.deepEqual(saved.squareNames,c.squareNames)
})
