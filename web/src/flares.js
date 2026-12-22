import {distance,heading,move,mix,turn} from './stroke.js'

// Streets open like funnels onto a square or a roundabout. Each pair of
// neighbouring arms gets rounded kerbs: one arc from an arm to the ring,
// or a single rounded nose when the arms are too close to reach it.
const inside=(p,q,gap)=>q.every((a,k)=>{
 const b=q[(k+1)%4]
 return (b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)>-gap*distance(a,b)
})
// Kerbs may touch a garden, never the wall of a house.
export const clearOf=(space,points,gap=.03)=>!space?.near(points[0],o=>{
 if(o.road||!(o.cell.h>0))return false
 const r=(o.r??=Math.max(...o.q.map(v=>distance(v,o.l))))+.1
 return points.some(p=>Math.abs(p.x-o.l.x)<r&&Math.abs(p.z-o.l.z)<r&&inside(p,o.q,gap))
})

function arc(o,r,from,to,steps){
 const s=turn(to-from)
 return Array.from({length:steps+1},(_,k)=>move(o,from+s*k/steps,r))
}
// Kerb of radius f between an arm edge at w from its axis and a circle.
function funnel(p,t,s,w,R,f){
 if(w+f>=R+f-.02)return
 const th=Math.asin((w+f)/(R+f))
 return {th,points:arc(move(p,t+s*th,R+f),f,t-s*Math.PI/2,t+s*th+Math.PI,7)}
}
// Rounded nose between two arms g apart.
function nose(p,t,g,w,v,f){
 const phi=Math.atan2((w+f)*Math.sin(g),v+f+(w+f)*Math.cos(g)),d=(w+f)/Math.sin(phi)
 return {phi,d,points:f?arc(move(p,t+phi,d),f,t-Math.PI/2,t+g+Math.PI/2,9):null}
}
// Returns patches {inner,outer,fan,id,join} and the open part of the ring.
export function flares(node,share,space){
 const {p,r}=node,out=[],open=[]
 const arms=node.arms.map(a=>({...a,t:turn(a.t),inner:a.width*(1-2*share(a.id))})).sort((a,b)=>a.t-b.t)
 const half=a=>Math.asin(Math.min(1,(a.inner+.012)/r))
 for(const a of arms)open.push([a.t,half(a),half(a)])
 arms.forEach((a,k)=>{
  const b=arms[(k+1)%arms.length],g=arms.length<2?Math.PI*2:(b.t-a.t+Math.PI*2)%(Math.PI*2)
  if(g<.2)return
  for(const f of [.46,.34,.24,.15,.08]){
   const u=funnel(p,a.t,1,a.width,r+.11,f),v=funnel(p,b.t,-1,b.width,r+.11,f)
   if(u&&v&&u.th+v.th<=g-.04){
    if(!clearOf(space,[...u.points,...v.points]))continue
    for(const [arm,s,o] of [[a,1,u],[b,-1,v]]){
     const i=funnel(p,arm.t,s,arm.inner,r,f+.11)
     if(!i)continue
     out.push({id:arm.id,outer:o.points,inner:i.points,fan:[move(p,arm.t+s*Math.asin(arm.inner/r),r)]})
     // Tuck the ring kerb under the end of the funnel, without a notch.
     const end=Math.min(o.th,i.th)-.06
     open.push(s>0?[arm.t,0,end]:[arm.t,end,0])
    }
    return
   }
   if(g>2.7)continue
   const c=Math.min(f,.07+g*.3),o=nose(p,a.t,g,a.width,b.width,c)
   if(o.d>6||!clearOf(space,o.points))continue
   const i=nose(p,a.t,g,a.inner,b.inner,c+Math.min(a.width-a.inner,b.width-b.inner)),q=nose(p,a.t,g,a.inner,b.inner,0)
   const side=(arm,s)=>move(p,arm.t+s*Math.asin(Math.min(1,arm.inner/r)),r)
   out.push({id:a.width<b.width?b.id:a.id,outer:o.points,inner:i.points,join:true,
    fan:q.d>r?[move(p,a.t+q.phi,q.d)]:[move(p,a.t+q.phi,r*.9),side(a,1),side(b,-1)]})
   open.push([a.t,0,g])
   return
  }
 })
 const blocked=t=>open.some(([c,lo,hi])=>{const d=turn(t-c);return d>=-lo&&d<=hi||d+Math.PI*2<=hi})
 return {patches:out,kerb:t=>!blocked(t)}
}
