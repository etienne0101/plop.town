import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {C,N,S,ids,X,Y} from '../src/land.js'
import {skyline,cloudAmount} from '../src/mist.js'
import {strikeTarget,summits} from '../src/sky.js'
import {granite,shoreRock,slopeRock} from '../src/coast.js'
import {track} from '../src/sounds.js'
import {soundMap,neighbourhoodSound} from '../src/ambience.js'

test('the horizon only opens at grazing angles, independent of the zoom in town',()=>{
 for(const zoom of [.4,1,2,4]){
  const {far,horizon}=skyline(zoom,1.445,140)
  assert.ok(far>140&&far<440)
  assert.ok(horizon>.68&&horizon<.74)
  assert.deepEqual(skyline(zoom,.8,140),{far:440,horizon:1})
 }
 for(const mode of ['rain','storm','snow','clouds']){
  assert.equal(cloudAmount(1,mode),0)
  assert.ok(cloudAmount(.4,mode)>0)
  assert.ok(cloudAmount(.4,mode)<cloudAmount(.16,mode))
  assert.ok(cloudAmount(.05,mode)<1)
 }
 assert.equal(cloudAmount(.06,'clear'),0)
 assert.equal(cloudAmount(.06,'aurora'),0)
})

test('lightning targets visible roof ridges and high terrain, excluding the sea',()=>{
 const camera=new T.OrthographicCamera(-6,6,5,-5,.1,100)
 camera.position.set(0,0,15);camera.updateMatrixWorld()
 const objects=new T.Group()
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,2,1,.5,2.9,1,1,2,1],3))
 objects.add(new T.Mesh(g))
 const grid={lots:[{x:7,z:1,r:0,i:0},{x:-2,z:-2,r:1,i:1},{x:3,z:1,r:2,i:2}]}
 const peaks=summits(objects,grid,[3,1,9],[0,0,1])
 assert.equal(peaks.length,3)
 assert.deepEqual(strikeTarget(peaks,camera,0).toArray(),[.5,g.attributes.position.getY(1),1])
 camera.position.x=7;camera.updateMatrixWorld()
 assert.deepEqual(strikeTarget(peaks,camera,0).toArray(),[7,3,1])
 camera.position.x=-24;camera.updateMatrixWorld()
 assert.equal(strikeTarget(peaks,camera,0),null)
})

test('gentle coast, shelf, escarpment and detached debris use local heights',()=>{
 const h=new Float32Array(N*N)
 const coast=Uint8Array.from(ids,i=>X(i)>0?0:1)
 const scape={coast,line:900,near:new Uint8Array(N*N).fill(5),ground:new Uint8Array(N*N)}
 const camp={field:{h}},rand=()=>.22
 assert.equal(shoreRock(scape,camp,C,rand),undefined)
 h[C]=3;h[C-1]=5
 const shelf=shoreRock(scape,camp,C,rand)
 assert.ok(shelf.grade>0&&!shelf.cliff)
 h[C]=15;h[C-1]=18
 const cliff=shoreRock(scape,camp,C,rand)
 assert.ok(cliff.cliff>1)
 const pieces=[]
 granite((...p)=>pieces.push(p),cliff,(x,z)=>Math.max(0,1-x),rand)
 assert.equal(pieces.filter(p=>p[10]==='far').length,1)
 assert.ok(pieces.slice(-3).every(p=>p[1]>cliff.x&&p[2]<Math.max(0,1-p[1])))
 assert.ok(pieces.every(p=>p.slice(0,10).every(Number.isFinite)))
 h[C]=1150;h[C-1]=1150+S;h[C+1]=1150-S
 const alpine=slopeRock(scape,camp,C,rand)
 assert.ok(alpine.high&&alpine.cliff)
 assert.equal(alpine.angle,Math.PI/2)
})

test('the mix follows shore, passers-by, wealth, local shops, pause and altitude',()=>{
 const lots=[{x:0,z:0},{x:15,z:0},{x:16,z:0},{x:0,z:1}]
 const cells={0:{id:'iron'},1:{id:'cafe'},2:{id:'castle',h:3},3:{id:'bakery'}}
 const bins=soundMap({lots},{cells}),coast=Uint8Array.from(ids,i=>X(i)>12?0:9)
 const hear=(x,actors=[],zoom=1,paused=false)=>neighbourhoodSound(bins,coast,{x,z:0},zoom,actors,paused)
 const crowd=Array.from({length:4},()=>({p:{x:0,z:0},trip:{vehicle:'cart'}}))
 assert.ok(hear(0).forge&&hear(0).wood&&!hear(0).surf)
 assert.ok(hear(15).china&&hear(15).silver&&hear(15).surf&&!hear(15).forge)
 assert.ok(hear(0,crowd).voices>hear(0).voices)
 assert.ok(hear(0,crowd).hooves&&!hear(15,crowd).hooves)
 assert.equal(hear(0,[{...crowd[0],stopped:true}]).hooves,0)
 assert.ok(hear(15,[],1,true).surf&&!hear(15,[],1,true).voices)
 assert.ok(Object.values(hear(15,crowd,.08)).every(x=>!x))
 let seed=17
 for(const name of ['wood','hooves','silver','china','forge']){
  const {data}=track(name,()=>((seed=Math.imul(seed,16807)>>>0)/4294967296))
  assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<1))
  assert.ok(data.some(x=>Math.abs(x)>.012))
  assert.equal(Math.abs(data[0]),0);assert.equal(Math.abs(data.at(-1)),0)
 }
})

test('crowd levels respond to visible people and stay silent on empty streets',()=>{
 const bins=soundMap({lots:[{x:0,z:0}]},{cells:{0:{id:'bakery',h:1}}})
 const hear=visible=>neighbourhoodSound(bins,null,{x:0,z:0},1,[],false,visible).voices
 assert.equal(hear(0),0)
 assert.ok(hear(1)<hear(4)&&hear(4)<hear(20)&&hear(20)<hear(80))
 assert.ok(hear(168)<=1)
})
test('construction pitch varies for repeated taps and follows building scale',async()=>{
 const {plopPitch}=await import('../src/ambience.js')
 for(let i=0;i<16;i++){
  assert.notEqual(plopPitch('home',i),plopPitch('home',i+1))
  assert.ok(plopPitch('castle',i)<plopPitch('home',i))
 }
})

import {escarpments} from '../src/escarpment.js'

test('sculpted ridges and glacial hollows preserve water, lots and surveyed elevations',()=>{
 const h=Float32Array.from(ids,i=>1000+12*X(i)+2*Math.sin(Y(i)))
 const original=h.slice(),water=new Uint8Array(h.length),mask=water.slice()
 const ground=water.slice(),near=water.slice().fill(8)
 const build=C
 mask[build]=1;water[build+4]=1;near[build+3]=1;ground[build-5]=8
 const scape={line:2000,ground,near}
 const source=h.map(v=>v/12.5),copy=source.slice()
 const {ice,rocky}=escarpments(source,{h,water},mask,scape)
 assert.ok(rocky)
 assert.equal(ice[build-5],255)
 for(const offset of [0,1,-N,N+1,3,4])assert.equal(source[build+offset],copy[build+offset])
 assert.deepEqual(h,original)
 assert.ok(source.some((y,i)=>Math.abs(y-copy[i])>.2))
 assert.ok(source.every((y,i)=>Math.abs(y-copy[i])<1))
 const again=copy.slice()
 escarpments(again,{h,water},mask,scape)
 assert.deepEqual(again,source)
})
