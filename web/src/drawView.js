import {crossings} from './footprints.js'
import * as T from 'three'
import {mix,distance,move} from './stroke.js'
import {isStreet} from './streets.js'
import {monumentSize} from './zones.js'
import {terrace} from './roadside.js'

// Persistent buffers, independent of the town's architectural batches.
export function hints(scene,sample){
 const layers=[],color=new T.Color()
 function layer(line,opacity){
  const geo=new T.BufferGeometry()
  for(const key of ['position','color'])geo.setAttribute(key,new T.BufferAttribute(new Float32Array(3*4096),3).setUsage(T.DynamicDrawUsage))
  const opts={transparent:true,opacity,vertexColors:true,depthTest:false,depthWrite:false,side:T.DoubleSide}
  const mesh=line?new T.LineSegments(geo,new T.LineBasicMaterial(opts)):new T.Mesh(geo,new T.MeshBasicMaterial(opts))
  mesh.frustumCulled=false;mesh.renderOrder=20+layers.length;mesh.visible=false;scene.add(mesh)
  const data={geo,mesh,n:0}
  layers.push(data)
  return (p,y)=>{
   if(data.n===geo.attributes.position.count){
    geo.dispose()
    for(const key of ['position','color']){
     const old=geo.attributes[key],a=new Float32Array(old.array.length*2)
     a.set(old.array);geo.setAttribute(key,new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage))
    }
   }
   geo.attributes.position.setXYZ(data.n,p.x,y,p.z)
   geo.attributes.color.setXYZ(data.n++,color.r,color.g,color.b)
  }
 }
 const face=layer(false,.19),line=layer(true,.95)
 function show(d,id,grid){
  for(const l of layers)l.n=0
  const monument=d.projectPlan?.id==='monument'?monumentSize(d.projectPlan.width,d.projectPlan.depth).height:0
  const flat=d.projectPlan?.kind==='plaza'||isStreet(id)||terrace(id)||['garden','pasture','marina'].includes(id)
  function shape(q,tint,ghost=true){
   color.setHex(tint)
   let y=-Infinity
   for(const p of q)y=Math.max(y,sample(p.x,p.z))
   const h=flat||!ghost?0:monument||(id==='wall'?.5:.56)
   for(let i=0;i<4;i++){
    const p=q[i],b=q[(i+1)%4],a=sample(p.x,p.z)+.035,c=sample(b.x,b.z)+.035
    line(p,a);line(b,c)
    if(h){
     line(p,y+h);line(b,y+h);line(p,a);line(p,y+h)
     face(p,a);face(b,c);face(b,y+h);face(p,a);face(b,y+h);face(p,y+h)
    }
   }
   if(ghost)for(const i of [0,1,2,2,3,0])face(q[i],h?y+h:sample(q[i].x,q[i].z)+.035)
  }
  for(const q of d.good)shape(q,d.error?0xff5035:d.alternative?0xffb31b:0xffecac)
  for(const q of d.bad)shape(q,0xff482d,false)
  for(const i of d.remove)shape(grid.lots[i].corners,0xeb966e,false)
  color.setHex(d.snap?0x88ffec:0xffefac)
  for(let i=1;i<d.path.length;i++)for(const p of [d.path[i-1],d.path[i]])line(p,sample(p.x,p.z)+.058)
  for(const {geo,mesh,n} of layers){
   mesh.visible=!!n;geo.setDrawRange(0,n)
   for(const attr of Object.values(geo.attributes)){
    attr.clearUpdateRanges();attr.addUpdateRange(0,n*3);attr.needsUpdate=true
   }
  }
 }
 return {show,hide(){for(const l of layers)l.mesh.visible=false},dispose(){for(const l of layers){l.geo.dispose();l.mesh.material.dispose()}}}
}

