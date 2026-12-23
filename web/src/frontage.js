// Houses stand on the edge of the pavement. A drag along a street gives a
// row whose facades follow that edge, curved or straight; a tap fills the
// gap it lands in or joins the nearest neighbour. Bays share their
// corners, so roofs run on, and a bay narrows its depth before it would
// overlap anything behind it.
import {distance,heading,move,mix,turn,project,validQuad,overlaps} from './stroke.js'
import {nearestStreet,sideOf,resample,length} from './streetNet.js'

const right=Math.PI/2
export const houseDepth=.88
const step=.1

// The pavement edge on one side of a street lot. Free lots give their
// exact side edge, so facades and kerbs share the same line.
function frontOf(o,p,side,extend=false){
 if(o.l.free){
  let [a,b]=side>0?[o.q[3],o.q[2]]:[o.q[0],o.q[1]]
  if(extend){const t=heading(a,b);a=move(a,t,-40);b=move(b,t,40)}
  return project(p,a,b)
 }
 return move(o.p,o.t+right,side*sideOf(o))
}
// Follow the street the stroke runs along. Keep to the same straight line
// through a junction unless the stroke clearly turns onto the other street.
function follow(space,raw,reach){
 const samples=resample(raw,step),out=[]
 let prev
 for(const p of samples){
  let o=nearestStreet(space,p,reach)
  if(prev){
   const q=project(p,move(prev.p,prev.t,-40),move(prev.p,prev.t,40))
   const keep=distance(p,q)<(o?o.d:reach)+.32
   if(!o||keep&&Math.abs(Math.cos(o.t-prev.t))<.85)o={...prev,p:q,d:distance(p,q),kept:true}
  }
  if(!o){out.push(null);prev=null;continue}
  const n=o.t+right
  out.push({off:(p.x-o.p.x)*Math.cos(n)+(p.z-o.p.z)*Math.sin(n),street:o,p})
  prev=o
 }
 // A stroke drawn on the street itself wavers across its axis: each
 // sample takes the side most of the stroke around it keeps to, and
 // while it stays on the carriageway it keeps the side it had.
 let last=null
 for(let i=0;i<out.length;i++){
  const s=out[i]
  if(!s){last=null;continue}
  const c=last&&Math.cos(s.street.t-last.street.t)
  if(last&&Math.abs(c)>.85&&Math.abs(s.off)<sideOf(s.street)*.7){s.side=last.side*Math.sign(c);last=s;continue}
  let sum=0
  for(let j=Math.max(0,i-24);j<=Math.min(out.length-1,i+24);j++){
   const o=out[j],k=o&&Math.cos(o.street.t-s.street.t)
   if(o&&Math.abs(k)>.85)sum+=o.off*Math.sign(k)
  }
  s.side=Math.sign(sum)||Math.sign(s.off)||1
  last=s
 }
 for(const s of out)if(s)s.f=frontOf(s.street,s.p,s.side,s.street.kept)
 return out
}
// Split where the frontage jumps, which is where the stroke turns a
// corner or leaves the street.
function runs(samples){
 const out=[]
 let run=[]
 for(const s of samples){
  const last=run.at(-1)
  if(!s||last&&(distance(last.f,s.f)>.45||last.side!==s.side&&last.street.l===s.street.l)){
   if(run.length>1)out.push(run)
   run=s?[s]:[]
   continue
  }
  if(!last||distance(last.f,s.f)>.015)run.push(s)
 }
 if(run.length>1)out.push(run)
 return out
}
// Unit normals pointing away from the street, averaged over neighbours so
// the back of a bend is smooth.
function normals(points,side){
 const raw=points.map((p,i)=>{
  const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)]
  return heading(a,b)+side*right
 })
 return raw.map((t,i)=>{
  let x=0,z=0
  for(let k=-2;k<=2;k++){
   const u=raw[Math.max(0,Math.min(raw.length-1,i+k))]
   x+=Math.cos(u);z+=Math.sin(u)
  }
  return Math.atan2(z,x)
 })
}
function strip(f,t,n,d,half=.045){
 const a=move(f,t,-half),b=move(f,t,half)
 return [move(a,n,.03),move(b,n,.03),move(b,n,d),move(a,n,d)]
}
// Counter-clockwise, front edge first.
function ccw(q){
 let area=0
 for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];area+=a.x*b.z-b.x*a.z}
 return area>0?q:[q[1],q[0],q[3],q[2]]
}
// Equal widths with a gentle rhythm, never under .55 at the front nor
// under .45 at the back.
function widths(backAt,from,to,joints=[],unit=.98){
 const L=to-from
 if(L<.55)return []
 let n=Math.max(1,Math.round(L/unit))
 const fits=k=>{
  let narrow=0
  for(let i=0;i<k;i++){
   const a=from+L*i/k,b=from+L*(i+1)/k
   if(distance(backAt(a),backAt(b))<.45)narrow++
  }
  return L/k>=.55&&narrow<=Math.max(0,k-2)/3
 }
 while(n>1&&!fits(n))n--
 const cuts=[from]
 for(let i=1;i<n;i++){
  // Party walls meet the kerb where the street lots meet, when close.
  let s=from+L*i/n+Math.sin(i*2.1)*Math.min(.05,L/n*.06)
  const j=joints.find(j=>Math.abs(j-s)<Math.min(.22,L/n*.3)*(unit<.9?.3:1))
  if(j!=null)s=j
  cuts.push(s)
 }
 cuts.push(to)
 return cuts
}

