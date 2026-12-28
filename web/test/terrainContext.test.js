import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {HALF} from '../src/diorama.js'
import {CONTEXT_HALF,CONTEXT_STEPS,wireGeometry,wireMaterial,contextHeight,contextMinZoom} from '../src/wireland.js'
import {survey} from '../src/tiles.js'
import {scenery} from '../src/scenery.js'
import {N,X,Y,C,ids,shape,enlarge,surfaceHeight} from '../src/land.js'
import {defaults,initial} from '../src/game.js'
import {townMesh} from '../src/mesh.js'
import {crossing} from '../src/waterfront.js'
import {parseLocalSave} from '../src/saves.js'
import {landscape} from '../src/biomes.js'
import {surfaceUniforms} from '../src/surface.js'

const near=(a,b,n=.001)=>assert(Math.abs(a-b)<n,`${a} != ${b}`)
test('The eight context tiles cover exactly eight playable squares, with no centre faces',()=>{
 const geo=wireGeometry((x,z)=>x*.1+z*.2),p=geo.attributes.position,i=geo.index.array
 assert.equal(i.length,8*CONTEXT_STEPS**2*6)
 assert(p.count<5400)
 let area=0
 for(let k=0;k<i.length;k+=3){
  const [a,b,c]=[i[k],i[k+1],i[k+2]].map(j=>[p.getX(j),p.getZ(j)])
  const cx=(a[0]+b[0]+c[0])/3,cz=(a[1]+b[1]+c[1])/3
  assert(Math.max(Math.abs(cx),Math.abs(cz))>HALF)
  area+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2
 }
 near(area,8*(2*HALF)**2,.03)
 geo.computeBoundingBox()
 near(geo.boundingBox.min.x,-CONTEXT_HALF);near(geo.boundingBox.max.z,CONTEXT_HALF)
 assert(geo.attributes.normal.array.every(Number.isFinite))
 // True relief on the ring, rather than flattening all heights to a floor.
 near(geo.boundingBox.max.y,CONTEXT_HALF*.3)
 geo.dispose()
})

test('The real survey meets the exact local cut without modifying the local height function',()=>{
 const local=(x,z)=>x+2*z,wide=(x,z)=>7+x*.01+z*.02
 const height=contextHeight(local,wide)
 for(const s of [-1,1])for(const t of [-HALF,0,HALF]){
  near(height(s*HALF,t),local(s*HALF,t))
  near(height(t,s*HALF),local(t,s*HALF))
 }
 near(height(110,-140),wide(110,-140))
 near(height(-145,80),wide(-145,80))
})

function fixture(){
 const field={h:Float32Array.from(ids,i=>10+X(i)*.03),water:new Uint8Array(N*N),cover:new Uint8Array(N*N)}
 const camp={field,center:[-3,48],site:shape(field,defaults),cells:{},stock:[90,90,90,0,0],pop:6}
 const source=field.h.map((v,i)=>surfaceHeight(field.h,camp.site,i))
 const scene=new T.Scene(),night={value:0},paint={night,wideShore:{value:new T.DataTexture()},tones:surfaceUniforms(camp,landscape(camp))}
 paint.wire=wireMaterial(paint,paint.wideShore.value)
 const shades=ids.map(()=>new T.Color(0x886644))
 return {camp,scene,paint,source,shades}
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0))
test('The atlas context is lazy, fetched once, non-pickable, cached and disposed',async()=>{
 const {camp,scene,paint,source,shades}=fixture()
 const fieldBefore=camp.field.h.slice(),maskBefore=camp.site.mask.slice()
 let calls=0,draws=0,complete
 const wide={h:Float32Array.from(ids,i=>100+X(i)*3),water:Uint8Array.from(ids,i=>Y(i)>15),cover:new Uint8Array(ids.length)}
 const load=()=>{calls++;return new Promise(resolve=>{complete=resolve})}
 const surround=scenery(camp,scene,paint,source,shades,load,()=>draws++)
 surround.update(false);assert.equal(calls,0);assert(!scene.getObjectByName('frame'))
 surround.update(true);surround.update(true);assert.equal(calls,1);assert(scene.getObjectByName('context-outline'))
 surround.update(false);complete(wide);await tick()
 const frame=scene.getObjectByName('frame')
 assert(frame);assert.equal(frame.visible,false);assert(!scene.getObjectByName('context-outline'))
 assert.equal(draws,1);assert(frame.material.transparent);assert(frame.material.depthWrite)
 assert.equal(new T.Raycaster(new T.Vector3(170,200,0),new T.Vector3(0,-1,0)).intersectObject(frame).length,0)
 surround.update(true);assert(frame.visible);assert.equal(calls,1)
 assert.deepEqual(camp.field.h,fieldBefore);assert.deepEqual(camp.site.mask,maskBefore)
 surround.dispose();assert(!scene.getObjectByName('frame'));assert(!scene.getObjectByName('slice'))
 const revisit=scenery(camp,scene,paint,source,shades,load,()=>draws++)
 revisit.update(true);assert(scene.getObjectByName('frame'));assert.equal(calls,1)
 revisit.dispose()
})
test('Atlas failure stays a neutral outline, and a closed town cannot receive late relief',async()=>{
 const {camp,scene,paint,source,shades}=fixture()
 const failed=scenery(camp,scene,paint,source,shades,()=>Promise.reject(Error('offline')),()=>assert.fail())
 failed.update(true);await tick()
 assert(scene.getObjectByName('context-outline'));assert(!scene.getObjectByName('frame'))
 failed.dispose()
 let resolve
 const cancelled=scenery(camp,scene,paint,source,shades,()=>new Promise(done=>{resolve=done}),()=>assert.fail())
 cancelled.update(true);cancelled.dispose();resolve(camp.field);await tick()
 assert.equal(scene.children.length,0)
})

