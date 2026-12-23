import {corners,distance,heading,mix,move,simplify,overlaps} from './stroke.js'
import {X,Y,N,M} from './land.js'
import {centre} from './footprints.js'

// Ditches and canals a player digs. One rule: water only runs down. A
// waterway takes the level of the river, lake or canal it starts from, cuts
// into rises, follows the ground down, and steps through a lock where boats
// must pass. Out of reach of any water, a spring feeds its upper end. The sea
// feeds nothing: it only receives, at its own level. Where the coast is low, a
// navigable canal lets it in and lies still.
//
// Sizes are town units, 12.5 m each. `half` is half the width of the water,
// `side` the quay or verge beside it, `free` the height of that edge above the
// water, `cut` and `fill` how far the works may leave the natural ground.
export const waterways={
 ditch:{half:.09,side:.17,free:.05,fill:0,cut:.2,turn:.3,depth:.25,pace:.75},
 leat:{half:.16,side:.17,free:.07,fill:.03,cut:.28,turn:.5,depth:.4,pace:.6},
 smallCanal:{half:.34,side:.27,free:.1,fill:.12,cut:.42,turn:.9,depth:.62,pace:.26,boats:true},
 canal:{half:.56,side:.36,free:.13,fill:.15,cut:.5,turn:1.4,depth:.8,pace:.24,boats:true},
 grandCanal:{half:.92,side:.48,free:.16,fill:.18,cut:.58,turn:2,depth:1,pace:.22,boats:true}
}
export const isWaterway=id=>Object.hasOwn(waterways,id)
export const navigable=id=>!!waterways[id]?.boats
export const reachOf=id=>waterways[id].half+waterways[id].side
export const step=.25
const maxLock=.5,chamber=k=>.5+waterways[k].half
export const waterwayLimit=120

const flat=ps=>ps.flatMap(p=>[Math.round(p.x*100)/100,Math.round(p.z*100)/100])
const points=p=>Array.from({length:p.length/2},(_,i)=>({x:p[2*i],z:p[2*i+1]}))
export const pathLength=ps=>ps.reduce((n,p,i)=>n+(i?distance(ps[i-1],p):0),0)

export function validCanals(canals){
 if(canals===undefined)return true
 if(!canals||typeof canals!=='object'||Array.isArray(canals))return false
 const all=Object.entries(canals)
 return all.length<=waterwayLimit&&all.every(([key,c])=>/^[1-9]\d{0,5}$/.test(key)&&c&&typeof c==='object'&&isWaterway(c.k)&&
  Object.keys(c).length===2&&Array.isArray(c.p)&&c.p.length>=4&&c.p.length<=1200&&c.p.length%2===0&&c.p.every(n=>Number.isFinite(n)&&Math.abs(n)<=73))
}

export function resample(ps,gap=step){
 const total=pathLength(ps),n=Math.max(1,Math.round(total/gap)),out=[{x:ps[0].x,z:ps[0].z}]
 let i=1,done=0
 for(let k=1;k<n;k++){
  const goal=total*k/n
  while(i<ps.length-1&&done+distance(ps[i-1],ps[i])<goal){done+=distance(ps[i-1],ps[i]);i++}
  const d=distance(ps[i-1],ps[i])
  const p=mix(ps[i-1],ps[i],d?(goal-done)/d:0);out.push({x:p.x,z:p.z})
 }
 out.push({x:ps.at(-1).x,z:ps.at(-1).z})
 return out
}
// A hand-drawn stroke becomes a few straight legs joined by wide bends.
export function course(raw,kind,fine=false){
 const ps=simplify(raw.map(({x,z})=>({x,z})),fine?.06:.26),{turn}=waterways[kind],out=[ps[0]]
 for(let i=1;i<ps.length-1;i++){
  const a=ps[i-1],b=ps[i],c=ps[i+1],la=distance(a,b),lc=distance(b,c)
  const d=heading(b,c)-heading(a,b),bend=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))
  if(bend<.02){out.push(b);continue}
  const cut=Math.min(la*.499,lc*.499,turn*Math.tan(Math.min(1.4,bend/2))*1.5+.7)
  const p=mix(b,a,cut/la),q=mix(b,c,cut/lc),n=Math.max(2,Math.ceil(bend/.14))
  for(let k=0;k<=n;k++)out.push(mix(mix(p,b,k/n),mix(b,q,k/n),k/n))
 }
 if(ps.length>1)out.push(ps.at(-1))
 return out
}
// Tightest bend of a sampled line, as a radius.
export function tightest(ps){
 let r=Infinity
 for(let i=2;i<ps.length-2;i++){
  const d=heading(ps[i],ps[i+2])-heading(ps[i-2],ps[i]),bend=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))
  if(bend>.01)r=Math.min(r,distance(ps[i-2],ps[i+2])/2/bend)
 }
 return r
}

