import {N,M} from './land.js'

// The survey says which cells are wet: that mask decides where one may build
// and never changes. This module draws the same water with its true outline,
// four samples to a cell, from the mapped polygons and centrelines when they
// are known, or from a smoothed reading of the mask when they are not.
export const FINE=4,W=N*FINE
const SUB=2*FINE,Q=N*SUB,UNIT=20
const still=new Set(['lake','pond','dock','swimming_pool','reservoir','basin'])
const open=new Set(['ocean','sea','bay','strait'])

// Vector tiles to survey cells. Coordinates are kept as twentieths of a cell
// so a whole river weighs a few kilobytes in a save.
export function outlines(tiles,cx,cy,scale){
 const areas=[],lines=[]
 for(const {tile,x,y} of tiles)for(const name of ['water','waterway']){
  const layer=tile.layers[name]
  for(let k=0;k<(layer?.length??0);k++){
   const f=layer.feature(k),p=f.properties,line=name==='waterway'
   if(p.intermittent||p.brunnel==='tunnel'||line&&!['river','stream','canal'].includes(p.class))continue
   const parts=f.loadGeometry().map(part=>{
    const out=[]
    for(const q of part){
     const u=Math.round(((x-cx+q.x/f.extent)*scale)*UNIT),v=Math.round(((y-cy+q.y/f.extent)*scale)*UNIT)
     if(out.length&&out.at(-2)===u&&out.at(-1)===v)continue
     out.push(u,v)
    }
    return out
   }).filter(part=>part.length>=(line?4:6))
   if(!parts.length)continue
   if(line)for(const at of parts.flatMap(q=>reach(q)))lines.push({kind:p.class,at})
   else areas.push({kind:open.has(p.class)?'sea':still.has(p.class)?'lake':'river',rings:parts.map(r=>clip(r)).filter(r=>r.length>=6)})
  }
 }
 return {areas:areas.filter(a=>a.rings.length),lines}
}
// Sutherland and Hodgman on the four sides of the survey, with a margin: the
// ocean polygon of a coast would otherwise carry a whole tile of vertices.
function clip(ring,limit=UNIT*(M+6)){
 for(const [axis,sign] of [[0,1],[0,-1],[1,1],[1,-1]]){
  const out=[]
  for(let i=0;i<ring.length;i+=2){
   const j=(i+2)%ring.length,a=[ring[i],ring[i+1]],b=[ring[j],ring[j+1]]
   const da=limit-sign*a[axis],db=limit-sign*b[axis]
   if(da>=0)out.push(...a)
   if(da>=0!==db>=0){const t=da/(da-db);out.push(Math.round(a[0]+(b[0]-a[0])*t),Math.round(a[1]+(b[1]-a[1])*t))}
  }
  ring=out
  if(ring.length<6)return []
 }
 return ring
}
// A mapped stream runs across its whole tile, far past the survey. Keep the
// stretches inside the margin: one line may leave and come back.
function reach(at,limit=UNIT*(M+6)){
 const parts=[]
 let run=null
 for(let i=0;i+3<at.length;i+=2){
  const x=at[i],z=at[i+1],dx=at[i+2]-x,dz=at[i+3]-z
  let from=0,to=1
  for(const [p,d] of [[x,dx],[z,dz]]){
   if(!d){if(Math.abs(p)>limit)to=-1;continue}
   const a=(-limit-p)/d,b=(limit-p)/d
   from=Math.max(from,Math.min(a,b));to=Math.min(to,Math.max(a,b))
  }
  if(from>=to){run=null;continue}
  if(!run||from>0)parts.push(run=[Math.round(x+dx*from),Math.round(z+dz*from)])
  const u=Math.round(x+dx*to),v=Math.round(z+dz*to)
  if(run.at(-2)!==u||run.at(-1)!==v)run.push(u,v)
  if(to<1)run=null
 }
 return parts.filter(part=>part.length>=4)
}
// Towns founded in December 2026 may hold lines that were never cut, which
// made their exported saves unreadable. Cut them on the way in. Anything else
// that is wrong stays wrong, for validShores to refuse.
export function nearShores(s){
 if(validShores(s)||!Array.isArray(s?.lines))return s
 const numbers=at=>Array.isArray(at)&&at.length%2===0&&at.every(Number.isInteger)
 return {...s,lines:s.lines.flatMap(l=>numbers(l?.at)?reach(l.at).map(at=>({...l,at})):[l])}
}
export const validShores=s=>s!==null&&typeof s==='object'&&Array.isArray(s.areas)&&Array.isArray(s.lines)&&
 s.areas.length<4000&&s.lines.length<4000&&
 s.areas.every(a=>['sea','lake','river'].includes(a?.kind)&&Array.isArray(a.rings)&&a.rings.every(whole))&&
 s.lines.every(l=>['river','stream','canal'].includes(l?.kind)&&whole(l.at))
