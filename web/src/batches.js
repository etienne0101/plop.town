import * as T from 'three'
import {waters} from './weathered.js'

// Keep terrain vertices shared. Only the index buffer and bounds vary
// between tiles. Ray tests then touch just the tiles under the pointer.
export function tilesFor(grid,geometry,material,banks){
 const tiles=new Map(),vertices=geometry.attributes.position
 const point=new T.Vector3()
 for(const lot of grid.lots){
  if(lot.i>=grid.base)break
  const key=Math.floor(lot.x/12)+100*Math.floor(lot.z/12)
  if(!tiles.has(key))tiles.set(key,{indices:[],lots:[],faces:[],bounds:new T.Box3()})
  const tile=tiles.get(key)
  tile.lots.push(lot)
  for(let j=0;j<5;j++)tile.bounds.expandByPoint(point.fromBufferAttribute(vertices,lot.i*5+j))
  // Lots on a bank bring their own, finer faces.
  const fine=banks?.get(lot.i)
  if(fine)for(const v of fine){tile.indices.push(v);tile.bounds.expandByPoint(point.fromBufferAttribute(vertices,v))}
  else for(let j=0;j<12;j++)tile.indices.push(geometry.index.array[lot.i*12+j])
  for(let j=(fine?.length??12)/3;j>0;j--)tile.faces.push(lot.i)
 }
 return [...tiles.values()].map(({indices,lots,bounds,faces})=>{
  const geo=new T.BufferGeometry()
  geo.attributes={...geometry.attributes}
  geo.setIndex(indices);geo.boundingBox=bounds
  geo.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
  const ground=new T.Mesh(geo,material)
  ground.receiveShadow=true
  ground.userData.lots=lots;ground.userData.faces=Uint16Array.from(faces)
  return ground
 })
}

// Ray tests against a large static mesh (roofs, wall envelopes) only
// visit the 12-unit sectors whose bounds the ray crosses.
export function pickSectors(positions,material,owner=null){
 const sectors=new Map()
 for(let t=0;t<positions.length;t+=9){
  const x=(positions[t]+positions[t+3]+positions[t+6])/3,z=(positions[t+2]+positions[t+5]+positions[t+8])/3
  const key=Math.floor(x/12)+1000*Math.floor(z/12)
  if(!sectors.has(key))sectors.set(key,{points:[],faces:[]})
  const s=sectors.get(key)
  for(let k=0;k<9;k++)s.points.push(positions[t+k])
  s.faces.push(t/9)
 }
 return [...sectors.values()].map(({points,faces})=>{
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.computeBoundingBox();geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,material)
  mesh.userData.faces=faces;mesh.userData.owner=owner
  mesh.updateMatrixWorld()
  return mesh
 })
}

const detailCodes=new Map([[false,0],[true,1],['fine',2],['near',3],['far',4]])
const linear=new Map(),swatch=new T.Color()
function rgb(color){
 if(typeof color!=='number'){swatch.set(color);return [swatch.r,swatch.g,swatch.b]}
 let c=linear.get(color)
 if(!c){swatch.set(color);c=[swatch.r,swatch.g+(color>0xffffff?8:0),swatch.b+(waters.has(color)?8:0)];if(linear.size>=4096)linear.clear();linear.set(color,c)}
 return c
}
const same=(a,b)=>{
 if(a.length!==b.length)return false
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false
 return true
}
function release(mesh){
 const geo=mesh.geometry
 // A group inside a group, such as the lamps and benches of a quay.
 if(!geo)return releaseGroup(mesh)
 if(geo.userData.base){
  // Shape buffers are shared by every batch: free only the VAO and
  // the per-batch lot attribute.
  geo.index=null
  for(const name of Object.keys(geo.attributes))if(name!=='lotIndex')delete geo.attributes[name]
 }
 if(mesh.isInstancedMesh)mesh.dispose()
 geo.dispose()
}

