// Work in the two axes of the drag. Each side is a piecewise linear
// function of distance along it. Keep the rectangular topology so that
// paths, crop rows, project costs and old saves need no special cases.
import {distance,heading,mix,project,validQuad} from './stroke.js'
import {canArch} from './game.js'

const neighbour=o=>!o.cell.tunnel&&(o.road||canArch(o.cell)||o.cell.id==='wall')
const reach=.59
export function fitPlot(space,{width:w,depth:d,shapes}){
 const origin=shapes[0][0],t=heading(...shapes[0]),c=Math.cos(t),s=Math.sin(t)
 const point=(x,z)=>({x:origin.x+x*c-z*s,z:origin.z+x*s+z*c})
 const local=p=>[(p.x-origin.x)*c+(p.z-origin.z)*s,(p.z-origin.z)*c-(p.x-origin.x)*s]
 const sides=[w,d,w,d].map(n=>({n,offset:Array(n+1).fill(-Infinity),tips:[]}))
 const nearby=new Set()
 for(const [k,q] of shapes.entries()){
  if(k>=w&&k<w*(d-1)&&k%w&&k%w<w-1)continue
  space.near(q[0],o=>{if(neighbour(o))nearby.add(o)})
 }
 let changed=false
 for(const o of nearby){
  const q=o.q.map(local)
  const x=q.map(p=>p[0]),z=q.map(p=>p[1])
  const depths=[Math.max(...z),w-Math.min(...x),d-Math.min(...z),Math.max(...x)]
  const h=Math.min(...depths)
  if(h < -.95||h>1.65)continue
  // A continuing kerb near a corner belongs to the parallel side,
  // even if its end cap is closer to the perpendicular edge.
  const axis=Math.abs(Math.cos(o.t-t))>.8?0:Math.abs(Math.sin(o.t-t))>.8?1:-1
  const aligned=axis<0?-1:depths[axis]<depths[axis+2]?axis:axis+2
  const k=o.road&&aligned>=0&&depths[aligned]<h+.68?aligned:depths.indexOf(h)
  const {n,offset,tips}=sides[k]
  const edge=q.map(([x,z])=>[[x,z],[z,w-x],[x,d-z],[z,x]][k])
  const clearance=o.road?.035:.016
  for(let j=0;j<4;j++){
   const [a,b]=edge[j],[u,v]=edge[(j+1)%4]
   if(a>=0&&a<=n)tips.push([a,b+clearance])
   if(Math.abs(a-u)<1e-8)continue
   const start=Math.max(0,Math.ceil(Math.min(a,u)-1e-6)),end=Math.min(n,Math.floor(Math.max(a,u)+1e-6))
   for(let i=start;i<=end;i++){
    const y=b+(v-b)*(i-a)/(u-a)
    if(y>=-.95)offset[i]=Math.max(offset[i],y+clearance)
   }
  }
 }
 for(const {offset,n,tips} of sides){
  for(let i=0;i<=n;i++){
   const v=offset[i]
   if(!Number.isFinite(v)||v < -reach&&![offset[i-1],offset[i+1]].some(y=>y>=-reach&&y<0))offset[i]=0
  }
  // A corner between two samples can stick through their chord. Move
  // both ends just far enough to leave the whole obstacle outside.
  for(const [x,y] of tips){
   const i=Math.min(n-1,Math.floor(x)),u=x-i
   const miss=y-offset[i]*(1-u)-offset[i+1]*u
   if(miss<=0)continue
   const scale=miss/((1-u)**2+u*u)
   offset[i]+=scale*(1-u);offset[i+1]+=scale*u
  }
  for(let i=1;i<=n;i++)offset[i]=Math.max(offset[i],offset[i-1]-.62)
  for(let i=n-1;i>=0;i--)offset[i]=Math.max(offset[i],offset[i+1]-.62)
  if(offset.some(v=>Math.abs(v)>.001))changed=true
 }
 if(!changed)return
 function inset(k,x){
  const {offset,n}=sides[k]
  x=Math.max(0,Math.min(n,x))
  const i=Math.min(n-1,Math.floor(x))
  return offset[i]+(offset[i+1]-offset[i])*(x-i)
 }
 const points=[],fitted=[]
 for(let j=0;j<=d;j++)for(let i=0;i<=w;i++){
  let x=i,z=j
  // Solve the two adjoining edges together at a street corner.
  for(let k=0;k<6;k++){
   x=i+(1-i/w)*inset(3,z)-i/w*inset(1,z)
   z=j+(1-j/d)*inset(0,x)-j/d*inset(2,x)
  }
  const p=point(x,z),l=points.length
  if(i&&j){
   const q=[points[l-w-2],points[l-w-1],p,points[l-1]]
   if(!validQuad(q,.28,.98))return
   fitted.push(q)
  }
  points.push(p)
 }
 return fitted
}

// A kerb or facade rarely shares the exact endpoints of a garden bay.
// Detect it from the outside, without creating fake topology or doors.
export function contact(space,a,b){
 if(!space)return
 const t=heading(a,b),p=mix(a,b)
 let result,best=.205
 space.near(p,o=>{
  if(!neighbour(o)||distance(p,o.l)>2.4)return
  for(let k=0;k<4;k++){
   const u=o.q[k],v=o.q[(k+1)%4]
   if(Math.cos(t-heading(u,v))>-.78)continue
   const q=project(p,u,v),d=distance(p,q)
   if(d>=best)continue
   best=d
   result=o.road?'street':o.cell.id==='wall'?'wall':'house'
  }
 })
 return result
}

// Trace only exposed edges. Split at a corner or change of neighbour,
// putting one entrance in each continuous run, never one per tile.
export function borders(grid,lots,level){
 const starts=new Map(),ends=new Map(),edges=[]
 for(const i of lots){
  const l=grid.lots[i]
  if(!l.free)continue
  for(let k=0;k<4;k++){
   if(lots.has(l.neighbors[(k+3)%4]))continue
   const a=l.corners[k],b=l.corners[(k+1)%4],kind=contact(grid.space,a,b)
   if(!kind)continue
   const e={a,b,i,kind,level:level?.get(i)}
   starts.set(a,e);ends.set(b,e);edges.push(e)
  }
 }
 const joins=(u,v)=>u&&v&&u.kind===v.kind&&Math.cos(heading(u.a,u.b)-heading(v.a,v.b))>.67
 function run(e){
  const chain=[]
  while(e&&!e.seen){
   chain.push(e);e.seen=true
   const next=starts.get(e.b)
   e=joins(e,next)?next:null
  }
  if(!chain.length||chain[0].kind==='wall')return
  const middle=chain[Math.floor(chain.length/2)]
  middle.gate=distance(middle.a,middle.b)>.36
 }
 for(const e of edges)if(!joins(ends.get(e.a),e))run(e)
 for(const e of edges)if(!e.seen)run(e)
 return edges
}