const whole=r=>Array.isArray(r)&&r.length>=4&&r.length%2===0&&r.every(v=>Number.isInteger(v)&&Math.abs(v)<4000)

// Corner cutting: a digitised brook becomes a run of natural bends.
export function bends(at,times=2){
 for(let n=0;n<times;n++){
  const out=[at[0],at[1]]
  for(let i=0;i+3<at.length;i+=2){
   const [a,b,c,d]=[at[i],at[i+1],at[i+2],at[i+3]]
   if(i)out.push(.75*a+.25*c,.75*b+.25*d)
   if(i+5<at.length)out.push(.25*a+.75*c,.25*b+.75*d)
  }
  out.push(at.at(-2),at.at(-1))
  at=out
 }
 return at
}
// Half widths, in cells, of water mapped only as a line.
const HALF_WIDTH={river:.46,canal:.4,stream:.23}

function fill(wet,rings,mark){
 const rows=Array.from({length:Q},()=>[]),k=SUB/UNIT,o=(M+.5)*SUB
 for(const r of rings)for(let i=0;i<r.length;i+=2){
  const j=(i+2)%r.length
  let [x0,y0,x1,y1]=[r[i]*k+o,r[i+1]*k+o,r[j]*k+o,r[j+1]*k+o]
  if(y0===y1)continue
  if(y0>y1)[x0,y0,x1,y1]=[x1,y1,x0,y0]
  for(let y=Math.max(0,Math.ceil(y0-.5));y<Math.min(Q,y1-.5);y++)rows[y].push(x0+(y+.5-y0)*(x1-x0)/(y1-y0))
 }
 for(let y=0;y<Q;y++){
  const row=rows[y].sort((a,b)=>a-b)
  for(let i=0;i+1<row.length;i+=2)
   for(let x=Math.max(0,Math.ceil(row[i]-.5));x<Math.min(Q,row[i+1]-.5);x++)wet[y*Q+x]=mark
 }
}
function stroke(wet,at,half,mark){
 const k=SUB/UNIT,o=(M+.5)*SUB
 const p=bends(at)
 for(let i=0;i+3<p.length;i+=2){
  const x0=p[i]*k+o,y0=p[i+1]*k+o,dx=p[i+2]*k+o-x0,dy=p[i+3]*k+o-y0,l2=dx*dx+dy*dy||1
  // Brooks widen and narrow a little along their course.
  const r=half*SUB*(1+.2*Math.sin(x0*.09+1.7*Math.sin(y0*.07)))
  for(let y=Math.max(0,Math.floor(Math.min(y0,y0+dy)-r));y<=Math.min(Q-1,Math.max(y0,y0+dy)+r);y++)
   for(let x=Math.max(0,Math.floor(Math.min(x0,x0+dx)-r));x<=Math.min(Q-1,Math.max(x0,x0+dx)+r);x++){
    const u=x+.5-x0,v=y+.5-y0,t=Math.max(0,Math.min(1,(u*dx+v*dy)/l2))
    if((u-t*dx)**2+(v-t*dy)**2<=r*r&&!wet[y*Q+x])wet[y*Q+x]=mark
   }
 }
}
// Without mapped shapes, round the steps of the mask. Thin courses weigh more
// so that a brook one cell wide stays continuous.
function fromMask(water){
 const w=new Float32Array(N*N)
 for(let i=0;i<N*N;i++)if(water[i]){
  let n=0
  const x=i%N,y=(i/N)|0
  for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)n+=water[Math.max(0,Math.min(N-1,y+b))*N+Math.max(0,Math.min(N-1,x+a))]?1:0
  w[i]=1+Math.max(0,6-n)*.27
 }
 const R=Math.ceil(2.2*SUB),sum=.72*SUB*Math.sqrt(2*Math.PI)
 const rows=new Float32Array(N*Q),wet=new Uint8Array(Q*Q)
 for(let y=0;y<N;y++)for(let x=0;x<Q;x++){
  let v=0
  for(let c=Math.max(0,Math.floor((x-R)/SUB));c<=Math.min(N-1,Math.floor((x+R)/SUB));c++)if(w[y*N+c]){
   const at=x+.5-(c+.5)*SUB
   v+=w[y*N+c]*Math.exp(-((at/(.72*SUB))**2)/2)
  }
  rows[y*Q+x]=v*SUB/sum
 }
 for(let x=0;x<Q;x++)for(let y=0;y<Q;y++){
  let v=0
  for(let c=Math.max(0,Math.floor((y-R)/SUB));c<=Math.min(N-1,Math.floor((y+R)/SUB));c++){
   const r=rows[c*Q+x]
   if(r){const at=y+.5-(c+.5)*SUB;v+=r*Math.exp(-((at/(.72*SUB))**2)/2)}
  }
  if(v*SUB/sum>.5)wet[y*Q+x]=3
 }
 return wet
}