// Per-instance vertices are warped in the shader, so Three's usual
// bounding sphere (computed in lot coordinates) would be incorrect.
// Instances are stored as plain numbers. A flush keeps the previous
// mesh of a sector whenever its content is unchanged, so an edit only
// uploads the sectors it touches.
//
// record() and stop() capture the instances of one building as packed
// parts, which replay() adds back without generating them again. A
// sector made of the same parts as before keeps its mesh untouched.
const emptyBox=()=>[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
function grow(box,b){
 for(let k=0;k<3;k++){if(b[k]<box[k])box[k]=b[k];if(b[k+3]>box[k+3])box[k+3]=b[k+3]}
}
// Tiny pieces go last, so that a distant view can leave them out by drawing
// only the first ones: `bulk` counts the others.
function pack(m,c,l,tiny){
 const n=l.length,matrices=new Float32Array(n*16),colors=new Float32Array(n*3),lots=new Float32Array(n)
 let k=0,bulk=0
 for(const last of [false,true]){
  for(let i=0;i<n;i++)if(tiny[i]===last){
   const a=k*16,b=i*12
   matrices[a]=m[b];matrices[a+1]=m[b+1];matrices[a+2]=m[b+2]
   matrices[a+4]=m[b+3];matrices[a+5]=m[b+4];matrices[a+6]=m[b+5]
   matrices[a+8]=m[b+6];matrices[a+9]=m[b+7];matrices[a+10]=m[b+8]
   matrices[a+12]=m[b+9];matrices[a+13]=m[b+10];matrices[a+14]=m[b+11];matrices[a+15]=1
   colors[k*3]=c[i*3];colors[k*3+1]=c[i*3+1];colors[k*3+2]=c[i*3+2]
   lots[k++]=l[i]
  }
  if(!last)bulk=k
 }
 return {matrices,colors,lots,bulk}
}
function join(parts){
 const n=parts.reduce((n,p)=>n+p.lots.length,0)
 const all={matrices:new Float32Array(n*16),colors:new Float32Array(n*3),lots:new Float32Array(n),bulk:0}
 let k=0
 for(const last of [false,true]){
  for(const p of parts){
   const a=last?p.bulk:0,b=last?p.lots.length:p.bulk
   all.matrices.set(p.matrices.subarray(a*16,b*16),k*16);all.colors.set(p.colors.subarray(a*3,b*3),k*3);all.lots.set(p.lots.subarray(a,b),k)
   k+=b-a
  }
  if(!last)all.bulk=k
 }
 return all
}
export function batches(shapes,material,depth,grid){
 const groups=new Map()
 let current=groups
 function entry(map,key,shape,detail){
  let g=map.get(key)
  if(!g){g={shape,detail,box:emptyBox(),m:[],c:[],l:[],tiny:[],parts:[]};map.set(key,g)}
  return g
 }
 function add(shape,x,y,z,w,h,d,color,angle,roll,lot,detail){
  const l=lot>=0?grid.lots[lot]:undefined,u=l?.x??x,v=l?.z??z
  const small=lot>=0&&(shape===0||shape===9||shape===15),span=small?5:12
  const key=((((Math.floor(u/span)+512)*1024+Math.floor(v/span)+512)*128+shape)*8+(detailCodes.get(detail)??7))*2+small
  const g=entry(current,key,shape,detail)
  // Matrix of translation * rotation (Euler XYZ, x = 0) * scale.
  const ca=Math.cos(angle||0),sa=Math.sin(angle||0),cr=Math.cos(roll||0),sr=Math.sin(roll||0)
  g.m.push(ca*cr*w,sr*w,-sa*cr*w,-ca*sr*h,cr*h,sa*sr*h,sa*d,0,ca*d,x,y+h/2,z)
  const [r,gr,b]=rgb(color)
  g.c.push(r,gr,b)
  g.l.push(lot)
  g.tiny.push(detail===true&&Math.max(w,h,d)<.12)
  const s=l?1.5:Math.hypot(w,d)*.54,box=g.box
  if(u-s<box[0])box[0]=u-s
  if(y-.25<box[1])box[1]=y-.25
  if(v-s<box[2])box[2]=v-s
  if(u+s>box[3])box[3]=u+s
  if(y+h+.25>box[4])box[4]=y+h+.25
  if(v+s>box[5])box[5]=v+s
 }
 function record(){current=new Map()}
 function stop(){
  const part=new Map()
  for(const [key,{shape,detail,box,m,c,l,tiny}] of current)part.set(key,{shape,detail,box,...pack(m,c,l,tiny)})
  current=groups
  return part
 }
 function replay(part){
  for(const [key,p] of part){
   const g=entry(groups,key,p.shape,p.detail)
   g.parts.push(p);grow(g.box,p.box)
  }
 }
 function flush(parent,ghost=false){
  const spare=parent.userData.spare
  for(const [key,{shape,detail,box,m,c,l,tiny,parts}] of groups){
   const old=spare?.get(key)
   if(old&&!l.length&&parts.length&&parts.length===old.userData.parts?.length&&parts.every((p,k)=>p===old.userData.parts[k])){
    spare.delete(key);parent.add(old);continue
   }
   const all=l.length?[pack(m,c,l,tiny),...parts]:parts
   const {matrices,colors,lots,bulk}=all.length===1?all[0]:join(all)
   if(old&&same(old.geometry.attributes.lotIndex.array,lots)&&same(old.instanceColor.array,colors)&&same(old.instanceMatrix.array,matrices)){
    old.userData.parts=parts
    spare.delete(key);parent.add(old);continue
   }
   const base=shapes[shape],geo=new T.BufferGeometry()
   geo.index=base.index
   for(const name of Object.keys(base.attributes))geo.attributes[name]=base.attributes[name]
   geo.userData.base=true
   geo.setAttribute('lotIndex',new T.InstancedBufferAttribute(lots,1))
   const mesh=new T.InstancedMesh(geo,base.userData.surface??material,lots.length)
   mesh.instanceMatrix.array=matrices
   mesh.instanceColor=new T.InstancedBufferAttribute(colors,3)
   mesh.boundingSphere=new T.Box3(new T.Vector3(box[0],box[1],box[2]),new T.Vector3(box[3],box[4],box[5])).getBoundingSphere(new T.Sphere())
   mesh.userData.detail=detail;mesh.userData.key=key;mesh.userData.parts=parts;mesh.userData.bulk=bulk
   mesh.customDepthMaterial=depth
   mesh.receiveShadow=!ghost;mesh.castShadow=!ghost&&!detail&&shape!==15
   if(ghost)mesh.renderOrder=5
   parent.add(mesh)
  }
  groups.clear()
  if(spare){for(const mesh of spare.values())release(mesh);spare.clear()}
 }
 return {add,flush,record,stop,replay}
}

// Detach the instanced meshes of a group so that the next flush can
// reuse the ones whose content did not change. Other meshes are freed.
export function recycle(group){
 const spare=group.userData.spare??=new Map()
 for(const m of group.children){
  if(m.isInstancedMesh&&m.userData.key!=null&&!spare.has(m.userData.key))spare.set(m.userData.key,m)
  else release(m)
 }
 group.clear()
}
export function releaseGroup(group){
 for(const m of group.children)release(m)
 group.clear()
 const spare=group.userData.spare
 if(spare){for(const m of spare.values())release(m);spare.clear()}
}
// One batch for the same shape in several sectors: a view that takes in the
// whole map then draws a few large batches instead of hundreds of small ones.
export function gather(meshes){
 const geo=new T.BufferGeometry(),[first]=meshes,base=first.geometry
 const parts=meshes.map(m=>({matrices:m.instanceMatrix.array,colors:m.instanceColor.array,lots:m.geometry.attributes.lotIndex.array,bulk:m.instanceMatrix.count}))
 const {matrices,colors,lots}=join(parts)
 geo.index=base.index
 for(const name of Object.keys(base.attributes))if(name!=='lotIndex')geo.attributes[name]=base.attributes[name]
 geo.userData.base=true
 geo.setAttribute('lotIndex',new T.InstancedBufferAttribute(lots,1))
 const mesh=new T.InstancedMesh(geo,first.material,lots.length)
 mesh.instanceMatrix.array=matrices
 mesh.instanceColor=new T.InstancedBufferAttribute(colors,3)
 mesh.boundingSphere=meshes.slice(1).reduce((s,m)=>s.union(m.boundingSphere),first.boundingSphere.clone())
 mesh.customDepthMaterial=first.customDepthMaterial
 mesh.receiveShadow=first.receiveShadow
 return mesh
}