// Looking up the waterway under a point. The table lives as long as the list
// it was built from: every edit replaces the list.
const tables=new WeakMap()
export function waterTable(c){
 const canals=c?.canals
 if(!canals)return null
 let table=tables.get(canals)
 if(table)return table
 const cells=new Map(),bin=v=>Math.floor((v+80)/3)
 const runs=Object.entries(canals).map(([key,{k,p}])=>({key,k,points:resample(points(p))}))
 for(const run of runs)for(let i=1;i<run.points.length;i++){
  const a=run.points[i-1],b=run.points[i],r=reachOf(run.k)+1
  for(let u=bin(Math.min(a.x,b.x)-r);u<=bin(Math.max(a.x,b.x)+r);u++)for(let v=bin(Math.min(a.z,b.z)-r);v<=bin(Math.max(a.z,b.z)+r);v++){
   const id=u*64+v
   if(!cells.has(id))cells.set(id,[])
   cells.get(id).push([run,i])
  }
 }
 // Nearest waterway, measured from its outer edge: negative on the works.
 function near(x,z,skip){
  let best=null
  for(const [run,i] of cells.get(bin(x)*64+bin(z))??[]){
   if(run.key===skip)continue
   const a=run.points[i-1],b=run.points[i],dx=b.x-a.x,dz=b.z-a.z
   const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)))
   const d=Math.hypot(x-a.x-t*dx,z-a.z-t*dz),edge=d-reachOf(run.k)
   if(!best||edge<best.edge)best={edge,d,water:d-waterways[run.k].half,run,i,t,x:a.x+t*dx,z:a.z+t*dz,angle:Math.atan2(dz,dx)}
  }
  return best
 }
 table={runs,near,on:(x,z,margin=0)=>(near(x,z)?.edge??9)<margin}
 tables.set(canals,table)
 return table
}
// What a plot or a street may not do to the waterways around it. Streets may
// cross: a bridge follows. They may not run along the water or end over it.
export function onWaterway(c,q,road=false){
 const table=waterTable(c)
 if(!table?.runs.length)return false
 const m=[0,1,2,3].map(k=>mix(q[k],q[(k+1)%4])),middle=mix(m[0],m[2])
 for(const p of [middle,...q,...m]){
  const n=table.near(p.x,p.z)
  if(!n||n.edge>=-.02)continue
  if(!road)return true
  if(Math.abs(Math.cos(heading(m[3],m[1])-n.angle))>.74)return true
 }
 return false
}
export const endsOnWaterway=(c,path)=>{
 const table=waterTable(c)
 return !!table?.runs.length&&[path[0],path.at(-1)].some(p=>(table.near(p.x,p.z)?.water??9)<.1)
}

