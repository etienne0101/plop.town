// Turns the house model of the registry plates into triangles. Openings are cut
// out of the walls, roofs get a thickness and a slight sag, railings become
// screens of bars. Everything stays in metres until the shader (houses.js)
// lays the house on its plot.
import {ShapeUtils,Vector2} from 'three'
import {house,draw,mix,ink,paper,leaf} from './houseModel.js'

// Finishes the shader draws inside a face. Order matters: see houses.js.
export const finishes=['plain','glass','lime','brick','ashlar','rubble','board','log','planks','louvre','pantile','tile','zinc','thatch','sod','gravel','foliage','azulejo','rail','eave','screen']
export const code=Object.fromEntries(finishes.map((id,k)=>[id,k]))
const roofs={zinc:'zinc',tin:'zinc',slate:'tile',tile:'tile',shingle:'tile',pantile:'pantile',kawara:'pantile',thatch:'thatch',sod:'sod',gravel:'gravel',terrace:'gravel'}
const thickness={thatch:.34,sod:.3,pantile:.13,kawara:.15,tile:.11,shingle:.1,slate:.08,zinc:.06,tin:.06,gravel:.04,terrace:.04}
const sagging={thatch:.16,sod:.14,shingle:.1,tile:.085,pantile:.08,kawara:.04,slate:.05}
const walls={lime:'lime',brick:'brick',ashlar:'ashlar',stone:'rubble',quebec:'rubble',board:'board',log:'log',frame:'lime'}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],size=a=>Math.hypot(...a),unit=a=>{const l=size(a)||1;return a.map(v=>v/l)}
const lerp=(a,b,t)=>add(a,sub(b,a),t)
// Newell's method also copes with concave outlines.
const facing=p=>{const n=[0,0,0];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];n[0]+=(a[1]-b[1])*(a[2]+b[2]);n[1]+=(a[2]-b[2])*(a[0]+b[0]);n[2]+=(a[0]-b[0])*(a[1]+b[1])}return n}
const bounds=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const [u,v] of p){a=Math.min(a,u);b=Math.min(b,v);c=Math.max(c,u);d=Math.max(d,v)}return [a,b,c,d]}
const within=([x,y],p)=>{let odd=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd}return odd}
const unwash=c=>{let v=0;for(const s of [16,8,0])v|=Math.max(0,Math.min(255,Math.round(((c>>s&255)-(paper>>s&255)*.12)/.88)))<<s;return v}
const hash=(...v)=>{const s=Math.sin(v.reduce((a,x,i)=>a+x*(12.9898+i*41.37),4.1))*43758.5453;return s-Math.floor(s)}

