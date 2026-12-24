// Where free streets meet, one outline is drawn for the whole junction.
// Every street stops at a cut across its own ribbon. Between two
// neighbouring cuts the kerb runs in a single line: a rounded corner, a
// smooth bend, a taper between two widths or the edge of a roundabout.
// Nothing overlaps, so any number of streets of any width and angle meet
// without slivers. This only describes shapes: the plots never move.
import {distance,heading,mix,move,project,turn} from './stroke.js'
import {isStreet} from './streets.js'
import {roundabout,squareNodes} from './roundabouts.js'
import {crossings} from './footprints.js'
import {mergedOutline,inside} from './merged.js'

const right=Math.PI/2
export const rank={path:0,cycleway:1,pedestrian:2,roman:3,avenue:4,boulevard:5}
export const kerbShare=id=>id==='path'?.04:id==='pedestrian'?0:.17
// Streets with a carriageway that people cross on foot.
export const driven=id=>id==='roman'||id==='avenue'||id==='boulevard'
// Within this distance two meeting points belong to one junction.
const near=.42,farthest=4.5

const within=(p,q,gap)=>q.every((a,k)=>{
 const b=q[(k+1)%4]
 return (b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)>-gap*distance(a,b)
})
// Kerbs may touch a garden, never the wall of a house.
export const clearOf=(space,points,gap=.03)=>!space?.near(points[0],o=>{
 if(o.road||!(o.cell.h>0))return false
 const r=(o.r??=Math.max(...o.q.map(v=>distance(v,o.l))))+.1
 return points.some(p=>Math.abs(p.x-o.l.x)<r&&Math.abs(p.z-o.l.z)<r&&within(p,o.q,gap))
})

// Between its two cross sections a lot is drawn along a cubic curve
// leaving each section square to it, so a bend reads as one smooth
// ribbon while neighbours still meet exactly on the shared section.
export function ribbon(l){
 const [a,b,d,e]=l.corners,m0=mix(a,e),m1=mix(b,d)
 const w0=distance(a,e)/2,w1=distance(b,d)/2,span=distance(m0,m1)
 const n0=heading(a,e),n1=heading(b,d),t0=n0-right,t1=n1-right
 const bent=Math.abs(turn(n1-n0))>.02
 const at=(u,v)=>{
  if(!bent)return mix(mix(a,e,v),mix(b,d,v),u)
  const h00=2*u**3-3*u**2+1,h10=u**3-2*u**2+u,h01=-2*u**3+3*u**2,h11=u**3-u**2
  const x=h00*m0.x+h10*span*Math.cos(t0)+h01*m1.x+h11*span*Math.cos(t1)
  const z=h00*m0.z+h10*span*Math.sin(t0)+h01*m1.z+h11*span*Math.sin(t1)
  const n=n0+turn(n1-n0)*u,w=w0+(w1-w0)*u,o=(v*2-1)*w
  return {x:x+Math.cos(n)*o,z:z+Math.sin(n)*o}
 }
 return {at,span,bent,w0,w1}
}
function meet(p,t,q,u){
 const den=Math.sin(u-t)
 if(Math.abs(den)<.05)return
 return move(p,t,((q.x-p.x)*Math.sin(u)-(q.z-p.z)*Math.cos(u))/den)
}
function arc(o,r,from,sweep,n){
 return Array.from({length:n+1},(_,k)=>move(o,from+sweep*k/n,r))
}
const curve=(a,b,c,d,n)=>Array.from({length:n+1},(_,k)=>{
 const t=k/n,m=mix(b,c,t)
 return mix(mix(mix(a,b,t),m,t),mix(m,mix(c,d,t),t),t)
})
// Kerb of radius f between a circle of radius r around p and an edge
// running along t at the signed distance w from p.
function funnel(p,t,s,w,r,f){
 if(w>=r-.02||w+f<=0)return
 const th=Math.asin((w+f)/(r+f)),o=move(p,t+s*th,r+f)
 const from=t-s*right,to=t+s*th+Math.PI
 return {th,reach:(r+f)*Math.cos(th),points:arc(o,f,from,turn(to-from),6)}
}

