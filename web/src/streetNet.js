// Streets are smooth centre lines. A stroke becomes straight lines and
// circular arcs, the arcs as wide as the drawing allows. Junctions are
// rebuilt from the existing network: an arm meets a street at a right
// angle, an arm close to another one lines up with it, and a stroke that
// retraces a street replaces that part of it. The lots handed to the
// game are cut from the centre line and share their cross sections, so a
// curve never shows a kink. One unit is 12.5 m.
import {squareKey,squareRoom,ringAt,roomBetween} from './roundabouts.js'
export {squareKey,squareRoom,squareRadius,roundabout,squareNodes} from './roundabouts.js'
import {quadrangle} from './intent.js'
import {isStreet as isStreetId} from './streets.js'
import {distance,heading,move,mix,turn,project} from './stroke.js'

const right=Math.PI/2
export const minimumRadius=id=>({path:.34,pedestrian:.42,cycleway:.4,boulevard:1.6,avenue:1.6}[id]??.68)
export const halfWidth=id=>({path:.23,pedestrian:.29,cycleway:.26,boulevard:.74,wall:.065}[id]??.46)
// Shorter strokes are taps or hesitations, never a street.
export const shortest=.96

export function length(ps){
 let d=0
 for(let i=1;i<ps.length;i++)d+=distance(ps[i-1],ps[i])
 return d
}
function simplify(points,tolerance){
 if(points.length<3)return points.slice()
 const keep=new Uint8Array(points.length)
 keep[0]=keep[points.length-1]=1
 const stack=[[0,points.length-1]]
 while(stack.length){
  const [i,j]=stack.pop()
  let max=tolerance,index=-1
  for(let k=i+1;k<j;k++){
   const d=distance(points[k],project(points[k],points[i],points[j]))
   if(d>max){max=d;index=k}
  }
  if(index>0){keep[index]=1;stack.push([i,index],[index,j])}
 }
 return points.filter((_,k)=>keep[k])
}
// Algebraic circle fit (Kåsa). Returns the centre, radius and the RMS of
// the radial error, or nothing for a straight run.
export function fitCircle(ps){
 const n=ps.length
 let mx=0,mz=0
 for(const p of ps){mx+=p.x/n;mz+=p.z/n}
 let suu=0,svv=0,suv=0,suuu=0,svvv=0,suvv=0,svuu=0
 for(const p of ps){
  const u=p.x-mx,v=p.z-mz
  suu+=u*u;svv+=v*v;suv+=u*v;suuu+=u*u*u;svvv+=v*v*v;suvv+=u*v*v;svuu+=v*u*u
 }
 const det=suu*svv-suv*suv
 if(Math.abs(det)<1e-9)return
 const a=(suuu+suvv)/2,b=(svvv+svuu)/2
 const uc=(a*svv-b*suv)/det,vc=(b*suu-a*suv)/det
 const o={x:mx+uc,z:mz+vc},r=Math.sqrt(uc*uc+vc*vc+(suu+svv)/n)
 let e=0
 for(const p of ps)e+=(distance(o,p)-r)**2
 return {o,r,rms:Math.sqrt(e/n)}
}
function sweep(o,ps){
 let s=0
 for(let k=1;k<ps.length;k++)s+=turn(heading(o,ps[k])-heading(o,ps[k-1]))
 return s
}
export function arcPoints(o,r,start,angle,step=.09){
 const n=Math.max(2,Math.ceil(Math.abs(angle)*r/step),Math.ceil(Math.abs(angle)/.1))
 return Array.from({length:n+1},(_,i)=>move(o,start+angle*i/n,r))
}
// Replace each corner of a polyline by the widest circular arc that fits
// between its neighbours. Ends are free unless pinned, so the first and
// last segments keep their direction.
// A deliberate corner is one the hand turned sharply, measured on the raw
// stroke when known; otherwise any bend over about 50 degrees.
const deliberate=(p,bend)=>p.corner??Math.abs(bend)>.85
// Mark the simplified points where the drawing itself turned sharply: the
// heading just before and just after the point differ by over 40 degrees.
export function markCorners(control,pts,closed=false){
 const s=[0]
 for(let i=1;i<pts.length;i++)s.push(s[i-1]+distance(pts[i-1],pts[i]))
 const total=s.at(-1)
 const at=d=>{
  if(closed)d=(d%total+total)%total
  d=Math.max(0,Math.min(total,d))
  let k=1
  while(k<s.length-1&&s[k]<d)k++
  return mix(pts[k-1],pts[k],(d-s[k-1])/((s[k]-s[k-1])||1))
 }
 return control.map((p,i)=>{
  if(!closed&&(i===0||i===control.length-1))return p
  let k=0
  for(let j=1;j<pts.length;j++)if(distance(pts[j],p)<distance(pts[k],p))k=j
  const d=s[k]
  const bend=turn(heading(at(d+.06),at(d+.42))-heading(at(d-.42),at(d-.06)))
  return {x:p.x,z:p.z,corner:Math.abs(bend)>.7}
 })
}
export function fillet(control,{radius=.68,closed=false,pinned=[],widest=24}={}){
 const n=control.length
 if(n<3)return control.slice()
 const corners=[]
 for(let i=closed?0:1;i<(closed?n:n-1);i++){
  const a=control[(i-1+n)%n],p=control[i],b=control[(i+1)%n]
  const bend=turn(heading(p,b)-heading(a,p))
  corners[i]={bend,tan:Math.tan(Math.abs(bend)/2)}
 }
 const seg=i=>distance(control[i],control[(i+1)%n])
 // Share each segment between the corners at its two ends, in proportion
 // to what each one needs for the default radius.
 const trim=[]
 for(let i=0;i<n;i++){
  const c=corners[i]
  if(!c||Math.abs(c.bend)<.004){trim[i]=0;continue}
  const before=(i-1+n)%n,after=i
  const firm=deliberate(control[i],c.bend)
  const share=(k,other)=>{
   const o=corners[other]
   // A leg after a sharp turn keeps half its length straight, so a
   // short last move still shows its direction.
   if(!o||Math.abs(o.bend)<.004)return seg(k)*(firm?.5:pinned.includes(other)?.6:.98)
   return seg(k)*c.tan/(c.tan+o.tan)*.98
  }
  const room=Math.min(share(before,(i-1+n)%n),share(after,(i+1)%n))
  // A deliberate corner becomes a bend of the street's radius. Gentle
  // bends of a drawn curve take the widest arc that fits.
  const wished=firm?radius*1.2:Math.max(radius,Math.min(widest,room/c.tan))
  trim[i]=Math.min(room,wished*c.tan)
 }
 const out=[]
 for(let i=0;i<n;i++){
  const p=control[i]
  if(!trim[i]){if(closed||i===0||i===n-1||!corners[i]||Math.abs(corners[i].bend)<.004)out.push(p);continue}
  const a=control[(i-1+n)%n],b=control[(i+1)%n]
  const ta=heading(a,p),tb=heading(p,b),bend=corners[i].bend
  const u=move(p,ta,-trim[i]),r=trim[i]/corners[i].tan
  const o=move(u,ta+Math.sign(bend)*right,r)
  const start=heading(o,u)
  out.push(...arcPoints(o,r,start,bend))
 }
 if(closed)out.push(out[0])
 return out
}
export function resample(ps,step){
 const d=length(ps),n=Math.max(1,Math.round(d/step)),out=[ps[0]]
 let k=1,acc=0
 for(let i=1;i<n;i++){
  const s=d*i/n
  while(k<ps.length-1&&acc+distance(ps[k-1],ps[k])<s){acc+=distance(ps[k-1],ps[k]);k++}
  out.push(mix(ps[k-1],ps[k],(s-acc)/(distance(ps[k-1],ps[k])||1)))
 }
 out.push(ps.at(-1))
 return out
}
// Within twelve degrees of a reference street, a straight run becomes
// parallel or perpendicular to it.
function square(t,ref){
 if(ref==null)return t
 const delta=turn(t-ref),error=delta-right*Math.round(delta/right)
 return Math.abs(error)<=Math.PI/15?t-error:t
}

