// Local metric grid. The geographic coordinates refer to cell centres.
export const N=145, S=12.5, M=(N-1)/2, C=M*N+M
export const CUT_HALF=71.6
export const X=i=>i%N-M, Y=i=>Math.floor(i/N)-M
export const dirs=[1,N,-1,-N], ids=Array.from({length:N*N},(_,i)=>i)
export function average(h,i){
 return (4*h[i]+dirs.reduce((s,d)=>s+(h[i+d]??h[i]),0))/8
}
// Shared by the displayed terrain and road connections after loading.
export function surfaceHeight(h,site,i){
 return ((site.mask[i]?average(h,i)*.68+h[i]*.32:h[i])-h[site.anchor])/S
}
export function project(center,x,y){
 return [center[0]+x*S/(111319.49*Math.cos(center[1]*Math.PI/180)),center[1]-y*S/111319.49]
}
function channels(water,ox=0,oy=0){
 // Several transects must cross two distinct arms separated by dry land.
 for(const [u,v] of [[[1,0],[0,1]],[[0,1],[1,0]],[[1,1],[-1,1]],[[-1,1],[1,1]]]){
  let multiple=0
  for(let b=-14;b<=14;b+=2){
   let end=-100,count=0
   for(let a=-39;a<=39;a++){
    const x=ox+u[0]*a+v[0]*b,y=oy+u[1]*a+v[1]*b
    if(Math.abs(x)<=M&&Math.abs(y)<=M&&water[C+x+N*y]){
     if(a-end>3) count++
     end=a
    }
   }
   if(count>=2) multiple++
  }
  if(multiple>=4)return true
 }
 return false
}
function components(mask){
 const labels=new Int16Array(mask.length).fill(-1), groups=[]
 for(const i of ids){
  if(!mask[i]||labels[i]>=0) continue
  const q=[i],k=groups.length
  groups.push(q);labels[i]=k
  for(let j=0;j<q.length;j++)for(const d of dirs){
   let b=q[j]+d
   if(mask[b]&&labels[b]===-1){labels[b]=k;q.push(b)}
  }
 }
 return {labels,groups}
}
function crossings(water,labels,groups,start,target,max,r){
 const links=[]
 for(const i of ids){
  if(labels[i]<0)continue
  for(const d of [1,N,N+1,N-1]){
   if(!water[i+d])continue
   let j=i+d
   while(water[j]&&Math.abs(X(j))<M&&Math.abs(Y(j))<M)j+=d
   const dist=Math.hypot(X(j)-X(i),Y(j)-Y(i))
   if(!(labels[j]>=0)||labels[j]===labels[i]||dist*S>max)continue
   links.push({a:i,b:j,weight:dist+.22*r(i)})
  }
 }
 links.sort((a,b)=>a.weight-b.weight)
 const included=new Set([start]),bridges=[]
 for(let n=0;n<2;n++){
  const link=links.find(({a,b})=>included.has(labels[a])!==included.has(labels[b])&&Math.min(groups[labels[a]].length,groups[labels[b]].length)>target*.009)
  if(!link)break
  included.add(labels[link.a]);included.add(labels[link.b])
  bridges.push([link.a,link.b])
 }
 return {included,bridges}
}
// The origin moves the preferred centre of the camp inside the survey, in
// cells. Spot suggestions use it to test nearby places without new tiles.
const slopeAt=(h,i)=>Math.fround(100*Math.hypot(h[i+1]-h[i-1],h[i+N]-h[i-N])/(2*S))
export function shape(field,rules,[ox,oy]=[0,0]){
 const {water,h,cover}=field, target=Math.round(rules.area*1e6/(S*S))
 const incline=new Float32Array(h.length)
 const dry=ids.filter(i=>!water[i]&&Math.abs(X(i))<M-1&&Math.abs(Y(i))<M-1)
 const r=i=>Math.hypot(X(i)-ox,Y(i)-oy)
 let anchor=-1
 for(const i of dry){
  incline[i]=slopeAt(h,i)
  if(incline[i]<=rules.slope&&(anchor<0||r(i)<r(anchor)))anchor=i
 }
 if(anchor<0||r(anchor)>22)throw Error("Aucune berge aménageable à moins de 275 m. Vise une plaine proche.")
 const branching=channels(water,ox,oy)
 const cost=new Float32Array(h.length).fill(Infinity)
 for(const i of dry){
  if(incline[i]>rules.slope||Math.abs(h[i]-h[anchor])>rules.range)continue
  const x=Math.abs(X(i)-ox),y=Math.abs(Y(i)-oy),oct=Math.max(x,y,(x+y)/Math.SQRT2)
  cost[i]=.74*oct+.26*r(i)+.23*Math.abs(h[i]-h[anchor])+.23*incline[i]
 }
 function fill(limit){
  const {labels,groups}=components(cost.map(c=>Number(c<=limit)))
  const start=labels[anchor]
  if(start<0)return {land:[]}
  const {included,bridges}=branching?crossings(water,labels,groups,start,target,rules.span,r):{included:new Set([start]),bridges:[]}
  const land=Array.from(included).flatMap(k=>groups[k])
  return {land,bridges}
 }
 let lo=0,hi=125,site=fill(hi)
 for(let i=0;i<11;i++){
  const mid=(lo+hi)/2,trial=fill(mid)
  if(trial.land.length<target)lo=mid
  else {site=trial;hi=mid}
 }
 if(site.land.length<target*.90||site.land.length>target*1.23){
  const error=Error("Surface continue insuffisante. Essaie une rive plus large ou un terrain moins escarpé.")
  if(site.land.length<target)error.available=site.land.length*S*S/1e6
  throw error
 }
 const {land,bridges}=site, mask=new Uint8Array(h.length)
 let min=Infinity,max=-Infinity,trees=0,stones=0,wet=0,slope=0
 for(const i of land){
  mask[i]=1;min=Math.min(min,h[i]);max=Math.max(max,h[i])
  trees+=Number(cover[i]===1);stones+=Number(cover[i]===2);wet+=Number(cover[i]===3)
  slope+=incline[i]
 }
 const area=land.length*S*S/1e6
 const region=trees>land.length*.22?'Forêt':max-min>35||stones>land.length*.1?'Rocailles':wet>land.length*.08||water.some(Boolean)?'Alluvions':'Plaine'
 return {mask,bridges,anchor,min,max,region,trees:trees/land.length,slope:slope/land.length,area}
}
// When the chosen spot is too cramped, look around it inside the same survey
// for places where a whole camp fits. Cheap counts discard most origins
// before the full shape test, so a rejection stays quick in narrow fjords.
export const roomless=['Surface continue insuffisante','Aucune berge aménageable']
export function room(field,rules,{limit=3,step=12,reach=42,keep=()=>true}={}){
 const {water,h}=field,target=Math.round(rules.area*1e6/(S*S))
 const flat=new Uint8Array(h.length)
 for(const i of ids)if(!water[i]&&Math.abs(X(i))<M-1&&Math.abs(Y(i))<M-1&&
  100*Math.hypot(h[i+1]-h[i-1],h[i+N]-h[i-N])/(2*S)<=rules.slope)flat[i]=1
 // Summed-area table of flat cells for constant time window counts.
 const w=N+1,sum=new Int32Array(w*w)
 for(let y=0;y<N;y++)for(let x=0;x<N;x++)sum[(y+1)*w+x+1]=flat[y*N+x]+sum[y*w+x+1]+sum[(y+1)*w+x]-sum[y*w+x]
 const half=Math.ceil(Math.sqrt(target)*.75)
 const count=(x,y)=>{
  const a=Math.max(0,x+M-half),b=Math.max(0,y+M-half),c=Math.min(N,x+M+half+1),d=Math.min(N,y+M+half+1)
  return sum[d*w+c]-sum[b*w+c]-sum[d*w+a]+sum[b*w+a]
 }
 const origins=[]
 for(let y=-reach;y<=reach;y+=step)for(let x=-reach;x<=reach;x+=step)
  if(Math.hypot(x,y)>=step&&count(x,y)>=target*.9)origins.push([x,y])
 origins.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))
 const found=[]
 for(const origin of origins){
  if(found.length>=limit)break
  if(found.some(s=>s.site.mask[C+origin[0]+N*origin[1]]))continue
  let site
  try{site=shape(field,rules,origin)}catch{continue}
  if(found.some(s=>s.site.mask[site.anchor])||!keep(site))continue
  // Aim at the middle of the claim so a new survey there finds it again.
  let x=0,y=0,n=0
  for(const i of ids)if(site.mask[i]){x+=X(i);y+=Y(i);n++}
  x/=n;y/=n
  let at=site.anchor
  for(const i of ids)if(site.mask[i]&&Math.hypot(X(i)-x,Y(i)-y)<Math.hypot(X(at)-x,Y(at)-y))at=i
  found.push({site,at:[X(at),Y(at)]})
 }
 return found
}
// Flood from outside. Interior rock, lakes and steep ground belong to the
// territory, while the construction mask continues to exclude them.
const cache=new WeakMap()
export function territory(site){
 if(cache.has(site.mask))return cache.get(site.mask)
 // A closing of radius three cells bridges thin incisions in the claim.
 // Work on a padded grid to keep all cells along the edge of a survey.
 const pad=6,w=N+2*pad,grid=new Uint8Array(w*w)
 const offset=i=>(Y(i)+M+pad)*w+X(i)+M+pad
 for(const i of ids)grid[offset(i)]=site.mask[i]
 const disc=[]
 for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++)if(x*x+y*y<=9)disc.push(x+w*y)
 const dilated=grid.map((_,i)=>Number(disc.some(d=>grid[i+d])))
 const a=site.mask.map((v,i)=>v||Number(Math.max(Math.abs(X(i)),Math.abs(Y(i)))<M-1&&disc.every(d=>dilated[offset(i)+d])))
 const queue=[0]
 a[0]=2
 for(let k=0;k<queue.length;k++)for(const d of dirs){
  const j=queue[k]+d
  if(a[j]===0){a[j]=2;queue.push(j)}
 }
 const result=a.map(v=>Number(v!==2))
 cache.set(site.mask,result)
 return result
}
function simplify(line){
 const [x,y]=line[0],[u,v]=line.at(-1),dx=u-x,dy=v-y
 let at=0,max=1.18
 for(let j=1;j<line.length-1;j++){
  const a=line[j][0]-x,b=line[j][1]-y
  const t=Math.max(0,Math.min(1,(a*dx+b*dy)/(dx*dx+dy*dy||1)))
  const distance=Math.hypot(a-t*dx,b-t*dy)
  if(distance>max){max=distance;at=j}
 }
 return at?simplify(line.slice(0,at+1)).concat(simplify(line.slice(at))):[line[0]]
}

