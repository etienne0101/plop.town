import {N,M,C,S,ids} from './land.js'
import {shoreField,readShore} from './shores.js'

// A surveyed height field knows nothing of rivers: trees, bridges and valley
// sides leave the water humped and tilted. This module gives each course a
// surface that is level from bank to bank and only ever goes down on its way
// to the sea, the lake or the edge of the map, and the direction it flows.
// The survey itself is never modified: all of this is scenery.
export const SEA=1,LAKE=2,RIVER=3
const around=[1,N,-1,-N,N+1,N-1,-N-1,-N+1]
const inside=(i,d)=>{const x=i%N+(((d%N)+N+1)%N-1),y=i+d;return y>=0&&y<N*N&&x>=0&&x<N}
const step=(i,d)=>inside(i,d)?i+d:-1

function bodies(water){
 const label=new Int16Array(N*N).fill(-1),groups=[]
 for(const i of ids)if(water[i]&&label[i]<0){
  const q=[i],k=groups.length
  label[i]=k;groups.push(q)
  for(let j=0;j<q.length;j++)for(const d of around){
   const n=step(q[j],d)
   if(n>=0&&water[n]&&label[n]<0){label[n]=k;q.push(n)}
  }
 }
 return {label,groups}
}
const quantile=(list,q)=>list.length?list.sort((a,b)=>a-b)[Math.min(list.length-1,Math.floor(q*list.length))]:NaN

// Where a course leaves the survey. Mapped centrelines are drawn downstream,
// which settles the slow rivers whose fall is lost in the noise.
function mouths(group,label,k,h,lines){
 const rim=group.filter(i=>{const x=i%N,y=(i/N)|0;return !x||!y||x===N-1||y===N-1}),seen=new Set(),runs=[]
 const member=new Set(rim)
 for(const i of rim)if(!seen.has(i)){
  const q=[i];seen.add(i)
  for(let j=0;j<q.length;j++)for(const d of around){
   const n=step(q[j],d)
   if(n>=0&&member.has(n)&&!seen.has(n)){seen.add(n);q.push(n)}
  }
  runs.push({cells:q,level:quantile(q.map(c=>h[c]),.3),vote:0})
 }
 for(const l of lines??[])for(let j=0;j+3<l.at.length;j+=2){
  const [x0,y0,x1,y1]=l.at.slice(j,j+4).map(v=>v/20),x=x1+M,y=y1+M
  if(Math.max(Math.abs(x0),Math.abs(y0))<M-9&&Math.max(Math.abs(x1),Math.abs(y1))<M-9)continue
  const length=Math.hypot(x1-x0,y1-y0)
  if(!length)continue
  for(const r of runs)for(let n=0;n<r.cells.length;n+=2){
   const cx=r.cells[n]%N,cy=(r.cells[n]/N)|0
   if((cx-x)**2+(cy-y)**2>16)continue
   const nx=cx===0?-1:cx===N-1?1:0,ny=cy===0?-1:cy===N-1?1:0
   r.vote+=(l.kind==='stream'?.4:1)*((x1-x0)*nx+(y1-y0)*ny)
   break
  }
 }
 if(!runs.length)return []
 const mean=runs.reduce((s,r)=>s+r.level,0)/runs.length
 for(const r of runs)r.score=Math.max(-1.5,Math.min(1.5,r.vote*.25))+Math.max(-4,Math.min(4,(mean-r.level)/1.6))
 runs.sort((a,b)=>b.score-a.score)
 if(runs.length===1)return runs[0].vote<-3?[]:runs
 return runs.filter((r,j)=>!j||r.vote>3&&r.level<runs[0].level+1.5)
}

