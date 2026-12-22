// Score geometry in terrain units. A candidate supplies its own placement
// and pricing function. Trying a second interpretation must never edit a town.
import {distance,heading,move,turn,project} from './stroke.js'

// Where a proposal stands, to compare it with the one shown just before.
export function standing(d){
 const all=d.good?.length?d.good:d.bad
 if(!all?.length)return
 let x=0,z=0
 for(const q of all)for(const p of q){x+=p.x;z+=p.z}
 const n=all.reduce((n,q)=>n+q.length,0)
 return {x:x/n,z:z/n}
}
export function resolveIntent(options,previous,tip){
 // Between two readings that fit about as well, stay with the one already
 // under the pointer: a preview should follow the hand, not leap around it.
 const last=previous?.intent,moved=last?.tip&&tip?distance(last.tip,tip):Infinity
 const leap=d=>{
  if(!last?.at||moved>.9||d.error)return 0
  const at=standing(d)
  return at?Math.min(.34,.45*Math.max(0,distance(at,last.at)-moved-.12)):0
 }
 let best,score=-Infinity
 for(const {kind,miss=0,regularity=1,plan} of options){
  const fit=regularity-miss+(kind===previous?.intent?.kind ? .12 : 0)
  if(fit<=score)continue
  const d=plan()
  if(!d)continue
  const blocked=d.bad.length/Math.max(1,d.good.length+d.bad.length)
  const value=fit-(d.error?100:0)-blocked*2-(d.alternative ? .16 : 0)-leap(d)
  if(value<=score)continue
  score=value
  d.intent={kind,score,miss}
  best=d
 }
 return best
}

// Sample a closed outline by length, independent of event frequency or
// where on the loop the player started. Compare the four corner turns
// with the radial residual. A bowed side alone is weak evidence of a ring.
export function quadrangle(loop,ref){
 const n=loop.length
 if(n<8)return
 const pts=Array.from({length:64},(_,i)=>loop[Math.floor(i*n/64)])
 const at=k=>pts[(k+64)%64]
 let best
 for(let i=0;i<16;i++){
  const v=[i,i+16,i+32,i+48]
  let x=0,z=0
  for(const k of v){
   const t=heading(at(k),at(k+16))
   x+=Math.cos(4*t);z+=Math.sin(4*t)
  }
  if(Math.hypot(x,z)<2.7)continue
  const t=Math.atan2(z,x)/4
  const u=Math.cos(t),w=Math.sin(t)
  let lo=Infinity,hi=-Infinity,bottom=Infinity,top=-Infinity
  for(const k of v){
   const p=at(k),a=p.x*u+p.z*w,b=p.z*u-p.x*w
   lo=Math.min(lo,a);hi=Math.max(hi,a);bottom=Math.min(bottom,b);top=Math.max(top,b)
  }
  let a=(hi-lo)/2,b=(top-bottom)/2
  if(Math.min(a,b)<.67)continue
  const c={x:((lo+hi)*u-(bottom+top)*w)/2,z:((lo+hi)*w+(bottom+top)*u)/2}
  const indices=[]
  let bend=0,miss=0
  for(const [dx,dz] of [[-a,-b],[a,-b],[a,b],[-a,b]]){
   const q={x:c.x+dx*u-dz*w,z:c.z+dx*w+dz*u}
   let j=0
   for(let k=1;k<64;k++)if(distance(q,pts[k])<distance(q,pts[j]))j=k
   const angle=Math.abs(turn(heading(at(j),at(j+3))-heading(at(j-3),at(j))))
   bend+=Math.min(angle,1.5)/4
   indices.push(j)
  }
  for(const p of pts){
   const dx=p.x-c.x,dz=p.z-c.z
   miss+=Math.min(Math.abs(Math.abs(dx*u+dz*w)-a),Math.abs(Math.abs(dz*u-dx*w)-b))/64
  }
  miss/=2*Math.min(a,b)
  const score=miss-.12*bend
  if(best&&score>=best.score||miss>.125||bend<.48)continue
  if(Math.abs(a-b)<.16*Math.max(a,b))a=b=(a+b)/2
  const axis=ref==null?t:ref+Math.round((t-ref)/(Math.PI/2))*Math.PI/2
  const theta=Math.abs(axis-t)<.11?axis:t
  const control=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,z])=>({...move(move(c,theta,x),theta+Math.PI/2,z),corner:true}))
  if((indices[1]-indices[0]+64)%64>32)control.reverse()
  control.push(control[0])
  best={score,bend,miss,control,kind:'rectangle',closed:true,perfect:true}
 }
 return best
}

export function lineError(points){
 const a=points[0],b=points.at(-1)
 let max=0
 for(const p of points)max=Math.max(max,distance(p,project(p,a,b)))
 return max/Math.max(.01,distance(a,b))
}
