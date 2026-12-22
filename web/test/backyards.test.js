import test from 'node:test'
import assert from 'node:assert/strict'
import {styles} from '../src/styles.js'
import {backyards,gardenStyle,forecourtMaterial} from '../src/backyards.js'
import {draft,commitFree} from '../src/drawing.js'
import {townMesh} from '../src/mesh.js'
import {shape,ids} from '../src/land.js'
import {initial} from '../src/game.js'
import {overlaps} from '../src/stroke.js'

const pt=(x,z)=>({x,z})
const line=(a,b,n=20)=>Array.from({length:n+1},(_,i)=>pt(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))
function town(code){
 const field={h:new Float32Array(ids.length),water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length)}
 const game=initial()
 const c={name:'Gardens',style:'loire',code,center:[2,48],site:shape(field,game.rules),field,stock:[9e5,9e5,9e5,9e5,9e5],pop:6,gridVersion:3,cells:{}}
 game.camps=[c]
 const grid=townMesh(c)
 const build=(id,points)=>{const d=draft(game,c,grid,points,{id});assert.equal(d.error,'');commitFree(c,d);grid.syncFree(c,d.remove.size?null:d.lots);return d}
 return {c,grid,build}
}

test('Back to back rows keep a lane between their gardens, and the block can become one court',()=>{
 const {c,grid,build}=town('FR-29')
 build('roman',line(pt(-6,0),pt(6,0)));build('roman',line(pt(-6,4),pt(6,4)))
 build('home',line(pt(-4,1),pt(4,1)));build('home',line(pt(-4,3),pt(4,3)))
 const y=backyards(grid,c.cells,gardenStyle('FR-29',48))
 assert.ok(y.plots.length>=14)
 assert.equal(y.courts.length,1);assert.equal(y.courts[0].kind,'lane')
 const north=y.plots.filter(p=>p.quad[0].z<2),south=y.plots.filter(p=>p.quad[0].z>2)
 for(const a of north)for(const b of south)assert.ok(!overlaps(a.quad,b.quad))
 const shared=backyards(grid,c.cells,gardenStyle('FR-29',48),{[y.courts[0].key]:'shared'})
 assert.ok(shared.plots.every(p=>p.court==='shared'))
})

test('Regional habits: front gardens in English speaking countries, small yards further south',()=>{
 assert.ok(gardenStyle('US-NY',40).front>0)
 assert.equal(gardenStyle('FR-59',50.6).front,0)
 assert.ok(gardenStyle('FR-59',50.6).back>gardenStyle('ES-AN',37).back)
 assert.deepEqual(gardenStyle('XX',0,{garden:{back:.3}}),{front:0,back:.3})
 const {c,grid,build}=town('GB-ENG')
 build('roman',line(pt(-6,0),pt(6,0)))
 const row=build('home',line(pt(-4,1.2),pt(4,1.2)))
 for(const q of row.good)assert.ok(Math.min(q[0].z,q[1].z)>.46+.25)
 assert.ok(backyards(grid,c.cells,gardenStyle('GB-ENG',52)).fronts.length>=6)
})

test('Shop forecourts are optional and yield to a flush street, including on a setback site',()=>{
 for(const id of ['butcher','cafe','bakery','cheese']){
  const {c,grid,build}=town('GB-ENG')
  build('roman',line(pt(-6,0),pt(6,0)))
  const row=build(id,line(pt(-3,1.2),pt(3,1.2)))
  const style=gardenStyle(c.code,52)
  const off=backyards(grid,c.cells,style),on=()=>backyards(grid,c.cells,style,{},true)
  assert.equal(off.plots.length+off.fronts.length+off.paving.length,0)
  assert.equal(on().paving.length,row.good.length)
  for(const p of on().paving)for(const l of grid.lots.slice(grid.base))assert.ok(!overlaps(p.quad,l.corners))
  const street=build('pedestrian',line(pt(5,1.45),pt(-5,1.45)))
  assert.ok(street.good.every(q=>Math.abs(Math.min(...q.map(p=>p.z))-1.34)<.01))
  assert.equal(on().paving.length,0)
 }
})
test('Timber palettes use boards and unknown regions keep the stone fallback',()=>{
 for(const id of ['red','alpine','fjord'])assert.equal(forecourtMaterial(styles[id]),'wood')
 for(const id of ['breton','loire','unknown'])assert.equal(forecourtMaterial(styles[id]),'stone')
})
