import test from 'node:test'
import assert from 'node:assert/strict'
import {shape,outline,X,N,C,ids} from '../src/land.js'
import {initial,defaults,advance,build,reason,validate,migrate} from '../src/game.js'
function field(water=()=>0,h=()=>15){
 return {water:Uint8Array.from(ids,water),cover:new Uint8Array(N*N),h:Float32Array.from(ids,h)}
}
test('starter supplies cover thirty house blocks, both producers and twelve paths on day one',()=>{
 const g=initial(),f=field(),c={field:f,site:shape(f,defaults),cells:{},pop:6,stock:[...g.stock]}
 g.camps.push(c)
 for(let i=0;i<30;i++)assert.equal(build(g,c,C+i,'home'),'')
 assert.equal(build(g,c,C+N,'saw'),'')
 assert.equal(build(g,c,C+N+1,'quarry'),'')
 for(let i=0;i<12;i++)assert.equal(build(g,c,C-N+i,'path'),'')
 assert.deepEqual(c.stock,[1008,692,300,0,0])
 assert.equal(g.day,1)
})
test('upgrade only an unstarted legacy game, preserving custom supplies and existing camps',()=>{
 const old=()=>({...initial(),stock:[36,30,0,0,0]})
 assert.deepEqual(migrate(old()).stock,initial().stock)
 assert.deepEqual(migrate({...initial(),stock:[192,108,0,0,0]}).stock,initial().stock)
 const prior=initial();prior.camps.push({stock:[192,108,0,0,0]})
 assert.deepEqual(migrate(prior).camps[0].stock,[192,108,0,0,0])
 const custom=old();custom.stock[1]=50
 assert.equal(migrate(custom).stock[1],50)
 const settled=old();settled.camps.push({})
 assert.deepEqual(migrate(settled).camps[0].stock,[36,30,0,0,0])
})
test('plaine octogonale',()=>{
 const s=shape(field(),defaults)
 assert.ok(Math.abs(s.area-1)<.01)
 assert.equal(s.mask[C+40],1);assert.equal(s.mask[C+40*N+40],0)
 const lines=outline(s,[10,45]);assert.equal(lines.length,1)
 assert.deepEqual(lines[0][0],lines[0].at(-1))
})
test('pente forte et pleine mer',()=>{
 assert.throws(()=>shape(field(()=>1),defaults))
 assert.throws(()=>shape(field(()=>0,i=>X(i)*5),defaults))
})
test('une rive, aucun pont',()=>{
 const s=shape(field(i=>Math.abs(X(i))<3),defaults)
 assert.equal(s.bridges.length,0)
 assert.ok(ids.filter(i=>s.mask[i]).every(i=>X(i)*X(s.anchor)>0))
})
test('deux bras, deux ponts',()=>{
 const s=shape(field(i=>Math.abs(Math.abs(X(i))-9)<2),defaults)
 assert.equal(s.bridges.length,2)
 assert.ok(s.bridges.flat().every(i=>s.mask[i]))
})
test('progression et économie',()=>{
 const g=initial(),f=field(),c={field:f,site:shape(f,defaults),cells:{},pop:6}
 g.camps.push(c)
 assert.ok(reason(g,c,'kiln'));assert.equal(build(g,c,C,'home'),'')
 assert.deepEqual(g.stock,[1194,797,300,0,0])
 build(g,c,C+1,'quarry');advance(g);advance(g)
 assert.equal(c.pop,10);assert.equal(reason(g,c,'kiln'),'')
 assert.equal(build(g,c,C+2,'kiln'),'');advance(g);assert.ok(g.stock[2]>0)
 assert.ok(reason(g,c,'college'));g.catalog.college.open=true;assert.equal(reason(g,c,'college'),'')
 assert.ok(build(g,c,C+3,'college'));g.catalog.home.requires='home';assert.ok(validate(g))
})
import {applyRules} from '../src/game.js'
import {overlaps} from '../src/land.js'
test('admin préserve la journée et les camps, rejette les cycles',()=>{
 const game=initial(),draft=initial()
 game.day=19;game.camps.push({name:'Loire'})
 draft.catalog.iron.open=true
 assert.equal(applyRules(game,draft),'')
 assert.equal(game.day,19);assert.equal(game.camps[0].name,'Loire');assert.equal(game.catalog.iron.open,true)
 const invalid=initial();invalid.catalog.saw.requires='iron';invalid.catalog.quarry.requires='saw'
 assert.ok(applyRules(game,invalid));assert.equal(game.catalog.iron.open,true)
})
test('deux territoires ne peuvent pas se recouvrir',()=>{
 const site=shape(field(),defaults),camp={site,center:[1,47]}
 assert.ok(overlaps([1.001,47],site,camp))
 assert.equal(overlaps([1.04,47],site,camp),false)
})

test('The 30 percent slope default upgrades old defaults once and preserves custom limits',()=>{
 const g=initial()
 assert.equal(g.rules.slope,30)
 delete g.slopeUpdated
 g.rules.slope=18
 assert.equal(migrate(g).rules.slope,30)
 g.rules.slope=18
 assert.equal(migrate(g).rules.slope,18)
 delete g.slopeUpdated
 g.rules.slope=26
 assert.equal(migrate(g).rules.slope,26)
})
