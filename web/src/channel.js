import TinyQueue from 'tinyqueue'

export const RIVER=1,SEA=2,LAKE=3,CANAL=4
const maxBreak=200,windowMeters=5000
const disconnected=()=>Error('Pas de chenal continu dans le secteur étudié. Essaie un port intermédiaire.')

// Flood the starting basin first. If both ports share open water, disable
// crossings completely, even when a shortcut would be much shorter.
// Reuse the shore queue and label additional basins only on demand.
function separateBasins(water,w,queue,start,end){
 const ids=new Int32Array(water.length)
 let next=0
 function label(i){
  if(ids[i])return ids[i]
  const id=++next
  ids[i]=id;queue[0]=i
  let n=1,flow=false
  for(let k=0;k<n;k++){
   const p=queue[k],x=p%w
   if(water[p]!==LAKE)flow=true
   for(let dy=-w;dy<=w;dy+=w)for(let dx=x?-1:0;dx<=(x===w-1?0:1);dx++){
    const j=p+dy+dx
    if(water[j]&&!ids[j]){ids[j]=id;queue[n++]=j}
   }
  }
  if(!flow&&ids[start]!==ids[end])throw disconnected()
  return id
 }
 label(start)
 if(ids[end])return null
 label(end)
 return label
}

// Both ends need a run of the same water type in the direction of
// travel. A lake remains navigable but can never serve as a stepping stone.
function aligned(water,w,i,dx,dy,steps){
 const x=i%w
 if(x+dx*steps<0||x+dx*steps>=w)return false
 for(let t=1;t<=steps;t++)if(water[i+t*(dx+dy*w)]!==water[i])return false
 return true
}

