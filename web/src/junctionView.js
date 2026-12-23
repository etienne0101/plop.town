// Paving, kerbs and ground markings of the junctions, written into the same
// static mesh as the streets.
import {distance,heading,mix,move} from './stroke.js'
import {roadbed} from './earthworks.js'
import {rank,driven,mainArm} from './junctions.js'

const right=Math.PI/2
export const carriage=id=>({path:0xcdb18a,cycleway:0xa87560,pedestrian:0xbab3a8,roman:0xa8a094,avenue:0xd1b892}[id]??0x9c9689)
// Stone patterns follow each street: courses run across the carriageway
// and keep their rhythm around bends and from one lot to the next.
export const paveCode={path:1,pedestrian:2,roman:3,avenue:4,boulevard:5,cycleway:6}
export const liftOf=id=>.033+.003*(rank[id]??3)

// pen: {ink(color,code), vertex(p,lift,ps,pt,base), wall(points,tint)}
export function drawJunction(node,{pen,sample,grid,along}){
 const {arms,corners,p,ring}=node,cells=arms.map(a=>a.cell)
 // Up-facing triangle of {p,lift,base,ps,pt}.
 const face=(a,b,c)=>{
  if((b.p.x-a.p.x)*(c.p.z-a.p.z)<(b.p.z-a.p.z)*(c.p.x-a.p.x))[b,c]=[c,b]
  for(const v of [a,c,b])pen.vertex(v.p,v.lift,v.ps,v.pt,v.base)
 }
 const quad=(a,b,c,d)=>{face(a,b,c);face(a,c,d)}
 // On a graded street the junction keeps the level of its deck.
 const graded=cells.some(c=>c.graded)
 const level=a=>{
  const l=grid.lots[a.section.i],c=a.cell
  if(!c.graded)return null
  const [lo,hi]=roadbed(l.corners,sample)
  return lo+(hi-lo)*a.section.u
 }
 const heights=graded&&arms.map(level),known=heights&&heights.filter(h=>h!=null)
 const middle=graded?Math.max(sample(p.x,p.z),known.reduce((s,h)=>s+h,0)/known.length):0
 const ground=q=>sample(q.x,q.z)
 const edge=(a,q)=>heights[arms.indexOf(a)]??ground(q)
 const main=mainArm(node),s=main.section,run=along.get(s.i)??{s0:0,dir:1},spin=s.dir*run.dir
 const s0=run.s0+run.dir*s.u*distance(mix(...[0,3].map(k=>grid.lots[s.i].corners[k])),mix(...[1,2].map(k=>grid.lots[s.i].corners[k])))
 const cos=Math.cos(s.t),sin=Math.sin(s.t)
 const stone=q=>{const x=q.x-s.p.x,z=q.z-s.p.z;return {ps:(z*cos-x*sin)*spin,pt:s0+(x*cos+z*sin)*spin}}
 const top=Math.max(...arms.map(a=>liftOf(a.id)))
 // Both sides of a pavement share one level, clear of the ground.
 const levels=corners.map(c=>{
  if(!graded)return []
  const n=c.outer.length-1,from=edge(c.a,c.outer[0]),to=edge(c.b,c.outer[n])
  return c.outer.map((o,k)=>Math.max(k&&k<n?Math.max(ground(o),ground(c.inner[k])):-Infinity,from+(to-from)*k/n))
 })
 // Closed outline of the carriageway, corner after corner. On a slope the
 // cut across each street follows its ground too.
 const outline=[]
 corners.forEach((c,j)=>{
  const n=c.inner.length-1,next=corners[(j+1)%corners.length]
  c.inner.forEach((q,k)=>outline.push({q,lift:liftOf(c.a.id)+(liftOf(c.b.id)-liftOf(c.a.id))*k/n,base:levels[j][k]}))
  if(graded)for(const f of [.25,.5,.75]){
   const q=mix(c.inner[n],next.inner[0],f),line=levels[j][n]+(levels[(j+1)%corners.length][0]-levels[j][n])*f
   outline.push({q,lift:liftOf(c.b.id),base:Math.max(ground(q),line)})
  }
 })
 pen.even?.(graded)
 pen.ink(carriage(main.id),paveCode[main.id]??3)
 if(node.merged){merged();if(!ring)marks();return}
 for(let k=0;k<outline.length;k++){
  const a=outline[k],b=outline[(k+1)%outline.length]
  if(distance(a.q,b.q)<1e-5)continue
  const n=Math.max(1,Math.ceil(Math.max(distance(a.q,p),distance(b.q,p))/.42))
  const at=(v,f)=>{
   const q=mix(p,v.q,f)
   return {p:q,lift:top+(v.lift-top)*f,base:graded?Math.max(f<1?ground(q):-Infinity,middle+(v.base-middle)*f):undefined,...stone(q)}
  }
  for(let j=0;j<n;j++){
   const u=at(a,j/n),v=at(b,j/n),w=at(b,(j+1)/n),x=at(a,(j+1)/n)
   if(j)face(u,v,w)
   face(u,w,x)
  }
 }
 // One continuous pavement around each corner, with its kerb stone.
 pen.even?.(false)
 for(const [j,c] of corners.entries()){
  const n=c.outer.length-1
  let d=0
  const rows=c.outer.map((o,k)=>{
   if(k)d+=distance(o,c.outer[k-1])
   const i=c.inner[k]
   return {o,i,d,w:distance(o,i),base:levels[j][k]}
  })
  const put=(row,f,lift)=>({p:mix(row.o,row.i,f),lift,base:row.base,ps:row.w*f,pt:row.d})
  for(let k=0;k<n;k++){
   const a=rows[k],b=rows[k+1]
   if(Math.max(a.w,b.w)>.008){
    pen.ink(0xd1c1a5,9)
    quad(put(a,0,.021),put(b,0,.021),put(b,1.02,.021),put(a,1.02,.021))
    if(Math.max(a.w,b.w)>.05){
     pen.ink(0xe9e0cc,0)
     const f=r=>1-Math.min(.5,.014/Math.max(.02,r.w))
     quad(put(a,f(a),.0305),put(b,f(b),.0305),put(b,1.05,.0305),put(a,1.05,.0305))
    }
   }
   // Hold a raised corner with the same stone as the street bank.
   if(graded){
    const drop=r=>r.base+.021-ground(r.o)
    if(Math.max(drop(a),drop(b))>.03){
     const foot=r=>[r.o.x,ground(r.o)-.025,r.o.z],lip=(r,h=0)=>[r.o.x,r.base+.021-h,r.o.z]
     pen.wall([foot(a),foot(b),lip(b),lip(a)],k%2?0xa1937a:0x968973)
     pen.wall([lip(a,.033),lip(b,.033),lip(b),lip(a)],0xd5c4aa)
    }
   }
  }
 }
 if(ring)return
 marks()

 // Pavement, kerb stone and carriageway of a merged outline. Long faces
 // follow the relief: every edge splits at its own middle, so neighbours
 // stay joined.
 function merged(){
  const lay=(regions,lift,stone)=>{
   const spot=q=>({p:q,lift,...stone(q)})
   const split=(a,b,c,deep=0)=>{
    const x=distance(a.p,b.p),y=distance(b.p,c.p),z=distance(c.p,a.p),w=Math.max(x,y,z)
    if(w<.6||deep>7)return face(a,b,c)
    if(w===y)[a,b,c]=[b,c,a];else if(w===z)[a,b,c]=[c,a,b]
    const m=spot(mix(a.p,b.p,.5));split(a,m,c,deep+1);split(m,b,c,deep+1)
   }
   for(const {faces} of regions)for(const f of faces)split(...f.map(spot))
  }
  pen.ink(0xd1c1a5,10);lay(node.merged.outer,.0215,stone)
  pen.ink(carriage(main.id),paveCode[main.id]??3);lay(node.merged.inner,top,stone)
  if(arms.every(a=>a.share>.99))return
  pen.ink(0xe9e0cc,0)
  for(const {loops} of node.merged.inner)for(const ps of loops)for(let k=0;k<ps.length;k++){
   const a=ps[k],b=ps[(k+1)%ps.length]
   // The cut across a street has no kerb.
   if(arms.some(({section:{p:m,t,w}})=>[a,b].every(q=>Math.abs((q.x-m.x)*Math.cos(t)+(q.z-m.z)*Math.sin(t)-.03)<.03&&distance(q,m)<w+.05)))continue
   const t=heading(a,b),n=Math.max(1,Math.ceil(distance(a,b)/.6)),v=q=>({p:q,lift:.0305,ps:q.x,pt:q.z})
   for(let j=0;j<n;j++){
    const u=mix(a,b,j/n),w=mix(a,b,(j+1)/n)
    quad(v(move(u,t-right,.014)),v(move(w,t-right,.014)),v(move(w,t+right,.014)),v(move(u,t+right,.014)))
   }
  }
 }
 function marks(){
  const paint=top+.0045
  // Paint follows the fan of paving, slope included.
  const height=q=>{
   if(!graded)return
   const d=distance(p,q)
   if(d<1e-4)return middle
   const x=(q.x-p.x)/d,z=(q.z-p.z)/d
   for(let k=0;k<outline.length;k++){
    const {q:a,base:u}=outline[k],{q:b,base:v}=outline[(k+1)%outline.length]
    const ex=b.x-a.x,ez=b.z-a.z,den=x*ez-z*ex
    if(Math.abs(den)<1e-9)continue
    const reach=((a.x-p.x)*ez-(a.z-p.z)*ex)/den,s=((a.x-p.x)*z-(a.z-p.z)*x)/den
    if(reach>0&&s>=0&&s<=1){const f=Math.min(1,d/reach);return Math.max(ground(q),middle+(u+(v-u)*s-middle)*f)}
   }
   return Math.max(ground(q),middle)
  }
  const spot=(q,lift=paint)=>({p:q,lift,base:height(q),ps:q.x,pt:q.z})
  const bar=(m,t,l,w,lift=paint)=>{
   const a=move(m,t,-l),b=move(m,t,l),n=t+right
   quad(spot(move(a,n,-w),lift),spot(move(b,n,-w),lift),spot(move(b,n,w),lift),spot(move(a,n,w),lift))
  }
  // A course of pale stones where another kind of street begins.
  for(const a of arms)if(carriage(a.id)!==carriage(main.id)&&a.id!=='path'){
   const {t,p:m}=a.section
   pen.ink(0xd8ccb5,10);bar(move(m,t,-.02),t,.032,a.inner,paint-.002)
  }
  // Cycle tracks and planted medians for bikes run on across the junction.
  const lane=(a,b,half)=>{
   const m=a.section.p,to=b?b.section.p:p,d=distance(m,to),t=heading(m,to)
   if(d<.12)return
   const n=Math.max(1,Math.ceil(d/.4))
   pen.ink(0xb0705c,6)
   for(let k=0;k<n;k++){
    const u=mix(m,to,k/n),v=mix(m,to,(k+1)/n),x=t+right
    quad(spot(move(u,x,-half),paint-.001),spot(move(v,x,-half),paint-.001),spot(move(v,x,half),paint-.001),spot(move(u,x,half),paint-.001))
   }
   pen.ink(0xf6eedd,0)
   const dashes=Math.max(1,Math.round(d/.15))
   for(let k=0;k<dashes;k++)for(const s of [-1,1])bar(move(mix(m,to,(k+.5)/dashes),t+right,s*half),t,d/dashes*.29,.013,paint+.001)
  }
  const bikes=arms.filter(a=>a.id==='cycleway'),green=arms.filter(a=>a.id==='boulevard'&&a.cell.profile===2)
  if(arms.length>2&&main.id!=='cycleway')for(const a of bikes){
   const b=bikes.find(b=>b!==a&&Math.cos(b.t-a.t)<-.8)
   if(!b||arms.indexOf(a)<arms.indexOf(b))lane(a,b,(b?Math.min(a.inner,b.inner):a.inner)*.86)
  }
  if(green.length===2&&Math.cos(green[0].t-green[1].t)<-.8)lane(green[0],green[1],green[0].section.w*.13)
  if(arms.length<3)return
  // Zebra crossings on every carriageway that has the room. One is enough
  // where only a footpath or a cycle track joins the street.
  const wide=arms.filter(a=>driven(a.id)&&a.room-a.cut>.34)
  const minor=arms.filter(a=>driven(a.id)).length<3
  if(minor)wide.sort((a,b)=>b.room-b.cut-a.room+a.cut||a.t-b.t).splice(1)
  pen.ink(0xf4ead6,0)
  for(const a of wide){
   const {section:{p:m,t},inner}=a,centre=move(m,t,.165),n=Math.max(3,Math.round(inner*2/.145))
   const deck=a.cell.graded?heights[arms.indexOf(a)]:undefined
   for(let k=0;k<n;k++){
    const q=move(centre,t+right,((k+.5)/n*2-1)*inner*.94),w=inner/n*.52,x=t+right
    const c=[[-.1,-w],[.1,-w],[.1,w],[-.1,w]].map(([u,v])=>{const z=move(move(q,t,u),x,v);return {p:z,lift:.053,base:deck==null?undefined:Math.max(deck,ground(z)),ps:0,pt:0}})
    quad(...c)
   }
  }
 }
}

// The end of a street is a plain rounded kerb as wide as the street. It
// flattens until it leaves the neighbours alone.
export function capDepth(o,t,w,k,free){
 for(const d of [w,w*.6,w*.32,k+.02])if(free([-1.2,-.6,0,.6,1.2].map(a=>move(move(o,t+right,w*Math.sin(a)),t,d*Math.cos(a)))))return d
 return 0
}