export function outline(site,center){
 const mask=territory(site), edges=new Map(),w=N+1
 for(const i of ids)if(mask[i]){
  let a=i+Math.floor(i/N)
  for(const [d,b,c] of [[-N,a,a+1],[1,a+1,a+w+1],[N,a+w+1,a+w],[-1,a+w,a]]){
   if(mask[i+d])continue
   if(!edges.has(b))edges.set(b,[])
   edges.get(b).push(c)
  }
 }
 const lines=[]
 while(edges.size){
  const first=edges.keys().next().value
  let a=first,line=[]
  do{
   line.push([a%w-M-.5,Math.floor(a/w)-M-.5])
   const old=a,next=edges.get(a)
   a=next.pop()
   if(!next.length)edges.delete(old)
  }while(a!==first)
  if(line.length>=4){
   const reduced=simplify([...line,line[0]])
   if(reduced.length>=3)line=reduced
   line=line.flatMap(([x,y],i)=>{
    const [u,v]=line[(i+1)%line.length],t=Math.min(.22,1.6/Math.hypot(u-x,v-y))
    return [[x+(u-x)*t,y+(v-y)*t],[u+(x-u)*t,v+(y-v)*t]]
   })
   line.push(line[0]);lines.push(center?line.map(([x,y])=>project(center,x,y)):line)
  }
 }
 return lines
}