// The hand drawn version, kept for undo: the first undo after a shape was
// tidied gives back this one.
function roughLine(raw,{id='roman',ref,closed}={}){
 const pts=[]
 for(const p of raw)if(!pts.length||distance(pts.at(-1),p)>.02)pts.push({x:p.x,z:p.z})
 const d=length(pts)
 if(pts.length<2||d<shortest)return
 const a=pts[0],b=pts.at(-1),R=minimumRadius(id)
 closed??=d>4&&distance(a,b)<Math.max(1,d*.08)
 // Retain deviations above normal input jitter. Re-fitting the same
 // circle or straight line here would hide the first undo.
 if(closed){
  const loop=pts.slice(0,-1)
  const q=markCorners(simplify([...loop,loop[0]],.055).slice(0,-1),loop,true)
  if(q.length>=3)return {points:fillet(q,{radius:R,closed:true}),closed:true,kind:'loop'}
 }
 const q=markCorners(simplify(pts,.05),pts)
 return {points:fillet(soften(q),{radius:R}),kind:'curve',control:q}
}
// The centre line of a drawn street, without the network. Returns dense
// points, or nothing when the stroke is a tap. The stroke is read as a
// clean shape first; rough:true gives the hand drawn version.
export function centreLine(raw,{id='roman',ref,closed,rough=false,shape}={}){
 if(rough)return roughLine(raw,{id,ref,closed})
 const R=minimumRadius(id)
 shape||=readStroke(raw,{radius:R,ref,closed})
 if(!shape)return
 const {control,kind}=shape
 if(kind==='ring')return {points:control,closed:true,kind,perfect:shape.perfect}
 if(shape.closed){
  const ring=distance(control[0],control.at(-1))<1e-6?control.slice(0,-1):control
  return {points:fillet(ring,{radius:R,closed:true}),closed:true,kind,perfect:shape.perfect}
 }
 if(control.length===2)return {points:control,kind:'line',perfect:shape.perfect}
 return {points:fillet(soften(control),{radius:R}),kind,control,perfect:shape.perfect}
}