for(const failure of ['rejected','empty'])test(`Survey recovery (${failure}) succeeds only on re-entry and stays cached`,async()=>{
 const {camp,scene,paint,source,shades}=fixture()
 let calls=0,draws=0,finish
 const load=()=>{
  if(++calls===1)return failure==='empty'?Promise.resolve():Promise.reject(Error('unavailable'))
  return new Promise(resolve=>{finish=resolve})
 }
 const open=()=>scenery(camp,scene,paint,source,shades,load,()=>draws++)
 const view=open()
 view.update(true);await tick()
 view.update(true);view.update(true);await tick()
 assert.equal(calls,1);assert(scene.getObjectByName('context-outline').visible)
 view.update(false);view.update(true);view.update(false);view.update(true)
 assert.equal(calls,2)
 finish(camp.field);await tick()
 assert.equal(draws,1);assert(scene.getObjectByName('frame').visible)
 assert(!scene.getObjectByName('context-outline'))
 view.dispose()
 const next=open()
 next.update(true);assert(scene.getObjectByName('frame'));assert.equal(calls,2)
 next.dispose()
})

test('Repeated visits cannot loop on failures, refused requests or unavailable geography',async()=>{
 for(const [status,limit] of [[503,2],[401,1],[403,1],[429,1],['offline',0],['generated',0]]){
  const {camp,scene,paint,source,shades}=fixture()
  let calls=0
  if(status==='generated')camp.generated=true
  const load=status==='offline'?null:async()=>{calls++;throw Object.assign(Error(),{status})}
  const view=scenery(camp,scene,paint,source,shades,load,()=>assert.fail())
  for(let n=0;n<4;n++){view.update(false);view.update(true);await tick()}
  assert.equal(calls,limit)
  assert(scene.getObjectByName(status==='generated'?'frame':'context-outline').visible)
  view.dispose()
 }
})

for(const stage of ['metadata','tiles'])test(`A late quota refusal in parallel ${stage} stops recovery`,async t=>{
 const {camp,scene,paint,source,shades}=fixture()
 const style={sources:{terrain_rgb:{url:stage+'/dem'},maptiler_planet_v4:{url:stage+'/vector'}}}
 let calls=0,requests=0,refuse
 const original=globalThis.OffscreenCanvas
 if(stage==='tiles'){
  globalThis.OffscreenCanvas=class{getContext(){return {}}}
  t.after(()=>{if(original)globalThis.OffscreenCanvas=original;else delete globalThis.OffscreenCanvas})
 }
 t.mock.method(globalThis,'fetch',async url=>{
  if(stage==='tiles'&&!url.startsWith('mock/'))return {ok:true,json:()=>({tiles:['mock/'+url+'/{z}/{x}/{y}']})}
  if(++requests===2)return new Promise(resolve=>{refuse=()=>resolve({ok:false,status:429})})
  return {ok:false,status:503}
 })
 const load=()=>{calls++;return survey([2,47],style,true)}
 const view=scenery(camp,scene,paint,source,shades,load,()=>assert.fail())
 t.after(()=>view.dispose())
 view.update(true);await tick()
 const initial=requests
 assert(initial>=2)
 view.update(false);view.update(true)
 assert.equal(calls,1)
 refuse();await tick()
 view.update(false);view.update(true);await tick()
 assert.equal(calls,1);assert.equal(requests,initial)
 assert(scene.getObjectByName('context-outline').visible)
})