// Ground beside and under the works: mostly the lower edge, so that water
// never stands above the bank it leans on.
function survey(ps,kind,ground){
 const r=reachOf(kind),n=ps.length,want=new Float64Array(n),across=new Float64Array(n)
 for(let i=0;i<n;i++){
  const t=heading(ps[Math.max(0,i-1)],ps[Math.min(n-1,i+1)])+Math.PI/2
  const a=move(ps[i],t,r),b=move(ps[i],t,-r),h=ground(ps[i].x,ps[i].z),l=ground(a.x,a.z),k=ground(b.x,b.z)
  want[i]=.55*Math.min(l,k,h)+.45*h-waterways[kind].free
  across[i]=Math.abs(l-k)
 }
 return {want,across}
}
// Water levels from the upper end down. `from` is the level supplied there,
// `to` the level of the water it runs into, if any.
export function descend(kind,want,from,to){
 const {fill,cut,boats}=waterways[kind],n=want.length,level=new Float64Array(n),bad=[],deep=new Set(),locks=[]
 const high=Float64Array.from(want,v=>v+fill),floor=to??-Infinity
 const room=Math.max(1,Math.ceil(chamber(kind)*1.7/step))
 // Leave space for the last lock before the river or the lower canal.
 if(boats&&to!=null)for(let i=Math.max(0,n-1-room);i<n;i++)high[i]=Math.min(high[i],Math.max(to,high[i]-9))
 const ahead=(i,L)=>{
  // One step for the next stretch: as low as the coming ground asks, as long
  // as the cutting stays within reason.
  let target=Math.min(L,high[i])
  for(let j=i;j<Math.min(n,i+44);j++){
   const next=Math.min(target,high[j])
   if(want[i]-next>cut*.55||L-next>maxLock)break
   target=next
  }
  return Math.max(floor,target)
 }
 let L=from??(boats?ahead(0,high[0]):high[0]),hold=0
 L=Math.max(L,floor)
 for(let i=0;i<n;i++){
  if(boats){
   if(high[i]<L-.004&&i>=hold&&L>floor+.004){
    const next=ahead(i,L),low=Math.max(next,L-maxLock),at=Math.max(0,i-1)
    locks.push({i:at,from:L,to:low});L=low;hold=i+room
   }
  }else if(i)L=Math.max(floor,Math.min(L-.0006,high[i]))
  level[i]=L
  if(want[i]-L>cut){bad.push(i);deep.add(i)}
  else if(high[i]<L-(boats?.14:.06))bad.push(i)
 }
 if(!boats){
  // Ease the bed without ever letting it climb.
  const near=level.slice()
  for(let pass=0;pass<2;pass++)for(let i=1;i<n-1;i++)near[i]=Math.min(near[i-1],Math.max(floor,Math.min(high[i],Math.max(near[i+1],(near[i-1]+2*level[i]+near[i+1])/4))))
  level.set(near)
 }
 return {level,bad,deep,locks}
}

// The water a point can draw from: the survey first, then other waterways.
function supply(p,ctx,skip){
 if(ctx.shore(p.x,p.z)<=.03)return {type:ctx.wild?.(p.x,p.z)??'river',level:ctx.top(p.x,p.z)}
 for(const run of ctx.runs??[]){
  if(run.key===skip)continue
  // A canal level with the sea carries sea water.
  for(let i=0;i<run.points.length;i++)if(distance(run.points[i],p)<step*.8)return {type:run.still?'sea':'canal',level:run.level[i],run}
 }
 return null
}
// How far the ground may stand above the sea for a canal to stay at its level.
const seaCut=k=>waterways[k].cut*.35
// One waterway with its levels, its points listed from upstream to downstream.
export function solve({key,k,points:ps},ctx){
 const {want,across}=survey(ps,k,ctx.ground),n=ps.length,a=supply(ps[0],ctx,key),b=supply(ps[n-1],ctx,key),salt=s=>s?.type==='sea',sea=salt(a)?a:salt(b)?b:null
 const tries=[]
 const attempt=(flip,from,to)=>{
  const w=flip?want.slice().reverse():want,r=descend(k,w,from?.level,to?.level)
  tries.push({...r,flip,from,to,score:r.bad.length+(from||to?0:.5)})
 }
 // A supplied end feeds the canal as long as the ground lets it. Failing
 // that, the water comes from the free end and runs into the river. The sea
 // is always the lower end.
 if(a&&b){const up=salt(a)!==salt(b)?salt(a):b.level>a.level;attempt(up,up?b:a,up?a:b)}
 else if(sea)attempt(!!a,waterways[k].boats&&want.every(v=>v-sea.level<=seaCut(k))?{type:'basin',level:sea.level}:null,sea)
 else if(a||b){attempt(!a,a??b,null);attempt(!!a,null,a??b)}
 else{const up=want[n-1]>want[0];attempt(up,null,null);attempt(!up,null,null)}
 const best=tries.reduce((p,q)=>q.score<p.score?q:p)
 const points=best.flip?ps.slice().reverse():ps
 const bad=best.bad.slice(),from=best.from?.type??'spring';if(best.flip)across.reverse()
 across.forEach((v,i)=>{if(v>.85&&!bad.includes(i))bad.push(i)})
 const s=new Float64Array(n);for(let i=1;i<n;i++)s[i]=s[i-1]+distance(points[i-1],points[i])
 // Height of the quay or of the lip of the ditch. A lock chamber keeps the
 // walls of the upper reach, then steps go down.
 const {free}=waterways[k],brink=Float64Array.from(best.level,v=>v+free)
 for(const lock of best.locks){
  const long=chamber(k)
  for(let i=lock.i+1;i<n&&s[i]-s[lock.i]<long+.45;i++)
   brink[i]=Math.max(brink[i],lock.from+free-(lock.from-lock.to)*Math.max(0,(s[i]-s[lock.i]-long)/.45))
  lock.length=Math.min(long,s[n-1]-s[lock.i]-.05)
 }
 return {key,k,points,s,level:best.level,brink,bad,deep:best.deep,locks:best.locks,from,still:from==='basin'||from==='sea',free:from==='spring'||from==='basin',to:best.to?.type??null,
  source:best.from?.run,mouth:best.to?.run,spec:waterways[k]}
}
export function waterworks(c,ctx){
 const table=waterTable(c),runs=[]
 for(const run of table?.runs??[])runs.push(solve(run,{...ctx,runs}))
 return runs
}