// Drawing help. People draw roughly, so a stroke is first tidied: going
// back over it rubs it out, a small curl is a slip of the hand and a
// hook when lifting the finger is ignored. It is then read as a few clear
// pieces, straight lines, arcs or free curves, joined where the hand
// turned. Nearly square corners become square, nearly aligned pieces one
// line, a rough ring a circle and a rough rectangle a true one.
export function tidy(raw){
 const out=[]
 for(const r of raw){
  const p={x:r.x,z:r.z}
  if(out.length&&distance(out.at(-1),p)<.02)continue
  while(out.length>=2){
   const a=out.at(-2),b=out.at(-1)
   if(distance(b,p)>.015&&Math.cos(heading(b,p)-heading(a,b))<-.94&&distance(p,project(p,a,b))<.22)out.pop()
   else break
  }
  if(out.length===1&&distance(out[0],p)<.02)continue
  out.push(p)
 }
 for(let i=0;i<out.length-3;i++){
  for(let j=Math.min(out.length-2,i+140);j>i+1;j--){
   const x=crossesAt(out[i],out[i+1],out[j],out[j+1])
   if(!x)continue
   if(length(out.slice(i+1,j+1))<2.4)out.splice(i+1,j-i,x.p)
   break
  }
 }
 return out
}
const STEP=.05
// Where the hand turned: the heading changes by over 43 degrees within
// 4 m, and hardly more within 8 m, unlike a smooth bend that keeps
// turning.
function blur(q,closed,passes=3){
 const n=q.length
 for(let r=0;r<passes;r++){
  q=q.map((p,i)=>{
   if(!closed&&(i===0||i===n-1))return p
   let x=0,z=0
   for(let k=-2;k<=2;k++){const o=closed?q[(i+k+n)%n]:q[Math.max(0,Math.min(n-1,i+k))];x+=o.x/5;z+=o.z/5}
   return {x,z}
  })
 }
 return q
}
function turns(q,closed){
 q=blur(q,closed,2)
 const n=q.length,w=Math.round(.3/STEP),v=Math.round(.12/STEP),W=Math.round(.6/STEP)
 const at=i=>closed?q[(i%n+n)%n]:q[Math.max(0,Math.min(n-1,i))]
 const bend=(i,k)=>turn(heading(at(i),at(i+k))-heading(at(i-k),at(i)))
 const b=q.map((_,i)=>!closed&&(i<v||i>n-1-v)?0:bend(i,w))
 const out=[]
 for(let i=0;i<n;i++){
  const m=Math.abs(b[i])
  if(m<.75||Math.abs(bend(i,W))>1.6*m)continue
  let peak=true
  for(let k=-2*w;k<=2*w&&peak;k++){
   if(!k)continue
   const j=closed?(i+k+n)%n:i+k
   if(j<0||j>=n)continue
   const o=Math.abs(b[j])
   if(o>m||o===m&&k<0)peak=false
  }
  if(peak)out.push(i)
 }
 return out
}
function readPiece(ps,R){
 const a=ps[0],b=ps.at(-1),L=length(ps)
 const dev=Math.max(...ps.map(p=>distance(p,project(p,a,b))))
 if(dev<=Math.max(.1,.04*L))return {kind:'line',ps,L}
 if(ps.length>=6&&L>=1){
  const c=fitCircle(ps)
  if(c&&c.rms<Math.max(.05,c.r*.07)&&c.r>=R*.9){
   const angle=sweep(c.o,ps)
   if(Math.abs(angle)>.25&&Math.abs(angle)<5.8)return {kind:'arc',ps,L,points:arcPoints(c.o,c.r,heading(c.o,a),angle).map(p=>({...p,fixed:true}))}
  }
 }
 return {kind:'free',ps,L,points:simplify(ps,Math.max(.08,Math.min(.2,L*.03)))}
}
// A line through the centroid of a piece, in the given direction.
function lineOf(ps,t){
 let x=0,z=0
 for(const p of ps){x+=p.x/ps.length;z+=p.z/ps.length}
 return {o:{x,z},t}
}
function meet(l,m){
 const den=Math.sin(m.t-l.t)
 if(Math.abs(den)<.05)return
 const s=((m.o.x-l.o.x)*Math.sin(m.t)-(m.o.z-l.o.z)*Math.cos(m.t))/den
 return move(l.o,l.t,s)
}
const onLine=(p,l)=>{const d=(p.x-l.o.x)*Math.cos(l.t)+(p.z-l.o.z)*Math.sin(l.t);return move(l.o,l.t,d)}
// Within 14 degrees of square, a corner becomes square.
function squareTo(t,prev){
 const d=turn(t-prev),e=d-right*Math.round(d/right)
 return Math.abs(e)<.25&&Math.round(d/right)!==0?t-e:t
}
export function readStroke(raw,{radius=.68,ref,closed,previous,prefer}={}){
 const pts=tidy(raw)
 const d=length(pts)
 if(pts.length<2||d<shortest)return
 closed??=d>3&&distance(pts[0],pts.at(-1))<Math.max(previous?.closed?1.18:1,d*.08)
 if(closed){
  const loop=resample([...pts,pts[0]],STEP).slice(0,-1)
  const rect=quadrangle(loop,ref),c=fitCircle(loop)
  const rotation=c?sweep(c.o,[...loop,loop[0]]):0
  const circle=c&&c.rms<Math.max(.08,c.r*.2)&&c.r>=radius*1.1&&Math.abs(rotation)>5
  const bias=previous?.kind==='rectangle'?.08:previous?.kind==='ring'?-.08:0
  if(rect&&prefer!=='ring'&&(!circle||prefer==='rectangle'||rect.bend+bias>.63||rect.miss<c.rms/c.r*.6))return rect
  const corner=turns(loop,true)
  if(circle&&(prefer==='ring'||corner.length<=2||rect)){
   const points=arcPoints(c.o,c.r,heading(c.o,pts[0]),2*Math.PI*Math.sign(rotation))
   points[points.length-1]=points[0]
   return {control:points,closed:true,kind:'ring',perfect:true,miss:c.rms/c.r}
  }
  if(corner.length>=3&&corner.length<=8){
   const sides=corner.map((c,k)=>{
    const e=corner[(k+1)%corner.length],ps=[]
    for(let i=c;i!==e;i=(i+1)%loop.length)ps.push(loop[i])
    ps.push(loop[e])
    return ps
   })
   if(sides.every(ps=>readPiece(ps,radius).kind==='line')){
    let t=sides.map(ps=>heading(ps[0],ps.at(-1)))
    const square=sides.length===4&&t.every((a,k)=>Math.abs(Math.abs(turn(t[(k+1)%4]-a))-right)<.35)
    let o=0
    if(square){
     // One orientation for the four sides, from their lengths.
     let sx=0,sz=0
     sides.forEach((ps,k)=>{const L=length(ps);sx+=L*Math.cos(4*t[k]);sz+=L*Math.sin(4*t[k])})
     o=Math.atan2(sz,sx)/4
     if(ref!=null){const e=turn(o-ref),f=e-right*Math.round(e/right);if(Math.abs(f)<.21)o-=f}
     t=t.map(a=>o+right*Math.round(turn(a-o)/right))
    }
    const lines=sides.map((ps,k)=>lineOf(ps,t[k]))
    let vertices=lines.map((l,k)=>meet(lines[(k-1+lines.length)%lines.length],l))
    if(vertices.some(v=>!v))return
    if(square){
     const w=distance(vertices[0],vertices[1]),h=distance(vertices[1],vertices[2])
     if(Math.abs(w-h)<=.15*Math.max(w,h)){
      const m={x:vertices.reduce((s,v)=>s+v.x,0)/4,z:vertices.reduce((s,v)=>s+v.z,0)/4},half=(w+h)/4
      const c=Math.cos(o),n=Math.sin(o)
      vertices=vertices.map(v=>{
       const u=Math.sign((v.x-m.x)*c+(v.z-m.z)*n),k=Math.sign(-(v.x-m.x)*n+(v.z-m.z)*c)
       return {x:m.x+u*half*c-k*half*n,z:m.z+u*half*n+k*half*c}
      })
     }
    }
    const control=[...vertices.map(v=>({x:v.x,z:v.z,corner:true})),{...vertices[0],corner:true}]
    return {control,closed:true,kind:square?'rectangle':'polygon',perfect:true}
   }
  }
  // Any other loop: a smooth one.
  const q=markCorners(simplify([...pts,pts[0]],Math.max(.1,Math.min(.4,d*.03))).slice(0,-1),pts,true)
  if(q.length>=3)return {control:q,closed:true,kind:'loop',perfect:false}
 }
 // A fast, nearly straight stroke is a straight street.
 const dev=Math.max(...pts.map(p=>distance(p,project(p,pts[0],pts.at(-1)))))
 if(dev<=Math.max(.1,.04*d)){
  const a=pts[0],b=pts.at(-1),t=square(heading(a,b),ref)
  return {control:[a,move(a,t,distance(a,b)*Math.cos(t-heading(a,b)))],kind:'line',perfect:false}
 }
 const q=resample(pts,STEP)
 const cut=[0,...turns(q,false),q.length-1]
 let pieces=[]
 for(let k=1;k<cut.length;k++)pieces.push(readPiece(q.slice(cut[k-1],cut[k]+1),radius))
 // A hook when lifting the finger, or a hesitation at the start.
 while(pieces.length>1&&pieces.at(-1).L<.32)pieces.pop()
 while(pieces.length>1&&pieces[0].L<.32)pieces.shift()
 // Tiny pieces between two turns belong to one rounded turn.
 pieces=pieces.filter((p,k)=>k===0||k===pieces.length-1||p.L>=.22)
 // Straight pieces: square corners and aligned runs.
 let perfect=false
 for(let k=0;k<pieces.length;k++){
  const p=pieces[k]
  if(p.kind!=='line')continue
  let t=heading(p.ps[0],p.ps.at(-1))
  const prev=pieces[k-1]?.kind==='line'?pieces[k-1].t:null
  if(prev==null)t=square(t,ref)
  else{
   const snapped=squareTo(t,prev)
   if(snapped!==t)perfect=true
   t=snapped
  }
  p.t=t
 }
 for(let k=1;k<pieces.length;k++){
  const a=pieces[k-1],b=pieces[k]
  if(a.kind==='line'&&b.kind==='line'&&Math.abs(turn(b.t-a.t))<.2){
   const ps=[...a.ps,...b.ps.slice(1)]
   pieces.splice(k-1,2,{kind:'line',ps,L:a.L+b.L,t:heading(ps[0],ps.at(-1))});k--;perfect=true
  }
 }
 if(pieces.length===1&&pieces[0].kind==='line'){
  const p=pieces[0],a=p.ps[0],t=square(heading(a,p.ps.at(-1)),ref)
  return {control:[a,move(a,t,distance(a,p.ps.at(-1))*Math.cos(t-heading(a,p.ps.at(-1))))],kind:'line',perfect:false}
 }
 const control=[]
 const push=p=>{if(!control.length||distance(control.at(-1),p)>.02)control.push(p)}
 for(let k=0;k<pieces.length;k++){
  const p=pieces[k]
  if(p.kind!=='line'){
   for(const v of p.points)push(v)
   continue
  }
  const l=lineOf(p.ps,p.t),prev=pieces[k-1],next=pieces[k+1]
  const start=prev?.kind==='line'?meet(lineOf(prev.ps,prev.t),l):null
  const end=next?.kind==='line'?meet(l,lineOf(next.ps,next.t)):null
  const a=start&&distance(start,p.ps[0])<1.2?start:onLine(p.ps[0],l)
  const b=end&&distance(end,p.ps.at(-1))<1.2?end:onLine(p.ps.at(-1),l)
  push(k===0?{x:a.x,z:a.z}:{x:a.x,z:a.z,corner:true})
  push(k===pieces.length-1?{x:b.x,z:b.z}:{x:b.x,z:b.z,corner:true})
 }
 if(control.length<2)return
 const kind=pieces.every(p=>p.kind==='line')?'lines':pieces.some(p=>p.kind==='free')?'curve':'arcs'
 return {control,kind,perfect}
}
// Corner cutting spreads the bends of a hand drawn curve evenly, so it
// reads as one flowing street rather than straight pieces with rounded
// joints. Deliberate corners stay corners.
export function soften(ps,rounds=3){
 let q=ps
 for(let r=0;r<rounds&&q.length>2;r++){
  const keep=q.map((p,i)=>i===0||i===q.length-1||p.fixed||deliberate(p,turn(heading(p,q[i+1])-heading(q[i-1],p))))
  const out=[q[0]]
  for(let i=0;i<q.length-1;i++){
   const a=q[i],b=q[i+1]
   if(!keep[i])out.push(mix(a,b,.25))
   out.push(keep[i+1]?b:mix(a,b,.75))
  }
  q=out
 }
 return q
}

