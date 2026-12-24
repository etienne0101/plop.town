import {riverbed} from './rivers.js'
import {nearestLots} from './nearestLot.js'
import {attachFree} from './footprints.js'
import {contourGrid} from './contours.js'
// Finite implementation of the construction described in the Sylves tutorial.
// Doubled axial coordinates identify triangle midpoints across chunk seams.
import {C,M,N,X,Y,dirs,surfaceHeight,territory,basementSite} from './land.js'
import {centres} from './parcels.js'

const side=2.29, root=Math.sqrt(3)/2, radius=4
function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
const mean=ps=>ps.reduce(([x,z],p)=>[x+p.x/ps.length,z+p.z/ps.length],[0,0])
export const pairKey=(a,b)=>a.id<b.id?a.id*100000+b.id:b.id*100000+a.id
export function tessellate(seed,limit=76){ // Legacy irregular mesh, kept to migrate v2 saves.
 const faces=[],vertices=[],weld=new Map()
 function point(x,z){
  const p={id:vertices.length,x,z};vertices.push(p);return p
 }
 function vertex(a,b){
  const k=a*10000+b
  if(!weld.has(k))weld.set(k,point((a+b*.5)*side*.5,b*root*side*.5))
  return weld.get(k)
 }
 function hex(u,v){
  const triangles=[],edges=new Map(),pairs=[],rand=random(seed^Math.imul(u,12153)^Math.imul(v,717237))
  const inside=(x,y)=>Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))<=radius
  function tri(pts){
   if(!pts.every(([a,b])=>inside(a,b)))return
   const t=pts.map(([a,b])=>vertex(2*(a+u),2*(b+v)))
   triangles.push(t)
   for(let i=0;i<3;i++){
    const a=t[i],b=t[(i+1)%3],key=pairKey(a,b)
    if(edges.has(key))pairs.push([t,edges.get(key)])
    else edges.set(key,t)
   }
  }
  for(let i=-radius;i<radius;i++)for(let j=-radius;j<radius;j++){
   tri([[i,j],[i+1,j],[i,j+1]])
   tri([[i+1,j+1],[i,j+1],[i+1,j]])
  }
  const polys=[]
  while(pairs.length){
   const j=Math.floor(rand()*pairs.length),[a,b]=pairs[j]
   pairs[j]=pairs.at(-1);pairs.pop()
   if(a.used||b.used)continue
   a.used=b.used=true
   const poly=[...new Set([...a,...b])],[x,z]=mean(poly)
   poly.sort((a,b)=>Math.atan2(a.z-z,a.x-x)-Math.atan2(b.z-z,b.x-x))
   polys.push(poly)
  }
  for(const poly of polys.concat(triangles.filter(t=>!t.used))){
   const mid=point(...mean(poly))
   const halves=poly.map((p,i)=>{
    const q=poly[(i+1)%poly.length],b=Math.round((p.z+q.z)/(root*side))
    return vertex(Math.round((p.x+q.x)/side-b*.5),b)
   })
   poly.forEach((p,i)=>faces.push([p,halves[i],mid,halves[(i+poly.length-1)%poly.length]]))
  }
 }
 const count=Math.ceil(limit/(radius*side))+3
 for(let i=-count;i<=count;i++)for(let j=-count;j<=count;j++){
  const u=radius*(i-j),v=radius*(i+2*j)
  if(Math.max(Math.abs(u+v*.5),Math.abs(v*root))*side<limit+side*radius*1.4)hex(u,v)
 }
 // Fit one square to every face and average the proposed positions on
 // shared vertices. Relax the whole mesh, including inter-hex boundaries.
 const sums=new Float64Array(vertices.length*2),degree=new Uint8Array(vertices.length)
 for(const f of faces)for(const p of f)degree[p.id]++
 for(let pass=0;pass<15;pass++){
  sums.fill(0)
  for(const [a,b,c,d] of faces){
   const x=(a.x+b.x+c.x+d.x)/4,z=(a.z+b.z+c.z+d.z)/4
   let u=a.x-c.x+b.z-d.z,v=a.z-c.z-b.x+d.x
   const factor=.708/(Math.hypot(u,v)||1)
   u*=factor;v*=factor
   sums[a.id*2]+=x+u;sums[a.id*2+1]+=z+v
   sums[b.id*2]+=x-v;sums[b.id*2+1]+=z+u
   sums[c.id*2]+=x-u;sums[c.id*2+1]+=z-v
   sums[d.id*2]+=x+v;sums[d.id*2+1]+=z-u
  }
  for(const p of vertices)if(degree[p.id]>=3){
   p.x=.24*p.x+.76*sums[p.id*2]/degree[p.id]
   p.z=.24*p.z+.76*sums[p.id*2+1]/degree[p.id]
  }
 }
 return faces.filter(f=>f.every(p=>Math.max(Math.abs(p.x),Math.abs(p.z))<limit))
}

