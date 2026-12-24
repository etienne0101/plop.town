// Small leftovers between streets, houses and gardens become planted
// corners. The shape is a morphological closing: a disc of radius R rolls
// over the free ground, and whatever it cannot reach is a pocket. Edges
// therefore follow every kerb and wall, and open sides end in a smooth
// curve instead of a triangle. Pockets are drawn only: they never take a
// lot, so building over one simply recomputes it.
import {distance,heading,mix,move,project} from './stroke.js'
import {isStreet,streetDoor} from './streets.js'
import {isShop} from './commerce.js'
import {roundabout} from './roundabouts.js'

const S=.125,R=.7,n=32,pad=7,W=n+1+2*pad,cap=R+.17,tile=n*S
export const pocketKinds=['garden','paved','trees']
const index=v=>Math.round(v/S)+2048
const place=k=>(k-2048)*S
const hash=k=>{k=Math.imul(k^(k>>>15),0x2c1b3c6d);k=Math.imul(k^(k>>>12),0x297a2d39);return ((k^(k>>>15))>>>0)/4294967296}
// Signed distance to a convex ring, negative inside.
function signed(x,z,q){
 let d=Infinity,sides=0
 for(let k=0;k<q.length;k++){
  const a=q[k],b=q[(k+1)%q.length],u=b.x-a.x,v=b.z-a.z,m=u*u+v*v
  if(m<1e-9){sides=NaN;continue}
  const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/m)),e=Math.hypot(x-a.x-t*u,z-a.z-t*v)
  if(e<d)d=e
  const s=Math.sign(u*(z-a.z)-v*(x-a.x))
  sides+=s
 }
 return Math.abs(sides)>=q.length-.5?-d:d
}
// Streets, buildings, projects and drawn gardens bound the free ground.
function obstacles(grid,cells,yards,nodes,aprons){
 const out=[]
 const add=(q,road,ban=0,ring=null)=>{
  let x=0,z=0,r=0,sig=road?7:3
  for(const p of q){x+=p.x/q.length;z+=p.z/q.length}
  for(const p of q){r=Math.max(r,Math.hypot(p.x-x,p.z-z));sig=Math.imul(sig^Math.round(p.x*200),0x9e3779b1)^Math.round(p.z*200)}
  out.push({q,x,z,r:ring??r,road,ban,ring,sig:Math.imul(sig,0x85ebca6b)^Math.round(ban*9+(ring??0)*100)})
 }
 for(const key in cells){
  const l=grid.lots[key],c=cells[key]
  if(!l||l.empty||c.tunnel)continue
  const road=isStreet(c.id)
  const lifted=c.graded||c.fly||c.trestle||['bridge','quay','port'].includes(c.id)
  add(l.corners,road,lifted?.4:0)
 }
 for(const list of [yards.plots,yards.fronts,yards.paving,yards.lanes??[]])for(const {quad} of list)add(quad,false)
 for(const node of nodes)if(node.r>=.3)add([node.p],true,0,node.r+.11)
 // Rounded kerbs reach a little beyond the plots at each junction.
 for(const t of aprons)add(t,true)
 return out
}
function field(tx,tz,list,sample,wet){
 const D=new Float32Array(W*W).fill(cap),Dr=new Float32Array(W*W).fill(cap),ban=new Float32Array(W*W).fill(9)
 const x0=tx*tile-pad*S,z0=tz*tile-pad*S
 for(const o of list){
  const reach=o.r+cap
  const a=Math.max(0,Math.ceil((o.x-reach-x0)/S)),b=Math.min(W-1,Math.floor((o.x+reach-x0)/S))
  const c=Math.max(0,Math.ceil((o.z-reach-z0)/S)),e=Math.min(W-1,Math.floor((o.z+reach-z0)/S))
  for(let j=c;j<=e;j++)for(let i=a;i<=b;i++){
   const x=x0+i*S,z=z0+j*S,k=j*W+i,far=Math.hypot(x-o.x,z-o.z)
   if(o.ring==null&&far-o.r>=Math.max(D[k],o.road?Dr[k]:0))continue
   const d=o.ring!=null?far-o.ring:signed(x,z,o.q)
   if(d<D[k])D[k]=d
   if(o.road&&d<Dr[k])Dr[k]=d
   if(o.ban&&d-o.ban<ban[k])ban[k]=d-o.ban
  }
 }
 // One ring of disc centres, just beyond R, is enough to sweep the edge.
 const shell=[]
 for(let j=0;j<W;j++)for(let i=0;i<W;i++){const d=D[j*W+i];if(d>=R&&d<cap-.001)shell.push(i*S,j*S,d)}
 const cells=[]
 for(let j=pad;j<=pad+n;j++)for(let i=pad;i<=pad+n;i++){
  const k=j*W+i,d=D[k]
  if(d<=-.2||d>=R)continue
  const x=i*S,z=j*S
  let h=R
  for(let m=0;m<shell.length;m+=3){
   const u=x-shell[m],v=z-shell[m+1]
   if(Math.abs(u)>cap||Math.abs(v)>cap)continue
   const f=Math.sqrt(u*u+v*v)-shell[m+2]
   if(f<h)h=f
  }
  h=Math.min(h-.045,ban[k])
  if(d>0&&h>0){
   const X=x0+x,Z=z0+z,y=sample(X,Z)
   if(wet?.(X,Z)||wet?.(X+.35,Z)||wet?.(X-.35,Z)||wet?.(X,Z+.35)||wet?.(X,Z-.35))h=-.05
   else h=Math.min(h,.62-Math.hypot(sample(X+.2,Z)-y,sample(X,Z+.2)-y)*5)
  }
  cells.push(index(x0+x)+4096*index(z0+z),d,h,Dr[k])
 }
 return cells
}
// A generator, so that a large town spreads its first pass over frames.
export function* pocketPlan(grid,camp,yards,nodes,sample,cache,aprons=[]){
 const {cells}=camp,choices=camp.yards??{}
 const buckets=new Map()
 for(const o of obstacles(grid,cells,yards,nodes,aprons)){
  const reach=o.r+cap
  for(let j=Math.floor((o.z-reach)/tile);j<=Math.floor((o.z+reach)/tile);j++)for(let i=Math.floor((o.x-reach)/tile);i<=Math.floor((o.x+reach)/tile);i++){
   const k=(i+64)*128+j+64
   if(!buckets.has(k))buckets.set(k,[])
   buckets.get(k).push(o)
  }
 }
 const nodesAt=new Map(),used=new Set()
 for(const [k,list] of buckets){
  used.add(k)
  let sig=list.length
  for(const o of list)sig=(sig+o.sig)|0
  let t=cache.get(k)
  if(t?.sig!==sig){
   cache.set(k,t={sig,cells:field((k>>7)-64,(k&127)-64,list,sample,grid.wet)})
   yield
  }
  for(let m=0;m<t.cells.length;m+=4)if(!nodesAt.has(t.cells[m]))nodesAt.set(t.cells[m],{d:t.cells[m+1],h:t.cells[m+2],r:t.cells[m+3],own:null})
 }
 for(const k of cache.keys())if(!used.has(k))cache.delete(k)
 yield
 // Wide hearts first, then the narrow borders join the closest heart.
 const open=v=>v.d>.012&&v.h>0
 const groups=[],queue=[]
 const spread=(from,test)=>{
  for(let m=0;m<from.length;m++){
   const k=from[m],own=nodesAt.get(k).own
   for(const s of [1,-1,4096,-4096]){
    const v=nodesAt.get(k+s)
    if(v&&!v.own&&open(v)&&test(v)){v.own=own;own.nodes.push(k+s);from.push(k+s)}
   }
  }
 }
 const start=(k,v,test,out)=>{
  const g=v.own={nodes:[k]};groups.push(g)
  const from=[k];spread(from,test)
  for(const j of from)out.push(j)
 }
 for(const [k,v] of nodesAt)if(!v.own&&open(v)&&Math.min(v.d,v.h)>.15)start(k,v,v=>Math.min(v.d,v.h)>.15,queue)
 spread(queue,()=>true)
 for(const [k,v] of nodesAt)if(!v.own&&open(v))start(k,v,()=>true,[])
 yield
 const picks=Object.keys(choices).filter(k=>k[0]==='p').map(k=>{const [x,z]=k.slice(1).split(',');return {k,x:+x,z:+z}})
 const out=[]
 for(const g of groups){
  if(g.nodes.length<7)continue
  let best=0,pole=0,sig=g.nodes.length,street=0
  for(const k of g.nodes){
   const v=nodesAt.get(k),e=Math.min(v.d,v.h)
   if(e>best){best=e;pole=k}
   if(v.r<.2)street++
   sig=(sig+Math.imul(k^Math.round(v.d*400),0x9e3779b1)+Math.round(v.h*400))|0
  }
  if(best<.06)continue
  const x=place(pole%4096),z=place(Math.floor(pole/4096))
  let lively=0
  grid.space.near({x,z},o=>{if(distance(o.l,{x,z})<1.5)lively+=o.cell.id==='pedestrian'?1:isShop(o.cell.id)?2:0})
  const near=picks.filter(p=>distance(p,{x,z})<.95).sort((a,b)=>distance(a,{x,z})-distance(b,{x,z}))[0]
  const key=near?.k??'p'+x.toFixed(1)+','+z.toFixed(1)
  const kind=pocketKinds.includes(choices[key])?choices[key]:lively>1&&street>g.nodes.length*.2?'paved':'garden'
  out.push({key,x,z,kind,pocket:true,radius:best,area:g.nodes.length*S*S,street:street>3,nodes:g.nodes,sig:(sig+pocketKinds.indexOf(kind)*77)|0})
 }
 return {pockets:out,at:nodesAt}
}
// Stepping stones from each front door to the kerb across a pocket.
export function doorPaths(grid,cells,at){
 const out=[]
 for(const key in cells){
  const l=grid.lots[key],c=cells[key]
  if(!l?.free||!c.h||isStreet(c.id)||c.zone!=null)continue
  const j=streetDoor(grid,cells,+key),k=j==null?-1:l.neighbors.indexOf(j)
  if(k<0)continue
  const a=l.corners[(k+1)%4],b=l.corners[(k+2)%4],m=mix(a,b),t=heading(a,b)-Math.PI/2
  const probe=move(m,t,.125),v=at.get(index(probe.x)+4096*index(probe.z))
  if(!v||v.d<=0||v.h<=0)continue
  let d=.1
  for(;d<1.3;d+=.06){const p=move(m,t,d);if(grid.space.near(p,o=>o.road&&distance(p,project(p,o.a,o.b))<distance(o.q[0],o.q[3])/2+.02))break}
  if(d<1.3)out.push({a:m,b:move(m,t,d)})
 }
 return out
}
// Triangles of one pocket, cut on the zero line of its distance field.
// emit(x, z, edge distance).
const ring=[0,1,4097,4096]
export function outlinePocket(pocket,at,emit){
 const done=new Set()
 for(const k of pocket.nodes)for(const o of ring){
  const c=k-o
  if(done.has(c))continue
  done.add(c)
  const v=ring.map(s=>at.get(c+s)),level=v.map(p=>p?Math.min(p.d,p.h):-S)
  // Ground shared with a neighbouring pocket goes to the lower corner.
  const owner=v.find(p=>p?.own&&p.d>0&&p.h>0)?.own
  if(owner?.nodes!==pocket.nodes)continue
  const poly=[]
  for(let s=0;s<4;s++){
   const u=(s+1)%4,a=level[s],b=level[u]
   const x=place((c+ring[s])%4096),z=place(Math.floor((c+ring[s])/4096)),x1=place((c+ring[u])%4096),z1=place(Math.floor((c+ring[u])/4096))
   if(a>0)poly.push([x,z,a])
   if(a>0!==b>0){
    // Reach a little under the kerb or the wall, never past a curve.
    const wall=a>0?v[u]?.h>0||!v[u]:v[s]?.h>0||!v[s]
    let t=a/(a-b)
    if(wall)t+=(a>0?1:-1)*.2
    t=Math.max(0,Math.min(1,t))
    poly.push([x+(x1-x)*t,z+(z1-z)*t,0])
   }
  }
  for(let m=1;m+1<poly.length;m++)for(const p of [poly[0],poly[m+1],poly[m]])emit(...p)
 }
}
export const nodePlace=k=>({x:place(k%4096),z:place(Math.floor(k/4096))})
export {hash as pocketHash}
