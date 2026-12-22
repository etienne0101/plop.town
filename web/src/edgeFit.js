// Free walls start at a post, including when resuming a previous stroke.
// The bisector at a corner is one shared section of both runs.
import {distance,heading,move,mix,turn,overlaps,simplify,project} from './stroke.js'
const right=Math.PI/2

export function wallPost(space,p,r=.43){
 let best
 space.near(p,o=>{
  if(o.cell.id!=='wall')return
  for(const pair of o.cell.spans??[])for(const v of pair){
   const d=distance(p,v)
   if(v.end&&d<r){r=d;best={x:v.x,z:v.z}}
  }
 })
 return best
}

export function wallRun(path,width,tolerance=.035){
 const closed=distance(path[0],path.at(-1))<.01
 const pts=simplify(path,tolerance),last=pts.length-1
 const sections=[]
 for(let k=0;k<=last;k++){
  const p=pts[k],a=pts[k-1]??(closed?pts[last-1]:null),b=pts[k+1]??(closed?pts[1]:null)
  const t=a?heading(a,p):heading(p,b)
  const h=b?turn(heading(p,b)-t)/2:0
  const w=width*.5/Math.max(.58,Math.cos(h))
  const end=[move(p,t+h-right,w),move(p,t+h+right,w)]
  if(k){
   const start=sections.at(-1),n=Math.ceil(distance(a,p)/1.32)
   for(let j=1;j<n;j++)sections.push(start.map((v,i)=>mix(v,end[i],j/n)))
  }
  sections.push(end)
 }
 return sections.slice(1).map(([b,c],k)=>[sections[k][0],b,c,sections[k][1]])
}

// A post can belong to two strokes. Permit only their common end cap,
// never a second wall running back over the first.
export function sharedPost(q,o){
 const a=mix(q[0],q[3]),b=mix(q[1],q[2])
 for(const [p,r] of o.cell.spans??[])for(const [v,w] of [[p,r],[r,p]]){
  const other=distance(a,v)<.001?b:distance(b,v)<.001?a:null
  if(other&&Math.cos(heading(v,other)-heading(v,w))<.65)return true
 }
 return false
}

// If the pointer follows the face of an occupied lot, make the near kerb
// flush with it. Translate both sides of each section by the same amount.
// The caller checks the entire adjusted strip again, including both ends.
export function clearEdge(space,quads,errors,wall,fixed){
 const offsets=new Float64Array(quads.length+1)
 let adjusted=false
 for(let k=0;k<quads.length;k++){
  if(errors[k]!=='No room here')continue
  const q=quads[k],m=mix(q[0],q[2]),t=heading(mix(q[0],q[3]),mix(q[1],q[2]))
  space.near(m,o=>{
   if(o.road&&!wall||o.cell.id==='wall'&&wall||distance(m,o.l)>2.3||!overlaps(q,o.q))return
   for(let j=0;j<4;j++){
    const a=o.q[j],b=o.q[(j+1)%4],along=heading(a,b)
    const cos=Math.cos(t-along)
    if(Math.abs(cos)<.92)continue
    const nx=Math.sin(along),nz=-Math.cos(along)
    const depth=p=>(p.x-a.x)*nx+(p.z-a.z)*nz
    if(depth(m)<-.06)continue
    for(const [i,u,v] of [[k,q[0],q[3]],[k+1,q[1],q[2]]]){
     const d=Math.min(depth(u),depth(v))
     const shift=d*distance(u,v)/(depth(u)-depth(v))
     if(d<0&&Math.abs(shift)<(wall?.21:.55)&&Math.abs(shift)>Math.abs(offsets[i])){
      offsets[i]=shift;adjusted=true
     }
    }
   }
  })
 }
 if(!adjusted)return
 // Ease back to the drawn axis over the adjoining sections.
 const n=quads.length
 // Keep a straight run straight when it follows one straight facade.
 const peak=offsets.reduce((a,b)=>Math.abs(a)>Math.abs(b)?a:b)
 if(!fixed.some(Boolean)&&offsets.every(v=>!v||Math.abs(v-peak)<.001)&&
    quads.every(q=>Math.cos(heading(q[0],q[1])-heading(quads[0][0],quads[0][1]))>.9999))offsets.fill(peak)
 const relax=(k,j)=>{
  const next=Math.abs(offsets[j])-.14
  if(next>Math.abs(offsets[k]))offsets[k]=Math.sign(offsets[j])*next
 }
 for(let k=1;k<=n;k++)relax(k,k-1)
 for(let k=n-1;k>=0;k--)relax(k,k+1)
 if(fixed[0])offsets[0]=0
 if(fixed[1])offsets[n]=0
 const edges=Array.from(offsets,(d,k)=>{
  const a=k?quads[k-1][1]:quads[0][0],b=k?quads[k-1][2]:quads[0][3]
  const t=heading(a,b)
  return [move(a,t,d),move(b,t,d)]
 })
 return quads.map((q,k)=>[edges[k][0],edges[k+1][0],edges[k+1][1],edges[k][1]])
}

// Walk a single side of the street between the two pointer positions.
// A short chord can span a bend. Never jump across a junction or
// continue beyond the last kerb to complete a longer stroke.
export function kerbRun(space,a,b,width){
 const len=distance(a,b),t=heading(a,b)
 if(len<.65)return
 const n=Math.ceil(len/.24),points=[]
 let last,side
 for(let k=0;k<=n;k++){
  const p=mix(a,b,k/n)
  let best=k&&k<n?.86:.43,hit
  space.near(p,o=>{
   if(!o.road||!o.l.free||o.cell.tunnel||Math.abs(Math.cos(o.t-t))<.69)return
   const reverse=Math.cos(o.t-t)<0
   for(const s of side?[side]:[-1,1]){
    const j=(reverse?-s:s)<0?0:2
    let u=o.q[j],v=o.q[j+1]
    const normal=heading(u,v)-right
    if(Math.cos(heading(u,v)-t)<0)[u,v]=[v,u]
    const q=project(p,u,v),d=distance(p,q)
    if(d>=best||!k&&Math.cos(heading(q,p)-normal)<-.01&&d>.02)continue
    hit={u,v,q,s,normal};best=d
   }
  })
  if(!hit)return
  side=hit.s
  const r=width/2+.018
  if(!last)points.push(move(hit.q,hit.normal,r))
  else if(last.u!==hit.u){
   if(distance(last.v,hit.u)>.002)return
   const h=turn(hit.normal-last.normal)/2
   points.push(move(hit.u,last.normal+h,r/Math.cos(h)))
  }
  if(k===n)points.push(move(hit.q,hit.normal,r))
  last=hit
 }
 return simplify(points,.006)
}