export function roadSurface(grid,cells,sample,material,parent,added){
 const vertices=[],colors=[],color=new T.Color()
 const emit=(p,lift)=>{vertices.push(p.x,sample(p.x,p.z)+lift,p.z);colors.push(color.r,color.g,color.b)}
 const count=added?added.length:grid.lots.length-grid.base
 for(let k=0;k<count;k++){
  const i=added?added[k]:grid.base+k
  const l=grid.lots[i],c=cells[i]
  if(!c||!isStreet(c.id))continue
  const [a,b,d,e]=l.corners
  const strip=(from,to,lift,tint)=>{
   color.setHex(tint)
   const steps=Math.ceil(distance(a,b)*4)
   for(let k=0;k<steps;k++){
    const p=mix(a,b,k/steps),q=mix(e,d,k/steps),r=mix(a,b,(k+1)/steps),s=mix(e,d,(k+1)/steps)
    for(const v of [mix(p,q,from),mix(p,q,to),mix(r,s,to),mix(p,q,from),mix(r,s,to),mix(r,s,from)])emit(v,lift)
   }
  }
  const path=c.id==='path',w=path?.04:.17
  strip(0,1,.021,path?0xb29b73:0xd1c1a5)
  strip(w,1-w,.033,path?0xcdb18a:c.id==='cycleway'?0xa87560:c.id==='pedestrian'?0xb6a993:0x908a7e)
  if(c.id==='boulevard')strip(.435,.565,.04,c.profile===2?0xa87560:0x7f995d)
  if(c.profile===3&&c.id==='pedestrian')for(let j=0;j<5;j++){
   color.setHex(0xe8dcc1)
   for(const v of [a,e])emit(mix(v,v===a?b:d,j/5),.048)
   emit(mix(a,b,(j+.24)/5),.048)
  }
 }
 // Two concentric contours carry the sidewalk around each corner and
 // hide the ends of the central reservation inside a crossing.
 for(const {p,arms} of added?[]:crossings(grid,cells)){
  arms.sort((a,b)=>a.t-b.t)
  const square=arms.length>4||arms.some((a,i)=>Math.cos(a.t-arms[(i+1)%arms.length].t)>.55)
  for(const kerb of [true,false]){
   const y=kerb?.045:.051,ring=[]
   if(square){
    const r=Math.max(...arms.map(a=>a.width))*(kerb?1.23:1)
    for(let k=0;k<20;k++)ring.push(move(p,k*Math.PI/10,r))
   }else for(let k=0;k<arms.length;k++){
    const a=arms[k],b=arms[(k+1)%arms.length],gap=(b.t-a.t+2*Math.PI)%(2*Math.PI)
    const w=o=>o.width*(kerb?1:o.path?.92:.66)
    const start=move(p,a.t+Math.PI/2,w(a)),end=move(p,b.t-Math.PI/2,w(b))
    if(gap>2.85){ring.push(start,end);continue}
    const corner=move(start,a.t,Math.min(1,(w(b)+w(a)*Math.cos(gap))/Math.sin(gap)))
    const r=kerb?.08:.18
    const v=move(corner,a.t,r),u=move(corner,b.t,r)
    for(let h=0;h<=4;h++)ring.push(mix(mix(v,corner,h/4),mix(corner,u,h/4),h/4))
   }
   color.setHex(kerb?0xd1c1a5:square?0xb6a993:arms.every(a=>a.path)?0xcdb18a:0x908a7e)
   for(let k=0;k<ring.length;k++){
    emit(p,y);emit(ring[(k+1)%ring.length],y);emit(ring[k],y)
   }
  }
 }
 if(!vertices.length)return
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 const road=new T.Mesh(geo,material)
 road.receiveShadow=true;parent.add(road)
}

// A first-use illustration never captures a finger or changes the model.
export function demonstrate(root,canvas){
 const store=location.search.includes('essai')?sessionStorage:localStorage
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||store.getItem('plop.firstStroke'))return
 store.setItem('plop.firstStroke','1')
 const demo=document.createElement('div')
 demo.className='stroke-demo'
 demo.setAttribute('aria-hidden','true')
 demo.innerHTML='<svg width="184" height="86" viewBox="0 0 184 86"><path d="M10 52 Q80 -5 166 36" stroke-dasharray="180" stroke-width="5" fill="none" stroke="currentColor"/><path d="M3 25V4q3-5 6 0v11q3-4 6 0 4-2 6 2 6-2 6 4v10l-5 9H7L-4 25Q-4 19 3 25Z" stroke="currentColor" stroke-width="2" fill="#255649"/></svg>'
 root.append(demo)
 const done=()=>{demo.remove();canvas.removeEventListener('pointerdown',done)}
 canvas.addEventListener('pointerdown',done)
 demo.onanimationend=done
 return done
}
