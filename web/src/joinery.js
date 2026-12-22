// A building drawn from the side or the end of another becomes part of
// it: its first bay takes the very edge it leaves from, so both share a
// wall and the roof runs on. A stroke away from that edge adds a wing (an
// L at a corner, a T from the middle) or carries the row on; a stroke
// along a side doubles the depth of the bays it passes; a tap beside a
// house adds one bay. Further than about a bay away, the new building
// stands apart. The wing is straight and square to the building, whatever
// the ground grid around it.
import {distance,heading,move,mix,turn,project,validQuad,overlaps} from './stroke.js'

export const bay=.96
export const deep=.88

function inside(q,p){
 let sign=0
 for(let k=0;k<4;k++){
  const a=q[k],b=q[(k+1)%4],c=(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)
  if(Math.abs(c)<1e-9)continue
  if(sign&&Math.sign(c)!==sign)return false
  sign=Math.sign(c)
 }
 return true
}
// Counter-clockwise, as every other footprint.
function ccw(q){
 let area=0
 for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];area+=a.x*b.z-b.x*a.z}
 return area>0?q:[q[1],q[0],q[3],q[2]]
}
// Outer walls of matching buildings around p: the edge, its outward
// normal and the lot it belongs to.
function walls(space,cells,p,reach,same){
 const out=[]
 space.near(p,o=>{
  if(o.road||!o.l.free||!same(o.cell)||distance(o.l,p)>reach+1.6)return
  const c=o.l.corners,m=mix(mix(c[0],c[2]),mix(c[1],c[3]))
  for(let s=0;s<4;s++){
   const j=o.l.neighbors[s]
   if(j>=0&&same(cells[j]))continue
   const a=c[(s+1)%4],b=c[(s+2)%4],t=heading(a,b)
   let n=t+Math.PI/2
   const e=mix(a,b)
   if(Math.cos(n-heading(m,e))<0)n-=Math.PI
   out.push({i:o.l.i,cell:o.cell,a,b,n,t,d:distance(p,project(p,a,b)),w:distance(a,b),lot:o.l})
  }
 })
 return out
}
function housesAt(space,p,same){
 let hit=null
 space.near(p,o=>{
  if(!o.road&&o.l.free&&same(o.cell)&&inside(o.q,p)){hit=o;return true}
 })
 return hit
}
// Bays out from an edge, each sharing the far side of the previous one.
// Their ridge runs out along the wing. A bay that ends on another
// building's corners takes those very corners, so the two join.
function wing(edge,length,ok,snap,meet=()=>null,unit=bay){
 const {a,b,n}=edge
 const k=Math.max(1,Math.round(length/unit)),step=length/k
 const station=s=>{
  if(!s)return [a,b]
  const m=move(mix(a,b),n,s),w=distance(a,b)/2
  if(edge.target){
   const [u,v]=edge.target
   return [mix(a,u,s/length),mix(b,v,s/length)]
  }
  const t=Math.cos(heading(a,b)-n-Math.PI/2)>0?n+Math.PI/2:n-Math.PI/2
  return [move(m,t,-w),move(m,t,w)]
 }
 const cut=(s0,s1)=>{
  const [u,v]=station(s0),[x,y]=station(s1)
  const q=ccw([u,x,y,v])
  if(s0===0)for(let i=0;i<4;i++)q[i]=distance(q[i],a)<1e-9?a:distance(q[i],b)<1e-9?b:q[i]
  return q
 }
 const quads=[]
 let prev=null
 for(let j=0;j<k;j++){
  let q=cut(j*step,(j+1)*step)
  if(!ok(q)){
   // Stop flush against whatever is in the way, with a shorter last bay
   // if one still fits.
   let lo=0,hi=step
   for(let r=0;r<8;r++){const s=(lo+hi)/2;if(ok(cut(j*step,j*step+s)))lo=s;else hi=s}
   if(lo<.48)break
   q=cut(j*step,j*step+lo)
   const tight=q.map(p=>snap(p)??p)
   quads.push(ok(tight)?tight:q)
   break
  }
  // Consecutive bays share the very same corner objects.
  if(prev)for(let i=0;i<4;i++){const o=prev.find(p=>distance(p,q[i])<1e-9);if(o)q[i]=o}
  quads.push(q);prev=q
 }
 const last=quads.at(-1)
 if(last){
  // Up against a wall of the same building, the last bay takes that
  // wall's two corners: the wing closes onto it.
  const far=[0,1,2,3].filter(i=>last[i]!==a&&last[i]!==b&&!(quads.length>1&&quads.at(-2).includes(last[i])))
  const wall=far.length===2&&meet(last[far[0]],last[far[1]],n)
  if(wall){
   const q=last.slice(),flip=distance(last[far[0]],wall[0])+distance(last[far[1]],wall[1])>distance(last[far[0]],wall[1])+distance(last[far[1]],wall[0])
   q[far[0]]=wall[flip?1:0];q[far[1]]=wall[flip?0:1]
   if(ok(q)){quads[quads.length-1]=q;return quads}
  }
  if(quads.length===k){
   const tight=last.map(p=>snap(p)??p)
   if(tight.some((p,i)=>p!==last[i])&&ok(tight))quads[quads.length-1]=tight
  }
 }
 return quads
}
// Bays alongside a run of outer walls, sharing their corners.
function lining(edges,ok,depth=deep){
 const out=new Map()
 for(const e of edges)for(const v of [e.a,e.b]){
  const key=v.id??(v.x+','+v.z)
  const o=out.get(key)??{v,x:0,z:0,count:0}
  o.x+=Math.cos(e.n);o.z+=Math.sin(e.n);o.count++
  out.set(key,o)
 }
 // Where two walls meet at an angle, the shared corner goes out along
 // their mean normal, far enough to keep the depth on both.
 const far=v=>{
  const o=out.get(v.id??(v.x+','+v.z)),len=Math.hypot(o.x,o.z)
  return move(v,Math.atan2(o.z,o.x),depth/Math.max(.75,len/o.count))
 }
 const quads=[]
 for(const e of edges){
  const q=ccw([e.a,e.b,far(e.b),far(e.a)])
  if(ok(q))quads.push(q)
 }
 return quads
}