// Regular topology, organic geometry. Every interior vertex keeps four
// edges, so rows run straight through the camp and lines can be drawn
// far. Uneven row widths, a slow domain warp and a slight jitter avoid
// the look of a ruled sheet while keeping parcels close to rectangles.
export function lattice(seed,angle=0,limit=76){
 const rand=random(seed),L=Math.ceil(limit*1.25)
 const phase=()=>rand()*Math.PI*2
 function rows(){
  const a=phase(),b=phase(),out=new Float64Array(2*L+2)
  for(let i=-L;i<=L;i++){
   const w=1+.085*Math.sin(i*.41+a)+.06*Math.sin(i*.137+b)+.1*(rand()-.5)
   out[i+L+1]=out[i+L]+w
  }
  const zero=(out[L]+out[L+1])/2
  return out.map(v=>v-zero)
 }
 const U=rows(),V=rows(),p=[phase(),phase(),phase(),phase()]
 const cos=Math.cos(angle),sin=Math.sin(angle)
 const vertices=[],W=2*L+2
 for(let j=0;j<W;j++)for(let i=0;i<W;i++){
  const u=U[i],v=V[j]
  let x=u*cos-v*sin,z=u*sin+v*cos
  const dx=1.5*Math.sin(z*.115+p[0])+.7*Math.sin((x+z)*.061+p[1])
  const dz=1.5*Math.sin(x*.105+p[2])+.7*Math.sin((x-z)*.067+p[3])
  x+=dx+.07*(rand()-.5);z+=dz+.07*(rand()-.5)
  // Keep the legacy crop and corner ordering for saved IDs and edge masks.
  vertices.push({id:vertices.length,x,z,col:i,row:j})
 }
 const faces=[]
 for(let j=0;j<W-1;j++)for(let i=0;i<W-1;i++){
  const k=j*W+i
  faces.push([vertices[k],vertices[k+1],vertices[k+W+1],vertices[k+W]])
 }
 return faces.filter(f=>f.every(p=>Math.max(Math.abs(p.x),Math.abs(p.z))<limit))
}
// Rows follow the contour at the centre of the camp, modulo a quarter turn.
function heading(camp,seed){
 const {field:{h},site:{anchor}}=camp,x=X(anchor),z=Y(anchor)
 let gx=0,gz=0
 for(let r=2;r<=8;r+=2){
  gx+=sample(h,x+r,z)-sample(h,x-r,z)
  gz+=sample(h,x,z+r)-sample(h,x,z-r)
 }
 const q=Math.PI/2
 if(Math.hypot(gx,gz)<.8)return ((seed%1000)/1000-.5)*.6
 const a=((Math.atan2(gz,gx)%q)+q)%q
 return a>q/2?a-q:a
}
export function bilinear(f,u,v){
 const [a,b,c,d]=f
 const s=.5+u,t=.5+v
 return [(1-t)*((1-s)*a.x+s*b.x)+t*((1-s)*d.x+s*c.x),(1-t)*((1-s)*a.z+s*b.z)+t*((1-s)*d.z+s*c.z)]
}
export function raster(x,z){
 return C+Math.round(Math.max(-M,Math.min(M,x)))+N*Math.round(Math.max(-M,Math.min(M,z)))
}
export const sample=(field,x,z,site,river)=>{
 const u=Math.max(0,Math.min(N-1.001,x+M)),v=Math.max(0,Math.min(N-1.001,z+M))
 const i=Math.floor(u)+N*Math.floor(v),a=u%1,b=v%1
 // Portal checks need just four heights, even on a full town reload.
 if(site){
  const y=j=>river.settledHeight(j,surfaceHeight(field,site,j))
  return (y(i)*(1-a)+y(i+1)*a)*(1-b)+(y(i+N)*(1-a)+y(i+N+1)*a)*b
 }
 return (field[i]*(1-a)+field[i+1]*a)*(1-b)+(field[i+N]*(1-a)+field[i+N+1]*a)*b
}
export function townMesh(camp,legacy=false){
 const seed=camp.meshSeed??=Math.round(camp.center[0]*1e5)^Math.imul(Math.round(camp.center[1]*1e5),3307)
 const hubs=camp.hubs??=centres(camp)
 const adapt=!legacy&&camp.contourGrid===1?contourGrid(camp):null
 return legacy?assemble(camp,tessellate(seed),hubs,.095):assemble(camp,lattice(seed,camp.meshAngle??=heading(camp,seed)),hubs,.3,adapt)
}
function assemble(camp,faces,hubs,twist,adapt){
 const {field,site}=camp
 const vertices=new Set(faces.flat())
 for(const p of vertices){
  p.faces=[];p.edges=[]
  if(adapt)continue
  const {x,z}=p
  // A low-frequency deflection toward local contours keeps parcels convex.
  const h=(a,b)=>sample(field.h,x+a,z+b)
  const gx=h(4,0)-h(-4,0),gz=h(0,4)-h(0,-4)
  const delta=(h(4,0)+h(-4,0)+h(0,4)+h(0,-4))*.25-h(0,0)
  const w=.14*Math.tanh(delta/5)/(Math.hypot(gx,gz)+2)
  p.x+=w*gx;p.z+=w*gz
  // Each district turns slightly around its centre, alternating direction,
  // so streets bend gently from one quarter to the next.
  for(const [k,i] of hubs.entries()){
   const dx=x-X(i),dz=z-Y(i),a=(k%2?-twist:twist)*Math.exp(-(dx*dx+dz*dz)/(twist>.2?260:160))
   if(twist>.2){p.x+=dx*(Math.cos(a)-1)-dz*Math.sin(a);p.z+=dx*Math.sin(a)+dz*(Math.cos(a)-1)}
   else{p.x-=a*dz;p.z+=a*dx}
  }
 }
 // Blend toward a square lattice only after choosing the original faces.
 // Preserve every lot address and edge number, including rotated districts.
 const order=twist>.2?new Float64Array((2*Math.ceil(76*1.25)+2)**2):null
 if(order){
  const co=Math.cos(camp.meshAngle),si=Math.sin(camp.meshAngle)
  const blend=camp.gridBlend??=(camp.gridVersion===3&&Object.keys(camp.cells??{}).length?.32:.69)
  const mid=Math.ceil(76*1.25)+.5
  for(const p of vertices){
   const u=p.col-mid,v=p.row-mid
   if(adapt){
    adapt(p,u,v)
    order[p.id]=p.col+p.row
    continue
   }
   order[p.id]=p.x+p.z
   p.x+=(co*u-si*v-p.x)*blend
   p.z+=(si*u+co*v-p.z)*blend
  }
 }
 const lookup=new Map(),edges=[],lots=[],rows=[]
 const blocked=new Set(site.bridges.flat()),inside=territory(site)
 for(const f of faces){
  // Local basis per quad. No assumption of a global east/west row.
  let k=0
  for(let j=1;j<4;j++)if(order?order[f[j].id]<order[f[k].id]:f[j].x+f[j].z<f[k].x+f[k].z)k=j
  const corners=f.slice(k).concat(f.slice(0,k)),[x,z]=mean(f),i=lots.length,r=raster(x,z)
  const lot={i,x,z,r,corners,neighbors:[-1,-1,-1,-1],edges:[],open:!!site.mask[r]&&!field.water[r]&&!blocked.has(r)}
  // Only soften isolated notches inside the claim. Never open water,
  // a reserved bridge or the outer perimeter to construction.
  if(!lot.open&&!blocked.has(r)&&!field.water[r]){
   // The slope filter can leave a thin strip of cliff between the
   // claim and the sea. Only a port may span that strip.
   if(dirs.some(d=>field.water[r+d]))lot.bank=inside[r]||dirs.some(d=>{
    for(let k=1;k<=3;k++){
     if(field.water[r+k*d])break
     if(site.mask[r+k*d])return true
    }
    return false
   })
  }
  if(!lot.open&&inside[r]&&!blocked.has(r)&&!field.water[r]){
   lot.basement=basementSite(field,site,inside,r)
   const adjacent=[r-1,r+1,r-N,r+N]
   const h=field.h[r]
   lot.stair=adjacent.every(j=>!field.water[j]&&Math.abs(field.h[j]-h)<=5)
   lot.gentle=adjacent.filter(j=>site.mask[j]&&!field.water[j]).length>=2&&
    adjacent.every(j=>!field.water[j]&&Math.abs(field.h[j]-h)<=3.25)
  }
  if(f[0].col!=null){
   lot.col=f[0].col;lot.row=f[0].row;lot.rotation=k
   const row=rows[lot.row]??=[]
   row[lot.col]=lot
  }
  lots.push(lot)
  for(let j=0;j<4;j++){
   corners[j].faces.push(i)
   const a=corners[(j+1)%4],b=corners[(j+2)%4],key=pairKey(a,b)
   if(lookup.has(key)){
    const e=lookup.get(key)
    e.b=i;e.t=j
    lot.neighbors[j]=e.a;lots[e.a].neighbors[e.s]=i;lot.edges.push(e)
   }else{
    const e={id:edges.length,a:i,s:j,b:-1,t:-1,p:a,q:b}
    lookup.set(key,e);lot.edges.push(e);edges.push(e)
    a.edges.push(e);b.edges.push(e)
   }
  }
 }
 const index=nearestLots(lots),nearest=index.find
 const grid={lots,edges,lotAt:(col,row)=>rows[row]?.[col],hubs:hubs.map(i=>nearest(X(i),Y(i),l=>l.open)),nearest,at:(i,x=0,z=0)=>bilinear(lots[i].corners,x,z)}
 if(twist>.2){
  const byId=[]
  for(const v of vertices)byId[v.id]=v
  let applied={}
  grid.reshape=offsets=>{
   offsets??={}
   const dirty=new Set()
   for(const id of new Set([...Object.keys(applied),...Object.keys(offsets)])){
    const p=byId[id]
    if(!p)continue
    p.base??={x:p.x,z:p.z}
    const [dx,dz]=offsets[id]??[0,0]
    const x=p.base.x+dx,z=p.base.z+dz
    if(p.x===x&&p.z===z)continue
    p.x=x;p.z=z
    for(const i of p.faces)dirty.add(i)
   }
   applied={...offsets}
   for(const i of dirty)[lots[i].x,lots[i].z]=mean(lots[i].corners)
   if(dirty.size)index.moved()
   return dirty
  }
  grid.reshape(camp.corners)
 }
 grid.base=lots.length
 index.settle()
 // A portal can lie on a bank below the survey. Reuse the same river
 // model for drawing and routing, including towns loaded without a view.
 let river
 grid.riverbed=()=>river??=riverbed(field,field.h[site.anchor])
 grid.surface=(x,z)=>{
  const bed=grid.riverbed()
  return bed.bank(sample(field.h,x,z,site,bed),x,z)
 }
 grid.wet=(x,z)=>field.water[raster(x,z)]
 grid.syncFree=(c,added)=>{const keys=attachFree(grid,c,raster,added);index.synced();return keys}
 if(camp.free)grid.syncFree(camp)
 return grid
}