// Cut the centre line into lots. Curves get shorter lots so their sides
// stay close to the arc. Consecutive lots share their cross sections.
// Switchbacks from a to b. The legs follow the contour, square to the
// climb n; half turns always climb, and a quarter turn at each end
// leaves and rejoins the climb. m half turns of radius r fill the rise
// exactly; the legs reach w past both ends.
export function serpentine(a,b,m,w,side=1,n=heading(a,b)){
 const dx=b.x-a.x,dz=b.z-a.z
 const along=dx*Math.cos(n)+dz*Math.sin(n),across=-dx*Math.sin(n)+dz*Math.cos(n)
 const r=along/(2*(m+1))
 if(r<=0||w<r+.3)return null
 const edge=s=>s>0?Math.max(0,across)+w:Math.min(0,across)-w
 const pts=[{x:a.x,z:a.z}]
 let p=pts[0],h=n,s=side,c=0
 const arc=angle=>{
  const k=Math.max(2,Math.ceil(Math.abs(angle)*r/.09)),o=move(p,h+Math.sign(angle)*right,r),start=heading(o,p)
  for(let j=1;j<=k;j++)pts.push(move(o,start+angle*j/k,r))
  p=pts.at(-1);h+=angle
 }
 const forward=to=>{
  const d=(to-c)*s,k=Math.max(1,Math.ceil(d/.3)),o=p
  if(d<0)return false
  for(let j=1;j<=k;j++)pts.push(move(o,h,d*j/k))
  p=pts.at(-1);c=to
  return true
 }
 arc(s*right);c=s*r
 if(!forward(edge(s)))return null
 for(let j=1;j<=m;j++){
  arc(-s*Math.PI);s=-s
  if(!forward(j<m?edge(s):across-s*r))return null
 }
 arc(-s*right)
 pts[pts.length-1]={x:b.x,z:b.z}
 return pts
}

export function lotsAlong(points,id,{first,last,closed}={}){
 const w=halfWidth(id),d=length(points)
 if(d<.05)return []
 const s=[0]
 for(let i=1;i<points.length;i++)s.push(s[i-1]+distance(points[i-1],points[i]))
 const tangent=k=>{
  // A ring closes on one cross section.
  if(closed&&(k===0||k===points.length-1))return heading(points.at(-2),points[1])
  const a=points[Math.max(0,k-1)],b=points[Math.min(points.length-1,k+1)]
  return heading(a,b)
 }
 const curvature=k=>{
  if(k<=0||k>=points.length-1)return 0
  const t=turn(heading(points[k],points[k+1])-heading(points[k-1],points[k]))
  return Math.abs(t)/Math.max(.02,(distance(points[k-1],points[k])+distance(points[k],points[k+1]))/2)
 }
 // Integrate the wished density, then cut at equal shares of it.
 const want=k=>1/Math.max(.32,Math.min(1,Math.sqrt(.11/(curvature(k)||1e-4))))
 const acc=[0]
 for(let k=1;k<points.length;k++)acc.push(acc[k-1]+distance(points[k-1],points[k])*(want(k-1)+want(k))/2)
 const n=Math.max(1,Math.round(acc.at(-1)))
 const at=target=>{
  let k=1
  while(k<acc.length-1&&acc[k]<target)k++
  const f=(target-acc[k-1])/((acc[k]-acc[k-1])||1)
  const p=mix(points[k-1],points[k],Math.max(0,Math.min(1,f)))
  const t0=tangent(k-1),t1=tangent(k)
  return {p,t:t0+turn(t1-t0)*f}
 }
 const sections=[]
 for(let i=0;i<=n;i++){
  const {p,t}=i===0?{p:points[0],t:tangent(0)}:i===n?{p:points.at(-1),t:tangent(points.length-1)}:at(acc.at(-1)*i/n)
  sections.push([move(p,t-right,w),move(p,t+right,w)])
 }
 if(first)sections[0]=first
 if(last)sections[n]=last
 if(closed&&!first&&!last)sections[n]=sections[0]
 const out=[]
 for(let i=0;i<n;i++){
  const a=sections[i],b=sections[i+1]
  out.push([a[0],b[0],b[1],a[1]])
 }
 return out
}