// ok(q) tells whether a footprint is buildable. Returns quads, or nothing
// when the stroke is not along a street.
export function frontRow(space,raw,{ok,opposite=false,isolated=false,tap=false,depth=houseDepth,width=1,setback=0}){
 const reach=1.9
 const start=nearestStreet(space,raw[0],reach)
 if(!start)return
 let path=raw
 // Less than a house short of a corner, a neighbour or the end of the
 // street, the row goes all the way: the last bay takes the rest.
 const spare=1.05
 if(tap){
  // A tap means "the gap here": scan the frontage either way from it.
  path=[move(raw[0],start.t,-2.6),move(raw[0],start.t,2.6)]
 }else{
  const k=Math.min(raw.length-1,6),t0=heading(raw[k],raw[0]),t1=heading(raw[raw.length-1-k],raw.at(-1))
  path=[move(raw[0],t0,spare),...raw,move(raw.at(-1),t1,spare)]
 }
 const samples=follow(space,path,reach)
 if(tap){
  const side=Math.sign((raw[0].x-start.p.x)*Math.cos(start.t+right)+(raw[0].z-start.p.z)*Math.sin(start.t+right))||1
  for(const s of samples)if(s)s.side=side,s.f=frontOf(s.street,s.street.p,side,s.street.kept)
 }
 if(opposite)for(const s of samples)if(s){
  s.side*=-1;s.f=frontOf(s.street,s.p,s.side,s.street.kept)
 }
 const quads=[],bad=[],graze=new Map(),all=runs(samples),runCount=all.length
 // At a bend the scan may meet multiple disjoint streets. A tap fills
 // just the closest gap, even if there is room for two narrow bays.
 if(tap&&all.length>1){
  const miss=run=>Math.min(...run.map(s=>distance(raw[0],s.f)))
  all.sort((a,b)=>miss(a)-miss(b))
  all.length=1
 }
 for(const run of all){
  const pts=resample(run.map(s=>s.f),step)
  if(pts.length<2)continue
  const side=run[0].side,ns=normals(pts,side)
  const ss=[0]
  for(let i=1;i<pts.length;i++)ss.push(ss[i-1]+distance(pts[i-1],pts[i]))
  const edges=[...new Set(run.map(s=>s.street.l.free&&!s.street.kept?s.street:null).filter(Boolean))].map(o=>side>0?[o.q[3],o.q[2]]:[o.q[0],o.q[1]])
  // Put a facade corner exactly back on the kerb line it came from.
  const onKerb=p=>{
   let best=p,d=.03
   for(const [a,b] of edges){const q=project(p,a,b),e=distance(p,q);if(e<d){d=e;best=q}}
   return best
  }
  const joints=[]
  for(const o of new Set(run.map(s=>s.street.l.free?s.street:null).filter(Boolean)))for(const v of side>0?[o.q[3],o.q[2]]:[o.q[0],o.q[1]]){
   let best=0
   for(let i=1;i<pts.length;i++)if(distance(pts[i],v)<distance(pts[best],v))best=i
   if(distance(pts[best],v)<.06)joints.push(ss[best])
  }
  const t=i=>heading(pts[Math.max(0,i-1)],pts[Math.min(pts.length-1,i+1)])
  // Usable depth at each sample: shrink before an obstacle, keep a small
  // lane behind the bay when another row's back is close.
  const deep=pts.map((f,i)=>{
   for(const d of depth>1?[depth,1.3,1.1,.88,.76,.64,.54]:[depth,.76,.64,.54]){
    if(ok(strip(move(f,ns[i],setback),t(i),ns[i],d)))return d===depth?d:Math.max(.5,d-.06)
   }
   return 0
  })
  const valid=deep.map(d=>d>=.5)
  const at=(s,d)=>{
   let k=1
   while(k<ss.length-1&&ss[k]<s)k++
   const f=(s-ss[k-1])/((ss[k]-ss[k-1])||1)
   const p=mix(pts[k-1],pts[k],f),u=ns[k-1]+turn(ns[k]-ns[k-1])*f
   return {p,n:u,d:d??Math.min(deep[k-1]||deep[k],deep[k]||deep[k-1])}
  }
  // Intervals of buildable frontage.
  const intervals=[]
  for(let i=0;i<pts.length;i++){
   if(!valid[i])continue
   let j=i
   while(j+1<pts.length&&valid[j+1])j++
   intervals.push([ss[i]+(i?step*.5:0),ss[j]-(j<pts.length-1?step*.5:0),i,j])
   i=j
  }
  let chosen=intervals
  if(!tap){
   // Where the stroke itself began and ended along this run.
   const ends=[raw[0],raw.at(-1)].map(e=>{let k=0;for(let i=1;i<pts.length;i++)if(distance(pts[i],e)<distance(pts[k],e))k=i;return ss[k]})
   const A=Math.min(...ends),B=Math.max(...ends),total=ss.at(-1)
   // The run reaches the end of the extra length: nothing stopped it.
   const openStart=run===all[0]&&samples[0]===run[0],openEnd=run===all.at(-1)&&samples.at(-1)===run.at(-1)
   chosen=intervals.map(([a,b,i,j])=>{
    // Stopped by something within the extra length: fill up to it.
    if(a<A&&(a<=step&&openStart||a<A-spare))a=A
    if(b>B&&(b>=total-step&&openEnd||b>B+spare))b=B
    return [a,b,i,j]
   }).filter(([a,b])=>b-a>.05&&b>A&&a<B)
  }
  if(tap){
   const s=ss[pts.reduce((best,p,i)=>distance(p,raw[0])<distance(pts[best],raw[0])?i:best,0)]
   const hit=intervals.find(([a,b])=>s>=a-.2&&s<=b+.2)
   if(!hit)return {quads:[],bad:[strip(at(s).p,0,0,.5)],side}
   let [a,b]=hit
   if(b-a>1.5*Math.min(1,width)){
    // Join a neighbour within four metres, otherwise centre on the tap.
    const w=.96*Math.min(1,width)
    if(s-a<.33+w/2)b=a+w
    else if(b-s<.33+w/2)a=b-w
    else{a=s-w/2;b=s+w/2}
   }
   chosen=[[a,b]]
  }
  for(const [a,b] of chosen){
   if(isolated){
    const w=.78,gap=.36,d=Math.min(.68,depth*.8),set=.16
    const n=Math.floor((b-a+gap)/(w+gap))
    if(n<1){bad.push(strip(at((a+b)/2).p,0,0,.4));continue}
    let s=a+((b-a+gap)-n*(w+gap))/2+w/2
    for(let k=0;k<n;k++,s+=w+gap){
     const {p,n:u}=at(s),tt=u-side*right
     const c=move(p,u,set+d/2)
     const q=ccw([move(move(c,tt,-w/2),u,-d/2),move(move(c,tt,w/2),u,-d/2),move(move(c,tt,w/2),u,d/2),move(move(c,tt,-w/2),u,d/2)])
     if(ok(q)&&validQuad(q,.2,.708))quads.push(q)
     else bad.push(q)
    }
    continue
   }
   const backAt=s=>{const o=at(s);return move(o.p,o.n,o.d)}
   const cuts=tap&&b-a>=.48?[a,b]:widths(backAt,a,b,joints,.98*Math.min(1,width))
   if(!cuts.length){if(chosen.length===1&&runCount===1)bad.push(strip(at((a+b)/2).p,0,0,.4));continue}
   // Each cut has one depth, the smaller of the two bays it separates.
   const bayDepth=[]
   for(let k=1;k<cuts.length;k++){
    let d=Infinity
    for(let s=cuts[k-1];s<=cuts[k]+1e-6;s+=step*.5)d=Math.min(d,at(Math.min(s,cuts[k])).d)
    bayDepth.push(d)
   }
   const corner=cuts.map((s,k)=>{
    const o=at(s),d=Math.min(bayDepth[k-1]??Infinity,bayDepth[k]??Infinity),p=move(onKerb(o.p),o.n,setback)
    return [p,move(p,o.n,d)]
   })
   for(let k=1;k<cuts.length;k++){
    const [f0,b0]=corner[k-1],[f1,b1]=corner[k]
    let q=ccw([f0,f1,b1,b0])
    if(!validQuad(q,.2,.82)){
     // Round a corner: the bay keeps its front and takes a square back,
     // as shallow as needed to clear its neighbours.
     const t=heading(f0,f1),u=t+side*right,d0=bayDepth[k-1]
     for(const d of [d0,d0*.8,.6,.5]){
      const r=ccw([f0,f1,move(f1,u,d),move(f0,u,d)])
      if(!quads.some(o=>overlaps(o,r))&&!(corner[k+1]&&overlaps(r,ccw([f1,corner[k+1][0],corner[k+1][1],b1])))){q=r;break}
     }
    }
    // How far the kerb bulges past the facade line on the outside of a
    // bend: the site test tolerates that much overlap with the street.
    const t=heading(q[0],q[1]),u=t+right
    let bulge=0
    for(let i=0;i<pts.length;i++)if(ss[i]>cuts[k-1]&&ss[i]<cuts[k]){
     bulge=Math.max(bulge,(pts[i].x-q[0].x)*Math.cos(u)+(pts[i].z-q[0].z)*Math.sin(u))
    }
    graze.set(q,Math.min(.16,bulge+.03))
    if(validQuad(q,.2,.82)&&ok(q,graze.get(q)))quads.push(q)
    else bad.push(q)
   }
  }
 }
 const s0=samples.find(Boolean)
 return {quads,bad,graze,side:s0?.side??1}
}

