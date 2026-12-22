import {distance,mix,overlaps,heading,move} from './stroke.js'

// Project just the common span of two facing sides. A skew street may
// contribute several short kerbs to the same side of a pedestrian bay.
export function paving(grid,q){
 const pieces=[]
 function join(a,b,roadsOnly=false){
  const w=distance(a,b)
  if(w<.01)return
  const t=heading(a,b),x=Math.cos(t),z=Math.sin(t)
  const along=p=>(p.x-a.x)*x+(p.z-a.z)*z
  const gap=p=>(p.x-a.x)*z-(p.z-a.z)*x
  grid.space.near(mix(a,b),o=>{
   if(!o.road||o.q===q||o.cell.tunnel||o.cell.fly||o.cell.graded||o.cell.piers||o.cell.id==='bridge'||roadsOnly&&o.cell.plaza)return
   for(let k=0;k<4;k++){
    const c=o.q[(k+1)%4],d=o.q[k],lo=along(c),hi=along(d)
    if(hi-lo<.7*distance(c,d))continue
    const u=Math.max(0,lo),v=Math.min(w,hi)
    if(v-u<.006)continue
    const p=mix(c,d,(u-lo)/(hi-lo)),r=mix(c,d,(v-lo)/(hi-lo))
    const low=Math.min(gap(p),gap(r)),high=Math.max(gap(p),gap(r))
    if(low<-.014||high>(o.cell.plaza?1.13:.96))continue
    const strip=[move(a,t,u),p,r,move(a,t,v)]
    if(high>.003){
     if([.05,.5,.95].some(s=>{
      const m=mix(mix(strip[0],strip[3],s),mix(p,r,s))
      return grid.wet(m.x,m.z)
     }))continue
     if(grid.space.near(mix(p,r),other=>other!==o&&other.q!==q&&!other.cell.tunnel&&overlaps(strip,other.q)))continue
    }
    // Tuck under the kerb, including the small bow of a curved segment.
    if(!o.cell.plaza){
     const n=heading(c,d)-Math.PI/2
     strip[1]=move(p,n,.048);strip[2]=move(r,n,.048)
    }
    pieces.push({i:o.l.i,strip,plaza:o.cell.plaza})
   }
  })
 }
 for(let k=0;k<4;k++)join(q[k],q[(k+1)%4])
 // Also carry the paving in the gaps between two bays out to the kerb.
 for(const {strip:[a,b,c,d],plaza} of pieces.slice())if(plaza){
  join(a,b,true);join(c,d,true)
 }
 return pieces
}
