// A street that cannot be laid exactly as drawn is offered the closest way
// that works, instead of a refusal. Every idea here only prepares strokes:
// the planner checks each of them like any other drawing.
import {distance,heading,mix,move,project} from './stroke.js'
import {halfWidth,length,resample,sideOf} from './streetNet.js'

const right=Math.PI/2,step=.12
// The street that already runs along the stroke at this point, if any.
function beside(space,p,t,w,margin){
 let best=Infinity,hit
 space.near(p,o=>{
  if(!o.road||o.cell.tunnel||Math.abs(Math.cos(o.t-t))<.72)return
  const q=project(p,o.a,o.b),d=distance(p,q)
  if(d<sideOf(o)+w+margin&&d<best&&(distance(q,o.a)>.001&&distance(q,o.b)>.001||d<.6)){best=d;hit={o,q,d}}
 })
 return hit
}
// Cut a stroke where it runs along existing streets. Each part left ends on
// the street it meets, at an angle that leaves room for both pavements.
export function clearRuns(space,points,id,margin=.2){
 const w=halfWidth(id),d=length(points)
 if(d<1)return []
 const ps=resample(points,step),n=ps.length
 const hits=ps.map((p,k)=>beside(space,p,heading(ps[Math.max(0,k-2)],ps[Math.min(n-1,k+2)]),w,margin))
 const runs=[]
 for(let k=0;k<n;){
  if(hits[k]){k++;continue}
  let j=k
  while(j+1<n&&!hits[j+1])j++
  const run=ps.slice(k,j+1)
  // Reach the axis ahead, about as far on as the street is wide.
  const reach=(h,p,t)=>{
   const ahead=Math.sign(Math.cos(h.o.t-t))||1
   return move(h.q,h.o.t,ahead*h.d*.9)
  }
  if(j+1<n)run.push(reach(hits[j+1],ps[j],heading(ps[Math.max(0,j-1)],ps[j+1])))
  if(k>0)run.unshift(reach(hits[k-1],ps[k],heading(ps[Math.min(n-1,k+1)],ps[k-1])))
  if(length(run)>=1.1)runs.push(run)
  k=j+1
 }
 return runs.length===1&&length(runs[0])>d-.05?[]:runs
}
// The same stroke moved sideways, nearest first.
export function besides(points,id){
 const t=heading(points[0],points.at(-1)),w=halfWidth(id)
 return [.3,.6,.95,1.3].flatMap(k=>[1,-1].map(s=>points.map(p=>move(p,t+right,s*k*(w+.35)))))
}
// Stop before whatever stands in the way.
export function shortened(points){
 const d=length(points),ps=resample(points,step)
 return [.8,.6,.42].map(f=>ps.slice(0,Math.max(2,Math.round(ps.length*f)))).filter(q=>length(q)>=1.1||d<1.1)
}
// End a little further along the street it was meant to reach.
export function slid(space,points){
 const end=points.at(-1),out=[]
 let hit
 space.near(end,o=>{
  if(!o.road||o.cell.tunnel)return
  const q=project(end,o.a,o.b),d=distance(end,q)
  if(d<1.4&&(!hit||d<hit.d))hit={d,q,o}
 })
 if(!hit)return out
 for(const s of [.6,-.6,1.2,-1.2]){
  const q=move(hit.q,hit.o.t,s)
  out.push(points.map((p,k)=>mix(p,{x:p.x+q.x-end.x,z:p.z+q.z-end.z},k/(points.length-1))))
 }
 return out
}

// The centre lines of the promenades, one segment per plot.
export function quaySides(cells){
 const out=[]
 for(const k in cells){
  const c=cells[k]
  if(c.id!=='quay'||!c.point)continue
  for(const n of [c.next,c.join])if(cells[n]?.point&&distance(c.point,cells[n].point)>.001)out.push([c.point,cells[n].point])
 }
 return out
}
// A street drawn down to a quay stops at its paving. Without this its last
// bay would cross the promenade as a small bridge, railings included.
export function docked(points,cells,edge=.4){
 const quays=quaySides(cells)
 if(!quays.length||points.length<2)return points
 const foot=p=>{
  let best=Infinity,at
  for(const [a,b] of quays){const q=project(p,a,b),d=distance(p,q);if(d<best){best=d;at=q}}
  return {d:best,q:at}
 }
 const stop=ps=>{
  const end=foot(ps.at(-1))
  if(end.d>.65)return ps
  const fine=resample(ps,.06),k=fine.findIndex(p=>foot(p).d<edge)
  // Stopped just short: reach the paving.
  if(k<0)return [...ps,mix(end.q,ps.at(-1),edge/end.d)]
  const cut=fine.slice(0,k+1)
  return length(cut)<.9?ps:cut
 }
 const head=stop(points),back=head.slice().reverse(),tail=stop(back)
 return tail===back?head:tail.slice().reverse()
}