// What the existing network offers near a point: the closest street axis,
// its free end if any, and its direction.
export function nearestStreet(space,p,max,accept=()=>true){
 let hit
 space.near(p,item=>{
  // A street in a tunnel has no frontage.
  if(!item.road||item.cell?.tunnel||!accept(item))return
  const q=project(p,item.a,item.b),d=distance(p,q)
  if(d<max){max=d;hit={...item,p:q,d}}
 })
 return hit
}
// The half width of a lot carrying a street, measured across its axis.
export function sideOf(item){
 if(item.l.free)return halfWidth(item.cell.id)
 const n=item.t+right
 let s=0
 for(const c of item.q)s+=Math.abs((c.x-item.l.x)*Math.cos(n)+(c.z-item.l.z)*Math.sin(n))
 return Math.min(.5,s/item.q.length)
}
// Free ends of free streets: the end edge of a lot without a neighbour,
// a link or another street lot touching it.
export function freeEnd(space,grid,p,max=.55){
 let best
 space.near(p,o=>{
  if(!o.road||!o.l.free)return
  for(const [side,a,b] of [[0,o.q[1],o.q[2]],[2,o.q[3],o.q[0]]]){
   if(o.l.neighbors[side]>=0)continue
   const m=mix(a,b),d=distance(m,p)
   if(d<max){
    const axis=side===0?heading(o.a,o.b):heading(o.b,o.a)
    max=d;best={item:o,edge:[a,b],m,t:axis,d}
   }
  }
 })
 return best
}

// Once two arms share a point, new spokes keep their own bearing into
// that point. Squaring every arrival against the nearest arm would turn
// a fifth approach back onto one of the first four streets.
function junctionAt(space,grid,p){
 const ring=ringAt(space,p)
 if(ring&&ring.r>=1)return ring.p
 let hit,best=1
 space.near(p,o=>{
  if(!o.road||o.cell.tunnel||!o.l.free||distance(o.l,p)>2.5)return
  for(const j of o.l.links??[]){
   if(j>=o.l.i||!grid.lots[j]?.free)continue
   const [a,b]=axisOfLot(grid.lots[j])
   const cross=crossesAt(o.a,o.b,a,b)
   if(!cross)continue
   const d=distance(p,cross.p)
   if(d<best){best=d;hit=cross.p}
  }
 })
 return hit
}