export function overlaps(center,site,camp){
 const dx=((center[0]-camp.center[0]+540)%360-180)*111319.49*Math.cos(camp.center[1]*Math.PI/180)/S
 const dy=(camp.center[1]-center[1])*111319.49/S
 if(Math.abs(dx)>N||Math.abs(dy)>N)return false
 const other=territory(camp.site)
 return territory(site).some((v,i)=>{
  if(!v)return false
  const a=X(i)+dx,b=Y(i)+dy
  for(const x of [Math.floor(a),Math.ceil(a)])for(const y of [Math.floor(b),Math.ceil(b)])
   if(Math.abs(x)<=M&&Math.abs(y)<=M&&other[C+y*N+x])return true
  return false
 })
}

// Grow from existing banks only, keeping bridges, foundations and anchor.
export function enlarge(camp,camps,rules,aim=null){
 const {site,center,field:{water,h}}=camp,mask=site.mask.slice()
 const seen=mask.slice(),queue=[]
 let tx=0,ty=0,base=h[site.anchor]
 const starts=ids.filter(i=>mask[i])
 if(aim){
  for(const cell of Object.values(camp.cells))if(cell.id==='bridge'&&cell.landing!=null&&!aim.blocked[cell.landing])starts.push(cell.landing)
  const d=i=>Math.hypot(X(i)-aim.x,Y(i)-aim.y)
  const edge=starts.filter(i=>dirs.some(k=>!mask[i+k])).reduce((a,b)=>d(a)<d(b)?a:b)
  const dx=X(edge)-X(site.anchor),dy=Y(edge)-Y(site.anchor),len=Math.hypot(dx,dy)||1
  tx=X(edge)+dx/len*16;ty=Y(edge)+dy/len*16;base=h[edge]
 }
 function visit(i){
  for(const d of dirs){
   const j=i+d
   if(seen[j]||aim?.blocked[j]||water[j]||Math.abs(X(j))>=M-1||Math.abs(Y(j))>=M-1)continue
   seen[j]=1
   const slope=100*Math.hypot(h[j+1]-h[j-1],h[j+N]-h[j-N])/(2*S)
   if(slope>rules.slope||Math.abs(h[j]-h[site.anchor])>rules.range)continue
   const x=Math.abs(X(j)-tx),y=Math.abs(Y(j)-ty)
   queue.push([j,Math.max(x,y,(x+y)/Math.SQRT2)+.18*slope+.18*Math.abs(h[j]-base),slope])
  }
 }
 let count=0
 for(const i of starts){visit(i);if(mask[i])count++}
 let min=site.min,max=site.max,sum=site.slope*count
 const goal=count+1280
 while(count<goal&&queue.length){
  queue.sort((a,b)=>b[1]-a[1])
  const [i,,s]=queue.pop()
  mask[i]=1;count++;sum+=s;min=Math.min(min,h[i]);max=Math.max(max,h[i]);visit(i)
 }
 if(count<goal)throw Error('Pas assez de terrain accessible pour ajouter 0,20 km².')
 const next={...site,mask,min,max,slope:sum/count,area:count*S*S/1e6}
 if(camps.some(c=>c!==camp&&!c.generated&&overlaps(center,next,c)))throw Error('Extension bloquée par un autre territoire.')
 return next
}