// Where streets of the free plan cross the water.
export function waterBridges(grid,cells,runs){
 const out=[]
 if(!grid.space||!runs.length)return out
 for(const run of runs){
  const seen=new Set(),r=reachOf(run.k)
  for(let i=1;i<run.points.length;i++){
   const a=run.points[i-1],b=run.points[i]
   grid.space.near(a,o=>{
    if(!o.road||!o.l.free||o.cell.graded||o.cell.tunnel||o.cell.plaza||seen.has(o.l.i))return false
    const q=o.l.corners,p0=mix(q[0],q[3]),p1=mix(q[1],q[2]),rx=p1.x-p0.x,rz=p1.z-p0.z,wx=b.x-a.x,wz=b.z-a.z
    const det=rx*wz-rz*wx
    if(Math.abs(det)<1e-6)return false
    const t=((a.x-p0.x)*wz-(a.z-p0.z)*wx)/det,u=((a.x-p0.x)*rz-(a.z-p0.z)*rx)/det
    if(t<-.001||t>1.001||u<-.001||u>1.001)return false
    seen.add(o.l.i)
    const p=mix(p0,p1,t),angle=Math.atan2(rz,rx),sine=Math.max(.6,Math.abs(det)/Math.hypot(rx,rz)/Math.hypot(wx,wz))
    if(out.some(d=>distance(d,p)<.3))return false
    const half=run.spec.half/sine,bank=r/sine
    // Room for a boat below, less what the cutting already gives.
    const clear=run.spec.boats?.17+.2*run.spec.half:0
    out.push({x:p.x,z:p.z,angle,width:Math.max(distance(q[0],q[3]),distance(q[1],q[2])),id:o.cell.id,run,i,half,bank,clear,level:run.level[i],brink:run.brink[i],reach:bank+(run.spec.boats?1.05:.12)})
    return false
   })
  }
 }
 return out
}
// Streets rise over the water: added to the height of the ground, so that
// walkers, carts and paving all climb the same back.
export function archway(bridges,ground){
 if(!bridges.length)return null
 for(const b of bridges)b.rise=Math.max(0,b.level+b.clear+.07-ground(b.x,b.z))
 const list=bridges.filter(b=>b.rise>.005)
 if(!list.length)return null
 return (x,z)=>{
  let lift=0
  for(const b of list){
   const dx=x-b.x,dz=z-b.z
   if(dx*dx+dz*dz>b.reach*b.reach+4)continue
   const c=Math.cos(b.angle),s=Math.sin(b.angle),u=Math.abs(dx*c+dz*s),v=Math.abs(dz*c-dx*s)
   if(u>=b.reach||v>b.width/2+.12)continue
   const t=Math.max(0,Math.min(1,(b.reach-u)/(b.reach-b.half*.35)))
   lift=Math.max(lift,b.rise*t*t*(3-2*t))
  }
  return lift
 }
}