export class Solid{
 // Level 0 is seen from the street, 1 from a balcony, 2 from high above.
 constructor(level){
  this.solid={level};this.pixel=55;this.f=[0,1,0];this.r=[1,0,0];this.eye=null
  this.flats=new Map();this.pending=[];this.count=0
  this.position=[];this.normal=[];this.color=[];this.uv=[];this.index=[]
  this.smallest=[0,.03,.34][level];this.thinnest=[0,.035,.13][level]
 }
 faces(){return true}
 shade(){return 1}
 depth(){return 0}
 vertex(p,n,c,k,u,v){
  this.position.push(Math.round(p[0]*1000),Math.round(p[1]*1000),Math.round(p[2]*1000),0)
  this.normal.push(Math.round(n[0]*127),Math.round(n[1]*127),Math.round(n[2]*127),0)
  // The plates are washed with a little paper white, and so is the town.
  if(k!==code.glass)c=mix(c,paper,.13)
  this.color.push(c>>16&255,c>>8&255,c&255,k)
  this.uv.push(Math.round(u*100),Math.round(v*100))
  return this.count++
 }
 quad(p,c,k=0,uv,n=unit(facing(p))){
  const i=p.map((q,j)=>this.vertex(q,n,c,k,uv?uv[j][0]:0,uv?uv[j][1]:0))
  for(let j=2;j<i.length;j++)this.index.push(i[0],i[j-1],i[j])
 }
 code(m,raw){return m===undefined?0:m==='wall'?this.wall:m==='stone'?code.rubble:m==='roof'?this.roof:code[m]??0}
 poly(points,{fill,raw=unwash(fill),face,flat,d=0,m,ring,box}){
  const area=size(facing(points))/2,k=this.code(m,raw)
  if(area<this.smallest&&!(k===code.glass&&area>.12))return
  if(!face){
   if(points.length>4)return this.fan(points,raw,k)
   // The faces of a box carry their own measure, so that boards and bricks run on.
   const a=size(sub(points[1],points[0])),b=size(sub(points.at(-1),points[0]))
   return this.quad(points,raw,k,k?[[0,0],[a,0],[a,b],[0,b]].slice(0,points.length):null)
  }
  // Flat pieces of one face are stacked in the order they were drawn.
  const list=this.flats.get(face)??this.flats.set(face,[]).get(face),box2=bounds(flat)
  let level=0
  for(const o of list)if(Math.abs(o.d-d)<.03&&o.level>=level&&box2[0]<o.box[2]-.01&&box2[2]>o.box[0]+.01&&box2[1]<o.box[3]-.01&&box2[3]>o.box[1]+.01)level=o.level+1
  list.push({flat,box:box2,d,level,holes:ring?[ring]:[],raw,k,face,solid:!!box})
 }
 fan(points,raw,k,n=unit(facing(points))){
  const u=unit(sub(points[1],points[0])),v=cross(n,u),flat=points.map(p=>new Vector2(dot(sub(p,points[0]),u),dot(sub(p,points[0]),v)))
  const i=points.map((p,j)=>this.vertex(p,n,raw,k,flat[j].x,flat[j].y))
  for(const t of ShapeUtils.triangulateShape(flat,[]))this.index.push(...t.map(j=>i[j]))
 }
 // Cut an opening out of the wall behind it. Returns how deep the pane sits.
 hole(face,o,deep,d,wall){
  if(this.solid.level)return 0
  const [a,b,c,e]=bounds(o),through=[]
  for(const p of this.flats.get(face)??[]){
   if(Math.abs(p.d-d)>.03||c<p.box[0]||a>p.box[2]||e<p.box[1]||b>p.box[3])continue
   if(![[a,b+.01],[c,b+.01],[c,e],[a,e]].every(([u,v])=>within([u+(u<(a+c)/2?.004:-.004),v],p.flat))){if((p.box[2]-p.box[0])*(p.box[3]-p.box[1])>.8)return 0;continue}
   through.push(p)
  }
  if(!through.length||through.some(p=>p.holes.some(h=>{const q=bounds(h);return a<q[2]&&c>q[0]&&b<q[3]&&e>q[1]})))return 0
  for(const p of through)p.holes.push(o)
  const dark=mix(wall,ink,.12)
  for(let i=0;i<o.length;i++){
   const [p,q]=[o[i],o[(i+1)%o.length]]
   this.quad([face.at(...q,d),face.at(...p,d),face.at(...p,d-deep),face.at(...q,d-deep)],p[1]===q[1]&&p[1]<=b+.001?mix(wall,0xffffff,.1):dark,0)
  }
  return deep
 }
 // Lines are ribbons lying on their face, or slim posts in the open.
 line(points,{stroke,w,face}){
  const wide=w/this.pixel
  if(wide<this.thinnest||stroke===ink&&wide<.03&&this.solid.level)return
  const n=face?unit(sub(face.at(0,0,1),face.at(0,0,0))):null,level=this.solid.level
  for(let i=1;i<points.length;i++){
   let p=points[i-1],q=points[i];const along=unit(sub(q,p)),length=size(sub(q,p));if(length<.004)continue
   if(!n&&wide>.11&&Math.abs(along[2])<.05&&length>2){this.ridge(p,q,wide,stroke);continue}
   const out=n&&Math.abs(dot(along,n))<.9?n:Math.abs(along[2])>.8?[0,-1,0]:[0,0,1],side=unit(cross(along,out)),h=wide/2
   const lift=n?.03+.004*(i%2):0;p=add(p,out,lift);q=add(q,out,lift)
   const e=points.length>3?h*.6:0,a=add(p,along,-e),b=add(q,along,e)
   this.quad([add(a,side,-h),add(b,side,-h),add(b,side,h),add(a,side,h)],stroke,0,null,out)
   if(!level&&wide>=.05&&n&&length>.5)for(const s of [-1,1]){const f=[add(a,side,s*h),add(b,side,s*h)];this.quad([f[0],f[1],add(f[1],out,-lift),add(f[0],out,-lift)],stroke,0,null,side.map(v=>v*s))}
  }
 }
 // The ridge follows the sag of the two slopes that meet under it.
 ridge(p,q,w,color){
  const n=this.solid.level?1:6,along=unit(sub(q,p)),side=unit(cross(along,[0,0,1])),at=t=>{const o=lerp(p,q,t);o[2]+=this.thick*.9-this.sag*Math.sin(Math.PI*t);return o}
  for(let i=0;i<n;i++){
   const a=at(i/n),b=at((i+1)/n),h=w*.62,z=w*.42
   for(const s of [-1,1])this.quad([add(add(a,side,s*h),[0,0,-z]),add(add(b,side,s*h),[0,0,-z]),add(b,[0,0,z*.35]),add(a,[0,0,z*.35])],color,this.roof===code.pantile||this.roof===code.tile?code.plain:this.roof,null,unit([side[0]*s*.6,side[1]*s*.6,.8]))
  }
  if(this.solid.level===0&&(this.roof===code.pantile||this.roof===code.tile)){
   const L=size(sub(q,p)),m=Math.round(L/.42)
   for(let i=1;i<m;i++){const a=at(i/m),h=w*.68,z=w*.42;for(const s of [-1,1])this.quad([add(add(a,side,s*h),[0,0,-z]),add(add(add(a,side,s*h),along,.05),[0,0,-z]),add(add(a,along,.05),[0,0,z*.5]),add(a,[0,0,z*.5])],mix(color,i%3?ink:0xffffff,.16),0,null,unit([side[0]*s*.6,side[1]*s*.6,.8]))}
  }
 }
 // A roof slope with its thickness, its eave and a hollow in the middle.
 slab([a,b,c,d],cover,color,edge){
  const level=this.solid.level,k=code[roofs[cover]??'tile'],n=unit(facing(size(sub(c,d))<.01?[a,b,c]:[a,b,c,d])),up=n[2]<0?n.map(v=>-v):n
  const th=(thickness[cover]??.08)*(edge?1:.6),L=size(sub(b,a)),S=Math.max(size(sub(d,a)),size(sub(c,b))),big=edge&&L>2.4&&S>1.6&&up[2]<.995
  const sag=big?(sagging[cover]??.02):0,cols=big&&!level?Math.max(3,Math.min(8,Math.round(L/1.1))):1,rows=big&&!level?3:1
  if(this.fresh&&big){this.sag=sag;this.thick=th}
  const at=(s,r)=>{
   const p=lerp(lerp(a,b,s),lerp(d,c,s),r),rough=sag&&s>0&&s<1&&r>0&&r<1?(hash(s*7,r*5,L)-.5)*sag*.7:0
   const o=add(p,up,th+rough);o[2]-=sag*Math.sin(Math.PI*s)*(r*.75+.25*Math.sin(Math.PI*r))*(r?1:0)
   return o
  }
  const measure=(s,r)=>[L*(s-.5)*(1-r)+size(sub(c,d))*(s-.5)*r+L/2,S*r],grid=[],smooth=!level&&big
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const s=i/cols,r=j/rows,p=at(s,r)
   let m=up
   if(smooth){const e=.04,q=cross(sub(at(Math.min(1,s+e),Math.min(.96,r)),at(Math.max(0,s-e),Math.min(.96,r))),sub(at(s,Math.min(1,r+e)),at(s,Math.max(0,r-e))));m=size(q)>1e-5?unit(q):up;if(m[2]<0)m=m.map(v=>-v)}
   grid.push(this.vertex(p,m,color,k,...measure(s,r)))
  }
  const W=cols+1
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const v=j*W+i;this.index.push(grid[v],grid[v+1],grid[v+W+1],grid[v],grid[v+W+1],grid[v+W])}
  if(level===2||!edge&&level)return
  const dark=mix(color,ink,.3),drop=(p,t=th)=>add(p,up,-t)
  // Eave: tiles overhang in a scalloped line, slates and boards end straight.
  const front=[at(0,0),at(1,0)],out=unit(cross(sub(b,a),up)),lip=out[2]>0?out.map(v=>-v):out,scallop=['pantile','kawara','tile'].includes(cover)&&!level
  const e0=add(front[0],lip,.02),e1=add(front[1],lip,.02)
  this.quad([drop(e0,th+(scallop?.03:0)),drop(e1,th+(scallop?.03:0)),e1,e0],scallop?mix(color,ink,.08):cover==='thatch'?mix(color,ink,.18):dark,scallop?code.eave:cover==='thatch'?code.thatch:0,[[0,0],[L,0],[L,th],[0,th]],lip)
  const right=unit(sub(b,a))
  for(const [s,side] of [[0,right.map(v=>-v)],[1,right]])for(let j=0;j<rows;j++){const p=at(s,j/rows),q=at(s,(j+1)/rows);if(size(sub(p,q))>.02)this.quad([drop(p),drop(q),q,p],dark,0,null,side)}
  // The underside is seen from the street.
  this.quad([drop(at(0,0)),drop(at(1,0)),drop(at(1,1)),drop(at(0,1))].map(p=>add(p,up,-.005)),mix(this.trim??0x8a7a60,ink,.35),0,null,up.map(v=>-v))
  if(big&&this.gutters&&!level&&up[2]>.2){
   const g=add(lip,[0,0,-.4]),z=[0,0,-.02],p=add(add(e0,lip,.02),z),q=add(add(e1,lip,.02),z),r=.075
   this.quad([add(p,[0,0,-r*1.5]),add(q,[0,0,-r*1.5]),add(q,lip,r),add(p,lip,r)],0x6f787b,0,null,unit(g));this.quad([add(p,lip,r),add(q,lip,r),add(q,lip,0),add(p,lip,0)],0x4b5356,0,null,[0,0,1])
  }
 }
 // Thickness of a wall whose outline shows against the sky.
 rim(face,p,back,front,color){
  if(this.solid.level===2)return
  for(let i=1;i<p.length;i++){
   const [a,b]=[p[i-1],p[i]];if(Math.hypot(b[0]-a[0],b[1]-a[1])<.01)continue
   this.quad([face.at(...a,front),face.at(...b,front),face.at(...b,back),face.at(...a,back)],mix(color,ink,.06),0)
  }
  const n=unit(sub(face.at(0,0,-1),face.at(0,0,0)));this.fan(p.map(q=>face.at(...q,back)),mix(color,ink,.2),0,n)
 }
 // A screen of bars with its handrail. The shader leaves the gaps open.
 railing(face,path,h,color,style,closed=true){
  let run=0
  const wood=style==='wood',n=path.length-1,step=this.solid.level&&n>4?2:1
  if(this.solid.level===2)return
  for(let i=0;i<n;i+=step){
   const p=path[i],q=path[Math.min(n,i+step)],length=Math.hypot(...sub(q,p));if(length<.03)continue
   const a=face.at(...p),b=face.at(...q),t=[0,0,h],side=unit(cross(sub(b,a),[0,0,1]))
   this.quad([a,b,add(b,t),add(a,t)],color,wood?code.screen:code.rail,[[run,0],[run+length,0],[run+length,h],[run,h]],side)
   const w=wood?.05:.028,top=wood?.07:.04,c=mix(color,0xffffff,.08)
   const A=[add(a,t),add(b,t)]
   this.quad([add(A[0],side,-w),add(A[1],side,-w),add(A[1],side,w),add(A[0],side,w)],c,0,null,[0,0,1])
   if(!this.solid.level)for(const s of [-1,1])this.quad([add(add(A[0],side,s*w),[0,0,-top]),add(add(A[1],side,s*w),[0,0,-top]),add(A[1],side,s*w),add(A[0],side,s*w)],c,0,null,side.map(v=>v*s))
   run+=length
  }
 }
 // Flower boxes and shrubs: a few leafy tufts with blossoms on top.
 tufts(face,a,b,v,d,bloom,k){
  if(this.solid.level===2)return
  const n=this.solid.level?1:Math.max(2,Math.round((b-a)/.3))
  for(let i=0;i<n;i++){
   const u=a+(b-a)*(i+.5)/n,r=this.solid.level?(b-a)/2:.17+.06*hash(i,k,1),h=.17+.09*hash(i,k,2),c=face.at(u,v+h*.35,d),green=mix(leaf,hash(i,k,3)<.5?0x3f6a35:0x9db45e,.3)
   const ring=[0,1,2,3,4].map(j=>{const t=j*1.2566+hash(i,k);return add(c,[Math.cos(t)*r,Math.sin(t)*r*.72,-.02])}),tip=add(c,[0,0,h]),low=add(c,[0,0,-h*.55])
   for(let j=0;j<5;j++){this.quad([ring[j],ring[(j+1)%5],tip],green,code.foliage,[[0,0],[r,0],[r/2,h]]);if(!this.solid.level)this.quad([ring[(j+1)%5],ring[j],low],mix(green,ink,.2),code.foliage,[[0,0],[r,0],[r/2,h]])}
   if(!this.solid.level)for(let j=0;j<4;j++){const t=hash(i,j,k)*6.283,s=.035+.02*hash(j,i),p=add(c,[Math.cos(t)*r*.62,Math.sin(t)*r*.5,h*(.35+.5*hash(i,j,9))]);this.quad([add(p,[-s,0,0]),add(p,[0,-s,.01]),add(p,[s,0,0]),add(p,[0,s,.02])],mix(bloom,0xffffff,.25*hash(j,k,i)),0,null,[0,-.4,.9])}
  }
 }
 finish(){
  for(const list of this.flats.values())for(const p of list){
   const lift=p.d+(p.level?.006+.009*p.level:0),{face,flat}=p,n=unit(sub(face.at(0,0,1),face.at(0,0,0)))
   if(p.k===code.glass){
    // Panes know their own frame of reference and a number for the lamp inside.
    const [a,b,c,e]=p.box,lamp=Math.round(255*hash(a*3.1,b*1.7,p.d,face.w)),i=flat.map(([u,v])=>this.vertex(face.at(u,v,lift),n,lamp<<16|Math.round(255*(u-a)/(c-a))<<8|Math.round(255*(v-b)/(e-b)),p.k,u,v))
    for(const t of ShapeUtils.triangulateShape(flat.map(q=>new Vector2(...q)),[]))this.index.push(...t.map(j=>i[j]))
    continue
   }
   const all=[flat,...p.holes].flat(),i=all.map(([u,v])=>this.vertex(face.at(u,v,lift),n,p.raw,p.k,u,v))
   if(!p.holes.length&&flat.length===4)this.index.push(i[0],i[1],i[2],i[0],i[2],i[3])
   else for(const t of ShapeUtils.triangulateShape(flat.map(q=>new Vector2(...q)),p.holes.map(h=>h.map(q=>new Vector2(...q)))))this.index.push(...t.map(j=>i[j]))
  }
  return {position:new Int16Array(this.position),normal:new Int8Array(this.normal),color:new Uint8Array(this.color),uv:new Int16Array(this.uv),index:this.count<65536?new Uint16Array(this.index):new Uint32Array(this.index)}
 }
}

// One house of the town. The plot decides the width, the number of storeys and
// which sides are free; the plate decides everything else.
export function houseMesh(style,k,options,level){
 const view=new Solid(level),h=house(style,k,{fine:level?-1:0,...options})
 view.wall=code[h.has('tiledfront')?'azulejo':h.has('boards')?'board':h.has('logs')?'log':walls[h.kind]??'lime']
 view.roof=code[roofs[h.cover]??'tile'];view.trim=h.trim;view.thick=.08;view.sag=0;view.fresh=true
 view.gutters=!['thatch','sod','terrace','gravel','shingle','zinc'].includes(h.cover)&&!['log'].includes(h.kind)
 draw(view,h)
 return {...view.finish(),w:h.wide,D:h.D,H:h.H,R:h.R}
}
