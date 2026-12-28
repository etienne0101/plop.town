import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {houses,FLOATS} from '../src/houses.js'
import {batches,gather,releaseGroup} from '../src/batches.js'
import {groundView,skyline} from '../src/mist.js'

const homes=(n,step)=>Array.from({length:n*n},(_,i)=>{
 const x=(i%n-(n-1)/2)*step,z=(Math.floor(i/n)-(n-1)/2)*step
 return {i,x,z,key:'one',style:{id:'breton'},k:0,options:{width:6,depth:9,storeys:2,sides:[true,true],rear:true},data:new Float32Array(FLOATS).fill(i)}
})
const town=(n=21,step=5)=>{
 const scene=new T.Scene(),view=houses(scene,{dark:{value:0},frost:{value:0}}),list=homes(n,step)
 view.set(list)
 // Homes the next frame draws, read the way the renderer does.
 const drawn=()=>{
  const seen=new Set()
  for(const mesh of scene.getObjectByName('houses').children){
   if(!mesh.visible)continue
   mesh.onBeforeRender()
   for(let k=0;k<mesh.geometry.instanceCount;k++)seen.add(mesh.geometry.attributes.plotD.getX(k))
  }
  return seen
 }
 const check=(x,z,reach,label)=>{
  const seen=drawn()
  for(const h of list)if(Math.hypot(h.x-x,h.z-z)<=reach)assert.ok(seen.has(h.i),label+': home at '+h.x+', '+h.z+' is missing')
  return seen.size
 }
 return {view,check,drawn,list}
}
test('Every home in the picture is drawn while the view zooms out, moves and comes back',()=>{
 const {view,check,drawn,list}=town()
 for(const level of [0,1,2]){
  for(let reach=8;reach<90;reach*=1.07){view.look({x:0,z:0,reach,level});check(0,0,reach,'zoom out at level '+level)}
  for(let x=0;x<60;x+=1.3){view.look({x,z:-x/2,reach:12,level});check(x,-x/2,12,'move at level '+level)}
  for(let k=0;k<40;k++){const x=k*.9,reach=12*1.04**k;view.look({x,z:0,reach,level});check(x,0,reach,'zoom and move at level '+level)}
 }
 view.look({x:0,z:0,reach:200,level:2})
 assert.equal(drawn().size,list.length)
 view.dispose()
})
test('A close view leaves distant homes out and a whole town is listed once',()=>{
 const {view,check,drawn,list}=town()
 view.look({x:0,z:0,reach:14,level:2})
 assert.ok(check(0,0,14,'close')<list.length/4)
 view.look({x:0,z:0,reach:100,level:2})
 const before=drawn()
 for(const reach of [130,200,300])assert.equal(view.look({x:20,z:9,reach,level:2}),false)
 assert.deepEqual(drawn(),before)
 view.dispose()
})
test('The ground in the picture fits the circle, seen from above or along the streets',()=>{
 for(const zoom of [.04,.1,.24,.34,.8,1.3,3])for(let polar=.05;polar<=1.466;polar+=.02){
  const right=6.4,low=Math.max(0,Math.min(1,(polar-1.26)/.185)),lift=1.3*low*low*(3-2*low),shift=lift/zoom
  const {reach,ahead}=groundView(zoom,polar,right,shift),tilt=Math.cos(polar)
  const {far}=skyline(zoom,polar,140),deepest=(far-140)/Math.sin(polar)
  for(const x of [-right,right])for(const y of [-4+shift,0,4+shift]){
   // Distance along the ground from the target, away from the camera.
   const along=y/zoom/tilt
   if(along>Math.min(deepest,4/Math.max(.3,tilt)/zoom))continue
   assert.ok(Math.hypot(x/zoom,along+ahead)<=reach+1e-6,'zoom '+zoom+', polar '+polar.toFixed(2)+', y '+y)
  }
 }
})
test('Tiny pieces go last in a batch, whichever way it is put together',()=>{
 const shape=new T.BoxGeometry(),grid={lots:[{x:1,z:1},{x:2,z:1},{x:3,z:1}]},b=batches([shape],new T.MeshBasicMaterial(),null,grid)
 const pieces=lot=>{for(const [k,size] of [.05,.3,.09,.2].entries())b.add(0,k*.1,0,0,size,size,size,0xff0000+lot,0,0,lot,true)}
 const parts=[0,1].map(lot=>{b.record();pieces(lot);return b.stop()})
 const group=new T.Group()
 for(const part of parts)b.replay(part)
 pieces(2);b.flush(group)
 const [mesh]=group.children,wide=k=>mesh.instanceMatrix.array[k*16]
 assert.equal(group.children.length,1);assert.equal(mesh.count,12);assert.equal(mesh.userData.bulk,6)
 for(let k=0;k<12;k++)assert.equal(wide(k)>=.12,k<6)
 const lots=[...mesh.geometry.attributes.lotIndex.array]
 for(const lot of [0,1,2])assert.equal(lots.filter(v=>v===lot).length,4)
 // The colour still belongs to its piece.
 for(let k=0;k<12;k++)assert.ok(Math.abs(mesh.instanceColor.array[k*3+2]-new T.Color(0xff0000+lots[k]).b)<1e-6)
 releaseGroup(group)
})
test('Gathered sectors keep every tree, its colour and its bounds',()=>{
 const shape=new T.BoxGeometry(),b=batches([shape],new T.MeshBasicMaterial(),null,{lots:[]}),group=new T.Group()
 for(let k=0;k<30;k++)b.add(0,k*3,0,k%7,1,1,1,0x204000+k,0,0,-2-k,'far')
 b.flush(group)
 const tiles=[...group.children],one=gather(tiles)
 assert.ok(tiles.length>3)
 assert.equal(one.count,30)
 const lots=one.geometry.attributes.lotIndex.array
 for(let k=0;k<30;k++){
  assert.equal(one.instanceMatrix.array[k*16+12],3*Math.abs(lots[k]+2))
  assert.ok(one.boundingSphere.containsPoint(new T.Vector3().fromArray(one.instanceMatrix.array,k*16+12)))
 }
 assert.equal(one.geometry.attributes.position,shape.attributes.position)
 releaseGroup(group)
 assert.ok(shape.attributes.position,'the shared shape survives')
})
