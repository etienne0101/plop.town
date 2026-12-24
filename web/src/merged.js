// The shared outline of streets that meet too closely for each crossing to
// keep a kerb of its own: twin crossings, sharp forks, a street ending
// inside a junction. The ground is read as a distance field. A disc rolls
// around the union of the streets and rounds every inner corner, then the
// edge is traced once, so no layout can leave a sliver or a crossed kerb.
import {ShapeUtils,Vector2} from 'three'
import {distance,mix} from './stroke.js'

const cell=.085,smallest=.16
// Signed distance to one street, negative on it. Flat at both ends unless
// the street really stops there, where it closes with a round kerb.
function ribbonDistance(line,x,z,from,to,round,lead=0){
 let best=Infinity
 for(let k=1;k<line.length;k++){
  const a=line[k-1],b=line[k]
  if(a.d>=to)break
  const ux=b.x-a.x,uz=b.z-a.z,l=Math.hypot(ux,uz)
  if(l<1e-5)continue
  const cx=ux/l,cz=uz/l
  const along=(x-a.x)*cx+(z-a.z)*cz,end=Math.min(l,to-a.d),start=k===1?from:0
  const t=Math.max(start,Math.min(end,along)),w=a.w+(b.w-a.w)*Math.max(0,Math.min(1,t/l))
  const side=Math.abs((z-a.z)*cx-(x-a.x)*cz)
  const last=end<l-1e-6||k===line.length-1,over=along-end,under=start-along
  let d
  if(last&&round&&over>0)d=Math.hypot(over,side)-Math.min(w,round)
  else if(lead&&k===1&&along<0)d=Math.hypot(along,side)-Math.min(w,lead)
  else{
   const past=Math.max(last?over:over>0?over:-9,under>0||k===1?under:-9),out=side-w
   d=past>0&&out>0?Math.hypot(past,out):Math.max(past,out)
  }
  if(d<best)best=d
 }
 return best
}
function field(arms,share,R,disc,box){
 const {x0,z0,nx,nz}=box,D=new Float32Array(nx*nz),E=new Float32Array(nx*nz),shell=[]
 const lines=arms.map(a=>({...a,line:a.line.map(p=>({...p,w:Math.max(.02,p.w*share(a))}))}))
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const x=x0+i*cell,z=z0+j*cell
  let near=9,cut=9
  if(disc)near=cut=Math.hypot(x-disc.x,z-disc.z)-disc.r
  for(const a of lines){
   cut=Math.min(cut,ribbonDistance(a.line,x,z,-.06,a.cut,(a.round||0)*share(a),a.lead*share(a)))
   near=Math.min(near,a.round?cut:ribbonDistance(a.line,x,z,-.06,a.far,false,a.lead*share(a)))
  }
  D[j*nx+i]=Math.min(near,cut);E[j*nx+i]=cut
  if(near>=R&&near<R+cell*1.6)shell.push(x,z,near)
 }
 const F=new Float32Array(nx*nz)
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const k=j*nx+i,d=D[k]
  let rolled=9
  if(d>-cell*2&&d<R+cell){
   const x=x0+i*cell,z=z0+j*cell
   let h=R
   for(let m=0;m<shell.length;m+=3){
    const u=x-shell[m],v=z-shell[m+1]
    if(Math.abs(u)>R*2||Math.abs(v)>R*2)continue
    h=Math.min(h,Math.sqrt(u*u+v*v)-shell[m+2])
   }
   rolled=Math.max(-h+.012,-(d+.012))
  }
  F[k]=i&&j&&i<nx-1&&j<nz-1?Math.min(E[k],rolled):9
 }
 return F
}
const area=ps=>{let s=0;for(let k=0;k<ps.length;k++){const a=ps[k],b=ps[(k+1)%ps.length];s+=a.x*b.z-b.x*a.z}return s/2}
// Marching squares with the inside on a constant side, chained into loops.
function trace(F,{x0,z0,nx,nz}){
 const next=new Map(),point=new Map()
 const on=(i,j,axis)=>{
  const k=(j*nx+i)*2+axis
  if(!point.has(k)){
   const a=F[j*nx+i],b=axis?F[(j+1)*nx+i]:F[j*nx+i+1],t=Math.max(.02,Math.min(.98,a/(a-b)))
   point.set(k,{x:x0+(i+(axis?0:t))*cell,z:z0+(j+(axis?t:0))*cell})
  }
  return k
 }
 const link=(a,b)=>{if(!next.has(a))next.set(a,[]);next.get(a).push(b)}
 for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
  const a=F[j*nx+i],b=F[j*nx+i+1],c=F[(j+1)*nx+i+1],d=F[(j+1)*nx+i]
  const code=(a<0?1:0)|(b<0?2:0)|(c<0?4:0)|(d<0?8:0)
  if(!code||code===15)continue
  const n=()=>on(i,j,0),e=()=>on(i+1,j,1),s=()=>on(i,j+1,0),w=()=>on(i,j,1)
  switch(code){
   case 1:link(n(),w());break;case 14:link(w(),n());break
   case 2:link(e(),n());break;case 13:link(n(),e());break
   case 4:link(s(),e());break;case 11:link(e(),s());break
   case 8:link(w(),s());break;case 7:link(s(),w());break
   case 3:link(e(),w());break;case 12:link(w(),e());break
   case 6:link(s(),n());break;case 9:link(n(),s());break
   case 5:if(a+b+c+d<0){link(n(),e());link(s(),w())}else{link(n(),w());link(s(),e())}break
   case 10:if(a+b+c+d<0){link(w(),n());link(e(),s())}else{link(e(),n());link(w(),s())}break
  }
 }
 const loops=[]
 for(const start of next.keys()){
  if(!next.get(start).length)continue
  const loop=[];let k=start
  while(next.get(k)?.length){loop.push(point.get(k));k=next.get(k).pop();if(k===start)break}
  if(loop.length>3)loops.push(loop)
 }
 return loops
}
// Straight runs keep two points, bends keep as many as they need.
function simplify(ps,tolerance){
 let far=0,best=0
 for(let k=1;k<ps.length;k++){const d=distance(ps[0],ps[k]);if(d>best){best=d;far=k}}
 const keep=new Set([0,far]),run=[...ps,ps[0]]
 const cut=(a,b)=>{
  let worst=tolerance,at
  const u=run[a],v=run[b],l=distance(u,v)||1
  for(let k=a+1;k<b;k++){
   const e=Math.abs((run[k].x-u.x)*(v.z-u.z)-(run[k].z-u.z)*(v.x-u.x))/l
   if(e>worst){worst=e;at=k}
  }
  if(at){keep.add(at);cut(a,at);cut(at,b)}
 }
 cut(0,far);cut(far,run.length-1)
 return [...keep].sort((a,b)=>a-b).map(k=>ps[k])
}
export const inside=(ps,q)=>{
 let odd=false
 for(let k=0,j=ps.length-1;k<ps.length;j=k++){
  const a=ps[k],b=ps[j]
  if((a.z>q.z)!==(b.z>q.z)&&q.x<(b.x-a.x)*(q.z-a.z)/(b.z-a.z)+a.x)odd=!odd
 }
 return odd
}
function regions(F,box){
 const loops=trace(F,box).map(ps=>({ps:simplify(ps,.0055),a:area(ps)}))
 // The main piece leads; crumbs left beside it are not paved.
 const main=loops.reduce((m,l)=>Math.abs(l.a)>Math.abs(m)?l.a:m,0)
 const outer=loops.filter(l=>l.a*main>0&&Math.abs(l.a)>Math.abs(main)*.08)
 const holes=loops.filter(l=>!outer.includes(l)&&Math.abs(l.a)>smallest)
 return outer.map(({ps})=>{
  const cuts=holes.filter(h=>inside(ps,h.ps[0])).map(h=>h.ps)
  const flat=[ps,...cuts].flat()
  const faces=ShapeUtils.triangulateShape(ps.map(p=>new Vector2(p.x,p.z)),cuts.map(h=>h.map(p=>new Vector2(p.x,p.z)))).map(f=>f.map(k=>flat[k]))
  return {loops:[ps,...cuts],faces}
 })
}
// arms: [{line:[{x,z,w,d}], cut, far, round, lead, share}], disc: {x,z,r}.
// round and lead are the largest radius that closes the end and the start.
export function mergedOutline(arms,disc,R=.42){
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
 const grow=(p,w)=>{x0=Math.min(x0,p.x-w);x1=Math.max(x1,p.x+w);z0=Math.min(z0,p.z-w);z1=Math.max(z1,p.z+w)}
 for(const a of arms)for(const [k,p] of a.line.entries())if(!k||a.line[k-1].d<a.cut)grow(k&&p.d>a.cut?mix(a.line[k-1],p,(a.cut-a.line[k-1].d)/(p.d-a.line[k-1].d)):p,p.w+R+.3+(a.round?p.w:0))
 if(disc)grow(disc,disc.r+R+.3)
 x0-=cell*2;z0-=cell*2
 const box={x0,z0,nx:Math.min(180,Math.ceil((x1-x0)/cell)+3),nz:Math.min(180,Math.ceil((z1-z0)/cell)+3)}
 return {
  outer:regions(field(arms,()=>1,Math.max(.12,R-.11),disc&&{...disc,r:disc.r+.11},box),box),
  inner:regions(field(arms,a=>a.share,R,disc,box),box)
 }
}
