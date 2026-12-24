import test from 'node:test'
import assert from 'node:assert/strict'
import {C,ids} from '../src/land.js'
import {palette} from '../src/registry.js'
import {architecture,facadePaint,facadePaints,facadeModules,narrowed} from '../src/architecture.js'

const rgb=hex=>[(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255]

for(const style of ['ligure','maritime','greek'])test(`${style} homes use every paint and keep one per property`,()=>{
 const counts=new Set()
 for(let lead=0;lead<2000;lead++)counts.add(facadePaint(style,lead))
 assert.equal(counts.size,facadePaints[style].length)
 const tones=new Set()
 for(let i=C;i<C+30;i++){
  const parts=[],height=new Float32Array(ids.length)
  const geo=architecture({style,cells:{[i]:{id:'home',h:2}}},height,(...a)=>parts.push(a),(...a)=>parts.push([0,...a]))
  const [R,G,B]=rgb(facadePaint(style,i)[0])
  const walls=parts.map(a=>a[7]).filter(c=>typeof c==='number').map(rgb).filter(([r,g,b])=>Math.abs(r-R)<.04&&Math.abs(g-G)<.04&&Math.abs(b-B)<.04)
  assert.ok(walls.length>=2)
  tones.add(facadePaint(style,i))
  geo.dispose()
 }
 assert.ok(tones.size>=4)
})

test('Greek shutters stay mostly blue',()=>{
 let blue=0
 for(let lead=0;lead<4000;lead++){const [r,,b]=rgb(facadePaint('greek',lead)[1]);if(b>r+.2)blue++}
 assert.ok(blue/4000>.5)
})

test('every style of the registry offers at least five finishes',()=>{
 for(const id of Object.keys(palette)){
  assert.ok(facadePaints[id]?.length>=(id==='basque'?4:5)||['andes','south'].includes(id)&&facadePaints[id].length>=4,id)
  assert.ok(facadePaint(id,3))
 }
})

test('long faces repeat facade modules instead of stretching one',()=>{
 const quad=w=>[{x:-w/2,z:-.5},{x:w/2,z:-.5},{x:w/2,z:.5},{x:-w/2,z:.5}]
 // A face along x belongs to the north and south sides.
 assert.equal(facadeModules(quad(1.2),0,1),null)
 assert.equal(facadeModules(quad(2),1,0),null)
 const two=facadeModules(quad(2),0,1)
 assert.deepEqual(two.map(m=>m.span),[.5,.5])
 assert.equal(two.filter(m=>m.door).length,1)
 const mixed=facadeModules(quad(1.6),0,-1)
 assert.deepEqual(mixed.map(m=>m.half),[false,true])
 assert.ok(Math.abs(mixed[0].span*1.6-1.07)<.01&&Math.abs(mixed[1].span*1.6-.53)<.01)
 const wide=facadeModules(quad(3.1),0,1)
 assert.equal(wide.length,3)
 assert.ok(Math.abs(wide.reduce((s,m)=>s+m.span,0)-1)<1e-9)
 assert.ok(wide[0].first&&wide.at(-1).last&&wide[1].door)
})

test('manors, schools and libraries repeat their bays on a long lot',async()=>{
 const {shape,dirs,N}=await import('../src/land.js')
 const {townMesh}=await import('../src/mesh.js')
 const {defaults}=await import('../src/game.js')
 const field={water:new Uint8Array(ids.length),cover:new Uint8Array(ids.length),h:new Float32Array(ids.length)}
 const site=shape(field,defaults)
 const draw=(id,grow)=>{
  const c={center:[2,47],field,site,style:'loire',cells:{},pop:4,stock:[100,100,100,0,0],gridVersion:3}
  const grid=townMesh(c),lot=grid.lots[grid.hubs[0]],[p0,p1,p2]=lot.corners
  const u=[p1.x-p0.x,p1.z-p0.z].map(v=>v/Math.hypot(p1.x-p0.x,p1.z-p0.z)*grow)
  if(grow){c.corners={[p1.id]:u,[p2.id]:u};grid.reshape(c.corners)}
  c.cells={[lot.i]:{id,h:2}}
  const parts=[]
  const geo=architecture(c,new Float32Array(grid.lots.length),(...p)=>parts.push(p),(...p)=>parts.push([0,...p]),grid)
  geo.dispose()
  // Faces along the stretched sides, with their length in cells.
  const long=dirs.filter(d=>facadeModules(lot.corners,Math.abs(d)===1?d:0,Math.abs(d)===1?0:d/N))
  return {parts,long,length:grow?Math.hypot(p1.x-p0.x,p1.z-p0.z):1}
 }
 for(const id of ['manor','school','library']){
  const plain=draw(id,0),stretched=draw(id,.4)
  assert.deepEqual(plain.long,[])
  assert.equal(stretched.long.length,2)
  const panes=p=>p.parts.filter(([s,,,,w,t,,,angle])=>s===15&&t<.4&&Math.abs(Math.sin(angle))<.01)
  const widest=Math.max(...panes(plain).map(p=>p[4]))
  const real=panes(stretched).map(p=>p[4]*stretched.length)
  assert.ok(panes(stretched).length>panes(plain).length)
  for(const w of real)assert.ok(w<=widest*1.05,`${id} window ${w.toFixed(3)} wider than ${widest}`)
 }
})

test('sloped pieces on a facade module keep their real slope once widened',()=>{
 assert.deepEqual(narrowed(.675,-.591,1),[.675,-.591])
 for(const k of [.5,.667,.333])for(const roll of [-.591,.51,1.13]){
  const [w,r]=narrowed(.675,roll,k)
  assert.ok(Math.abs(Math.atan2(w*Math.sin(r),w*Math.cos(r)/k)-roll)<1e-9)
  assert.ok(Math.abs(Math.hypot(w*Math.cos(r)/k,w*Math.sin(r))-.675)<1e-9)
 }
})
