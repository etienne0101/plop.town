import test from 'node:test'
import assert from 'node:assert/strict'
import {C,ids,X,Y,shape} from '../src/land.js'
import {townMesh} from '../src/mesh.js'
import {initial,build} from '../src/game.js'
import {berth,wingAt} from '../src/ports.js'
import {harbour} from '../src/harbour.js'
import {shoreline,shoreRock,granite} from '../src/coast.js'
import {facadePaints} from '../src/architecture.js'
import {architecture} from '../src/architecture.js'

test('le lissage préserve un chenal étroit et distingue mer et rivière',()=>{
 const water=Uint8Array.from(ids,i=>X(i)===0||X(i)>7)
 const coast=Uint8Array.from(ids,i=>X(i)>7?0:9)
 const texture=shoreline(water,coast)
 const {data}=texture.image
 assert.ok(data[2*C]>128&&data[2*C-2]<128)
 assert.equal(data[2*C+1],0)
 assert.ok(data[2*(C+8)+1]>128)
 assert.ok(data[2*(C+7)]>data[2*(C+6)])
 texture.dispose()
})

test('rochers littoraux, falaises et absence de rochers en rivière',()=>{
 const coast=Uint8Array.from(ids,i=>X(i)>0?0:1)
 const h=new Float32Array(ids.length),camp={field:{h},code:'FR-29'}
 const rand=()=>.12
 const beach=shoreRock({coast},camp,C,rand)
 assert.equal(beach.cliff,0)
 h[C-1]=16
 const cliff=shoreRock({coast},camp,C,rand)
 assert.ok(cliff.cliff>1)
 for(const p of [beach,cliff]){
  const parts=[]
  granite((...a)=>parts.push(a),p,()=>0,rand)
  assert.ok(parts.length<=14&&parts.filter(a=>a[10]==='far').length<=4&&parts.every(a=>a.slice(0,10).every(Number.isFinite)))
 }
 coast.fill(9)
 assert.equal(shoreRock({coast},camp,C,rand),undefined)
})

test('un port sur la falaise partage ses dalles et son phare entre toutes les ailes',()=>{
 const g=initial()
 const field={water:Uint8Array.from(ids,i=>X(i)>6),cover:new Uint8Array(ids.length),h:Float32Array.from(ids,i=>X(i)<=6?10:0)}
 const c={field,center:[-4,48],site:shape(field,g.rules),cells:{},pop:60,stock:[900,900,90,90,90],gridVersion:3}
 g.camps.push(c)
 const grid=townMesh(c)
 const main=grid.lots.find(l=>l.bank&&Math.abs(l.z)<3&&berth(c,l))
 assert.ok(main&&!main.open)
 assert.equal(build(g,c,main.i,'port',false,grid),'')
 function inspect(){
  const pieces=[],vertices=new Map()
  harbour(c,grid,(x,z)=>x<6.5?.8+z*.043:0,(...p)=>pieces.push(p),(a,b,c)=>{
   for(const p of [a,b,c]){
    const key=p.x+','+p.z
    if(!vertices.has(key))vertices.set(key,p.y)
    else assert.ok(p.y<=vertices.get(key)+1e-6)
   }
  })
  assert.ok(vertices.size>=5&&pieces.flat().every(Number.isFinite))
  const light=pieces.filter(p=>p[7]===0xffdb78)
  assert.equal(light.length,1)
  return light[0][2]
 }
 const height=inspect()
 for(let k=0;k<5;k++){
  const q=grid.lots[grid.nearest(6,0,l=>!!wingAt(c,grid,l,main.i))]
  assert.equal(build(g,c,q.i,'port',false,grid),'')
 }
 assert.ok(inspect()>height)
})

test('Breton houses take the walls of the registry and keep a chimney on the gable',()=>{
 const tones=new Set()
 for(let i=C;i<C+20;i++){
  const parts=[],height=new Float32Array(ids.length)
  const geo=architecture({style:'breton',cells:{[i]:{id:'home',h:1}}},height,(...a)=>parts.push(a),(...a)=>parts.push([0,...a]))
  const wall=parts.find(a=>a[4]===1&&a[5]===.5&&a[6]===1)
  tones.add(wall[7])
  assert.ok(parts.some(p=>p[4]===.235&&p[6]===.231&&Math.abs(p[1]-X(i))>.4))
  geo.dispose()
 }
 const near=(a,b)=>[16,8,0].every(k=>Math.abs((a>>k&255)-(b>>k&255))<=10),walls=facadePaints.breton.map(p=>p[0])
 assert.ok([...tones].every(t=>walls.some(w=>near(t,w))))
 assert.ok(walls.filter(w=>[...tones].some(t=>near(t,w))).length>=4)
})

test('retirer une aile intermédiaire ne coupe pas un port en deux',async()=>{
 const {dividesPort}=await import('../src/ports.js')
 const grid={lots:[[0,1],[0,1,2],[1,2]].map(faces=>({corners:[{faces}]}))}
 const c={cells:[{id:'port'},{id:'port',wing:0},{id:'port',wing:0}]}
 assert.equal(dividesPort(c,grid,1),true)
 assert.equal(dividesPort(c,grid,2),false)
})