// Fit a new street into the network. Returns the dense centre line, the
// pinned end sections, the run of lots to replace, and how each end met
// the network.
export function plan(space,grid,raw,id,{alt=false,rough=false,read}={}){
 const pts=raw.map(p=>({x:p.x,z:p.z}))
 const travel=length(pts),short=travel<shortest
 // Join nearby, facing dead ends at the actual kerbs. A chord through
 // the two centres alone can put a corner inside a shop on the bend.
 if(!alt&&travel>=.1&&travel<4.6&&travel<=distance(pts[0],pts.at(-1))*1.1){
  const a=freeEnd(space,grid,pts[0],1),b=freeEnd(space,grid,pts.at(-1),1)
  if(a&&b&&a.item.l!==b.item.l&&a.item.cell.id===id&&b.item.cell.id===id){
   const gap=distance(a.m,b.m),t=heading(a.m,b.m)
   if(gap>.12&&gap<3.2&&Math.cos(t-a.t)>.75&&Math.cos(t-b.t)<-.75){
    return {points:[a.m,b.m],first:orient(a.edge,a.m,t),last:orient(b.edge,b.m,t),
     meets:[a,b].map(v=>({kind:'continue',lot:v.item.l.i})),remove:new Set()}
   }
  }
 }
 if(short){
  const a=freeEnd(space,grid,pts[0],1),b=freeEnd(space,grid,pts.at(-1),1)
  if(!a||!b||a.item.l===b.item.l||distance(a.m,b.m)<.15)return {tap:true}
  return {points:[a.m,b.m],remove:new Set(),meets:[a,b].map(v=>({kind:'continue',lot:v.item.l.i}))}
 }
 const clean=!alt&&!rough
 const w=halfWidth(id),snap=Math.max(.62,w+.28)
 const meets=[null,null]
 // A retrace replaces the part of a free street it follows.
 if(!alt){
  const fix=retrace(space,grid,pts,id)
  if(fix)return fix
 }
 let shape=clean&&(read??readStroke(pts,{radius:minimumRadius(id)}))
 if(clean&&!shape)return {tap:true}
 const touches=p=>nearestStreet(space,p,Math.max(.62,w+.28))||freeEnd(space,grid,p,.9)
 // A closed shape touching a street is read as an open stroke.
 if(shape?.closed&&(touches(pts[0])||touches(pts.at(-1))))shape=readStroke(pts,{radius:minimumRadius(id),closed:false})
 let control=shape?shape.control.map(p=>({...p})):markCorners(simplify(pts,Math.max(.08,Math.min(.24,length(pts)*.028))),pts)
 const pinned={}
 for(const end of [0,1]){
  if(alt)break
  const k=end?pts.length-1:0,p=pts[k]
  // Where the stroke heads, about 6 m from its end.
  let toward=p
  for(let j=k;end?j>=0:j<pts.length;j+=end?-1:1){toward=pts[j];if(distance(p,toward)>.5)break}
  // A manually placed span may have no approach yet. Continue its real
  // centre line, ignoring the bearing of the underlying survey parcel.
  const bank=space.near(p,o=>o.cell.id==='bridge'&&o.cell.point&&distance(p,o.cell.point)<.92&&
   !space.near(o.cell.point,n=>n.road&&n.l.free&&distance(o.cell.point,project(o.cell.point,n.a,n.b))<.08))
  if(bank){
   const prev=space.near(bank.l,o=>o.cell.id==='bridge'&&o.cell.next===bank.l.i)
   const next=bank.cell.next!=null&&space.near(bank.l,o=>o.l.i===bank.cell.next)
   const m=bank.cell.point,inner=(prev||next)?.cell?.point
   if(inner&&(!prev||!next)&&Math.cos(heading(m,toward)-heading(inner,m))>-.1){
    const t=heading(inner,m),w=bank.cell.kind==='double'?.53:.48
    const lead=move(m,t,Math.min(.85,distance(m,pts[end?0:pts.length-1])*.33))
    if(end)control.splice(-1,1,lead,m)
    else control.splice(0,1,m,lead)
    pinned[end]=[move(m,t-right,w),move(m,t+right,w)]
    if(end)pinned[end].reverse()
    meets[end]={kind:'continue',lot:bank.l.i}
    continue
   }
  }
  // A dead end less than a bay away carries on when the stroke leaves it
  // forward or sideways. Beyond one bay this is a separate road.
  const cont=freeEnd(space,grid,p,1)
  const axis=heading(p,pts[end?0:pts.length-1])
  // A graded dead end has a real level cross section. Join it exactly,
  // even if the pointer landed on the curved outer kerb of the last bay.
  const carry=cont?.item.cell.graded&&Math.cos(axis-cont.t)>-.35
  const hub=carry?null:junctionAt(space,grid,p)??(cont&&cont.d<.38&&Math.cos(axis-cont.t)>-.82?cont.m:null)
  if(hub){
   const order=end?control.slice().reverse():control
   while(order.length>2&&distance(order[1],hub)<1)order.splice(1,1)
   order[0]=fixed(hub)
   if(end)control=order.reverse()
   meets[end]={kind:'hub',at:hub}
   continue
  }
  if(carry||cont&&Math.cos(heading(cont.m,toward)-cont.t)>-.35){
   // Carry on from a free end: same section, same direction.
   // Room to turn when the stroke leaves the end sideways.
   // A short link between two ends leaves room for both leads.
   const lead=move(cont.m,cont.t,Math.min(distance(pts[0],pts.at(-1))*.3,Math.max(minimumRadius(id)*1.4,Math.min(.9,distance(cont.m,toward)*.5))))
   if(end){control.splice(-1,1,lead,cont.m)}else{control.splice(0,1,cont.m,lead)}
   // Another kind of street starts on the same axis with its own width.
   if(cont.item.cell.id===id)pinned[end]=orient(cont.edge,cont.m,end?cont.t+Math.PI:cont.t)
   meets[end]={kind:'continue',lot:cont.item.l.i}
   continue
  }
  // An end that stops short of a street, still heading for it, reaches it
  // up to about a bay away from its kerb.
  const s=nearestStreet(space,p,cont?1:snap)??nearestStreet(space,p,snap+1,o=>{
   const n=o.t+right,len=distance(o.a,o.b)
   const off=(p.x-o.a.x)*Math.cos(n)+(p.z-o.a.z)*Math.sin(n)
   const along=(p.x-o.a.x)*Math.cos(o.t)+(p.z-o.a.z)*Math.sin(o.t)
   return along>-.3&&along<len+.3&&Math.abs(off)<sideOf(o)+w+1&&Math.cos(heading(toward,p)-(off>0?n+Math.PI:n))>.35
  })
  if(!s)continue
  let q=s.p
  // Line up with a street that already meets the same one nearby.
  let best=.9
  space.near(q,o=>{
   if(!o.road||o.l===s.l&&o===s||Math.abs(Math.cos(o.t-s.t))>.6)return
   for(const e of [o.a,o.b]){
    const along=distance(e,project(e,s.a,s.b))
    const dd=distance(e,q)
    if(along<.15+sideOf(s)&&dd<best&&dd>.01){
     // Only an arm on the other side counts as "opposite".
     const n=s.t+right,mine=Math.sign((toward.x-q.x)*Math.cos(n)+(toward.z-q.z)*Math.sin(n))
     const other=Math.sign((o.l.x-q.x)*Math.cos(n)+(o.l.z-q.z)*Math.sin(n))
     if(mine&&other&&mine!==other){best=dd;q=project(e,s.a,s.b)}
    }
   }
  })
  const n=s.t+right,side=Math.sign((toward.x-q.x)*Math.cos(n)+(toward.z-q.z)*Math.sin(n))||1
  const approach=move(q,n,side*Math.max(.7,sideOf(s)+w+.18))
  if(end){
   while(control.length>2&&distance(control.at(-2),q)<distance(approach,q)+.08)control.splice(-2,1)
   control.splice(-1,1,approach,q)
  }else{
   while(control.length>2&&distance(control[1],q)<distance(approach,q)+.08)control.splice(1,1)
   control.splice(0,1,q,approach)
  }
  meets[end]={kind:'tee',lot:s.l.i,at:q,t:s.t}
 }
 // Crossings: square up the run across each street the stroke passes.
 const before=control.length
 if(!alt)control=squareCrossings(space,grid,control,id,meets)
 if(control.length<2||length(control)<shortest)return {tap:true}
 const straight=control.length===2||control.every(p=>distance(p,project(p,control[0],control.at(-1)))<Math.max(.07,.04*length(control)))
 let points,closed=false
 if(control.length===3&&control[1].fixed&&control.length!==before)points=control
 else if(!meets[0]&&!meets[1]&&control.length===before){
  // Nothing to join: a free street keeps its own line, arc, ring or
  // rectangle.
  const line=centreLine(pts,{id,rough:rough||alt,closed:shape?.closed,shape})
  points=line?.points??control;closed=!!line?.closed
 }else if(straight)points=[control[0],control.at(-1)]
 else{const soft=soften(control);points=fillet(soft,{radius:minimumRadius(id),pinned:[0,soft.length-1]})}
 // The pinned end sections decide the exact end points.
 if(pinned[0])points[0]=mix(...pinned[0])
 if(pinned[1])points[points.length-1]=mix(...pinned[1])
 return {points,closed,first:pinned[0],last:pinned[1],meets,remove:new Set(),perfect:!!shape?.perfect}
}
export function crossesAt(a,b,c,d){
 const r={x:b.x-a.x,z:b.z-a.z},s={x:d.x-c.x,z:d.z-c.z}
 const den=r.x*s.z-r.z*s.x
 if(Math.abs(den)<1e-9)return
 const t=((c.x-a.x)*s.z-(c.z-a.z)*s.x)/den,u=((c.x-a.x)*r.z-(c.z-a.z)*r.x)/den
 if(t< -1e-6||t>1+1e-6||u< -1e-6||u>1+1e-6)return
 return {t,p:mix(a,b,t)}
}
const fixed=p=>({x:p.x,z:p.z,fixed:true})
function squareCrossings(space,grid,control,id,meets){
 const w=halfWidth(id),hits=[]
 // Arc length of every crossing with an existing street axis.
 let acc=0
 for(let i=1;i<control.length;i++){
  const a=control[i-1],b=control[i],seen=new Set(),n=Math.max(1,Math.ceil(distance(a,b)/1.5))
  for(let k=0;k<=n;k++)space.near(mix(a,b,k/n),o=>{
   if(!o.road||seen.has(o.l.i))return
   seen.add(o.l.i)
   const x=crossesAt(a,b,o.a,o.b)
   if(x)hits.push({s:acc+x.t*distance(a,b),p:x.p,o})
  })
  acc+=distance(a,b)
 }
 if(!hits.length)return control
 hits.sort((p,q)=>p.s-q.s)
 const total=acc,keep=[]
 for(const h of hits){
  if(keep.length&&h.s-keep.at(-1).s<.3)continue
  if(h.s<.3&&meets[0]||total-h.s<.3&&meets[1])continue
  // A diameter through an existing junction contributes two new arms.
  // Preserve its bearing instead of turning it onto a previous diameter.
  const hub=junctionAt(space,grid,h.p)
  if(hub&&distance(h.p,hub)<.55&&control.length===2&&h.s>1&&total-h.s>1){
   return [control[0],fixed(hub),control[1]]
  }
  h.reach=Math.max(.65,sideOf(h.o)+w+.15)
  if(h.s<h.reach*.6||total-h.s<h.reach*.6)continue
  keep.push(h)
 }
 if(!keep.length)return control
 // Rebuild the control line: drop points inside each squared stretch.
 const out=[],cum=[0]
 for(let i=1;i<control.length;i++)cum.push(cum[i-1]+distance(control[i-1],control[i]))
 let k=0
 for(let i=0;i<control.length;i++){
  while(k<keep.length&&keep[k].s<=cum[i]-keep[k].reach){
   const h=keep[k++],a=control[Math.max(0,i-1)],b=control[i]
   const n=h.o.t+right,dir=Math.sign(Math.cos(heading(a,b)-n))||1
   out.push(fixed(move(h.p,n,-dir*h.reach)),fixed(h.p),fixed(move(h.p,n,dir*h.reach)))
  }
  const inside=keep.some(h=>Math.abs(cum[i]-h.s)<h.reach)
  if(!inside||i===0||i===control.length-1)out.push(control[i])
 }
 while(k<keep.length){
  const h=keep[k++],a=control.at(-2),b=control.at(-1)
  const n=h.o.t+right,dir=Math.sign(Math.cos(heading(a,b)-n))||1
  out.splice(out.length-1,0,fixed(move(h.p,n,-dir*h.reach)),fixed(h.p),fixed(move(h.p,n,dir*h.reach)))
 }
 for(let i=1;i<out.length-1;i++){
  if(distance(out[i-1],out[i])<.02||Math.cos(heading(out[i-1],out[i])-heading(out[i],out[i+1]))<-.3){out.splice(i,1);i=Math.max(0,i-2)}
 }
 return out
}
// A stroke that stays along one free street and starts and ends on it
// replaces that part. Retracing smooths a sharp bend, and a nearly
// straight retrace straightens it.
function retrace(space,grid,pts,id){
 const d=length(pts)
 if(d<1.2)return
 // Drawing over a street of another kind replaces it with the new one,
 // aligned on the stroke: the stroke must then stay right over it.
 const along=(p,r=.58)=>nearestStreet(space,p,r,o=>o.l.free)
 const a=along(pts[0],1)
 const returns=a&&freeEnd(space,grid,pts[0],1)&&Math.abs(Math.cos(a.t-heading(pts[0],pts.at(-1))))>.97
 const b=along(pts.at(-1),returns?1.65:1)
 if(!a||!b||a.l===b.l)return
 const same=a.cell.id===id&&b.cell.id===id
 // Reshaping a street may wander a little further from it on a long run.
 const wander=same?Math.min(1.4,Math.max(.9,.15*distance(pts[0],pts.at(-1)))):.7
 if(Math.abs(Math.cos(heading(pts[0],pts.at(-1))-a.t))<.66&&d<3)return
 for(const p of resample(pts,Math.max(.35,d/12)))if(!along(p,Math.max(wander,a.d,b.d)+.001))return
 // Walk the chain of lots from a towards b.
 const chain=walk(grid,a.l.i,b.l.i)
 if(!chain||chain.length>2*d+6)return
 const remove=new Set(chain)
 const firstLot=grid.lots[chain[0]],lastLot=grid.lots[chain.at(-1)]
 // Keep the lots beyond: the new run starts on the edge shared with the
 // previous lot and ends on the edge shared with the next one.
 const before=neighbourOutside(grid,firstLot,remove),after=neighbourOutside(grid,lastLot,remove)
 // At a free end of the street the new run simply starts or stops there.
 const start=before?mix(...before.edge):project(pts[0],...axisOfLot(firstLot))
 const end=after?mix(...after.edge):project(pts.at(-1),...axisOfLot(lastLot))
 const t0=before?heading(mix(...before.far),start):heading(start,pts[Math.min(3,pts.length-1)])
 const t1=after?heading(end,mix(...after.far)):heading(pts[Math.max(0,pts.length-4)],end)
 const inner=pts.filter(p=>distance(p,start)>.45&&distance(p,end)>.45)
 const chord=q=>project(q,start,end)
 const pull=inner.map(p=>mix(p,chord(p),.35))
 const lead=move(start,t0,.45),tail=move(end,t1,-.45)
 const base=[start,lead,...simplify(pull.length>2?pull:[lead,tail],.12).filter(p=>distance(p,lead)>.2&&distance(p,tail)>.2),tail,end]
 const flat=inner.every(p=>distance(p,chord(p))<Math.max(.08,.06*distance(start,end)))
 const control=flat?[start,lead,tail,end]:base
 const points=flat&&!before&&!after?[start,end]:fillet(control,{radius:minimumRadius(id)})
 return {points,first:before&&orient(before.edge,start,t0),last:after&&orient(after.edge,end,t1),remove,meets:[{kind:'continue'},{kind:'continue'}],retrace:true}
}
// A cross section as [left, right] for a street heading t: left lies on
// the side of t minus a right angle, as in lotsAlong.
export function orient([a,b],p,t){
 const n=t-right,side=q=>(q.x-p.x)*Math.cos(n)+(q.z-p.z)*Math.sin(n)
 return side(a)>=side(b)?[a,b]:[b,a]
}
// Breadth first along the lots of one street.
export function walk(grid,from,to,limit=400){
 const prev=new Map([[from,-1]]),queue=[from]
 for(let n=0;n<queue.length&&n<limit;n++){
  const i=queue[n]
  if(i===to)break
  const l=grid.lots[i]
  for(const s of [0,2]){
   const j=l.neighbors[s]
   if(j>=0&&grid.lots[j]?.free&&!prev.has(j)){prev.set(j,i);queue.push(j)}
  }
 }
 if(!prev.has(to))return
 const out=[]
 for(let i=to;i!==-1;i=prev.get(i))out.unshift(i)
 return out
}
const axisOfLot=l=>[mix(l.corners[0],l.corners[3]),mix(l.corners[1],l.corners[2])]
function neighbourOutside(grid,l,inside){
 for(const s of [0,2]){
  const j=l.neighbors[s]
  if(j<0||inside.has(j))continue
  const o=grid.lots[j]
  const edge=s===0?[l.corners[1],l.corners[2]]:[l.corners[3],l.corners[0]]
  const k=o.neighbors.indexOf(l.i)
  const far=k===0?[o.corners[3],o.corners[0]]:[o.corners[1],o.corners[2]]
  return {lot:j,edge,far}
 }
}