// Project nearby holdings once into the active survey. Leave a narrow
// approach for a shared gate rather than annexing the other camp.
export function neighbours(c,camps){
 const blocked=new Uint8Array(N*N),contacts=new Map()
 for(const [b,other] of camps.entries()){
  if(other===c||other.generated||c.generated)continue
  const dx=((other.center[0]-c.center[0]+540)%360-180)*111319.49*Math.cos(c.center[1]*Math.PI/180)/S
  const dy=(c.center[1]-other.center[1])*111319.49/S
  if(Math.abs(dx)>N+5||Math.abs(dy)>N+5)continue
  const cover=territory(other.site)
  for(const i of ids)if(cover[i]){
   const x=Math.round(X(i)+dx),y=Math.round(Y(i)+dy)
   if(Math.abs(x)>M+4||Math.abs(y)>M+4)continue
   for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++){
    if(Math.abs(x+u)>M||Math.abs(y+v)>M||u*u+v*v>16)continue
    const j=C+x+u+N*(y+v)
    if(u*u+v*v<=5)blocked[j]=1
    else if(other.site.mask[i])contacts.set(j,{b,i})
   }
  }
 }
 return {blocked,contacts}
}
export function extendToward(c,camps,rules,point){
 const {blocked,contacts}=neighbours(c,camps)
 const targetX=((point[0]-c.center[0]+540)%360-180)*111319.49*Math.cos(c.center[1]*Math.PI/180)/S
 const targetY=(c.center[1]-point[1])*111319.49/S
 const site=enlarge(c,camps,rules,{x:targetX,y:targetY,blocked})
 const links=new Map()
 for(const [j,{b,i}] of contacts)if(site.mask[j]&&!c.site.mask[j]&&!links.has(b)){
  const other=camps[b]
  links.set(b,{a:camps.indexOf(c),b,km:Math.max(.05,Math.hypot(X(j)-X(c.site.anchor),Y(j)-Y(c.site.anchor))*S/1000+
   Math.hypot(X(i)-X(other.site.anchor),Y(i)-Y(other.site.anchor))*S/1000),path:[project(c.center,X(j),Y(j)),project(other.center,X(i),Y(i))]})
 }
 return {site,links:[...links.values()]}
}

