// Tunnels that belong to the hill. The street sinks into a cutting whose
// retaining walls stop at the level of the grass. The arch stands where the
// ground is high enough to cover it, so no portal sticks out of the slope.
// The street surface itself runs through from one end to the other.
import {distance,heading,mix,move} from './stroke.js'
import {ribbon} from './junctions.js'

const headroom=.34
const gap=(sample,p,y)=>sample(p.x,p.z)-y
const cover=(sample,f)=>Math.min(...[0,.5,1].map(v=>gap(sample,mix(f.l,f.r,v),f.y)))

// Height of the street at both ends of a tunnel bay.
export function boreDeck(grid,cells,i,sample){
 const l=grid.lots[i],y=cells[i].point.deck,[a,b,c,d]=l.corners
 const end=(j,p)=>j>=0&&cells[j]?.tunnel?(y+cells[j].point.deck)/2:sample(p.x,p.z)
 return [end(l.neighbors[2],mix(a,d)),end(l.neighbors[0],mix(b,c))]
}
// Every tunnel as a chain of cross sections, whichever way it was drawn.
export function boreRuns(grid,cells,sample){
 const runs=[],seen=new Set()
 const bored=j=>j>=0&&!!cells[j]?.tunnel&&!!grid.lots[j]
 const frames=(i,back)=>{
  const {at,span}=ribbon(grid.lots[i]),[y0,y1]=boreDeck(grid,cells,i,sample),n=Math.max(2,Math.ceil(span/.12)),out=[]
  for(let k=0;k<=n;k++){
   const u=back?1-k/n:k/n,p=at(u,0),q=at(u,1)
   out.push({l:back?q:p,r:back?p:q,y:y0+(y1-y0)*u})
  }
  return out
 }
 for(const key of Object.keys(cells)){
  let i=+key
  if(!bored(i)||seen.has(i))continue
  const ends=grid.lots[i].neighbors
  if(bored(ends[2])&&bored(ends[0]))continue
  let back=bored(ends[2])&&!bored(ends[0]),line=[]
  line.bays=[]
  while(bored(i)&&!seen.has(i)){
   seen.add(i);line.bays.push(i)
   const part=frames(i,back);line.push(...line.length?part.slice(1):part)
   const next=grid.lots[i].neighbors[back?2:0]
   if(!bored(next))break
   back=grid.lots[next].neighbors[0]===i;i=next
  }
  // The approach street already covers its own ground, so the cutting may
  // start a little earlier and leave no tuft of grass on the first kerb.
  const doors=line.bays.flatMap(j=>[0,2].map(k=>grid.lots[j].neighbors[k])).filter(j=>j>=0&&cells[j]&&!cells[j].tunnel)
  line.lead=[line[0],line.at(-1)].map(f=>doors.some(j=>grid.lots[j].corners.some(q=>distance(q,f.l)<.03||distance(q,f.r)<.03)))
  runs.push(line)
 }
 for(const c of Object.values(cells))if(c.over?.tunnel){
  const {points,width}=c.over,n=points.length-1
  runs.push(points.map((p,k)=>{
   const a=points[Math.max(0,k-1)],b=points[Math.min(n,k+1)],t=heading(a,b)+Math.PI/2
   return {l:move(p,t,-width/2),r:move(p,t,width/2),y:p.deck}
  }))
 }
 return runs
}
// Where each cutting ends and the covered part begins. A low rise that
// could not hide an arch stays an open cutting from end to end.
export function mouths(frames,sample){
 const n=frames.length-1,covers=frames.map(f=>cover(sample,f)),peak=Math.max(...covers)
 if(peak<.25)return null
 const need=Math.min(headroom,peak-.002)
 const a=covers.findIndex(v=>v>=need),b=n-covers.slice().reverse().findIndex(v=>v>=need)
 return b-a<2?null:{a,b,crown:need-.05}
}
// Oriented boxes of open cutting: the ground is left out inside them.
export function cuttings(runs,sample){
 const out=[]
 for(const frames of runs){
  const m=mouths(frames,sample),n=frames.length-1
  const box=(i,j)=>{
   const a=mix(frames[i].l,frames[i].r),b=mix(frames[j].l,frames[j].r),t=heading(a,b)
   const half=Math.min(distance(frames[i].l,frames[i].r),distance(frames[j].l,frames[j].r))/2
   out.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,c:Math.cos(t),s:Math.sin(t),long:distance(a,b)/2+.003,half})
   // A narrower strip under the approach leaves its verges untouched.
   for(const [open,p,d] of [[i===0&&frames.lead?.[0],a,-.2],[j===n&&frames.lead?.[1],b,.2]])if(open){
    const o=move(p,t,d);out.push({x:o.x,z:o.z,c:Math.cos(t),s:Math.sin(t),long:.21,half:half-.03})
   }
  }
  for(const [from,to] of m?[[0,m.a],[m.b,n]]:[[0,n]])for(let i=from;i<to;i=Math.min(to,i+6))box(i,Math.min(to,i+6))
 }
 return out
}
// wall(points,tint) draws a two-sided polygon.
export function drawBore(frames,sample,wall){
 const m=mouths(frames,sample),n=frames.length-1
 const xyz=(p,y)=>[p.x,y,p.z],top=p=>sample(p.x,p.z)+.008
 const retain=(i,j)=>{
  const f=frames[i],g=frames[j]
  for(const side of ['l','r']){
   const other=side==='l'?'r':'l',p=f[side],q=g[side]
   const hp=top(p)-f.y,hq=top(q)-g.y
   if(Math.max(hp,hq)<.035)continue
   const a=Math.max(top(p),f.y+.03),b=Math.max(top(q),g.y+.03)
   wall([xyz(p,f.y-.02),xyz(q,g.y-.02),xyz(q,b),xyz(p,a)],i%8<4?0xa19680:0x978c77)
   const o=move(p,heading(f[other],p),.055),w=move(q,heading(g[other],q),.055)
   wall([xyz(p,a+.012),xyz(q,b+.012),xyz(w,Math.max(top(w),b)+.012),xyz(o,Math.max(top(o),a)+.012)],0xcfc3a9)
   wall([xyz(p,a-.018),xyz(q,b-.018),xyz(q,b+.012),xyz(p,a+.012)],0xddd2ba)
  }
 }
 for(const [from,to] of m?[[0,m.a],[m.b,n]]:[[0,n]])for(let i=from;i<to;i=Math.min(to,i+2))retain(i,Math.min(to,i+2))
 if(!m)return
 const spring=m.crown*.5,rise=m.crown-spring
 const arch=(f,grow=0)=>{
  const c=mix(f.l,f.r),half=distance(f.l,f.r)/2,t=heading(f.l,f.r),a=half*.93+grow
  return {c,half,t,a,at:k=>{const v=Math.PI*(1-k/14);return [Math.cos(v)*a,spring+Math.sin(v)*(rise+grow)]}}
 }
 for(const [k,out] of [[m.a,-1],[m.b,1]]){
  const f=frames[k],near=frames[Math.max(0,Math.min(n,k+out))]
  const {c,half,t,at,a}=arch(f),away=heading(c,mix(near.l,near.r))
  const spot=(s,h,d=0)=>{const p=move(move(c,t,s),away,d);return [p.x,f.y+h,p.z]}
  const lid=s=>{const p=move(c,t,s);return Math.max(top(p)-f.y,.03)}
  // The face fills the hill between the arch and the grass above it.
  for(const s of [-1,1])wall([spot(s*half,-.02),spot(s*a,-.02),spot(s*a,lid(s*a)),spot(s*half,lid(s*half))],0x9c917c)
  for(let j=0;j<14;j++){
   const [x,y]=at(j),[u,v]=at(j+1)
   wall([spot(x,y),spot(u,v),spot(u,Math.max(v,lid(u))),spot(x,Math.max(y,lid(x)))],j%2?0x9c917c:0x958a75)
   const outer=arch(f,.045).at,[p,q]=outer(j),[r,w]=outer(j+1)
   wall([spot(x,y,.006),spot(u,v,.006),spot(r,w,.006),spot(p,q,.006)],j%2?0xd9cdb4:0xc9bca2)
  }
  for(const s of [-1,1])wall([spot(s*a,0,.006),spot(s*(a+.045),0,.006),spot(s*(a+.045),spring,.006),spot(s*a,spring,.006)],0xd0c4aa)
  wall([spot(-half,lid(-half)+.012,-.05),spot(half,lid(half)+.012,-.05),spot(half,lid(half)+.012,.012),spot(-half,lid(-half)+.012,.012)],0xddd2ba)
 }
 // The vault runs all the way through and darkens away from daylight.
 for(let i=m.a;i<m.b;i=Math.min(m.b,i+4)){
  const j=Math.min(m.b,i+4),f=frames[i],g=frames[j],A=arch(f),B=arch(g)
  const deep=Math.min(i-m.a,m.b-j),k=Math.max(.1,.62-deep*.055),v=Math.round(150*k)
  const tint=v<<16|Math.round(v*.94)<<8|Math.round(v*.84)
  const spot=(o,y,s,h)=>{const p=move(o.c,o.t,s);return [p.x,y+h,p.z]}
  for(let q=0;q<14;q+=2){
   const [x,h]=A.at(q),[X,H]=A.at(q+2),[u,w]=B.at(q),[U,W]=B.at(q+2)
   wall([spot(A,f.y,x,h),spot(B,g.y,u,w),spot(B,g.y,U,W),spot(A,f.y,X,H)],tint)
  }
  for(const s of [-1,1])wall([spot(A,f.y,s*A.a,-.02),spot(B,g.y,s*B.a,-.02),spot(B,g.y,s*B.a,spring),spot(A,f.y,s*A.a,spring)],tint)
 }
}
