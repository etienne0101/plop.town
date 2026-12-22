import test from 'node:test'
import assert from 'node:assert/strict'
import {cliffLines,cliffMesh,palettes,duneField,shorelines,towerMesh} from '../src/landforms.js'
import {generateLand} from '../src/localLand.js'
import {landscape} from '../src/biomes.js'
import {wetness} from '../src/coast.js'
import {N,X,Y,ids} from '../src/land.js'

function sahara(){
 const c=generateLand('DZ',0,0,.5)
 return {c,scape:landscape(c),mask:new Uint8Array(N*N)}
}
test('A sand sea is continuous, repeatable and never covers water',()=>{
 const {c,scape,mask}=sahara(),dune=duneField(scape,mask),again=duneField(scape,mask)
 let highest=0,total=0
 const crests=new Set()
 for(const i of ids){
  const x=X(i),z=Y(i)
  if(Math.max(Math.abs(x),Math.abs(z))>68)continue
  const h=dune(x,z)
  assert(Number.isFinite(h)&&h<9)
  assert.equal(h,again(x,z))
  if(c.field.water[i])assert(h<=0)
  if(h>0){total++;highest=Math.max(highest,h);crests.add(h.toFixed(2))}
 }
 assert(total>500,'large areas belong to the dunes')
 assert(highest>.8,'open ground carries tall dunes')
 assert(crests.size>60,'heights keep varying')
})
test('Terrain without loose sand has no dune field',()=>{
 const {scape,mask}=sahara()
 assert.equal(duneField({...scape,soil:scape.soil.map(()=>'meadow')},mask),null)
})
test('Shorelines join into one ring round an island, with the land on one side',()=>{
 const water=Uint8Array.from({length:N*N},(_,i)=>Math.hypot(X(i),Y(i))>20?1:0),lines=shorelines(wetness(water))
 assert.equal(lines.length,1)
 const line=lines[0]
 assert(Math.hypot(line[0].x-line.at(-1).x,line[0].z-line.at(-1).z)<1e-9)
 for(const p of line)assert(Math.abs(Math.hypot(p.x,p.z)-20.5)<1.2)
})
test('Rock towers are closed, grounded and different from each other',()=>{
 const shapes=new Set()
 for(let seed=0;seed<6;seed++){const id=seed%2?'desert':'australian'
  const {rock,colors}=towerMesh({x:3,z:-2,R:2,seed},id,(x,z)=>.1*x)
  assert.equal(rock.length,colors.length)
  assert(rock.every(Number.isFinite))
  assert(Math.min(...rock.filter((_,k)=>k%3===1))<.4)
  shapes.add(rock.slice(300,330).map(v=>v.toFixed(2)).join())
 }
 assert.equal(shapes.size,6)
})
test('Sea cliffs follow steep shores only and stay finite down to the lowest ones',()=>{
 for(const rise of [0,.25,.5,1,2.2]){
  const water=Uint8Array.from({length:N*N},(_,i)=>X(i)>6?1:0),coast=new Uint8Array(N*N).fill(9)
  for(const i of ids)coast[i]=water[i]?0:Math.min(6,7-X(i))
  const sample=(x)=>x>6?-.05:x<4?rise:rise*(6-x)/2
  const parts=cliffLines({field:{water}},{coast},sample)
  if(rise<.3)assert.equal(parts.length,0)
  if(rise>1)assert(parts.length>3)
  for(const c of parts){
   const {rock,colors,top}=cliffMesh(c,c.points.map(()=>1),sample,palettes.grey,7)
   assert.equal(rock.length,colors.length)
   assert([...rock,...colors,...top].every(Number.isFinite))
  }
 }
})