// Eight headings, with expensive short jumps over a missing sluice, bridge
// or broken water polygon. Never expand a search node on dry land.
export function channelPath(water,w,start,end,gap=2,meters=0){
 const h=water.length/w,prev=new Int32Array(water.length).fill(-1)
 const cost=new Float64Array(water.length).fill(Infinity)
 // Distance to the nearest bank, so a convoy keeps to mid-channel.
 // Only enqueue wet cells. Large mostly dry maps used to push every
 // dry pixel into a growing JS array before the search could start.
 const shore=new Uint8Array(water.length),ring=new Int32Array(water.length)
 let count=0
 for(let i=0;i<water.length;i++)if(water[i]){
  const x=i%w
  if(x&&!water[i-1]||x<w-1&&!water[i+1]||i>=w&&!water[i-w]||i<water.length-w&&!water[i+w]){
   shore[i]=1;ring[count++]=i
  }else shore[i]=255
 }
 for(let n=0;n<count;n++){
  const i=ring[n],x=i%w,d=shore[i]+1
  if(d>12)continue
  for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(shore[j]>d){shore[j]=d;ring[count++]=j}
 }
 const basin=gap>=1?separateBasins(water,w,ring,start,end):null
 const q=new TinyQueue([],(a,b)=>a.score-b.score)
 cost[start]=0;q.push({i:start,score:0,g:0})
 while(q.length){
  const {i,g}=q.pop()
  if(g!==cost[i])continue
  if(i===end){
   const path=[]
   for(let j=i;j!==-1;j=prev[j])path.push([j%w,Math.floor(j/w)])
   return path.reverse()
  }
  const x=i%w,y=Math.floor(i/w)
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   if(!dx&&!dy)continue
   const step=dx&&dy?Math.SQRT2:1
   const limit=basin&&water[i]!==LAKE?1+Math.floor(gap/step):1
   for(let k=1;k<=limit;k++){
    const u=x+dx*k,v=y+dy*k
    if(u<0||v<0||u>=w||v>=h)break
    const j=u+v*w
    if(!water[j])continue
    if(k>1){
     if(water[i]!==water[j]||basin(i)===basin(j))break
     const run=meters?Math.min(k-1,Math.ceil(100/(step*meters))):0
     if(!aligned(water,w,i,-dx,-dy,run)||!aligned(water,w,j,dx,dy,run))break
    }
    const n=g+step*k*(1+1.5/(1+shore[j]))+(k-1)*24
    if(n<cost[j]){
     cost[j]=n;prev[j]=i
     q.push({i:j,g:n,score:n+Math.hypot(end%w-u,Math.floor(end/w)-v)})
    }
    break
   }
  }
 }
 throw disconnected()
}
// Resample at one pixel, relax with a sliding average so the eight-heading
// steps become long curves, then drop the points a straight line can carry.
// With a water mask, a point never leaves the water and a straight shortcut
// is taken only if it stays afloat: on a winding river the route follows
// every bend instead of cutting across the meanders.
function smooth(path,radius,wet){
 let pts=[path[0]]
 for(let i=1;i<path.length;i++){
  const [x,y]=path[i-1],[u,v]=path[i],n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)))
  for(let k=1;k<=n;k++)pts.push([x+(u-x)*k/n,y+(v-y)*k/n])
 }
 for(let pass=0;pass<3;pass++){
  const r=Math.min(radius,Math.floor((pts.length-1)/2))
  pts=pts.map((p,i)=>{
   const k=Math.min(r,i,pts.length-1-i)
   if(!k)return p
   for(let r=k;r>0;r--){
    let x=0,y=0
    for(let j=i-r;j<=i+r;j++){x+=pts[j][0];y+=pts[j][1]}
    const q=[x/(2*r+1),y/(2*r+1)]
    if(!wet||wet(q))return q
   }
   return p
  })
 }
 return pts
}
export function roundPath(path,radius=7,wet=null){
 return simplify(smooth(path,radius,wet),wet,.25)
}
function simplify(pts,wet,tolerance){
 const keep=new Uint8Array(pts.length)
 keep[0]=keep[pts.length-1]=1
 const stack=[[0,pts.length-1]]
 while(stack.length){
  const [a,b]=stack.pop(),[x,y]=pts[a],[u,v]=pts[b],len=Math.hypot(u-x,v-y)||1
  let far=-1,worst=tolerance
  for(let i=a+1;i<b;i++){
   const d=Math.abs((u-x)*(y-pts[i][1])-(x-pts[i][0])*(v-y))/len
   if(d>worst){worst=d;far=i}
  }
  if(far<0&&wet&&b-a>1)for(let t=.5;t<len;t+=.5){
   const f=t/len
   if(!wet([x+(u-x)*f,y+(v-y)*f])){far=(a+b)>>1;break}
  }
  if(far>=0){keep[far]=1;stack.push([a,far],[far,b])}
 }
 return pts.filter((_,i)=>keep[i])
}
// Match a narrow corridor of the raster route to river/canal centrelines
// already in the vector tiles. Index the route, so distant rivers are cheap.
// Only follow continuous runs on one line, in either digitising direction.
export function traceRiver(path,lines,meters,wet){
 const pts=smooth(path,Math.max(2,Math.min(7,Math.round(60/meters))),wet)
 if(!lines.length)return simplify(pts,wet,.25)
 const buckets=new Map(),matches=[],key=(x,y)=>Math.floor(x/4)+Math.floor(y/4)*1024
 for(let i=1;i<pts.length-1;i++){
  const k=key(...pts[i])
  if(!buckets.has(k))buckets.set(k,[])
  buckets.get(k).push(i)
 }
 const reach=Math.min(2.25,Math.max(.85,100/meters))
 for(const line of lines){
  let length=0
  for(let j=1;j<line.length;j++){
   const [x,y]=line[j-1],dx=line[j][0]-x,dy=line[j][1]-y,len=Math.hypot(dx,dy)
   if(!len)continue
   // Query nearby buckets along long segments without scanning their bounding box.
   const steps=Math.ceil(len/3)
   for(let k=0;k<steps;k++){
    const f=(k+.5)/steps,cell=key(x+dx*f,y+dy*f)
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
     const nearby=buckets.get(cell+a+b*1024)
     if(!nearby)continue
     for(const i of nearby){
      const [u,v]=pts[i],t=Math.max(0,Math.min(1,((u-x)*dx+(v-y)*dy)/(len*len)))
      const px=x+t*dx,py=y+t*dy,d=(px-u)**2+(py-v)**2
      if(d<reach*reach&&d<(matches[i]?.d??Infinity))matches[i]={line,j,at:length+t*len,d,p:[px,py]}
     }
    }
   }
   length+=len
  }
 }
 const refined=[pts[0]]
 for(let i=1;i<pts.length-1;){
  const first=matches[i]
  let end=i,sign=0
  while(first){
   // The coarse route may skim the inside bank of a tight bend. Rejoin
   // the same line across short gaps, without jumping to another branch.
   let next=end+1
   while(!matches[next]&&next<end+8&&next<pts.length-1)next++
   if(matches[next]?.line!==first.line)break
   const delta=matches[next].at-matches[end].at
   if(Math.abs(delta)>2*(next-end)+2||delta*sign<0)break
   sign ||= Math.sign(delta)
   end=next
  }
  if(end-i<3||Math.abs(matches[end].at-first.at)<2){
   refined.push(pts[i++]);continue
  }
  refined.push(first.p)
  const last=matches[end]
  for(let j=first.j;j!==last.j;j+=sign)refined.push(first.line[sign>0?j:j-1])
  refined.push(last.p)
  i=end+1
 }
 refined.push(pts.at(-1))
 // Preserve mapped bends to a fraction of one pixel. Do not retain
 // intermediate samples along straight reaches.
 return simplify(refined,wet,Math.min(.32,Math.max(.06,4/meters)))
}