// Rounded kerb corners where two free streets meet. Each fillet is a fan
// from the sharp corner of the two carriageway edges to an arc tangent to
// both, so the carriageway spreads into the corner like a real kerb radius.
export function kerbFillets(grid,cells,roads,kerbShare=()=>.17,clear=()=>true){
 const out=[],done=new Set(),corners=new Set(),rank={path:0,cycleway:1,pedestrian:2,roman:3,avenue:4,boulevard:5}
 const axis=l=>[mix(l.corners[0],l.corners[3]),mix(l.corners[1],l.corners[2])]
 const half=i=>distance(grid.lots[i].corners[0],grid.lots[i].corners[3])/2*(1-2*kerbShare(cells[i].id))
 const inside=(p,i)=>{
  const q=grid.lots[i]?.corners
  if(!q)return false
  for(let k=0;k<4;k++){const u=q[k],v=q[(k+1)%4];if((v.x-u.x)*(p.z-u.z)-(v.z-u.z)*(p.x-u.x)<-1e-6)return false}
  return true
 }
 const road=j=>j>=0&&grid.lots[j]?.free&&isStreetId(cells[j]?.id)
 const near=(p,i,depth=2)=>{
  const seen=new Set([i]),stack=[[i,0]]
  while(stack.length){
   const [j,d]=stack.pop()
   if(inside(p,j))return true
   if(d>=depth)continue
   for(const k of [...grid.lots[j].neighbors,...(grid.lots[j].links??[])])if(road(k)&&!seen.has(k)){seen.add(k);stack.push([k,d+1])}
  }
  return false
 }
 const meet=(p,t,q,u)=>{
  const den=Math.cos(t)*Math.sin(u)-Math.sin(t)*Math.cos(u)
  if(Math.abs(den)<.2)return
  return move(p,t,((q.x-p.x)*Math.sin(u)-(q.z-p.z)*Math.cos(u))/den)
 }
 for(const i of roads){
  for(const j of grid.lots[i].links??[]){
   const key=Math.min(i,j)+':'+Math.max(i,j)
   if(done.has(key)||!road(j))continue
   done.add(key)
   const [a,b]=axis(grid.lots[i]),[c]=axis(grid.lots[j]),ti=heading(a,b),tj=heading(c,axis(grid.lots[j])[1])
   if(Math.abs(Math.sin(tj-ti))<.3)continue
   const hi=half(i),hj=half(j)
   const id=(rank[cells[i].id]??3)>=(rank[cells[j].id]??3)?cells[i].id:cells[j].id
   for(const si of [-1,1])for(const sj of [-1,1]){
    const C=meet(move(a,ti+Math.PI/2,si*hi),ti,move(c,tj+Math.PI/2,sj*hj),tj)
    if(!C)continue
    for(const ui of [ti,ti+Math.PI])for(const uj of [tj,tj+Math.PI]){
     const angle=Math.acos(Math.max(-1,Math.min(1,Math.cos(ui-uj))))
     if(angle<.35||angle>2.75)continue
     // Take the roundest corner that the façades around leave free.
     const bank=Math.min(distance(grid.lots[i].corners[0],grid.lots[i].corners[3])/2-hi,distance(grid.lots[j].corners[0],grid.lots[j].corners[3])/2-hj)
     const bisector=Math.atan2(Math.sin(ui)+Math.sin(uj),Math.cos(ui)+Math.cos(uj))
     const kerbArc=(r,q)=>Array.from({length:q+1},(_,k)=>{const O=move(C,bisector,r/Math.sin(angle/2)),a=heading(O,move(C,ui,r/Math.tan(angle/2))),b=heading(O,move(C,uj,r/Math.tan(angle/2)));return move(O,a+turn(b-a)*k/q,Math.max(.03,r-bank))})
     const r=[.5,.36,.22].map(v=>Math.min(v,.5*Math.tan(angle/2))).find((v,k)=>k===2||clear(kerbArc(v,4))),reach=r/Math.tan(angle/2)
     // The two kerbs must run on, away from the corner, along their own
     // streets, and the corner itself must stay outside both carriageways.
     const P=move(C,ui,reach+.03),Q=move(C,uj,reach+.03)
     if(!near(P,i)||!near(Q,j))continue
     const bis=Math.atan2(Math.sin(ui)+Math.sin(uj),Math.cos(ui)+Math.cos(uj))
     // The corner sits on the pavement side of both kerbs, the opposite
     // side inside both carriageways.
     const across=(p,o,t,h)=>Math.abs((p.x-o.x)*Math.sin(t)-(p.z-o.z)*Math.cos(t))<h-1e-3
     const inner=move(C,bis,.04),probe=move(C,bis+Math.PI,.04)
     if(across(inner,a,ti,hi)||across(inner,c,tj,hj))continue
     if(!across(probe,a,ti,hi+.02)||!across(probe,c,tj,hj+.02))continue
     const U=move(C,ui,reach),V=move(C,uj,reach),O=move(C,bis,r/Math.sin(angle/2))
     const from=heading(O,U),sweep=turn(heading(O,V)-from),arc=[]
     for(let k=0;k<=6;k++)arc.push(move(O,from+sweep*k/6,r))
     const at=Math.round(C.x*50)+':'+Math.round(C.z*50)
     if(corners.has(at))continue
     corners.add(at);out.push({corner:C,arc,id,kerb:bank>.05&&clear(kerbArc(r,4))?kerbArc(r,6):null})
    }
   }
  }
 }
 return out
}