export function courses(field){
 const {water,h,ground}=field,{distance,kinds}=shoreField(field),lines=field.shores?.lines
 const {label,groups}=bodies(water),level=Float32Array.from(h),flow=new Float32Array(2*N*N),pace=new Float32Array(N*N),fall=new Float32Array(N*N)
 const run=new Float32Array(N*N).fill(-1),kind=new Uint8Array(N*N)
 // Distance to dry land, to tell a stream from a wide reach.
 const width=new Float32Array(N*N)
 for(const i of ids)width[i]=water[i]?99:0
 for(const [from,to,by] of [[0,N*N,1],[N*N-1,-1,-1]])for(let i=from;i!==to;i+=by)if(water[i])
  for(const d of by>0?[-1,-N,-N-1,-N+1]:[1,N,N+1,N-1]){const n=step(i,d);if(n>=0)width[i]=Math.min(width[i],width[n]+(Math.abs(d)===1||Math.abs(d)===N?1:1.41))}
 for(const [k,group] of groups.entries()){
  const salt=group.filter(i=>ground?.[i]===9||kinds[i]===SEA)
  for(const i of group)kind[i]=RIVER
  let seaLevel=salt.length?quantile(salt.map(i=>h[i]),.5):0
  for(const i of salt){kind[i]=SEA;level[i]=seaLevel}
  const mapped=group.reduce((n,i)=>n+(kinds[i]===LAKE),0),broad=group.reduce((m,i)=>Math.max(m,width[i]),0)
  // A pond, or a lake held entirely by the survey, is simply level.
  let outlets=salt.length?salt:mouths(group,label,k,h,lines).flatMap(r=>r.cells)
  // A lake that reaches the edge of the map swallows its own rivers.
  if(!salt.length&&mapped>12&&outlets.every(i=>kinds[i]===LAKE)){
   const lake=group.filter(i=>kinds[i]===LAKE),flat=quantile(lake.map(i=>h[i]),.3)
   for(const i of lake){kind[i]=SEA;level[i]=flat}
   salt.push(...lake);seaLevel=flat;outlets=lake
  }
  const pond=!salt.length&&!outlets.length&&(mapped>.8*group.length||broad>4.5||broad**2*3>group.length)
  if(pond||salt.length===group.length){
   const flat=pond?quantile(group.map(i=>h[i]),.25):seaLevel
   for(const i of group){level[i]=flat;if(pond)kind[i]=LAKE}
   continue
  }
  if(!outlets.length)outlets.push(group.reduce((a,b)=>h[b]<h[a]?b:a))
  // Distance to the mouth, measured along the water.
  const queue=[]
  const push=(i,d)=>{if(run[i]>=0&&run[i]<=d)return;run[i]=d;(queue[Math.round(d*10)]??=[]).push(i)}
  for(const i of outlets)push(i,0)
  for(let b=0;b<queue.length;b++)for(let j=0;j<(queue[b]?.length??0);j++){
   const i=queue[b][j]
   if(Math.round(run[i]*10)!==b)continue
   for(const d of around){
    const n=step(i,d)
    if(n>=0&&water[n]&&kind[n]!==SEA)push(n,run[i]+(Math.abs(d)===1||Math.abs(d)===N?1:1.4))
   }
  }
  // Slices across the current, from the mouth up. Each takes the low water
  // of the survey, and never stands above its own banks.
  const slice=new Map(),nodes=[]
  const cells=group.filter(i=>run[i]>=0&&kind[i]!==SEA).sort((a,b)=>run[a]-run[b])
  for(const i of cells)if(!slice.has(i)){
   const bin=Math.floor(run[i]/2),q=[i],n={bin,cells:q,down:new Set(),up:new Set()}
   slice.set(i,n);nodes.push(n)
   for(let j=0;j<q.length;j++)for(const d of around){
    const c=step(q[j],d)
    if(c>=0&&label[c]===k&&run[c]>=0&&kind[c]!==SEA&&Math.floor(run[c]/2)===bin&&!slice.has(c)){slice.set(c,n);q.push(c)}
   }
  }
  for(const n of nodes){
   const banks=[]
   for(const i of n.cells)for(const d of around){
    const c=step(i,d)
    if(c<0)continue
    if(!water[c])banks.push(h[c])
    else if(kind[c]===SEA)n.sea=true
    else{const o=slice.get(c);if(o&&o!==n)(o.bin<n.bin?n.down:n.up).add(o)}
   }
   n.raw=quantile(n.cells.map(i=>h[i]),.22)
   if(banks.length>1)n.raw=Math.min(n.raw,quantile(banks,.2)-.25)
   if(salt.length)n.raw=Math.max(n.raw,seaLevel)
  }
  nodes.sort((a,b)=>a.bin-b.bin)
  for(const n of nodes)n.fill=Math.max(n.raw,n.sea?seaLevel:-1e9,...[...n.down].map(o=>o.fill??-1e9))
  for(const n of nodes.toReversed())n.carve=Math.min(n.raw,...[...n.up].map(o=>o.carve??1e9))
  for(const n of nodes)n.level=Math.max(salt.length?seaLevel:-1e9,.3*n.fill+.7*n.carve)
  // Gentle the breaks without ever sending the water uphill.
  for(let pass=0;pass<6;pass++){
   for(const n of nodes){
    const down=n.down.size?Math.max(...[...n.down].map(o=>o.level)):n.sea?seaLevel:n.level
    const up=n.up.size?Math.min(...[...n.up].map(o=>o.level)):n.level
    n.next=.5*n.level+.25*down+.25*up
   }
   for(const n of nodes)n.level=n.next
  }
  for(const n of nodes)for(const i of n.cells)level[i]=n.level
  let next=level.slice()
  for(let pass=0;pass<12;pass++){
   for(const i of cells){
    let sum=2*level[i],c=2
    for(const d of [1,N,-1,-N]){const n=step(i,d);if(n>=0&&label[n]===k){sum+=level[n];c++}}
    next[i]=sum/c
   }
   for(const i of cells)level[i]=next[i]
  }
  // The current runs towards the mouth, faster where it is steep or narrow.
  const u=new Float32Array(cells.length),v=u.slice(),at=new Map(cells.map((i,j)=>[i,j]))
  // Relax the distances into a potential: streamlines then follow the bends
  // instead of the eight headings of the grid.
  const fixed=new Set(outlets.filter(i=>kind[i]!==SEA)),near=cells.map(i=>[1,N,-1,-N].map(d=>step(i,d)).filter(n=>n>=0&&label[n]===k&&run[n]>=0)),potential=run
  for(let pass=0,n=Math.min(44,8+Math.round(broad*3));pass<n;pass++)for(let j=0;j<cells.length;j++){
   const q=pass%2?cells.length-1-j:j,i=cells[q],x=i%N
   if(fixed.has(i)||!near[q].length||x===0||x===N-1||i<N||i>=N*(N-1))continue
   let sum=0
   for(const n of near[q])sum+=potential[n]
   potential[i]=sum/near[q].length
  }
  cells.forEach((i,j)=>{
   let drop=0
   for(const [n,d] of around.entries()){
    const c=step(i,d)
    if(c<0||label[c]!==k||kind[c]===SEA&&run[c]<0)continue
    const dx=c%N-i%N,dy=((c/N)|0)-((i/N)|0),l=Math.hypot(dx,dy),g=(potential[i]-potential[c])/l
    u[j]+=g*dx/l;v[j]+=g*dy/l
    drop=Math.max(drop,(level[i]-level[c])/(l*S))
   }
   fall[i]=drop
  })
  for(let pass=0;pass<3;pass++){
   const a=u.slice(),b=v.slice()
   cells.forEach((i,j)=>{
    let l=Math.hypot(a[j],b[j])||1,su=2*a[j]/l,sv=2*b[j]/l
    for(const d of around){const n=at.get(step(i,d));if(n!=null){l=Math.hypot(a[n],b[n])||1;su+=a[n]/l;sv+=b[n]/l}}
    u[j]=su;v[j]=sv
   })
  }
  cells.forEach((i,j)=>{
   let wide=width[i]
   for(const d of around){const n=step(i,d);if(n>=0)wide=Math.max(wide,width[n])}
   const speed=Math.min(1.7,(.42+Math.min(1.2,fall[i]*22))*Math.min(1,(4/wide)**.6))*(kinds[i]===LAKE?.25:1),l=Math.hypot(u[j],v[j])||1
   flow[2*i]=u[j]/l*speed;flow[2*i+1]=v[j]/l*speed;pace[i]=speed
  })
 }
 for(const i of ids)if(water[i]&&kind[i]===SEA&&ground?.[i]!==9&&kinds[i]!==SEA)kind[i]=LAKE
 // Carry each surface a few cells over the banks, so that its height is
 // known up to the true outline wherever that runs.
 const reach=new Uint8Array(N*N)
 let front=ids.filter(i=>water[i])
 for(const i of front)reach[i]=1
 for(let ring=2;ring<6;ring++){
  const next=new Map()
  for(const i of front)for(const d of around){
   const n=step(i,d)
   if(n<0||reach[n])continue
   const s=next.get(n)??[0,0,0,0,9]
   s[0]+=level[i];s[1]+=flow[2*i];s[2]+=flow[2*i+1];s[3]++;s[4]=Math.min(s[4],kind[i])
   next.set(n,s)
  }
  for(const [n,s] of next){reach[n]=ring;level[n]=s[0]/s[3];flow[2*n]=s[1]/s[3];flow[2*n+1]=s[2]/s[3];kind[n]=s[4]}
  front=[...next.keys()]
 }
 return {distance,level,flow,pace,fall,run,kind,reach}
}