// At a different zoom a surveyed quay can miss the water by a few metres.
// Never expand the permitted gap just because the raster is coarse.
function landing(mask,w,i,meters,limit){
 if(mask[i])return i
 const x=i%w,y=Math.floor(i/w),radius=Math.floor(limit/meters)
 let best=-1,distance=limit/meters
 for(let v=Math.max(0,y-radius);v<=Math.min(w-1,y+radius);v++){
  for(let u=Math.max(0,x-radius);u<=Math.min(w-1,x+radius);u++){
   const j=u+v*w
   if(!mask[j])continue
   const d=Math.hypot(u-x,v-y)
   if(d<=distance){distance=d;best=j}
  }
 }
 if(best<0)throw disconnected()
 return best
}

// A vector line can be clipped at a tile seam or come close to another
// branch. Never let a snapped segment create a new uncounted land crossing.
function afloat(path,wet){
 for(let i=1;i<path.length;i++){
  const [x,y]=path[i-1],[u,v]=path[i]
  const n=Math.ceil(Math.hypot(u-x,v-y)*8)
  for(let k=1;k<=n;k++)if(!wet([x+(u-x)*k/n,y+(v-y)*k/n]))return false
 }
 return true
}

// Estimate bank separation across four transects. Bank pixels still
// count on wide rivers. Canal lines are mapped infrastructure.
export function wideWater(mask,w,meters){
 const out=mask.slice(),limit=12/meters
 for(let i=0;i<mask.length;i++){
  if(mask[i]!==RIVER)continue
  for(const step of [1,w,w-1,w+1]){
   const scale=step===1||step===w?1:Math.SQRT2
   let count=1
   for(let sign=-1;sign<=1;sign+=2){
    for(let j=i+step*sign;mask[j]&&count*scale<limit;j+=step*sign){
     if(step!==w&&Math.abs(j%w-(j-step*sign)%w)>1)break
     count++
    }
   }
   if(count*scale<limit){out[i]=0;break}
  }
 }
 return out
}

export function channelRoute({mask,w,start,end,meters,lines=[],strict=false}){
 if(strict&&meters<=10)mask=wideWater(mask,w,meters)
 const limit=strict?10:25
 const a=landing(mask,w,start,meters,limit),b=landing(mask,w,end,meters,limit)
 const points=channelPath(mask,w,a,b,strict?0:maxBreak/meters,meters)
 const wet=([px,py])=>px>=-.5&&px<w-.5&&!!mask[Math.round(px)+Math.round(py)*w]
 // Lock both banks of each authorised gap. Smoothing the entire route
 // at once can move a crossing sideways or lengthen it over dry ground.
 const route=[],breaks=[]
 let first=0,distance=0
 for(let i=1;i<=points.length;i++){
  if(i<points.length&&Math.max(Math.abs(points[i][0]-points[i-1][0]),Math.abs(points[i][1]-points[i-1][1]))===1)continue
  const reach=points.slice(first,i)
  let part=reach.length<=2?reach:traceRiver(reach,lines,meters,wet)
  if(!afloat(part,wet))part=simplify(reach,wet,.25)
  if(strict&&!afloat(part,wet))part=reach
  for(const p of part){
   const q=route.at(-1)
   if(q)distance+=Math.hypot(p[0]-q[0],p[1]-q[1])*meters
   route.push(p)
  }
  if(i<points.length){
   // At most two breaks in any rolling five kilometres, including
   // across tile boundaries. The count is local to this survey.
   const [x,y]=points[i-1],[u,v]=points[i]
   const centre=distance+Math.hypot(u-x,v-y)*meters/2
   if(breaks.length>=2&&centre-breaks.at(-2)<windowMeters)throw disconnected()
   breaks.push(centre)
  }
  first=i
 }
 if(start!==a)route.unshift([start%w,Math.floor(start/w)])
 if(end!==b)route.push([end%w,Math.floor(end/w)])
 if(route.length===1)route.push(route[0])
 return route
}