// Signed distance to the bank, in cells: negative on the water, positive on
// land, held within two cells and a half. Also the kind of water per cell.
export const REACH=2.5
export function shoreField(field){
 const {water}=field,shapes=field.shores
 let wet
 if(shapes?.areas?.length||shapes?.lines?.length){
  wet=new Uint8Array(Q*Q)
  for(const l of shapes.lines)stroke(wet,l.at,HALF_WIDTH[l.kind],3)
  for(const kind of ['river','lake','sea'])for(const a of shapes.areas)if(a.kind===kind)fill(wet,a.rings,kind==='sea'?1:kind==='lake'?2:3)
  // The survey has the last word: no water over ground that may be built,
  // and wet cells the map no longer shows keep their rounded shape.
  const reach=new Uint8Array(N*N),shown=new Uint8Array(N*N)
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const i=y*N+x
   for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)if(water[Math.max(0,Math.min(N-1,y+b))*N+Math.max(0,Math.min(N-1,x+a))])reach[i]=1
  }
  for(let y=0,k=0;y<Q;y++)for(let x=0;x<Q;x++,k++)if(wet[k]){
   const i=((y/SUB)|0)*N+((x/SUB)|0)
   if(!reach[i])wet[k]=0
   else shown[i]=1
  }
  const lost=new Uint8Array(N*N)
  let any=false
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(water[y*N+x]){
   let near=false
   for(let b=-1;b<2&&!near;b++)for(let a=-1;a<2&&!near;a++)near=!!shown[Math.max(0,Math.min(N-1,y+b))*N+Math.max(0,Math.min(N-1,x+a))]
   if(!near)lost[y*N+x]=any=1
  }
  if(any){const extra=fromMask(lost);for(let k=0;k<extra.length;k++)wet[k]||=extra[k]}
 }else wet=fromMask(water)
 return distances(wet)
}
function distances(wet){
 const far=REACH*SUB*5+9,land=new Uint8Array(Q*Q),sea=new Uint8Array(Q*Q)
 for(let k=0;k<wet.length;k++){land[k]=wet[k]?0:far;sea[k]=wet[k]?far:0}
 for(const d of [land,sea]){
  for(let y=0,k=0;y<Q;y++)for(let x=0;x<Q;x++,k++){
   let v=d[k]
   if(!v)continue
   if(x&&d[k-1]+5<v)v=d[k-1]+5
   if(y){
    if(d[k-Q]+5<v)v=d[k-Q]+5
    if(x&&d[k-Q-1]+7<v)v=d[k-Q-1]+7
    if(x<Q-1&&d[k-Q+1]+7<v)v=d[k-Q+1]+7
   }
   d[k]=v
  }
  for(let y=Q-1,k=Q*Q-1;y>=0;y--)for(let x=Q-1;x>=0;x--,k--){
   let v=d[k]
   if(!v)continue
   if(x<Q-1&&d[k+1]+5<v)v=d[k+1]+5
   if(y<Q-1){
    if(d[k+Q]+5<v)v=d[k+Q]+5
    if(x<Q-1&&d[k+Q+1]+7<v)v=d[k+Q+1]+7
    if(x&&d[k+Q-1]+7<v)v=d[k+Q-1]+7
   }
   d[k]=v
  }
 }
 const out=new Float32Array(W*W),kinds=new Uint8Array(N*N),unit=1/(4*5*SUB)
 for(let y=0,k=0;y<W;y++)for(let x=0;x<W;x++,k++){
  const i=2*y*Q+2*x
  out[k]=(land[i]+land[i+1]+land[i+Q]+land[i+Q+1]-sea[i]-sea[i+1]-sea[i+Q]-sea[i+Q+1])*unit
 }
 for(let k=0;k<wet.length;k++)if(wet[k]){
  const i=((Math.floor(k/Q)/SUB)|0)*N+(((k%Q)/SUB)|0)
  if(!kinds[i]||wet[k]<kinds[i])kinds[i]=wet[k]
 }
 // One light pass removes the last steps of the raster.
 const soft=out.slice()
 for(let y=1;y<W-1;y++)for(let x=1;x<W-1;x++){
  const k=y*W+x
  if(Math.abs(out[k])<REACH-.2)soft[k]=(4*out[k]+2*(out[k-1]+out[k+1]+out[k-W]+out[k+W])+out[k-W-1]+out[k-W+1]+out[k+W-1]+out[k+W+1])/16
 }
 return {distance:soft,kinds}
}
export const readShore=(d,x,z)=>{
 const u=Math.max(0,Math.min(W-1.001,(x+M+.5)*FINE-.5)),v=Math.max(0,Math.min(W-1.001,(z+M+.5)*FINE-.5))
 const i=u|0,j=v|0,a=u-i,b=v-j,k=j*W+i
 return (d[k]*(1-a)+d[k+1]*a)*(1-b)+(d[k+W]*(1-a)+d[k+W+1]*a)*b
}