// The stroke in hand: where it may go, what feeds it and what it costs.
export function canalDraft(c,grid,raw,t,ctx){
 const {id,alt}=t,spec=waterways[id],r=reachOf(id),none={path:raw,good:[],bad:[],remove:new Set(),canal:null}
 if(raw.length<2||pathLength(raw)<.5)return {...none,error:'Slide to draw',hint:true}
 let line=resample(course(raw,id,alt),.125)
 const table=waterTable(c),wet=p=>ctx.shore(p.x,p.z)<0
 // Stay between two banks: a stroke may leave the river and return to it.
 const dry=line.findIndex(p=>!wet(p))
 if(dry<0)return {...none,error:'On water'}
 if(dry)line=line.slice(Math.max(0,dry-1))
 const again=line.findIndex((p,i)=>i>2&&wet(p))
 if(again>0)line=line.slice(0,again+1)
 // Join another canal in the middle of its water, and stop there.
 if(table?.runs.length){
  const start=table.near(line[0].x,line[0].z)
  let from=0
  if(start&&start.edge<.45){
   while(from<line.length-1&&(table.near(line[from].x,line[from].z)?.edge??9)<.1)from++
   line=[{x:start.x,z:start.z},...line.slice(Math.max(1,from))]
  }
  for(let i=start&&start.edge<.45?2:0;i<line.length;i++){
   const n=table.near(line[i].x,line[i].z)
   if(n&&n.edge<(i===line.length-1?.45:.05)){line=[...line.slice(0,i),{x:n.x,z:n.z}];break}
  }
 }
 // A last stretch towards a bank already within reach.
 for(const end of [0,1]){
  const p=end?line.at(-1):line[0],q=end?line.at(-2):line[1]
  if(!q||ctx.shore(p.x,p.z)<=.03||ctx.shore(p.x,p.z)>1.1||table?.on(p.x,p.z))continue
  const t=heading(q,p)
  for(let d=.125;d<1.8;d+=.125){
   const e=move(p,t,d)
   if(ctx.shore(e.x,e.z)<-.05){line=end?[...line,e]:[e,...line];break}
  }
 }
 // On a slanting bank, go on until both quays stand in the water.
 for(const end of [0,1]){
  const p=end?line.at(-1):line[0],q=end?line.at(-2):line[1]
  if(!q||ctx.shore(p.x,p.z)>.03)continue
  const t=heading(q,p)
  for(let d=0;d<r+.7;d+=.125){
   const e=move(p,t,d)
   if(ctx.shore(e.x,e.z)>.03)break
   if([r,-r].some(o=>{const side=move(e,t+Math.PI/2,o);return ctx.shore(side.x,side.z)>0}))continue
   if(d)line=end?[...line,e]:[e,...line]
   break
  }
 }
 if(pathLength(line)<.6)return {...none,error:'Slide to draw',hint:true}
 line=resample(line)
 if(line.some(p=>Math.max(Math.abs(p.x),Math.abs(p.z))>70.5))return {...none,path:line,error:'No room here'}
 if(tightest(line)<spec.half*1.05)return {...none,path:line,error:'Bend too tight'}
 const key=nextKey(c),good=[],bad=[],every=2
 let run=solve({key,k:id,points:line},ctx),error='',obstacle='',reason=''
 // Where the ground refuses, dig as far as the water can go.
 if(run.bad.length&&(run.free||!run.to)){
  const n=line.length,end=supply(line[n-1],ctx,key)&&!supply(line[0],ctx,key),deep=run.bad.some(i=>run.deep.has(i))
  for(let k=23;k>3;k--){
   const m=Math.round(n*k/24)
   if(m<9)break
   const part=end?line.slice(-m):line.slice(0,m),short=solve({key,k:id,points:part},ctx)
   if(short.bad.length)continue
   const left=end?line.slice(0,n-m+1):line.slice(m-1)
   for(let i=every;i<left.length;i+=every){
    const p=left[i-every],q=left[i],t=heading(p,q)+Math.PI/2
    bad.push([move(p,t,-r),move(q,t,-r),move(q,t,r),move(p,t,r)])
   }
   line=part;run=short;reason=deep?'Stops where the ground is too high':'Stops before the steep slope'
   break
  }
 }
 const refused=new Set(run.bad.map(i=>Math.floor(i/every)))
 const at=(i,o)=>{const ps=run.points,a=heading(ps[Math.max(0,i-1)],ps[Math.min(ps.length-1,i+1)])+Math.PI/2;return move(ps[i],a,o)}
 for(let i=0,j=0;i<run.points.length-1;i+=every,j++){
  const e=Math.min(run.points.length-1,i+every),q=[at(i,-r),at(e,-r),at(e,r),at(i,r)],m=mix(q[0],q[2]),t=heading(run.points[i],run.points[e])
  let clash=refused.has(j)?'steep':''
  if(ctx.shore(m.x,m.z)>-.1&&!clash)grid.space.near(m,o=>{
   if(clash||!overlaps(o.q,q))return false
   const across=o.road&&o.l.free&&!o.cell.graded&&!o.cell.tunnel&&!o.cell.plaza&&Math.abs(Math.cos(heading(o.q[0],o.q[1])-t))<.72
   if(!across){clash='full';obstacle=o.road?'Street in way':o.cell.id==='wall'?'Wall in way':['pasture','garden'].includes(o.cell.id)?'Field in way':'Building in way'}
   return false
  })
  if(clash){bad.push(q);error||=clash==='steep'?refusal(run):''}
  else good.push(q)
 }
 if(obstacle)error=obstacle
 for(let i=0;i<line.length&&!error;i++)for(let j=i+Math.ceil(4*r/step);j<line.length;j++)if(distance(line[i],line[j])<2*r){error='No room here';break}
 if(Object.keys(c.canals??{}).length>=waterwayLimit)error='No room here'
 return {path:run.points,good,bad,remove:new Set(),patch:{},error,reason,run,profile:profile(run,ctx.ground),count:Math.max(1,Math.ceil(run.s.at(-1))),
  canal:{key,value:{k:id,p:flat(line)}},feed:run.from,locks:run.locks.length}
}
// Why the ground says no, and what to try instead.
function refusal(run){
 const end=run.s.at(-1)
 if(run.to==='sea'&&run.bad.every(i=>run.s[i]>end-3||run.from==='sea'&&run.s[i]<3))return 'Cliff on this shore: start from a beach'
 return run.bad.some(i=>run.deep.has(i))?'Water cannot climb here':run.spec.boats?'Too steep for locks: try a ditch':'Too steep'
}
// The canal seen from the side: ground and water from the upper end down.
export function profile(run,ground,n=48){
 const last=run.points.length-1
 return Array.from({length:n+1},(_,k)=>{const i=Math.round(last*k/n),j=Math.round(last*(k-1)/n),p=run.points[i];return {s:run.s[i]/run.s[last],ground:ground(p.x,p.z),water:run.level[i],lock:run.locks.some(l=>l.i>=j&&l.i<i)}})
}
export const nextKey=c=>String(Math.max(0,...Object.keys(c.canals??{}).map(Number))+1)