test('Closing the view during recovery discards the late survey',async()=>{
 const {camp,scene,paint,source,shades}=fixture()
 let calls=0,draws=0,finish
 const load=()=>++calls===1?Promise.resolve():new Promise(resolve=>{finish=resolve})
 const view=scenery(camp,scene,paint,source,shades,load,()=>draws++)
 view.update(true);await tick()
 view.update(false);view.update(true)
 assert.equal(calls,2)
 view.dispose();finish(camp.field);await tick()
 assert.equal(draws,0);assert.equal(scene.children.length,0)
})

test('The same saved square grows only by the existing expansion rule',()=>{
 const {camp,scene,paint,source,shades}=fixture()
 const before=camp.site.mask.slice(),next=enlarge(camp,[camp],defaults)
 assert.equal(next.mask.reduce((a,b)=>a+b)-before.reduce((a,b)=>a+b),1280)
 assert(before.every((v,i)=>!v||next.mask[i]))
 const model=scenery({...camp,generated:true},scene,paint,source,shades,null,()=>{})
 model.update(true);assert(scene.getObjectByName('frame'))
 assert.deepEqual(camp.site.mask,before)
 model.dispose()
})

test('Desktop and portrait cameras can fit the whole ring without changing ordinary zoom',()=>{
 for(const [w,h] of [[1440,900],[390,740]]){
  const zoom=contextMinZoom(w,h)
  assert(zoom<.036)
  assert(8/zoom>=2*CONTEXT_HALF)
  assert(8*w/h/zoom>=2*CONTEXT_HALF)
 }
})

test('A river crossing, landing, and coastal samples survive a context visit and local reload',async()=>{
 const {camp,scene,paint,shades}=fixture()
 const {field}=camp
 for(const i of ids){
  const wet=Math.abs(X(i)+Y(i))<=12
  field.water[i]=+wet
  field.h[i]=0
 }
 camp.site=shape(field,{...defaults,area:1.3})
 const grid=townMesh(camp)
 const pick=(x,z,ok)=>grid.lots.filter(l=>ok(l)&&Math.hypot(l.x-x,l.z-z)<2.5).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0]
 const a=pick(-14,-2,l=>l.open),b=pick(13,9,l=>!field.water[l.r])
 const plan=crossing(camp,grid,a,b,'bridge',500,null,'stone')
 assert.equal(plan.error,undefined)
 Object.assign(camp.cells,plan.patch)
 const house=grid.lots.find(l=>l.open&&!field.water[l.r]&&!camp.cells[l.i])
 camp.cells[house.i]={id:'home',h:1}
 const source=field.h.map((v,i)=>surfaceHeight(field.h,camp.site,i))
 const game=initial();camp.name='Crossing';game.camps.push(camp)
 const serialize=()=>JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
 const before=serialize()
 const survey={...field,h:Float32Array.from(ids,i=>Math.abs(X(i)+Y(i))*.4)}
 const view=scenery(camp,scene,paint,source,shades,()=>Promise.resolve(survey),()=>{})
 view.update(true);await tick();assert(scene.getObjectByName('frame'))
 view.dispose()
 assert.equal(serialize(),before)
 const loaded=parseLocalSave(before).camps[0]
 assert.deepEqual(loaded.field.h,field.h);assert.deepEqual(loaded.field.water,field.water)
 assert.deepEqual(loaded.site.mask,camp.site.mask);assert.deepEqual(loaded.cells,JSON.parse(before).camps[0].cells)
 assert.equal(townMesh(loaded).base,grid.base)
})

test('A claimed square is excluded from the transparent ring while the shared edge remains aligned',()=>{
 const geo=wireGeometry((x,z)=>x*.05+z*.02,[{x:1,y:0}])
 const p=geo.attributes.position,indices=geo.index.array
 assert.equal(indices.length,7*CONTEXT_STEPS**2*6)
 for(let i=0;i<indices.length;i+=3){
  const ids=[indices[i],indices[i+1],indices[i+2]]
  const x=ids.reduce((n,j)=>n+p.getX(j)/3,0),z=ids.reduce((n,j)=>n+p.getZ(j)/3,0)
  assert(!(x>HALF&&x<3*HALF&&Math.abs(z)<HALF))
 }
 geo.dispose()
})
