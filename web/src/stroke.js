// World units are survey parcels. Input samples and every inferred point
// are independent of camera projection, rendering and save state.
import {S} from './land.js'
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const heading=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x)
export const move=(a,t,d)=>({x:a.x+d*Math.cos(t),z:a.z+d*Math.sin(t)})
export const mix=(a,b,t=.5)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
export const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
const right=Math.PI/2,limit=Math.PI/15
export function project(p,a,b){
 const x=b.x-a.x,z=b.z-a.z
 return mix(a,b,Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1))))
}
export function append(trace,p,epsilon=.035){
 const n=trace.length
 if(n&&distance(trace[n-1],p)<epsilon)return
 // A reversal can skip samples on a fast touch device.
 for(let k=n-2;k>=0&&k>=n-24;k--){
  if(k===0&&n>4)break
  if(distance(trace[k],p)<Math.min(.17,distance(trace[k],trace[n-1])*.6)){
   trace.length=k+1;return
  }
 }
 if(n<512)trace.push(p)
 else trace[n-1]=p
}
// A pause lets the player aim the last point again. A short reversal
// edits the same tail, including when there were few pointer events.
// Keep the prefix unchanged and sample a deliberate new leg normally.
export function appendRoad(s,p,epsilon,time){
 const raw=s.raw,end=raw.at(-1)
 if(distance(end,p)<epsilon)return
 const paused=time-s.lastMove>=180
 s.lastMove=time
 if(raw.length>1&&!s.tip){
  let j=raw.length-2
  while(j>0&&distance(raw[j],end)<.42)j--
  const back=Math.cos(heading(raw[j],end)-heading(end,p))<-.42
  if(paused||back)s.tip={base:raw.slice(),end}
 }
 if(s.tip){
  const {base,end}=s.tip
  let best=.42,at=-1,receding=0,travel=0
  for(let j=base.length-2;j>=0;j--){
   const a=base[j],b=base[j+1],q=project(p,a,b),d=distance(q,p)
   if(d<best){best=d;at=j;receding=travel+distance(q,b)}
   travel+=distance(a,b)
   if(travel>distance(end,p)*1.6+1)break
  }
  const retreat=receding>.05&&at>=0
  if(distance(end,p)<.78||retreat){
   let k=retreat?at:base.length-2
   while(k>0&&distance(base[k],p)<.65)k--
   raw.length=0
   for(let i=0;i<=k;i++)raw.push(base[i])
   if(distance(raw.at(-1),p)>epsilon)raw.push(p)
   if(retreat&&receding>.85)s.tip=null
   return
  }
  s.tip=null
 }
 append(raw,p,epsilon)
}
export function simplify(points,tolerance){
 const out=[points[0]]
 function run(i,j){
  let max=tolerance,index
  for(let k=i+1;k<j;k++){
   const d=distance(points[k],project(points[k],points[i],points[j]))
   if(d>max){index=k;max=d}
  }
  if(index){run(i,index);run(index,j)}
  else out.push(points[j])
 }
 run(0,points.length-1)
 return out
}
function axis(t,ref){
 const delta=turn(t-ref),error=delta-right*Math.round(delta/right)
 return Math.abs(error)<=limit?t-error:t
}
const length=ps=>ps.reduce((d,p,k)=>k?d+distance(ps[k-1],p):0,0)
function circle(points,closed){
 const a=points[0],b=points[Math.floor(points.length*(closed?1/3:.5))],c=closed?points[Math.floor(points.length*2/3)]:points.at(-1)
 const x=b.x-a.x,y=b.z-a.z,u=c.x-a.x,v=c.z-a.z,det=2*(x*v-y*u)
 if(Math.abs(det)<.04)return
 const m=x*x+y*y,n=u*u+v*v
 const o={x:a.x+(m*v-n*y)/det,z:a.z+(x*n-u*m)/det},r=distance(o,a)
 if(r<.48||points.some(p=>Math.abs(distance(o,p)-r)>Math.min(.19,.06*r+.055)))return
 let sweep=0
 const start=heading(o,a)
 for(let k=1;k<points.length;k++)sweep+=turn(heading(o,points[k])-heading(o,points[k-1]))
 if(Math.abs(sweep)<.35||Math.abs(sweep)>6.3||Math.abs(Math.abs(sweep)*r-length(points))>.12*length(points))return
 const count=Math.max(3,Math.ceil(Math.abs(sweep)*r/.32))
 return Array.from({length:count+1},(_,i)=>move(o,start+sweep*i/count,r))
}
export function interpret(raw,ref,alt=false){
 if(raw.length<2)return raw
 const d=length(raw),a=raw[0],last=raw.at(-1)
 if(!alt&&d>=1.6&&distance(a,last)<Math.max(6/S,d*.08)){
  const loop=[...raw.slice(0,-1),a]
  const q=simplify(loop,Math.max(.12,d*.015))
  if(q.length===5&&q.slice(0,4).every((p,i)=>Math.abs(Math.abs(turn(heading(p,q[i+1])-heading(q[(i+3)%4],p)))-right)<=limit)){
   const t=axis(heading(a,q[1]),ref??heading(a,q[1]))
   const u=t+Math.sign(turn(heading(q[1],q[2])-t))*right
   let w=(distance(a,q[1])+distance(q[2],q[3]))/2,h=(distance(a,q[3])+distance(q[1],q[2]))/2
   if(Math.abs(w-h)<=.12*Math.max(w,h))w=h=(w+h)/2
   const b=move(a,t,w)
   return [a,b,move(b,u,h),move(a,u,h),a]
  }
  return circle(loop,true)??q
 }
 const simple=simplify(raw,.065)
 if(alt)return simple
 const angle=heading(a,last)
 if(raw.every(p=>distance(p,project(p,a,last))<=Math.max(.065,.04*d))){
  const t=axis(angle,ref??angle)
  return [a,move(a,t,distance(a,last))]
 }
 const arc=d>=12/S&&raw.length>=5&&circle(raw,false)
 if(arc)return arc
 const out=[a]
 for(let i=1;i<simple.length;i++){
  const p=out.at(-1),b=simple[i],t=heading(p,b),prev=out.length>1?heading(out.at(-2),p):ref
  const bend=Math.abs(turn(t-prev))
  if(i>1&&bend<35*Math.PI/180)out.push(b)
  else out.push(move(p,axis(t,prev??t),distance(p,b)))
 }
 return out
}