export function dig(c,d){
 c.canals={...c.canals,[d.canal.key]:d.canal.value}
}
export function fillIn(c,key){
 const {[key]:gone,...rest}=c.canals??{}
 if(!gone)return false
 if(Object.keys(rest).length)c.canals=rest
 else delete c.canals
 return true
}

// Fields within this distance of fresh water give a richer harvest. Boats let
// the sea into a canal that reaches it. A ditch only runs out into it.
export const irrigationReach=4
const onSea=(c,p)=>c.field?.ground?.[Math.round(Math.max(-M,Math.min(M,p.x))+M)+N*Math.round(Math.max(-M,Math.min(M,p.z))+M)]===9
const brackish=(c,run)=>{const a=onSea(c,run.points[0]),b=onSea(c,run.points.at(-1));return navigable(run.k)?a||b:a&&b}
export const irrigated=(c,p)=>{
 const table=waterTable(c)
 if(!table?.runs.length)return false
 for(const run of table.runs)if(!(run.salt??=brackish(c,run)))for(let i=0;i<run.points.length;i+=2)if(distance(run.points[i],p)<irrigationReach)return true
 return false
}
export const irrigatedLots=(c,lots)=>!c.canals?0:lots.reduce((n,i)=>{
 const q=c.free?.lots?.[i]
 return n+irrigated(c,q?centre(corners(q)):{x:X(i),z:Y(i)})
},0)