// Limit displacement from the original corner, even after repeated edits.
// Reject folds and very acute angles anywhere along the shared boundary.
export function guidedCorner(grid,p,x,z){
 const base=p.base??p
 let dx=x-base.x,dz=z-base.z
 const scale=Math.max(1,Math.hypot(dx,dz)/.41)
 dx/=scale;dz/=scale
 if(Math.abs(dx)<.035)dx=0
 if(Math.abs(dz)<.035)dz=0
 for(let k=0;k<9;k++){
  const q={x:base.x+dx,z:base.z+dz}
  if(p.faces.every(i=>{
   const ring=grid.lots[i].corners.map(v=>v===p?q:v)
   return ring.every((a,n)=>{
    const b=ring[(n+1)%4],c=ring[(n+2)%4]
    const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-b.x,vz=c.z-b.z
    return ux*vz-uz*vx>.32&&Math.abs(ux*vx+uz*vz)<.4*Math.hypot(ux,uz)*Math.hypot(vx,vz)
   })
  }))return [dx,dz]
  dx*=.8;dz*=.8
 }
 return [0,0]
}

// Reassign lots of an older grid by position, keeping building types and
// floors. No inventory or production changes are triggered by a conversion.
export function convert(camp,grid){
 if(camp.gridVersion===3)return
 const next={},v2=camp.gridVersion===2,old=v2?townMesh(camp,true):null
 const centre=i=>v2?[old.lots[i].x,old.lots[i].z]:[X(i),Y(i)]
 const free=l=>l.open&&!next[l.i]
 const edged=[]
 for(const [key,c] of Object.entries(camp.cells)){
  const i=Number(key)
  if(v2&&(c.id==='boulevard'||c.id==='wall')){edged.push([i,c]);continue}
  if(c.mate!=null&&c.mate<i)continue
  const [x,z]=centre(i)
  const j=grid.nearest(x,z,l=>free(l)&&(v2||c.id!=='boulevard'||l.neighbors.some(k=>grid.lots[k]&&free(grid.lots[k]))))
  if(j<0)throw Error('Impossible de déplacer toutes les parcelles de cette sauvegarde.')
  if(!v2&&c.id==='boulevard'){
   const [u,w]=centre(c.mate)
   const k=grid.lots[j].neighbors.filter(k=>grid.lots[k]&&free(grid.lots[k])).sort((a,b)=>{
    const d=l=>(grid.lots[l].x-u)**2+(grid.lots[l].z-w)**2
    return d(a)-d(b)
   })[0]
   for(const [a,b] of [[j,k],[k,j]])next[a]={id:c.id,h:1,edges:1<<grid.lots[a].neighbors.indexOf(b)}
  }else next[j]=c.id==='wall'?{...c,edges:2}:{...c}
 }
 // v2 walls and boulevards follow edges: move each to the closest new edge.
 for(const [i,c] of edged)old.lots[i].edges.forEach((e,j)=>{
  if(!(c.edges&(1<<j))||(c.id==='boulevard'&&i!==Math.min(e.a,e.b)&&e.b>=0))return
  const mx=(e.p.x+e.q.x)/2,mz=(e.p.z+e.q.z)/2
  let best=null,min=Infinity
  for(const l of [grid.nearest(mx,mz)].flatMap(k=>[k,...grid.lots[k].neighbors]))if(l>=0)for(const f of grid.lots[l].edges){
   const d=((f.p.x+f.q.x)/2-mx)**2+((f.p.z+f.q.z)/2-mz)**2
   if(d<min){min=d;best=f}
  }
  if(!best)return
  let sides=[[best.a,best.s],[best.b,best.t]].filter(([k])=>k>=0&&grid.lots[k].open&&(!next[k]||next[k].id===c.id))
  if(c.id==='wall'){
   const [ox,oz]=centre(i)
   sides=sides.sort(([a],[b])=>(grid.lots[a].x-ox)**2+(grid.lots[a].z-oz)**2-(grid.lots[b].x-ox)**2-(grid.lots[b].z-oz)**2).slice(0,1)
  }else if(sides.length<2)return
  for(const [k,s] of sides){
   const cell=next[k]??={id:c.id,h:1,edges:0}
   cell.edges|=1<<s
  }
 })
 camp.cells=next;camp.gridVersion=3
}