// Match all four kerbs before moving a closed court. Two extra samples
// on each side keep a short crossing from being mistaken for a frontage.
export function streetBlock(space,control,setback){
 const middle=mix(control[0],control[2]),lines=[]
 for(let i=0;i<4;i++){
  const a=control[i],b=control[i+1],t=heading(a,b)
  const along=o=>Math.abs(Math.cos(t-o.t))>.975
  const hit=nearestStreet(space,mix(a,b),1.85,along)
  if(!hit)return
  let n=hit.t+right
  if(Math.cos(n-heading(hit.p,middle))<0)n+=Math.PI
  const signed=p=>(p.x-hit.p.x)*Math.cos(n)+(p.z-hit.p.z)*Math.sin(n)
  if(signed(middle)<sideOf(hit)+houseDepth)return
  for(const f of [.23,.77]){
   const side=nearestStreet(space,mix(a,b,f),1.85,along)
   if(!side||Math.abs(signed(side.p))>.09)return
  }
  lines.push({p:move(hit.p,n,sideOf(hit)+houseDepth/2+setback),t:hit.t})
 }
 const corners=[]
 for(let i=0;i<4;i++){
  const {p,t}=lines[i],other=lines[(i+3)%4],u=other.t+right
  const d=((other.p.x-p.x)*Math.cos(u)+(other.p.z-p.z)*Math.sin(u))/Math.cos(t-u)
  const corner=move(p,t,d)
  if(distance(corner,control[i])>2.1)return
  corners.push(corner)
 }
 return [...corners,corners[0]]
}