export function junctions(grid,cells,rings=[]){
 const nodes=[],cover=new Map(),around=new Map(),shapes=new Map()
 const empty={nodes,cover,around}
 if(!grid.space||grid.base==null)return empty
 const open=i=>{
  const l=grid.lots[i],c=cells[i]
  return i>=grid.base&&!!c&&!!l?.free&&isStreet(c.id)&&!c.tunnel&&!c.plaza&&!c.trestle&&!c.fly&&!c.piers
 }
 const shape=i=>{
  let s=shapes.get(i)
  if(!s)shapes.set(i,s=ribbon(grid.lots[i]))
  return s
 }
 const axis=i=>{const c=grid.lots[i].corners;return [mix(c[0],c[3]),mix(c[1],c[2])]}
 // 1. The points where two axes meet, merged when they are close.
 const hits=[]
 const add=(p,i,j)=>hits.push({p,lots:[i,j]})
 for(let i=grid.base;i<grid.lots.length;i++){
  if(!grid.lots[i]?.links||!open(i))continue
  const [a,b]=axis(i)
  for(const j of grid.lots[i].links){
   if(j>=i||!open(j)||grid.lots[i].neighbors.includes(j))continue
   const [c,d]=axis(j),t=heading(a,b),x=meet(a,t,c,heading(c,d))
   if(x&&distance(x,project(x,a,b))<.07&&distance(x,project(x,c,d))<.07){add(x,i,j);continue}
   let best=.1,hit
   for(const [p,u,v] of [[a,c,d],[b,c,d],[c,a,b],[d,a,b]]){
    const q=project(p,u,v),e=distance(p,q)
    if(e<best){best=e;hit=q}
   }
   if(hit)add(hit,i,j)
  }
 }
 for(const n of rings)if(n.r>=.3&&!hits.some(h=>distance(h.p,n.p)<near)){
  const lots=[]
  grid.space.near(n.p,o=>{if(open(o.l.i)&&distance(n.p,project(n.p,o.a,o.b))<.12)lots.push(o.l.i)})
  if(lots.length)hits.push({p:n.p,lots})
 }
 const groups=[],bins=new Map(),bin=(p,x=0,z=0)=>(Math.floor(p.x)+x+512)*2048+Math.floor(p.z)+z+512
 hits.sort((a,b)=>b.lots.length-a.lots.length||a.p.x-b.p.x||a.p.z-b.p.z)
 for(const h of hits){
  let g
  for(let x=-1;x<2&&!g;x++)for(let z=-1;z<2&&!g;z++)g=bins.get(bin(h.p,x,z))?.find(g=>distance(g.p,h.p)<near)
  if(!g){
   groups.push(g={p:h.p,points:[]})
   const k=bin(h.p);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(g)
  }
  g.points.push(h)
 }
 // Junctions too close for each to keep a kerb of its own share one outline.
 const joined=new Map(),chief=g=>{while(joined.has(g))g=joined.get(g);return g}
 const spread=(g,h)=>Math.max(...g.points.flatMap(a=>h.points.map(b=>distance(a.p,b.p))))
 let marks=new Map(),crowded=[]
 for(let pass=0;;pass++){
  plan()
  let merged=false
  for(const [a,b] of crowded){
   const g=chief(a),h=chief(b)
   if(g===h||spread(g,h)>2.7||g.square?.r>=1&&h.square?.r>=1)continue
   const [to,from]=(h.square?.r??0)>(g.square?.r??0)||!g.square&&h.points.length>g.points.length?[h,g]:[g,h]
   to.points.push(...from.points);joined.set(from,to);groups.splice(groups.indexOf(from),1);merged=true
  }
  if(!merged)break
 }
 for(const [i,list] of cover){
  list.sort((a,b)=>a[0]-b[0])
  const out=[]
  for(const s of list)if(out.length&&s[0]<=out.at(-1)[1]+1e-4)out.at(-1)[1]=Math.max(out.at(-1)[1],s[1]);else out.push(s)
  cover.set(i,out)
 }
 return {nodes,cover,around}

 // Position of every junction along each lot.
 function plan(){
 marks=new Map();crowded=[];nodes.length=0;cover.clear();around.clear()
 for(const g of groups){
  g.square=undefined
  if(g.points.length>1){
   let x=0,z=0
   for(const {p} of g.points){x+=p.x;z+=p.z}
   g.p={x:x/g.points.length,z:z/g.points.length}
  }
  // The widest square or roundabout among the merged points leads.
  let ring
  for(const n of rings)if((!ring||n.r>ring.r)&&(distance(n.p,g.p)<near||g.points.some(h=>distance(h.p,n.p)<near)))ring=n
  if(ring){g.p=ring.p;g.square=ring}
  g.wide=g.points.some(h=>distance(h.p,g.p)>.3)
  for(const {p,lots} of g.points)for(const i of lots){
   const [a,b]=axis(i),u=distance(a,project(p,a,b))/(distance(a,b)||1)
   if(!marks.has(i))marks.set(i,[])
   marks.get(i).push({g,u})
  }
 }
 // 2. Walk every street away from the junction, up to the next one.
 for(const g of groups)settle(g)
 }
 function conceal(i,u,v){
  if(v-u<1e-6)return
  if(!cover.has(i))cover.set(i,[])
  cover.get(i).push([Math.max(0,u),Math.min(1,v)])
 }
 function walk(g,i,dir,u){
  const parts=[],seen=new Set()
  let len=0
  for(;;){
   seen.add(i)
   const {span}=shape(i),to=dir>0?1:0
   let stop
   for(const m of marks.get(i)??[]){
    // A mark on the very edge counts when the walk enters by that edge.
    const ahead=(m.u-u)*dir
    if(ahead< -1e-4||ahead<1e-4&&!parts.length)continue
    if(!stop||(m.u-stop.u)*dir<0)stop=m
   }
   const end=stop?stop.u:to
   parts.push({i,dir,u,end,from:len});len+=Math.abs(end-u)*span
   if(stop)return {parts,len,next:stop.g}
   if(len>farthest)return {parts,len}
   const j=grid.lots[i].neighbors[dir>0?0:2]
   if(j<0||!open(j)||seen.has(j))return {parts,len,end:!(j>=0&&cells[j]&&isStreet(cells[j].id))}
   const side=grid.lots[j].neighbors.indexOf(i)
   if(side!==0&&side!==2)return {parts,len,end:true}
   i=j;dir=side===2?1:-1;u=dir>0?0:1
  }
 }
 function section(arm,d){
  const part=arm.parts.findLast(s=>s.from<=d+1e-6)??arm.parts[0],{i,dir}=part,s=shape(i)
  const u=Math.max(0,Math.min(1,part.u+dir*(d-part.from)/(s.span||1)))
  const l=s.at(u,dir>0?0:1),r=s.at(u,dir>0?1:0),p=mix(l,r)
  // side is +1 towards increasing headings, share 1 the outer kerb.
  return {i,u,dir,p,t:heading(l,r)-right,w:distance(l,r)/2,at:(side,share)=>mix(l,r,.5+.5*side*share)}
 }
 function settle(g){
  const arms=[],mine=new Map(),bays=[]
  for(const [i,list] of g.points.flatMap(h=>h.lots).map(i=>[i,marks.get(i).filter(m=>m.g===g)])){
   if(mine.has(i))continue
   const us=list.map(m=>m.u)
   mine.set(i,[Math.min(...us),Math.max(...us)])
  }
  for(const [i,[lo,hi]] of mine){
   conceal(i,lo,hi);if(hi-lo>1e-3)bays.push([i,lo,hi])
   for(const dir of [-1,1]){
    const w=walk(g,i,dir,dir>0?hi:lo)
    if(w.next===g){
     // A street passing twice through the same junction, or its next bay.
     if(w.len<(g.wide?3.2:1.2))for(const s of w.parts){const bay=[s.i,Math.min(s.u,s.end),Math.max(s.u,s.end)];conceal(...bay);bays.push(bay)}
     continue
    }
    if(w.len<.02)continue
    const id=cells[i].id
    arms.push({...w,id,cell:cells[i],lot:i,half:(shape(i).w0+shape(i).w1)/2,share:1-2*kerbShare(id)})
   }
  }
  // A short overshoot disappears under the street it crosses.
  for(let k=arms.length-1;k>=0;k--){
   const a=arms[k],t=section(a,Math.min(a.len,.3)).t
   const across=Math.max(0,...arms.filter(b=>b!==a&&Math.abs(Math.sin(section(b,Math.min(b.len,.3)).t-t))>.4).map(b=>b.half))
   if(!a.end||a.len>=across+.12||arms.length<3)continue
   for(const s of a.parts)conceal(s.i,Math.min(s.u,s.end),Math.max(s.u,s.end))
   arms.splice(k,1)
  }
  for(const a of arms){
   a.room=Math.max(.02,a.next?a.len/2-.004:a.end?a.len-.002:Math.min(a.len,farthest)-.002)
   const s=section(a,Math.min(a.room,g.wide?1.1:.5))
   a.t=distance(s.p,g.p)>.12?heading(g.p,s.p):s.t
  }
  arms.sort((a,b)=>a.t-b.t)
  if(arms.length<2)return
  const ring=g.square&&roundabout(g.square.r,g.square.arms)
  const node={p:g.p,arms,square:g.square,ring,corners:[],r:g.square?.r>=.3?g.square.r:0,wide:g.wide,bays}
  outline(node,g)
  for(const a of arms)for(const s of a.parts){
   const reach=(a.cut-s.from)/(shape(s.i).span||1),far=reach+.5/(shape(s.i).span||1)
   if(reach>0)conceal(s.i,s.dir>0?s.u:Math.max(s.end,s.u-reach),s.dir>0?Math.min(s.end,s.u+reach):s.u)
   if(far>0){if(!around.has(s.i))around.set(s.i,[]);if(!around.get(s.i).includes(node))around.get(s.i).push(node)}
  }
  nodes.push(node)
 }

 // The last spot along an arm where one of its edges still lies on another
 // street. Merged junctions have no single centre to measure from.
 function leave(a,side,arms){
  let d=0
  for(const b of arms){
   if(b===a)continue
   const line=b.line??=Array.from({length:Math.ceil(Math.min(b.room,3.2)/.1)+1},(_,k)=>section(b,Math.min(b.room,k*.1)).p)
   for(let k=Math.floor(a.room/.08);k*.08>d;k--){
    const q=section(a,k*.08).at(side,1)
    if(line.some((m,j)=>j&&distance(q,project(q,line[j-1],m))<b.half)){d=k*.08;break}
   }
  }
  return d
 }
 function merge(node){
  const {arms,p,r,ring}=node,cut=a=>a.end&&a.len-a.cut<.25?a.cut=a.len:a.cut
  const list=arms.map(a=>{
   const to=cut(a),far=Math.min(a.len,to+.9),n=Math.max(1,Math.ceil(far/.3))
   const line=Array.from({length:n+1},(_,k)=>{const d=far*k/n,s=section(a,d);return {x:s.p.x,z:s.p.z,w:s.w,d}})
   // Merged paving starts from the shared centre, whatever the offset.
   return {line,cut:to+(a.end&&to===a.len?0:.03),far,round:a.end&&to===a.len?9:0,lead:Math.max(...arms.map(b=>b===a?0:b.half)),share:a.share}
  })
  // Bays between the merged crossings are part of the paving too.
  const widest=Math.max(...arms.map(a=>a.half))
  for(const [i,u,v] of node.bays)if(v-u>1e-3){
   const s=shape(i),at=k=>{const q=s.at(u+(v-u)*k,.5);return {x:q.x,z:q.z,w:s.w0+(s.w1-s.w0)*(u+(v-u)*k),d:(v-u)*s.span*k}}
   const l=(v-u)*s.span;list.push({line:[at(0),at(.5),at(1)],cut:l,far:l,lead:widest,round:widest,share:1-2*kerbShare(cells[i].id)})
  }
  const disc=ring||r>.3?{x:p.x,z:p.z,r}:null
  const key=list.map(a=>a.line.map(q=>Math.round(q.x*500)+','+Math.round(q.z*500)+','+Math.round(q.w*500)).join()+a.cut.toFixed(3)+a.round).join('|')+(disc?.r??0)+p.x+p.z
  const cache=grid.merges??=new Map()
  let hit=cache.get(key)
  if(!hit){
   const boulevard=arms.some(a=>a.id==='boulevard')
   for(const R of [boulevard?.5:.4,.2,.1]){
    hit=mergedOutline(list,disc,R)
    if(clearOf(grid.space,hit.outer.flatMap(r=>r.loops.flat())))break
   }
   if(cache.size>64)cache.delete(cache.keys().next().value)
   cache.set(key,hit)
  }
  if(!hit.outer.length||!hit.inner.length)return
  node.merged=hit
  for(const a of arms)a.section=section(a,a.cut),a.inner=a.section.w*a.share
  node.reach=Math.max(...hit.outer.flatMap(r=>r.loops.flat()).map(q=>distance(q,p)))+.5
 }
 function outline(node,g){
  const {arms,p,ring,r,wide}=node,n=arms.length
  for(const a of arms)a.section=section(a,Math.min(a.room,wide?1.1:r+.4))
  const facing=k=>wide?arms[k].section.t:arms[k].t
  const gap=k=>n===1?Math.PI*2:(facing((k+1)%n)-facing(k)+Math.PI*2)%(Math.PI*2)||Math.PI*2
  // 3. How far from the centre each pair needs its cuts, then the
  // corners. A house in the way asks for a tighter kerb.
  const wish=arms.map((a,k)=>{
   const b=arms[(k+1)%n]
   return ring?.46:driven(a.id)&&driven(b.id)?a.id==='boulevard'||b.id==='boulevard'?.56:.44:.27
  })
  // A small paved square fits inside the four rounded corners.
  if(r&&!ring)for(let k=0;k<n;k++){
   const g=gap(k),a=arms[k],b=arms[(k+1)%n]
   if(g>2.6)continue
   const h=(a.half*a.share+b.half*b.share)/2/Math.sin(g/2),s=1/Math.sin(g/2)-1
   wish[k]=Math.max(wish[k],Math.min(2.4,(r+.02-h)/s))
  }
  const aside=(a,side,share)=>{
   const s=a.section,q=s.at(side,share)
   return {t:s.t,w:side*((q.z-p.z)*Math.cos(s.t)-(q.x-p.x)*Math.sin(s.t))}
  }
  const need=(k,R)=>{
   const g=gap(k),a=arms[k],b=arms[(k+1)%n]
   if(ring){
    // Kerbs are measured from the centre: a street may miss it a little.
    const u=aside(a,1,1),v=aside(b,-1,1),e=funnel(p,u.t,1,u.w,r+.11,R),f=funnel(p,v.t,-1,v.w,r+.11,R)
    const turned=(v.t-u.t+Math.PI*2)%(Math.PI*2)||Math.PI*2
    if(!e||!f)return [e?e.reach+.03:.05,f?f.reach+.03:.05]
    if(e.th+f.th<=turned-.03)return [e.reach+.03,f.reach+.03]
   }
   const step=Math.abs(a.half-b.half)
   if(wide){
    const t=g<2.7?Math.min(1.6,(R*.8+.02)/Math.tan(g/2)):.03
    return [(a.left??=leave(a,1,arms))+.08+t,(b.right??=leave(b,-1,arms))+.08+t]
   }
   if(g>2.7||step>.1&&g>2.3)return [.06+step*1.1,.06+step*1.1].map((v,j)=>v+(g<2.7?Math.tan((Math.PI-g)/2)*(j?b:a).half:0))
   const s=Math.sin(g),c=Math.cos(g),t=(R*.8+.02)/Math.tan(g/2)
   return [(b.half+a.half*c)/s+t,(a.half+b.half*c)/s+t]
  }
  // A neighbour that leaves no room for the tightest kerb joins in.
  for(let k=0;k<n;k++){
   const tight=need(k,.06)
   for(const [a,v] of [[arms[k],tight[0]],[arms[(k+1)%n],tight[1]]])if(a.next&&v>a.room+.01)crowded.push([g,a.next])
  }
  for(let pass=0;pass<5;pass++){
   for(const a of arms)a.cut=.05
   for(let k=0;k<n;k++){
    const [u,v]=need(k,wish[k]),a=arms[k],b=arms[(k+1)%n]
    a.cut=Math.max(a.cut,Math.min(a.room,u));b.cut=Math.max(b.cut,Math.min(b.room,v))
   }
   for(const a of arms){a.section=section(a,a.cut);a.inner=a.section.w*a.share}
   let again=false
   node.corners=arms.map((a,k)=>{
    const c=corner(a,arms[(k+1)%n],wish[k],gap(k))
    if(pass<4&&wish[k]>.06&&c.outer.length>2&&!clearOf(grid.space,c.outer.slice(1,-1))){wish[k]*=.6;again=true}
    return c
   })
   if(!again)break
  }
  node.reach=Math.max(r,...node.corners.flatMap(c=>c.outer.map(q=>distance(q,p))))+.5
  // One traced outline where separate corners cannot do.
  const stub=arms.some(a=>a.end&&a.len-a.cut<.03)
  const fold=n===2&&Math.min(gap(0),gap(1))<1.25
  if((wide||stub||fold||tangled(node.corners))&&!arms.some(a=>a.cell.graded))merge(node)
  // Room left for the paved disc in the middle.
  node.clear=Math.min(...(node.merged?node.merged.inner.flatMap(r=>r.loops.flat()):node.corners.flatMap(c=>c.inner)).map(q=>distance(q,p)))

  function corner(a,b,R,g){
   const line=(share,widen)=>{
    const A=a.section.at(1,share(a)),B=b.section.at(-1,share(b)),ta=a.section.t,tb=b.section.t
    if(ring){
     const rr=r+(widen?.11:0),sa=aside(a,1,share(a)),sb=aside(b,-1,share(b))
     const gone=(sb.t-sa.t+Math.PI*2)%(Math.PI*2)||Math.PI*2
     for(const f of [R,.34,.22,.12,.05]){
      if(f>R)continue
      const ff=widen?f:f+.11,u=side(sa,1,A,a),v=side(sb,-1,B,b)
      if(!u||!v||u.th+v.th>gone-.02||f>.05&&(u.reach>a.cut+.02||v.reach>b.cut+.02))continue
      return [A,...u.points,...arc(p,rr,sa.t+u.th,gone-u.th-v.th,16).slice(1,-1),...v.points.reverse(),B]
      // An edge outside the circle bends into it instead of flaring.
      function side({t,w},sign,K){
       const e=funnel(p,t,sign,w,rr,ff)
       if(e||w<rr-.02)return e
       const th=right,to=move(p,t+sign*th,rr),d=distance(K,to)/3
       return {th,reach:0,points:curve(K,move(K,t,-d),move(to,t,d),to,6).slice(1)}
      }
     }
    }
    const bend=turn(tb-ta),inside=g<2.8&&bend>.12&&!(g>2.3&&Math.abs(a.half-b.half)>.1)
    const C=inside&&meet(A,ta,B,tb)
    if(C){
     const la=(A.x-C.x)*Math.cos(ta)+(A.z-C.z)*Math.sin(ta),lb=(B.x-C.x)*Math.cos(tb)+(B.z-C.z)*Math.sin(tb)
     if(la>.004&&lb>.004){
      const k=Math.tan(bend/2),rr=Math.max(.02,widen?R-(a.section.w-a.inner+b.section.w-b.inner)/2:R)
      const l=Math.min(rr/k,la,lb),radius=l*k
      const u=move(C,ta,l),v=move(C,tb,l),o=move(C,ta+bend/2,Math.hypot(l,radius))
      const from=heading(o,u)
      return [A,...arc(o,radius,from,turn(heading(o,v)-from),10),B]
     }
    }
    // Two streets at so sharp an angle that their edges still cross here:
    // the kerbs part further out, the paving closes between them.
    if(inside){
     const m=mix(A,B,.5),cross=(B.x-A.x)*Math.sin(ta)-(B.z-A.z)*Math.cos(ta)
     if(cross>0&&g<1.2)return [m,m]
    }
    // The outside of a bend, the far kerb of a tee or a change of width.
    const phi=Math.abs(turn(tb-ta-Math.PI)),d=distance(A,B)
    const h=phi<.05?d/3:Math.min(d,4/3*Math.tan(phi/4)*d/(2*Math.sin(phi/2)))
    return curve(A,move(A,ta,-h),move(B,tb,-h),B,phi<.02&&Math.abs(a.section.w-b.section.w)<.01?1:12)
   }
   const outer=line(()=>1,true),inner=line(v=>v.share,false)
   // Both lines carry the same number of points.
   const size=Math.max(outer.length,inner.length),fit=ps=>{
    if(ps.length===size)return ps
    const s=[0];for(let k=1;k<ps.length;k++)s.push(s[k-1]+distance(ps[k-1],ps[k]))
    let k=1
    return Array.from({length:size},(_,j)=>{const at=s.at(-1)*j/(size-1);while(k<ps.length-1&&s[k]<at)k++;return mix(ps[k-1],ps[k],(at-s[k-1])/((s[k]-s[k-1])||1))})
   }
   return {a,b,gap:g,outer:fit(outer),inner:fit(inner)}
  }
 }
}