// Round a polyline with tangent quadratic joins. The radius is limited
// by both incident lengths to keep short return strokes in order.
export function rounded(path,radius){
 const out=[path[0]]
 for(let i=1;i<path.length-1;i++){
  const a=path[i-1],p=path[i],b=path[i+1]
  const bend=Math.abs(turn(heading(p,b)-heading(a,p)))
  const trim=Math.min(radius*Math.tan(bend/2),distance(a,p)*.48,distance(b,p)*.48)
  if(trim<.035){out.push(p);continue}
  const u=move(p,heading(p,a),trim),v=move(p,heading(p,b),trim)
  for(let k=0;k<=4;k++)out.push(mix(mix(u,p,k/4),mix(p,v,k/4),k/4))
 }
 out.push(path.at(-1))
 return out
}
export function rhythm(d,isolated=false,width=1){
 const gap=isolated?.32:0
 const n=Math.max(1,Math.round((d+gap)/(width+gap)))
 const w=(d-gap*(n-1))/n
 if(w<.48)return []
 if(w>1.3)return Array.from({length:n+1},()=> (d-n*gap)/(n+1))
 return Array.from({length:n},(_,i)=>w+Math.min(.056,w-.48,1.3-w)*Math.sin((i+.5)*2*Math.PI/n))
}
export const corners=flat=>[0,2,4,6].map(i=>({x:flat[i],z:flat[i+1]}))
export const flatten=ring=>ring.flatMap(p=>[p.x,p.z])
export function validQuad(q,min=.2,cos=.709){
 return q.every((p,i)=>{
  const b=q[(i+1)%4],c=q[(i+2)%4],x=b.x-p.x,z=b.z-p.z,u=c.x-b.x,v=c.z-b.z
  return x*v-z*u>1e-6&&distance(p,b)>=min&&Math.abs(x*u+z*v)<=cos*distance(p,b)*distance(b,c)
 })
}
export function overlaps(a,b){
 function outside(p,q){
  for(let i=0;i<4;i++){
   const u=p[i],v=p[(i+1)%4],x=v.x-u.x,z=v.z-u.z
   let apart=true
   for(const r of q)if(x*(r.z-u.z)-z*(r.x-u.x)>.002){apart=false;break}
   if(apart)return true
  }
  return false
 }
 return !outside(a,b)&&!outside(b,a)
}
export function box(p,t,w,h){
 const a=move(p,t,-w/2),b=move(p,t,w/2)
 return [move(a,t-right,h/2),move(b,t-right,h/2),move(b,t+right,h/2),move(a,t+right,h/2)]
}
export function segments(path,{road=false,depth=.88,isolated=false,width=1}={}){
 const result=[],closed=distance(path[0],path.at(-1))<.01
 // Sharp corners own a whole bay. Trim the runs on either side before
 // dividing, so a short leftover cannot turn into a tiny house.
 const breaks=[0],ends=new Map()
 if(!road)for(let i=closed?0:1;i<path.length-1;i++){
  const p=path[i],a=heading(path[i?i-1:path.length-2],p),b=heading(p,path[i+1])
  const bend=turn(b-a)
  if(Math.abs(bend)<.61)continue
  const square=Math.abs(Math.abs(bend)-right)<.02
  const angle=Math.abs(bend)/2
  const trim=square?depth/2:(.46+depth*Math.sin(angle))/(2*Math.cos(angle))
  if(trim>Math.min(distance(path[i?i-1:path.length-2],p),distance(p,path[i+1])))continue
  const u=move(p,a,-trim),v=move(p,b,trim)
  const q=square?box(p,a,depth,depth):[move(u,a-right,depth/2),move(v,b-right,depth/2),move(v,b+right,depth/2),move(u,a+right,depth/2)]
  if(!isolated&&validQuad(q))result.push(q)
  ends.set(i,{u,v})
  if(i)breaks.push(i)
 }
 if(ends.has(0))ends.set(path.length-1,ends.get(0))
 breaks.push(path.length-1)
 for(let j=1;j<breaks.length;j++){
  const lo=breaks[j-1],hi=breaks[j],run=path.slice(lo,hi+1)
  const start=ends.get(lo),end=ends.get(hi)
  if(start)run[0]=start.v
  if(end)run[run.length-1]=end.u
  const d=length(run)
  if(d<.05||d>256)continue
  const widths=road?Array(Math.max(1,Math.round(d/.9))).fill(d/Math.max(1,Math.round(d/.9))):rhythm(d,isolated,width)
  let index=1,offset=0
  function section(s){
   while(index<run.length-1&&offset+distance(run[index-1],run[index])<s-1e-6){
    offset+=distance(run[index-1],run[index]);index++
   }
   const a=run[index-1],b=run[index],p=mix(a,b,Math.max(0,Math.min(1,(s-offset)/(distance(a,b)||1))))
   let t=heading(a,b)
   if(index<run.length-1&&distance(b,p)<.001)t+=turn(heading(b,run[index+1])-t)/2
   if(closed&&!ends.size&&(s<.001||s>d-.001))t=heading(run.at(-2),run[1])
   return [move(p,t-right,depth/2),move(p,t+right,depth/2)]
  }
  let s=0,prev=section(0)
  for(const w of widths){
   if(isolated&&s)prev=section(s)
   const next=section(s+w)
   const q=[prev[0],next[0],next[1],prev[1]]
   if(isolated){
    const a=mix(...prev),b=mix(...next)
    result.push(box(mix(a,b),heading(a,b),w,depth))
   }else result.push(q)
   prev=next;s+=w+(isolated?.32:0)
  }
 }
 return result
}