// Ground heights that meet the water: flat on the surface, a low clean bank
// around it, and the surveyed relief from a cell and a half away.
export const BANK=.05
export function riverbed(field,base){
 const c=courses(field),{water,h}=field,wet=ids.some(i=>water[i])
 const surface=Float32Array.from(c.level,v=>(v-base)/S)
 const settledHeight=(i,y)=>water[i]?surface[i]:c.reach[i]===2?Math.max(y,surface[i]+BANK*.8):y
 return {...c,surface,wet,settledHeight,
  // The coarse height field, before the outline is taken into account.
  settle(source){
   for(const i of ids)source[i]=settledHeight(i,source[i])
   return source
  },
  shore:wet?(x,z)=>readShore(c.distance,x,z):()=>9,
  top:(x,z)=>read(surface,x,z),
  wild:(x,z)=>['river','sea','lake','river'][c.kind[Math.round(Math.max(0,Math.min(N-1,x+M)))+N*Math.round(Math.max(0,Math.min(N-1,z+M)))]],
  // Ground height next to the water, from the surveyed height there.
  bank(y,x,z){
   if(!wet)return y
   // The bed is a touch wider than the water, so that even a narrow brook
   // lies on a level strip of the terrain mesh.
   const s=readShore(c.distance,x,z)-.14
   if(s>=1.5)return y
   const top=read(surface,x,z)
   if(s<=0)return top
   const lip=top+BANK*smooth(s/.22),dry=Math.max(y,lip)
   // Sea cliffs drop straight into the waves. Rivers cut themselves a bed.
   const near=c.kind[C+Math.round(Math.max(-M,Math.min(M,x)))+N*Math.round(Math.max(-M,Math.min(M,z)))]===SEA?dry:Math.min(dry,lip+s*.9)
   return near+(dry-near)*smooth(s/1.5)
  }
 }
}

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const read=(f,x,z)=>{
 const u=Math.max(0,Math.min(N-1.001,x+M)),v=Math.max(0,Math.min(N-1.001,z+M)),i=(u|0)+N*(v|0),a=u-(u|0),b=v-(v|0)
 return (f[i]*(1-a)+f[i+1]*a)*(1-b)+(f[i+N]*(1-a)+f[i+N+1]*a)*b
}
// Lots cut by the outline are drawn on a grid of their own: the bank then
// follows the river and not the sides of a parcel.
export const CUTS=4
export function shoreLots(grid,shore){
 const found=[]
 for(const l of grid.lots){
  if(l.i>=grid.base)break
  let low=9,high=-9
  for(let j=0;j<9;j++){
   const a=l.corners[j&3],b=l.corners[(j+1)&3],p=j===8?l:j<4?a:{x:(a.x+b.x)/2,z:(a.z+b.z)/2},s=shore(p.x,p.z)
   low=Math.min(low,s);high=Math.max(high,s)
  }
  if(low<.28&&high>-.3)found.push(l.i)
 }
 return found
}
// The nearest dry cell lends its soil to the wet ones: a bank keeps its grass
// down to the true outline, even where the survey only saw water.
export function drySoil(water,rings=4){
 const lend=Int32Array.from(ids,i=>water[i]?-1:i)
 let front=ids.filter(i=>!water[i]&&around.some(d=>{const n=step(i,d);return n>=0&&water[n]}))
 for(let r=0;r<rings;r++){
  const next=[]
  for(const i of front)for(const d of around){const n=step(i,d);if(n>=0&&lend[n]<0){lend[n]=lend[i];next.push(n)}}
  front=next
 }
 return lend
}
