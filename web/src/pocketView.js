import * as T from 'three'
import {streetMaterial} from './drawView.js'
import {outlinePocket,nodePlace,pocketHash as hash} from './pockets.js'
import {distance,heading,move,project} from './stroke.js'

// One mesh per sector. A sector is rebuilt only when a pocket in it moved
// or changed its planting, so an edit uploads a few hundred vertices.
const span=16
const tints={garden:[0x8cb35f,0x95ba66,0x86ad5b],paved:[0xc9bca6,0xbfb5a4,0xd0bf9f],trees:[0x7f9f4f,0x88a857,0x789a4c],gravel:[0xd3bd93,0xcdb487,0xd9c7a2]}
export function pocketSurface({pockets,at},paths,sample,base,parent,sectors,arid){
 const next=new Map(),color=new T.Color()
 for(const p of pockets){
  const k=Math.floor(p.x/span)+64*Math.floor(p.z/span)
  if(!next.has(k))next.set(k,{sig:0,list:[],paths:[]})
  const s=next.get(k);s.list.push(p);s.sig=(s.sig+p.sig)|0
 }
 for(const q of paths){
  const s=next.get(Math.floor(q.a.x/span)+64*Math.floor(q.a.z/span))
  if(s){s.paths.push(q);s.sig=(s.sig+Math.round(q.b.x*900+q.b.z*7700))|0}
 }
 for(const [k,old] of sectors)if(next.get(k)?.sig!==old.userData.sig){old.parent?.remove(old);old.geometry.dispose();sectors.delete(k)}
 for(const [k,{sig,list,paths}] of next){
  if(sectors.has(k))continue
  const vertices=[],colors=[],paves=[]
  for(const p of list){
   const h=hash(p.nodes.length+Math.round(p.x*8)*71+Math.round(p.z*8)*977)
   const dry=arid&&p.kind!=='paved',code=p.kind==='paved'?13:dry?15:p.kind==='trees'?14:12
   color.setHex((dry?tints.gravel:tints[p.kind])[Math.floor(h*3)])
   outlinePocket(p,at,(x,z,e)=>{
    vertices.push(x,sample(x,z)+.013,z);colors.push(color.r,color.g,color.b);paves.push(e,h,code)
   })
  }
  color.setHex(0xc4b69c)
  for(const {a,b} of paths){
   const t=heading(a,b)+Math.PI/2,n=Math.max(1,Math.ceil(distance(a,b)/.25))
   const at=(u,s)=>{const p=move({x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u},t,s*.105);vertices.push(p.x,sample(p.x,p.z)+.018,p.z);colors.push(color.r,color.g,color.b);paves.push(s*.105,u*distance(a,b),8)}
   for(let j=0;j<n;j++){const u=j/n,v=(j+1)/n;at(u,-1);at(u,1);at(v,1);at(u,-1);at(v,1);at(v,-1)}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('pave',new T.Float32BufferAttribute(paves,3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,streetMaterial(base))
  mesh.receiveShadow=true;mesh.userData.sig=sig
  parent.add(mesh);sectors.set(k,mesh)
 }
}
const petals=[0xe0546b,0xf2c14e,0xf6f1e7,0xc77dd1,0xff8a5b,0xe9a0b8]
// Bounded planting: tufts in the bed, clipped shrubs, one tree or a bench
// where the heart of the pocket is wide enough. tree(x,z,scale,seed).
export function furnishPocket(p,at,paths,put,tree,sample,arid){
 const seed=Math.round(p.x*8)*71+Math.round(p.z*8)*977,free=(q,d)=>paths.every(s=>distance(q,project(q,s.a,s.b))>d)
 let left=p.kind==='trees'?14:30,trunks=0
 const planted=[]
 for(const k of p.nodes){
  const v=at.get(k),e=Math.min(v.d,v.h),h=hash(k+seed)
  if(p.kind!=='paved'&&left&&e>.03&&e<.13&&h<Math.min(.4,26/p.nodes.length+.1)){
   const q=nodePlace(k);q.x+=(hash(k+9)-.5)*.05;q.z+=(hash(k+5)-.5)*.05
   if(!free(q,.17))continue
   left--
   const y=sample(q.x,q.z),s=.075+.055*hash(k+3)
   if(arid)put(10,q.x,y,q.z,s*1.1,s*1.5,s*1.1,h<.1?0x9aa37a:0x7f8d5c,h*30)
   else{
    put(5,q.x,y-.01,q.z,s*1.25,s*.95,s*1.25,hash(k+1)<.5?0x4d7034:0x63853f,h*30)
    put(5,q.x+.012,y+s*.55,q.z,s*.8,s*.55,s*.8,petals[Math.floor(hash(k+2)*2+(seed>>>3))%6],h*50)
   }
  }
  if(p.kind==='trees'&&trunks<5&&e>.2&&h<.3){
   const q=nodePlace(k)
   if(planted.some(o=>distance(o,q)<.62)||!free(q,.22))continue
   planted.push(q);trunks++;tree(q.x,q.z,.42+.2*hash(k+4),hash(k+6))
  }
 }
 const y=sample(p.x,p.z),turn=hash(seed+2)*6.28
 if(p.kind==='trees'||!free(p,.3))return
 if(p.kind==='garden'){
  if(p.radius>.34)tree(p.x,p.z,.5+.18*hash(seed),hash(seed+7))
  else if(p.radius>.19){
   put(6,p.x,y-.03,p.z,.17,.05,.17,0xa89b86)
   put(arid?10:2,p.x,y+.01,p.z,.17,.21,.17,arid?0x7e8f57:0x55793a,turn)
  }
  if(p.radius>.46)bench(p,.33,turn)
  return
 }
 function bench(o,r,t){
  const x=o.x+r*Math.cos(t),z=o.z+r*Math.sin(t),b=sample(x,z),a=Math.PI/2-t
  put(0,x,b+.052,z,.26,.016,.075,0x9b6239,a)
  put(0,x+.034*Math.cos(t),b+.075,z+.034*Math.sin(t),.26,.055,.014,0x9b6239,a)
  for(const s of [-1,1])put(0,x-s*.1*Math.sin(t),b-.01,z+s*.1*Math.cos(t),.018,.066,.06,0x33383a,a)
 }
 // Paved corners: a planter ring under a tree, or a pot in small ones.
 if(p.radius>.3){
  put(6,p.x,y-.03,p.z,.4,.075,.4,0xb0a38d)
  put(6,p.x,y+.045,p.z,.34,.008,.34,0x5c4a34)
  tree(p.x,p.z,.52+.14*hash(seed),hash(seed+7))
  for(let j=0;j<5;j++)put(5,p.x+.13*Math.cos(j*1.257),y+.035,p.z+.13*Math.sin(j*1.257),.08,.06,.08,j%2?petals[j]:0x63853f)
  for(let j=0;j<(p.radius>.45?2:1);j++)bench(p,.31,turn+j*2.6)
 }else if(p.radius>.13){
  put(3,p.x,y-.02,p.z,.1,.09,.1,0xa9603c)
  put(5,p.x,y+.05,p.z,.13,.12,.13,0x5d8140,turn)
  put(5,p.x,y+.125,p.z,.08,.05,.08,petals[(seed>>>3)%6],turn)
 }
}