// raw: the stroke. Returns {quads,h,kind} or nothing.
// modular: a castle or a manor. Its parts are whole square bays, it can be
// reached from further away, and a new part takes the usual height of the
// parts around instead of repeating a raised keep.
export function attach(space,cells,raw,{ok,same,tap=false,modular=false}){
 const unit=modular?1:bay,depth=modular?1:deep
 const whole=n=>modular?Math.max(1,Math.round(n)):n
 const level=cell=>{
  if(!modular)return cell.h??1
  const count=new Map()
  space.near(raw[0],o=>{if(o.l.free&&same(o.cell)&&distance(o.l,raw[0])<5)count.set(o.cell.h??1,(count.get(o.cell.h??1)??0)+1)})
  return [...count].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0]??cell.h??1
 }
 const first=raw[0],end=raw.at(-1)
 // An outer wall of the same building facing the end of a wing.
 const meet=(p,q,n)=>{
  const m=mix(p,q)
  const e=walls(space,cells,m,.5,same).filter(e=>Math.cos(e.n-n)<-.9&&distance(mix(e.a,e.b),m)<.45&&Math.abs(e.w-distance(p,q))<.35).sort((x,y)=>distance(mix(x.a,x.b),m)-distance(mix(y.a,y.b),m))[0]
  return e?[e.a,e.b]:null
 }
 // A wing that stops less than a bay short of a facing wall of the same
 // building runs on to it.
 const ahead=(edge,length)=>{
  const {a,b,n}=edge,m=mix(a,b),w=distance(a,b)
  let best=null
  for(const e of walls(space,cells,move(m,n,length),1.6,same)){
   if(Math.cos(e.n-n)>-.75||Math.abs(e.w-w)>.48)continue
   const o=mix(e.a,e.b),dx=o.x-m.x,dz=o.z-m.z
   const along=dx*Math.cos(n)+dz*Math.sin(n),aside=Math.abs(-dx*Math.sin(n)+dz*Math.cos(n))
   if(aside>Math.min(.95,along*.34)||along<.48||Math.abs(along-length)>=1)continue
   if(best==null||Math.abs(along-length)<Math.abs(best-length)){
    best=along
    edge.target=distance(a,e.a)+distance(b,e.b)<distance(a,e.b)+distance(b,e.a)?[e.a,e.b]:[e.b,e.a]
   }
  }
  return best??length
 }
 // An existing building corner close to p.
 const snap=p=>{
  let best=null,d=.08
  space.near(p,o=>{
   if(o.road||!o.l.free)return
   for(const v of o.l.corners){const e=distance(v,p);if(e<d){d=e;best=v}}
  })
  return best
 }
 if(tap){
  if(housesAt(space,first,same))return
  // The nearest outer wall within a bay: one more bay against it.
  const grasp=modular?2.4:1
  const best=walls(space,cells,first,grasp,same).filter(e=>e.d<grasp&&Math.cos(e.n-heading(project(first,e.a,e.b),first))>.3).sort((x,y)=>x.d-y.d)[0]
  if(!best)return
  // Beside a long side: the bay doubles the depth. At an end: the row
  // carries on by one bay.
  // A castle reaches out to the pointer with as many bays as it takes.
  const quads=modular?wing(best,ahead(best,whole(best.d+.5)),ok,snap,meet,1):best.w>.92?lining([best],ok):wing(best,bay,ok,snap,meet)
  return quads.length?{quads,h:level(best.cell),kind:'bay'}:undefined
 }
 // From inside a house, the stroke counts from where it leaves it.
 const from=housesAt(space,first,same)
 let k=0
 if(from)while(k<raw.length-1&&housesAt(space,raw[k],same))k++
 const exit=from&&k===raw.length-1?raw[k-1]:raw[k]
 if(!from&&distance(exit,end)<.15)return
 const v=heading(from&&distance(first,end)>1?first:exit,end)
 // Less than about a bay from a wall counts as drawn from it.
 const reach=modular?1.6:1
 const near=walls(space,cells,exit,reach,same).filter(e=>e.d<reach)
 if(!near.length)return
 // Away from a wall: a wing, or the row carried on.
 const away=near.filter(e=>Math.cos(v-e.n)>.55).sort((x,y)=>(x.d-Math.cos(v-x.n)*1.9)-(y.d-Math.cos(v-y.n)*1.9))[0]
 if(away&&Math.cos(v-away.n)>.7){
  // On a bowed facade the local normal can miss the other side of the
  // block. Turn the first bay while keeping its original shared wall.
  const q=away.lot.corners
  if(Math.abs(turn(v-away.n))>.15&&Math.abs(turn(v-away.n))<.78&&
     Math.abs(turn(heading(q[0],q[3])-heading(q[1],q[2])))>.04)away.n=v
  const length=Math.max(0,(end.x-away.a.x)*Math.cos(away.n)+(end.z-away.a.z)*Math.sin(away.n))
  const quads=wing(away,ahead(away,whole(Math.max(length,away.w>.92?depth:unit))),ok,snap,meet,unit)
  return quads.length?{quads,h:level(away.cell),kind:'wing'}:undefined
 }
 // Along a side: every outer wall on that side the stroke passes.
 const side=near.filter(e=>Math.abs(Math.cos(v-e.t))>.8).sort((a,b)=>a.d-b.d)[0]
 if(!side)return
 const span=raw.map(p=>(p.x-side.a.x)*Math.cos(side.t)+(p.z-side.a.z)*Math.sin(side.t))
 const lo=Math.min(...span)-.3,hi=Math.max(...span)+.3
 const run=[]
 const seen=new Set()
 const steps=Math.ceil(distance(exit,end)/.5)
 for(let j=0;j<=steps;j++)for(const e of walls(space,cells,mix(exit,end,j/steps),1,same)){
  const key=e.i+':'+e.t.toFixed(3)
  if(seen.has(key)||Math.cos(e.n-side.n)<.9||e.d>1.1)continue
  const off=(mix(e.a,e.b).x-side.a.x)*Math.cos(side.n)+(mix(e.a,e.b).z-side.a.z)*Math.sin(side.n)
  const at=(mix(e.a,e.b).x-side.a.x)*Math.cos(side.t)+(mix(e.a,e.b).z-side.a.z)*Math.sin(side.t)
  if(Math.abs(off)>.3||at<lo||at>hi)continue
  seen.add(key);run.push(e)
 }
 // Along the end of a row and on past it: a corner bay carries the row
 // on, and the wing turns square from it. Along a longer side, the bays
 // passed are doubled instead.
 const sign=Math.sign(Math.cos(v-side.t))
 const past=sign*((end.x-side.a.x)*Math.cos(side.t)+(end.z-side.a.z)*Math.sin(side.t))-(sign>0?side.w:0)
 if(run.length<=1&&side.w<1.2&&past>.6){
  const corner=wing(side,depth,ok,snap,undefined,unit)
  const q=corner[0]
  if(q&&corner.length===1&&distance(q[0],q[1])>.6){
   const a=sign>0?side.b:side.a
   const b=q.find(p=>p!==side.a&&p!==side.b&&distance(p,move(a,side.n,depth))<1e-6)
   if(b){
    const edge={a,b,n:side.t+(sign>0?0:Math.PI)}
    const turn=wing(edge,ahead(edge,whole(Math.max(past,depth))),ok,snap,meet,unit)
    return {quads:[q,...turn],h:level(side.cell),kind:'corner'}
   }
  }
 }
 const quads=lining(run.length?run:[side],ok,depth)
 return quads.length?{quads,h:level(side.cell),kind:'double'}:undefined
}