// A downhill wall can support one exposed storey on an interior ledge.
// Never extend the claim or grant the same exception to streets.
export function basementSite(field,site,inside,i){
 if(!inside[i]||field.water[i]||site.mask[i])return false
 const {h,water}=field
 let low=h[i],high=low,access=false
 for(const d of dirs){
  const j=i+d
  if(water[j])return false
  if(site.mask[j])access=true
  low=Math.min(low,h[j]);high=Math.max(high,h[j])
 }
 // Opposite samples are two cells apart. Check for cliffs separately
 // from the estimated drop across the footprint of one building.
 return access&&Math.max(high-h[i],h[i]-low)<=S*.5&&high-low<=S*.8
}

// A valid preview uses the actual construction mask, including its holes.
// On rejection rank alternate centres by the surrounding gentle, vacant
// ground. Only the next survey can establish continuity beyond this grid.
export function suitability(center,field,rules,camps,site){
 const {water,h}=field,colors=new Uint8Array(N*N)
 const inside=site&&territory(site)
 const blocked=site?null:neighbours({center},camps).blocked
 // Skip isolated pockets when even the best patch is mostly unusable.
 let best=-1,score=25*rules.area
 for(const i of ids){
  if(water[i]||Math.abs(X(i))>=M-1||Math.abs(Y(i))>=M-1)continue
  if(site?.mask[i])colors[i]=1
  else if(site&&basementSite(field,site,inside,i))colors[i]=4
  else if(blocked?.[i]||slopeAt(h,i)>rules.slope||site&&Math.abs(h[i]-h[site.anchor])>rules.range)colors[i]=2
  else if(!site)colors[i]=3
 }
 if(site)for(const ends of site.bridges)for(const i of ends)colors[i]=0
 if(!site){
  // Leave room for the proposed camp around its centre, especially
  // when the rejected survey overlapped an existing holding.
  const clearance=1000*Math.sqrt(rules.area/Math.PI)/S
  const occupied=blocked.some(Boolean)
  function crowded(x,y){
   if(!occupied)return false
   for(let v=-Math.floor(clearance);v<=clearance;v++){
    if(Math.abs(y+v)>M)continue
    const span=Math.floor(Math.sqrt(clearance**2-v*v))
    const row=C+(y+v)*N
    for(let u=Math.max(-M,x-span);u<=Math.min(M,x+span);u++)if(blocked[row+u])return true
   }
   return false
  }
  // Sample at 50 m intervals. Favour broad patches over isolated ledges.
  for(let y=-64;y<=64;y+=4)for(let x=-64;x<=64;x+=4){
   const i=C+x+y*N,d=Math.hypot(x,y)
   if(colors[i]!==3||d<24)continue
   let quality=0
   for(let v=-32;v<=32;v+=4)for(let u=-32;u<=32;u+=4){
    if(Math.abs(x+u)>M||Math.abs(y+v)>M)continue
    const j=i+u+v*N
    if(colors[j]===3&&Math.abs(h[i]-h[j])<=rules.range)quality+=1/(1+(u*u+v*v)/256)
   }
   quality-=d*.04
   if(quality>score&&!crowded(x,y)){score=quality;best=i}
  }
 }
 return {colors,alternative:best<0?null:project(center,X(best),Y(best))}
}