// Do the kerbs of a junction cross each other anywhere?
function tangled(corners){
 const ps=corners.flatMap(c=>c.outer).filter((p,k,l)=>!k||distance(p,l[k-1])>1e-4),n=ps.length
 const side=(p,q,r)=>(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x),e=1e-6
 for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){
  if(!i&&j===n-1)continue
  const a=ps[i],b=ps[i+1],c=ps[j],d=ps[(j+1)%n]
  if(Math.max(a.x,b.x)<Math.min(c.x,d.x)||Math.max(c.x,d.x)<Math.min(a.x,b.x))continue
  const u=side(a,b,c),v=side(a,b,d),w=side(c,d,a),x=side(c,d,b)
  if((u>e&&v<-e||u<-e&&v>e)&&(w>e&&x<-e||w<-e&&x>e))return true
 }
 return false
}

// Where two streets run on into each other the paving keeps its courses.
export function mainArm({arms}){
 let best=arms[0],value=-1
 for(const a of arms){
  const opposite=arms.some(b=>b!==a&&b.id===a.id&&Math.cos(b.t-a.t)<-.85)
  const v=(rank[a.id]??3)*2+(opposite?5:0)
  if(v>value){value=v;best=a}
 }
 return best
}

// Is this spot on the paving of a junction or on one of its crossings?
export function inJunction(node,q,margin=.05){
 const d=distance(q,node.p)
 if(d>(node.reach??=Math.max(...node.arms.map(a=>a.cut+a.section.w),node.r)+.5))return false
 for(const {section:{p,t,w}} of node.arms){
  const x=(q.x-p.x)*Math.cos(t)+(q.z-p.z)*Math.sin(t),z=(q.z-p.z)*Math.cos(t)-(q.x-p.x)*Math.sin(t)
  if(x>=0&&x<.34+margin&&Math.abs(z)<w+margin)return true
 }
 if(node.merged)return node.merged.outer.some(({loops})=>loops.reduce((odd,ps)=>odd!==inside(ps,q),false))
 let odd=false
 for(const {outer} of node.corners)for(let k=0;k<outer.length;k++){
  // The gap between two corners is the cut across a street.
  const a=outer[k],b=k+1<outer.length?outer[k+1]:node.corners[(node.corners.findIndex(c=>c.outer===outer)+1)%node.corners.length].outer[0]
  if((a.z>q.z)!==(b.z>q.z)&&q.x<(b.x-a.x)*(q.z-a.z)/(b.z-a.z)+a.x)odd=!odd
 }
 return odd
}

// Ground the rounded corners add beyond the street plots, as triangles.
export function* aprons(nodes){
 for(const {merged} of nodes)if(merged)for(const {faces} of merged.outer)yield* faces
 for(const {corners,merged} of nodes)if(!merged)for(const {a,b,gap,outer} of corners){
  if(gap>2.7||outer.length<6)continue
  const A=outer[0],B=outer.at(-1),C=meet(A,a.section.t,B,b.section.t)
  if(!C)continue
  const s=outer[Math.round(outer.length*.3)],m=outer[outer.length>>1],e=outer[Math.round(outer.length*.7)]
  for(const [p,q] of [[outer[1],s],[s,m],[m,e],[e,outer.at(-2)]])if(distance(p,q)>.03)yield [C,p,q]
 }
}

// One plan per state of the network, shared by the ground, the street
// furniture and the planted corners.
export function network(grid,cells,squares){
 // The list handed out is a copy: compare the one the grid keeps.
 const list=grid.intersections?null:crossings(grid,cells),from=grid.intersections,old=grid.network
 if(old?.from===from&&old.squares===squares)return old
 const rings=squareNodes(grid,squares??{},list??crossings(grid,cells))
 return grid.network={...junctions(grid,cells,rings),rings,from,squares}
}