// Continue the two side walls to a facing wall or kerb. Intersect them
// separately so an oblique boundary produces a trapezoid, never a wedge.
export function fitEnd(space,q,k,accept,limit=1){
 const j=(k+1)%4,a=q[k],b=q[j],mid=mix(a,b)
 const u=q[(k+3)%4],v=q[(j+1)%4]
 let best,score=limit
 space.near(mid,o=>{
  if(o.cell.tunnel||o.cell.detached||o.cell.id==='pasture'||o.cell.id==='bridge'||distance(mid,o.l)>2.6)return
  for(let s=0;s<4;s++){
   const c=o.q[s],d=o.q[(s+1)%4]
   if(Math.cos(heading(a,b)-heading(c,d))>-.72)continue
   const dx=d.x-c.x,dz=d.z-c.z
   const hit=(p,r)=>{
    const x=p.x-r.x,z=p.z-r.z,det=x*dz-z*dx
    if(Math.abs(det)<1e-5)return
    const f=((c.x-p.x)*dz-(c.z-p.z)*dx)/det
    const gap=f*Math.hypot(x,z)
    if(gap<-.025||gap>=limit)return
    return {x:p.x+f*x,z:p.z+f*z}
   }
   let A=hit(a,u),B=hit(b,v)
   if(!A||!B)continue
   const m=mix(A,B),gap=distance(m,mid)
   if(gap<.004||gap>=score||distance(m,project(m,c,d))>.04)continue
   if(!o.road){
    if(distance(A,d)<.16&&distance(B,c)<.16){A=d;B=c}
    else if(distance(A,project(A,c,d))>.05||distance(B,project(B,c,d))>.05)continue
   }
   const next=q.slice()
   next[k]=A;next[j]=B
   if(!validQuad(next,.34,.78)||distance(...next)<.48||distance(next[2],next[3])<.42||
      Math.max(distance(u,A),distance(v,B))>2.15||!accept(next))continue
   score=gap;best=next
  }
 })
 return best
}

// When the street comes second, update only the exposed ends next to
// its kerbs. Refuse a partial move of a shared wall or a detached house.
export function fitExisting(space,road,allow){
 const candidates=new Map(),changed=[]
 for(const q of road){
  const m=mix(q[0],q[2])
  space.near(m,o=>{
   if(!o.l.free||o.road||o.cell.detached||o.cell.apron||o.cell.zone!=null||
      distance(m,o.l)>2.8||!allow(o.cell))return
   if(!candidates.has(o))candidates.set(o,[])
   candidates.get(o).push({q,l:m,road:true,cell:{}})
  })
 }
 for(const [item,nearby] of candidates){
  const {q,l}=item
  const pavement={near:(_,visit)=>nearby.forEach(visit)}
  for(const k of [1,3]){
   if(q[k].faces.length!==1||q[(k+1)%4].faces.length!==1)continue
   const next=fitEnd(pavement,q,k,r=>!space.near(l,o=>o!==item&&overlaps(r,o.q))&&
    !nearby.some(o=>overlaps(r,o.q))&&!changed.some(o=>overlaps(r,o.q)))
   if(next){changed.push({i:l.i,q:next,h:item.cell.h});break}
  }
 }
 return changed
}