// Distinguish repainting the centre line from drawing a second edge of
// a square. Sample along the whole stroke, including between sparse taps.
export function roadsideIntent(space,raw,previous){
 const tap=length(raw)<.17
 if(tap&&raw.length>1&&length(raw)>=.1){
  const a=freeEnd(space,null,raw[0],1),b=freeEnd(space,null,raw.at(-1),1)
  if(a&&b&&a.item.l!==b.item.l)return
 }
 const existing=ringAt(space,raw[0])
 if(existing)return tap?{p:existing.p}:undefined
 const a=nearestStreet(space,raw[0],tap?1:3,o=>!['bridge','quay'].includes(o.cell.id))
 if(!a)return
 if(tap)return {p:a.p}
 const t=heading(raw[0],raw.at(-1))
 if(Math.abs(Math.cos(t-a.t))<.95||length(raw)<1)return
 let d=0,side=0,mid
 for(let k=0;k<=6;k++){
  const p=mix(raw[0],raw.at(-1),k/6)
  const b=nearestStreet(space,p,3,o=>Math.abs(Math.cos(t-o.t))>.94)
  if(!b)return
  const off=(p.z-b.p.z)*Math.cos(t)-(p.x-b.p.x)*Math.sin(t)
  if(Math.abs(b.d-a.d)>.29||Math.abs(off)<.28||side*off<0)return
  side=Math.sign(off);d+=b.d/7
  if(k===3)mid=b
 }
 if(d<(previous?.kind==='square'?1.08:1))return {p:mid.p,offset:d}
 const gap=sideOf(mid)+2*.88+.3
 if(d<gap)return {shift:side*(gap-d),axis:t}
}

export function plaza(space,p,offset=0,wet){
 const existing=ringAt(space,p)
 const key=squareKey(existing?.p??p),[x,z]=key.split(',').map(v=>+v/10)
 const r=existing?Math.min(existing.limit,Math.max(.82,existing.r+.2)):
  roomBetween(space,{x,z},Math.min(Math.max(.82,offset+.08),squareRoom(space,{x,z},2.6,wet)-.11))
 if(r<.3)return
 return {free:true,reason:'Small square',square:{key,x,z,r},patch:{},lots:{},good:[],bad:[],remove:new Set(),path:[p],error:''}
}
