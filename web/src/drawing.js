import {endsOnWaterway,onWaterway} from './waterways.js'
import {fitPlot} from './plotFit.js'
import {recompose,yielding,wedge,prow} from './recompose.js'
import {terrace} from './roadside.js'
import {wallPost,wallRun,sharedPost,clearEdge,kerbRun} from './edgeFit.js'
import {isShop} from './commerce.js'
import {roadbed,boreThrough,onFoot,stepped} from './earthworks.js'
import {previewIsland,squareNodes,ringAt,squareKey} from './roundabouts.js'
import {shore,bridgeClear,seaward,nearestBank} from './shoreBuilding.js'
import {raster} from './mesh.js'
import {resolveIntent,lineError,standing} from './intent.js'
import {roadsideIntent,plaza} from './streetNet.js'
import {roads,isStreet} from './streets.js'
import {isZone} from './zones.js'
import {quoteLine,canArch} from './game.js'
import {crossing,chord} from './waterfront.js'
import {pierPlan} from './marina.js'
import {spatial,centre,extraLots,roadWidth,crossings} from './footprints.js'
import {interpret,segments,distance,move,heading,project,mix,box,overlaps,flatten,corners,validQuad,turn} from './stroke.js'
import {attach,fitEnd,fitExisting} from './joinery.js'
import {plan as planStreet,lotsAlong,centreLine,readStroke,fillet,soften,halfWidth,minimumRadius,serpentine} from './streetNet.js'
import {clearRuns,docked,besides,shortened,slid} from './reroute.js'
import {frontRow,streetBlock} from './frontage.js'
import {gardenStyle} from './backyards.js'
import {styles} from './styles.js'
import {plotSize,setStyle} from './localStyles.js'

const right=Math.PI/2
export const detached=id=>['castle','manor','fortress','parish','abbey','college'].includes(id)
const compound=id=>['college','castle','manor','market','fortress'].includes(id)
// A castle and a fortress can lean on each other. Both keep their own roof.
const stronghold=id=>id==='castle'||id==='fortress'
const kin=(id,cell)=>!!cell&&cell.zone==null&&(cell.id===id||stronghold(id)&&stronghold(cell.id))&&(!cell.detached||detached(id))
const normal=(p,t,o)=>move(p,t+right,o)
const dot=(a,b,t)=>(b.x-a.x)*Math.cos(t)+(b.z-a.z)*Math.sin(t)
function closest(space,p,max,road=true){
 let hit
 space.near(p,item=>{
  if(item.road!==road||item.cell.tunnel)return
  const q=road?project(p,item.a,item.b):item.l,d=distance(p,q)
  if(d<max){hit={...item,p:q,d};max=d}
 })
 return hit
}
function infill(space,p,t,isolated,w,depth){
 let low=-Infinity,high=Infinity
 space.near(p,o=>{
  if(o.road||o.cell.zone!=null||Math.abs(dot(p,o.l,t+right))>.36)return
  for(const v of o.q){
   const x=dot(p,v,t)
   if(x<0)low=Math.max(low,x)
   else high=Math.min(high,x)
  }
 })
 if(isolated){if(high-low<4)p=move(p,t,(low+high)/2)}
 else{
  if(high-low<=1.5*w&&high-low>=.48)return [box(move(p,t,(low+high)/2),t,high-low,depth)]
  if(Math.abs(low+w/2)<.32)p=move(p,t,low+w/2)
  else if(Math.abs(high-w/2)<.32)p=move(p,t,high-w/2)
 }
 return [box(p,t,w,depth)]
}
// Estimate the normal of a river from wet samples around its bank.
// For ambiguous banks keep the drawn direction. A rotated span must
// still meet dry road approaches on both sides.
function perpendicular(c,grid,from,to){
 let x=0,z=0
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
  if(i*i+j*j>10||!c.field.water[raster(from.x+i,from.z+j)])continue
  x+=i;z+=j
 }
 if(Math.hypot(x,z)<6)return
 const t=Math.atan2(z,x),angle=Math.cos(t-heading(from,to))
 if(angle>.94||angle<.2)return
 const centre=mix(from,to),reach=distance(from,to)/2+2
 // Walk from the two known banks, keeping the search local to the span.
 const survey=(p,lot)=>{
  for(let k=0;k<64;k++){
   let best=lot
   for(const i of lot.neighbors)if(i>=0&&distance(p,grid.lots[i])<distance(p,best))best=grid.lots[i]
   if(best===lot)break
   lot=best
  }
  return lot
 }
 const run=chord(grid,survey(move(centre,t,-reach),from),survey(move(centre,t,reach),to))
 const wet=s=>c.field.water[s.lot.r],i=run.findIndex(wet),j=run.findLastIndex(wet)
 if(i<=0||j>=run.length-1)return
 const a=run[i-1].lot,b=run[j+1].lot
 if(distance(a,b)>distance(from,to)+1||Math.cos(t-heading(a,b))<.94)return
 return [a,b]
}
function works(c,grid,path,id,t,sample,game){
 const a=path[0],b=path.at(-1),start=grid.lots[a.ground??a.i],end=grid.lots[b.ground??b.i]
 if(!start||!end||start.free||end.free||start===end)return ['port','marina','quay','bridge'].includes(id)?{error:'No room here'}:undefined
 const wet=l=>c.field.water[l.r]
 if(id==='marina'||id==='port'||id==='quay'&&(wet(end)&&!wet(start)||t.free)){
  let tip=b
  if(!t.alt&&wet(end)&&!wet(start)){
   const n=seaward(c,a)
   if(n!=null&&Math.cos(heading(a,b)-n)>.45){
    const p=move(a,n,distance(a,b))
    if(c.field.water[raster(p.x,p.z)])tip={...p,i:grid.nearest(p.x,p.z,l=>!l.free)}
   }
  }
  const plan=pierPlan(c,grid,a,tip,id,sample)
  if(id==='quay'&&plan.patch&&wet(end)&&!wet(start)){
   const cell=plan.patch[tip.i]
   if(cell?.piers)cell.beacon=cell.piers.at(-1).q
  }
  return plan
 }
 if(id==='quay'){
  const plan=crossing(c,grid,start,end,id)
  for(const {point} of Object.values(plan.patch??{}))if(point)point.deck=sample(point.x,point.z)+.085
  return plan
 }
 // A bend around a pond is not a shortcut across it. Only snap a
 // crossing when the drawn route itself enters the water.
 if(id!=='bridge'&&path.length>2&&!path.some((p,i)=>{
  if(!i)return false
  const prev=path[i-1],n=Math.ceil(distance(prev,p)*3)
  for(let k=1;k<=n;k++){
   const q=mix(prev,p,k/n)
   if(c.field.water[raster(q.x,q.z)])return true
  }
  return false
 }))return
 const steps=chord(grid,start,end)
 const first=steps.findIndex(s=>wet(s.lot)),last=steps.findLastIndex(s=>wet(s.lot))
 if(id!=='bridge'&&(first<1||last>=steps.length-1))return
 let from=id==='bridge'?start:steps[first-1].lot,to=id==='bridge'?end:steps[last+1].lot
 if(!t.alt){
  const span=perpendicular(c,grid,from,to)
  if(span){
   const connectors=[...chord(grid,start,span[0]),...chord(grid,span[1],end)]
   if(connectors.every(({lot})=>lot.open&&!wet(lot)&&(!c.cells[lot.i]||isStreet(c.cells[lot.i].id)))){
    from=span[0];to=span[1]
   }
  }
 }
 const kind=id==='bridge'?t.kind:id==='boulevard'?'double':distance(from,to)>game.rules.stoneLimit?'wood':'stone'
 const plan=crossing(c,grid,from,to,'bridge',game.rules.span,t.blocked,kind)
 if(plan.error&&distance(from,to)*12.5>game.rules.span){
  const direction=heading(from,to)
  for(let k=1;k<=6;k++)for(const s of [-k,k]){
   const a=normal(from,direction,s),b=normal(to,direction,s)
   const run=chord(grid,grid.lots[grid.nearest(a.x,a.z,l=>!l.free)],grid.lots[grid.nearest(b.x,b.z,l=>!l.free)])
   const i=run.findIndex(o=>wet(o.lot)),j=run.findLastIndex(o=>wet(o.lot))
   if(i<=0||j>=run.length-1)continue
   const next=crossing(c,grid,run[i-1].lot,run[j+1].lot,'bridge',game.rules.span,t.blocked,kind)
   if(!next.error){
    if(id==='bridge')return {...next,alternative:true}
    const connected=approaches({...next,alternative:true},run[i-1].lot,run[j+1].lot)
    if(!connected.error)return connected
   }
  }
 }
 if(plan.error||id==='bridge')return plan
 return approaches(plan,from,to)

 // The deck retains its survey IDs for shipping and demolition. Only the
 // two dry approaches use free coordinates, tangent to the deck at each end.
 function approaches(plan,left,right){
  plan.deck=true
  plan.approaches=0
  plan.lots={}
  let i=grid.base
  for(const [bank,other,tip] of [[left,right,a],[right,left,b]]){
   const len=distance(bank,tip)
   if(len<.18||bank.i===tip.i)continue
   const t0=heading(other,bank)
   const lead=move(bank,t0,Math.min(len*.4,1.25))
   const curve=Array.from({length:17},(_,k)=>mix(mix(bank,lead,k/16),mix(lead,tip,k/16),k/16))
   const w=plan.kind==='double'?.53:.48
   const first=[normal(bank,t0,-w),normal(bank,t0,w)]
   const valid=q=>validQuad(q,.03,.999)&&q.every((v,k)=>distance(v,q[(k+1)%4])<=3)
   let run=lotsAlong(curve,id,{first})
   if(!run.every(valid))run=lotsAlong([bank,tip],id,{first})
   if(!run.every(valid))run=lotsAlong([bank,tip],id)
   let length=0
   for(const q of run){
    const m=centre(q)
    if(!valid(q)||q.some(v=>Math.max(Math.abs(v.x),Math.abs(v.z))>72)||
       c.field.water[raster(m.x,m.z)]||grid.space.near(m,o=>overlaps(q,o.q)&&!plan.patch[o.l.i]&&!o.road))return {error:'No room here'}
    if(grid.space.near(m,o=>o.road&&distance(m,project(m,o.a,o.b))<halfWidth(o.cell.id)))break
    while(c.cells[i])i++
    if(i>=grid.base+extraLots)return {error:'No room here'}
    plan.lots[i]=flatten(q)
    plan.patch[i++]={id,h:1,profile:t.profile}
    length+=distance(mix(q[0],q[3]),mix(q[1],q[2]))
   }
   plan.approaches+=Math.ceil(length-.001)
  }
  return plan
 }
}
// Map a row-major garden to four equal runs along the drawn boundary.
// Blend opposite edges, subtracting the bilinear corner contribution.
// This keeps shared garden paths continuous even on a circular lawn.
function enclosure(path){
 if(path.reduce((s,p,k)=>k?s+p.z*path[k-1].x-p.x*path[k-1].z:0,0)<0)path=path.slice().reverse()
 const lengths=[0]
 for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+distance(path[i-1],path[i]))
 const length=lengths.at(-1),n=Math.min(32,Math.max(2,Math.round(length/4)))
 const border=[]
 let k=1
 for(let i=0;i<4*n;i++){
  const s=i*length/(4*n)
  while(lengths[k]<s)k++
  border.push(mix(path[k-1],path[k],(s-lengths[k-1])/(lengths[k]-lengths[k-1]||1)))
 }
 border.push(border[0])
 const points=[],shapes=[]
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/n
  const left=mix(border[4*n-j],border[n+j],u),top=mix(border[i],border[3*n-i],v)
  const centre=mix(mix(border[0],border[n],u),mix(border[3*n],border[2*n],u),v)
  const p={x:left.x+top.x-centre.x,z:left.z+top.z-centre.z}
  const l=points.length
  if(i&&j){
   const q=[points[l-n-2],points[l-n-1],p,points[l-1]]
   shapes.push(q)
  }
  points.push(p)
 }
 return {width:n,depth:n,shapes,organic:true}
}
function zonePlots(path,ref,flexible){
 const a=path[0],b=path.at(-1),closed=path.length>=4&&distance(a,b)<.01
 if(closed&&flexible&&path.length!==5)return enclosure(path)
 const t=closed?heading(a,path[1]):ref
 const corner=closed?path[Math.floor(path.length/2)]:b
 const u=dot(a,corner,t),v=dot(a,corner,t+right)
 const width=Math.min(32,Math.max(1,Math.round(Math.abs(u)))),depth=Math.min(32,Math.max(1,Math.round(Math.abs(v))))
 const start=closed?.5:0
 const origin=normal(move(a,t,u<0?1-width-start:start),t,v<0?1-depth-start:start)
 const shapes=[]
 for(let j=0;j<depth;j++)for(let i=0;i<width;i++)shapes.push(box(normal(move(origin,t,i),t,j),t,1,1))
 return {width,depth,shapes}
}
export const setback=(game,c,id,style=c.style)=>isShop(id)?0:gardenStyle(c.code,c.center?.[1],game.designs?.find(d=>d.id===style)??styles[style],id).front
const inside=(q,p)=>q.every((a,k)=>{const b=q[(k+1)%4];return (b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)>=0})
// A castle, a manor or a college is one large building that grows wing by
// wing. The spacing option only concerns rows of separate houses.
export function draft(game,c,grid,raw,t,sample=()=>0,anchor){
 if(t.isolated&&detached(t.id))t={...t,isolated:false}
 const d=sketch(game,c,grid,raw,t,sample,anchor)
 if(!d.error||!d.obstacle||t.quads||t.rough||raw.length<2)return d
 // What stands in the way can make room, once the player agrees.
 const road=roads.includes(t.id)
 if(!['Building in way','Street in way'].includes(d.obstacle)||!road&&!canArch({id:t.id}))return d
 const next=sketch(game,c,grid,raw,{...t,rework:true},sample,anchor)
 const around=()=>{
  if(!road)return d
  const other=sketch(game,c,grid,raw,{...t,detour:true},sample,anchor)
  return other.error?d:other
 }
 if(next.error||!next.free||next.work||next.tunnel||next.square||next.bad.length||!next.good.length)return around()
 const change=recompose(grid.space,next.good,road)
 if(!change)return around()
 return {...next,refit:change.refit,remove:new Set([...next.remove,...change.remove]),rough:undefined,rework:true,
  choice:{id:t.id,raw:raw.map(({x,z,i})=>({x,z,i})),rework:true},reason:road?change.remove.size?'Opens the block':'Reshapes the facades':'Replaces the street'}
}
function sketch(game,c,grid,raw,t,sample,anchor){
 // The first steps of a drag still show the house where it started, until
 // the stroke is long enough to say which way the row runs.
 if(canArch({id:t.id})&&raw.length>1&&!t.alt&&!t.rough&&raw.every(p=>distance(p,raw[0])<.72))raw=[raw[0]]
 if(roads.includes(t.id)&&raw.length>1&&!t.alt&&!t.rough&&!t.quads){
  const cut=docked(raw,c.cells)
  if(cut!==raw)raw=cut.map(p=>({...p,i:grid.nearest(p.x,p.z)}))
 }
 const space=grid.space??=spatial(grid,c.cells)
 const {id,isolated,alt,rough}=t,first=raw[0],last=raw.at(-1),road=roads.includes(id)
 if(canArch({id})&&(raw.length===1||raw.length===2&&distance(first,last)<.14)&&c.field.water[raster(first.x,first.z)]&&!nearestBank(c,first))
  return {error:'On water',offshore:true,path:raw,good:[],bad:[box(first,0,1,.88)],remove:new Set()}
 if(t.place&&road&&id!=='boulevard'){
  if(!space.rings||space.squares!==c.squares)squareNodes(grid,c.squares,crossings(grid,c.cells))
  return proposal(game,c,grid,[last],{id:'pedestrian'},sample,null,'place')
 }
 if(t.quads)return proposal(game,c,grid,raw,t,sample,null,'corner')
 const run=(mode,read,points=raw,extra)=>proposal(game,c,grid,points,extra?{...t,...extra}:t,sample,anchor,mode,read)
 if(alt||rough||['bridge','quay','port','marina'].includes(id))return run()
 const near=closest(space,first,Math.max(t.magnet??0,anchor?.side?1.62:1.35))
 const lot=grid.lots[first.i]
 // An otherwise open stroke keeps its own heading. Only a real
 // neighbour or the local bank can influence a row, never a hidden grid.
 const bank=!near&&!road&&raw.length>1&&canArch({id})?seaward(c,first):null
 const ref=near?.t??closest(space,first,1.6,false)?.t??(bank==null?undefined:bank+right)
 const read=raw.length>1&&readStroke(raw,{radius:road?minimumRadius(id):.5,ref:road?undefined:ref,previous:anchor?.intent,prefer:t.prefer})
 const miss=raw.length>2&&!read?.closed?lineError(raw):Infinity
 const options=[]
 const offer=(kind,regularity,plan,miss=0)=>options.push({kind,regularity,plan,miss})
 const base=read?.kind??(raw.length===1?'tap':'stroke')
 if(!space.rings||space.squares!==c.squares)squareNodes(grid,c.squares,crossings(grid,c.cells))
 if(road){
  const side=!t.bore&&roadsideIntent(space,raw,anchor?.intent)
  if(side?.p)offer('square',2,()=>plaza(space,side.p,side.offset,(x,z)=>c.field.water[raster(x,z)]))
  // A second street along the backs of shops already has its own
  // frontage. Don't shift it away to reserve two more rows of houses.
  const frontage=side?.shift&&space.near(mix(first,last),o=>canArch(o.cell)&&
   o.q.some(v=>distance(v,project(v,first,last))<halfWidth(id)+.18))
  if(side?.shift&&!frontage)offer('parallel',1.6,()=>{
   const shifted=raw.map(p=>normal(p,side.axis,side.shift))
   const d=run('street',null,shifted)
   if(d.error)return
   return {...d,alternative:true,reason:'Parallel street'}
  })
  offer(base,1,()=>run('street',read))
  if(miss<.25)offer('chord',.55,()=>run('street',null,[first,last]),miss)
 }else{
  const house=canArch({id})
  if(raw.length===1&&compound(id))offer('estate',1.85,()=>run('estate'))
  // Clicking an empty original parcel in an old neighbourhood restores
  // that exact boundary. A drag or an off-centre tap stays free.
  if(house&&!isolated&&raw.length===1&&lot?.open&&!lot.free&&!c.cells[lot.i]&&distance(first,lot)<.24&&
     lot.neighbors.some(i=>i>=0&&i<grid.base&&c.cells[i]))offer('infill',1.9,()=>run('infill'))
  // Tapping the sharp ground between two streets draws the building that
  // belongs there, ending in a narrow prow on the crossing.
  if(house&&!isolated&&raw.length===1&&!detached(id)&&!t.rework){
   const place=wedge(space.nodes??[],first),lots=place?.node.arms.length>3?prow(place,setback(game,c,id)):[]
   for(let n=lots.length;n;n--)if(distance(first,place.node.p)<3||lots.slice(0,n).some(q=>inside(q,first)))offer('prow',2.1-n*.01,()=>{
    const d=proposal(game,c,grid,raw,{...t,quads:lots.slice(0,n),levels:2},sample,null,'corner')
    if(!d.error&&!d.bad.length)return {...d,reason:'Corner building'}
   })
  }
  if(house&&!isolated&&base==='rectangle'){
   const control=streetBlock(space,read.control,setback(game,c,id))
   if(control)offer('block',1.8,()=>{
    const d=run('block',{...read,control})
    if(!d.bad.length)return d
   })
  }
  if(house&&!isolated&&!read?.closed){
   const nearby=p=>space.near(p,o=>o.l.free&&kin(id,o.cell))
   if(raw.length===1&&nearby(first))offer('widen',2,()=>run('widen'))
   if(nearby(first))offer('extension',raw.length===1&&compound(id)?2.05:1.75,()=>run('extension',read))
   if(raw.length>1&&nearby(last))offer('join',1.68,()=>run('extension',read,raw.slice().reverse()))
  }
  if(house&&near&&!read?.closed){
   offer('frontage',1.45,()=>run('frontage',read),near.d*.08)
   // The other pavement is an answer for a row, not for a pointer resting
   // on this side: a ghost never leaps across the street.
   offer('opposite',1.18,()=>{
    const d=run('opposite',read)
    return d&&(raw.length>1||d.error||distance(standing(d)??first,first)<1.15)?d:null
   })
  }
  offer(base,1.1,()=>run('free',read),read?.miss??0)
  if(house&&!isolated&&read?.closed&&['rectangle','ring'].includes(base)){
   const other=base==='rectangle'?'ring':'rectangle'
   offer(other,.75,()=>{
    const alt=readStroke(raw,{radius:.5,ref,prefer:other})
    return alt?.kind===other?run('free',alt):null
   })
  }
  if(house&&miss<.17)offer('line',.95,()=>run('free',{kind:'line',control:[first,last],perfect:true}),miss)
 }
 let d=resolveIntent(options,anchor,last)
 // A tight final hook can fold the inner kerb. Refit just the last
 // few metres to the current pointer, keeping all earlier bends intact.
 if(road&&d.error==='Too narrow'&&!read?.closed&&raw.length>2&&!d.work){
  let k=raw.length-1,travel=0
  for(const reach of [1.15,2.3,3.8]){
   while(k>0&&travel<reach){
    travel+=distance(raw[k],raw[k-1])
    k--
   }
   if(!k&&distance(first,last)<1)break
   const changed=[...raw.slice(0,k+1),last]
   if(distance(raw[k],last)<.05)changed.splice(-2,1)
   if(changed.length<2)continue
   const next=run('street',null,changed)
   if(!next.error&&next.good.length&&!next.bad.length&&!next.remove.size&&!next.work){
    d={...next,intent:{kind:'tip',score:0,miss:0}}
    break
   }
   if(!k)break
  }
 }
 if(road&&blockedWay(d,t.detour)&&!read?.closed)d=nearestWay()??d
 if(road&&d.free&&!d.square&&!d.error&&!d.tunnel&&!d.remove.size&&d.good.length){
  const changes=fitExisting(space,d.good,cell=>canArch(cell)&&!detached(cell.id))
  const safe=changes.filter(({q})=>{
   const heights=q.map(p=>sample(p.x,p.z))
   return Math.max(...heights)-Math.min(...heights)<.24&&q.every(p=>!c.field.water[raster(p.x,p.z)])
  })
  if(safe.length)d.refit=safe
 }
 // Only plain houses and rows look around: a drawn block, a wing or a
 // castle keeps saying what is in its way.
 if(canArch({id})&&!detached(id)&&!t.rework&&!read?.closed&&blockedHouse(d)&&['No room here','Too narrow','Too steep'].includes(d.error))d=nearestPlace()??d
 d.intent??={kind:'near',score:0,miss:0}
 if(!d.error&&canArch({id}))d.intent.kept=d.kept??raw
 d.intent.closed=!!read?.closed
 d.intent.tip={x:last.x,z:last.z};d.intent.at=standing(d)
 if(!d.error&&!d.work&&!d.projectPlan&&!d.square&&!d.snap&&!d.remove.size&&raw.length>2&&read&&
    (read.perfect||miss>.018)&&!d.alternative)d.rough=raw.map(({x,z,i})=>({x,z,i}))

 return d

 // A house or a row that does not fit where it is drawn is shown at the
 // nearest place where it does. While the pointer crosses a blocked spot the
 // previous place stays, so nothing flickers.
 function nearestPlace(){
  const kept=anchor?.intent?.kept
  const works=d=>d&&!d.error&&d.good.length&&!d.bad.length&&!d.remove.size&&!d.work?{...d,alternative:true,reason:'Nearby place',near:true}:null
  const attempt=points=>{
   const ps=points.map(p=>({x:p.x,z:p.z,i:grid.nearest(p.x,p.z)})),near=closest(space,ps[0],1.35)
   if(near){const d=works(run('frontage',null,ps));if(d)return d}
   return works(run('free',ps.length>1?{kind:'line',control:[ps[0],ps.at(-1)],perfect:true}:null,ps))
  }
  if(kept&&distance(kept.at(-1),last)<.8){const d=attempt(kept);if(d)return {...d,kept}}
  const t=raw.length>1?heading(first,last):0,line=raw.length>1?[first,last]:[first]
  for(const r of [.35,.7,1.1])for(let k=0;k<8;k++){
   const points=line.map(p=>move(p,t+[2,-2,0,4,1,-1,3,-3][k]*Math.PI/4,r))
   const d=attempt(points)
   if(d)return {...d,kept:points}
  }
 }
 // Offer the closest way that works. Streets already there carry part of
 // the route before anything is moved or cut short.
 function nearestWay(){
  const works=(d,reason)=>d&&!d.error&&d.free&&d.good.length&&!d.bad.length&&!d.remove.size?{...d,alternative:true,reason:d.island||d.tunnel?d.reason:reason,near:true}:null
  const attempt=(points,reason,extra,read)=>{
   const ps=points.map(p=>p.i==null?{...p,i:grid.nearest(p.x,p.z)}:p)
   return works(run('street',read,ps,extra),reason)
  }
  let d=attempt(raw,'Eased corner',{open:true},read)
  if(d)return d
  const line=read?.control?.length>1&&read.kind!=='curve'?read.control:raw
  for(const margin of [.2,.45]){
   const runs=clearRuns(space,line,id,margin),laid=[]
   for(const points of runs.slice(0,4)){
    const extra={laid:laid.flatMap(d=>d.good),taken:new Set(laid.flatMap(d=>Object.keys(d.patch).map(Number)))}
    const part=attempt(points,'Joins the street',extra)
    if(part)laid.push(part)
   }
   if(laid.length)return laid.length>1?together(laid):laid[0]
  }
  const ideas=[...slid(space,raw).map(p=>[p,'Nearby corner']),[[first,last],'Eased corner'],
   ...besides(raw,id).map(p=>[p,'Nearby route']),...shortened(raw).map(p=>[p,'Stops before'])]
  for(const [points,reason] of ideas)if(d=attempt(points,reason,{open:true}))return d
 }
 // Both ends of a stroke whose middle is already a street.
 function together(parts){
  const patch=Object.assign({},...parts.map(d=>d.patch)),lots=Object.assign({},...parts.map(d=>d.lots)),good=parts.flatMap(d=>d.good)
  const count=parts.reduce((n,d)=>n+Math.ceil(d.good.reduce((s,q)=>s+distance(mix(q[0],q[3]),mix(q[1],q[2])),0)-.001),0)
  const quote=quoteLine(game,c,id,{patch,count})
  return {...parts[0],patch,lots,good,quote,error:quote.error,path:parts.flatMap(d=>d.path),reason:'Uses the street'}
 }
}
const blockedHouse=d=>d.free&&!!d.error&&!d.good.length&&d.bad.length>0
// A refusal about the ground, not about the budget.
const blockedWay=(d,detour)=>d.free&&!!d.error&&!d.good.length&&d.bad.length>0&&(detour||d.obstacle!=='Building in way')&&!d.tunnel&&!d.work

// A tap chooses the side of the nearest street. Use its exact kerb as
// the inner edge, so repeated taps form a connected pedestrian apron.
function squareBay(space,p,site){
 let best=1.24,edge
 space.near(p,o=>{
  if(!roads.includes(o.cell.id)||o.cell.tunnel||o.cell.fly||o.cell.graded)return
  for(const k of [0,2]){
   const a=o.q[k],b=o.q[k+1],q=project(p,a,b),d=distance(q,p)
   if(d>=best||(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)>.001)continue
   best=d;edge={a,b,c:o.q[(k+2)%4],e:o.q[(k+3)%4],lot:o.l}
  }
 })
 if(!edge)return
 const {a,b,c,e,lot}=edge
 let error,q
 for(const depth of [1,.85,.7,.55]){
  q=[b,a,move(a,heading(e,a),depth),move(b,heading(c,b),depth)]
  error=site(q)
  if(!error)return {q,lot}
 }
 return {q,error}
}

function proposal(game,c,grid,raw,t,sample,anchor,mode,read){
 const {id,isolated,alt}=t,road=isStreet(id),wall=id==='wall',zone=isZone(id),first=raw[0]
 const space=grid.space??=spatial(grid,c.cells)
 const reserved=grid.reserved??=new Set(c.site.bridges.flat())
 const single=raw.length===1||raw.length===2&&distance(first,raw[1])<.14
 const near=!alt&&closest(space,first,Math.max(t.magnet??0,anchor?.side?1.62:1.35))
 const neighbour=!near&&!alt&&closest(space,first,1.6,false)
 const lot=grid.lots[first.i]
 const farm=single&&isolated&&id==='home'&&!near&&!alt
 let ref=near?.t??neighbour?.t??(lot?heading(...lot.corners):0)
 if(farm){
  const {x,z}=first
  const dx=sample(x+.5,z)-sample(x-.5,z),dz=sample(x,z+.5)-sample(x,z-.5)
  if(Math.hypot(dx,dz)>.015)ref=Math.atan2(dz,dx)+right
  else if(!neighbour)ref=closest(space,first,4)?.t??0
 }
 // Buildings drawn away from a street: the stroke is read as a clean
 // line, square, rectangle, ring or curve; undo gives the rough one.

 let path=single?[first]:road&&!wall?raw:read?housePath(read):interpret(raw,ref,alt||t.rough),snap=false,shapes,area
 const bad=[],good=[],patch={},lots={}
 let remove=new Set()
 if(single&&['port','marina','quay','bridge'].includes(id))return {error:'No room here',path,good,bad,remove}
 const water=(x,z)=>c.field.water[raster(x,z)]
 const crossingSea=q=>roads.includes(id)&&mode!=='place'&&!t.bore&&[centre(q),...q,...q.map((p,k)=>mix(p,q[(k+1)%4]))].some(p=>water(p.x,p.z))
 if(!single&&!t.bore&&(road||id==='marina'||id==='port')){
  const work=works(c,grid,raw,id,t,sample,game)
  if(work){
   if(!work.patch)bad.push(box(mix(first,raw.at(-1)),heading(first,raw.at(-1)),distance(first,raw.at(-1)),.52))
   if(work.patch)for(const key in work.patch){
    if(work.lots?.[key]){good.push(corners(work.lots[key]));continue}
    const q=grid.lots[key].corners
    if(space.near(grid.lots[key],o=>o.l.free&&!o.road&&overlaps(o.q,q)))work.error='No room here'
    if(!work.deck)good.push(q)
   }
   if(work.patch&&work.kind&&!bridgeClear(space,Object.values(work.patch).filter(v=>v.id==='bridge').map(v=>v.point)))work.error='Bridges too close'
   const quote=quoteLine(game,c,id,work)
   return {work,good,bad,remove,quote,path,alternative:work.alternative,error:quote.error}
  }
 }
 const plot=road||wall?null:plotSize(c,id,t.style)
 const depth=wall?(t.fortified?.3:.17):road?roadWidth(id):detached(id)?1:plot?.depth??.88
 const width=detached(id)?1.15:plot?.width??1
 let reason='',alternative=false,net,row,joined=null,joint=null,obstacle,posts
 // Terrain and neighbours, without the shape checks: also used to probe
 // thin strips while laying out a row.
 // The steepest a street may climb along its axis; across it, cuts and
 // low walls take up to a third.
 const climb=id==='pedestrian'?(t.profile===3?.55:.3):({path:.3,cycleway:.16,boulevard:.18}[id]??.24)
 const site=(q,shapeOk=true,g=row?.graze?.get(q),under=false)=>{
  if(shapeOk&&canArch({id})&&distance(q[0],q[1])<.48-1e-6)return 'Too narrow'
  if(shapeOk&&(!validQuad(q,(road||wall)?.03:.2,(road||wall)?.999:(area?.organic||area?.fitted||row?.quads?.includes(q)?.9999:.708))||q.some((p,k)=>distance(p,q[(k+1)%4])>3)))return 'Too narrow'
  const p=centre(q)
  if(onWaterway(c,q,road))return 'On water'
  if(!road&&space.rings){
   const ring=ringAt(space,p,2)
   // An automatic crossing apron can shrink to its new corner houses.
   // Preserve the player's chosen radius and all traffic islands.
   if(ring&&(ring.arms.length>4||c.squares?.[squareKey(ring.p)]!=null)&&(distance(ring.p,p)<ring.r+.11||q.some((a,k)=>distance(ring.p,project(ring.p,a,q[(k+1)%4]))<ring.r+.11)))return 'No room here'
  }
  const sea=crossingSea(q)
  let apron
  let high=-Infinity,low=Infinity,wild=false
  for(const v of [p,...q]){
   const r=raster(v.x,v.z)
   if(Math.max(Math.abs(v.x),Math.abs(v.z))>72)return 'No room here'
   if(c.field.water[r]&&!sea){
    if(!canArch({id})||!(apron??=shore(c,q)))return 'On water'
   }
   if(reserved.has(r))return 'No room here'
   // Off the town's first land a street or a house may still spread
   // into the hills: its own slope decides below.
   if(!under&&!road&&v===p&&!c.site.mask[r]&&!(r===lot?.r&&lot.basement))wild=true
   const y=sample(v.x,v.z);high=Math.max(high,y);low=Math.min(low,y)
  }
  if(sea){
   const [a,b]=roadbed(q,sample,water)
   if(Math.abs(a-b)>Math.max(.32,.52*distance(mix(q[0],q[3]),mix(q[1],q[2]))))return 'Too steep'
  }else if(under);
  else if(road){
   // Streets are judged on their own climb: along the axis, steeper on
   // a tight bend as on a hairpin, and across it.
   const h=v=>sample(v.x,v.z),m0=mix(q[0],q[3]),m1=mix(q[1],q[2])
   const bend=Math.abs(turn(heading(q[3],q[0])-heading(q[2],q[1])))
   const along=Math.abs(h(m1)-h(m0))/Math.max(.05,distance(m0,m1))
   const across=Math.max(Math.abs(h(q[0])-h(q[3])),Math.abs(h(q[1])-h(q[2])))
   if(along>climb*(bend>.2?1.8:1)||across>.4)return 'Too steep'
  }else if(high-low>(wild?.24:.55))return 'Too steep'
  // A facade on the outside of a bend may graze a kerb corner.
   const fit=g?[move(q[0],heading(q[0],q[3]),g),move(q[1],heading(q[1],q[2]),g),q[2],q[3]]:q
  const conflict=space.near(p,o=>{
   if(remove.has(o.l.i)||joined?.has(o.l.i)||distance(o.l,p)>2.2||!overlaps(fit,o.q))return false
   // A field gives way to a house built on it.
   if(canArch({id})&&o.cell.id==='pasture'&&o.cell.zone==null)return false
   if(wall&&o.cell.id==='wall'&&sharedPost(q,o))return false
   if(t.rework&&yielding(o,road))return false
   if(!road||!o.road)return true
   // A surface street can cross a buried road even at a shallow angle.
   if(o.cell.tunnel&&!under&&sample(o.l.x,o.l.z)>o.cell.point?.deck+.025)return false
   // Opposing spokes can share the centre even with slight pointer
   // jitter. Parallel segments on the same side still conflict.
   if(net?.meets.some(m=>m?.kind==='hub'&&distance(p,m.at)<1.15&&distance(o.l,m.at)<1.15&&
    Math.cos(heading(m.at,p)-heading(m.at,o.l))<-.8))return false
   return single||Math.abs(Math.cos(heading(q[0],q[1])-o.t))>.86
  })
  if(conflict){
   obstacle=conflict.road?'Street in way':conflict.cell.id==='wall'?'Wall in way':canArch(conflict.cell)?'Building in way':undefined
   return 'No room here'
  }
  if(t.laid?.some(other=>overlaps(q,other)))return 'No room here'
  if(road&&good.some(other=>Math.abs(other[0].x-p.x)<3&&Math.abs(other[0].z-p.z)<3&&
   Math.abs(Math.cos(heading(q[0],q[1])-heading(other[0],other[1])))>.85&&overlaps(q,other)))return 'No room here'
  if(!road&&(!area||area.organic)&&good.some(other=>Math.abs(other[0].x-p.x)<3&&Math.abs(other[0].z-p.z)<3&&overlaps(q,other)))return 'No room here'
 }
 const test=q=>site(q)
 function hillside(errors){
  const h=v=>sample(v.x,v.z)
  if(!t.surface&&!t.fillSlope){
   const under=boreThrough(shapes,errors,sample,climb,t.bore)
   if(under&&shapes.every(q=>!site(q,true,undefined,true)))return {quads:shapes,under,path,reason:'Tunnel through the hill'}
  }
  // On foot a steep slope is simply climbed by a flight of steps.
  if(!t.bore&&!t.fillSlope&&onFoot(id)&&errors.some(Boolean)){
   const flight=shapes.every(q=>{
    const [lo,hi]=[[0,3],[1,2]].map(([i,j])=>h(mix(q[i],q[j])))
    return Math.abs(hi-lo)<=.72*distance(mix(q[0],q[3]),mix(q[1],q[2]))&&Math.max(Math.abs(h(q[0])-h(q[3])),Math.abs(h(q[1])-h(q[2])))<=.46
   })
   if(flight)return {quads:shapes,path,reason:'Stairs'}
  }
  if(t.bore||!errors.some(Boolean))return
  // Preserve the drawn axis when a short final leg cannot fit a turn.
  // Limit the longitudinal grade separately from the retaining height.
  const fill=()=>{
   for(const q of shapes){
    const a=mix(q[0],q[3]),b=mix(q[1],q[2])
    const [lo,hi]=roadbed(q,sample)
    if(Math.abs(hi-lo)>distance(a,b)*Math.max(climb,.42)+.0001||
       Math.max(lo-h(q[0]),lo-h(q[3]),hi-h(q[1]),hi-h(q[2]))>.84)return
   }
   return {quads:shapes,path,reason:'Embankment'}
  }
  if(t.fillSlope)return fill()
  // Keep level approaches. Recomputing the whole stroke after reaching
  // the valley floor can move a successful hairpin across a shoreline.
  const start=errors.indexOf('Too steep'),end=errors.lastIndexOf('Too steep')
  const n=shapes.length
  for(const margin of [1,3]){
   const i=Math.max(0,start-margin),j=Math.min(n-1,end+margin)
   if(!i&&j===n-1)break
   const first=[shapes[i][0],shapes[i][3]],last=[shapes[j][1],shapes[j][2]]
   const a=mix(...first),b=mix(...last)
   if(distance(a,b)<2.2)continue
   const before=shapes.slice(0,i),after=shapes.slice(j+1)
   const route=climbBetween(a,b,i?first:net.first,j<n-1?last:net.last,[...before,...after])
   if(route){
    const quads=[...before,...route.quads,...after]
    const points=[...before.map(q=>mix(q[0],q[3])),...route.path,...after.map(q=>mix(q[1],q[2]))]
    return {quads,path:points,reason:'Switchbacks'}
   }
  }
  return climbBetween(path[0],path.at(-1),net.first,net.last,[])??fill()
 }
 function climbBetween(a,b,first,last,kept){
  const h=v=>sample(v.x,v.z)
  const rmin=Math.max(minimumRadius(id)*.9,halfWidth(id)+.08)
  let gx=0,gz=0
  for(let k=0;k<=6;k++){const p=mix(a,b,k/6);gx+=h(move(p,0,.5))-h(move(p,0,-.5));gz+=h(move(p,Math.PI/2,.5))-h(move(p,Math.PI/2,-.5))}
  let fall=Math.atan2(gz,gx)
  if((b.x-a.x)*Math.cos(fall)+(b.z-a.z)*Math.sin(fall)<0)fall+=Math.PI
  const rise=(b.x-a.x)*Math.cos(fall)+(b.z-a.z)*Math.sin(fall)

  // Too steep even across the slope: no leg would hold.
  if(Math.hypot(gx,gz)/7*2*halfWidth(id)>.4)return
  // Cheap look along the centre line before cutting any lot.
  const gentle=way=>{
   let from=way[0]
   for(const p of way){const d=distance(from,p);if(d<.4)continue;if(Math.abs(h(p)-h(from))/d>climb*1.8)return false;from=p}
   return true
  }
  for(let m=1;m<=8&&rise/(2*(m+1))>=rmin;m++)for(const extra of [1,1.8,2.8,4])for(const side of [1,-1]){
   const way=serpentine(a,b,m,rise/(2*(m+1))+extra,side,fall)
   if(!way||!gentle(way))continue
   const quads=lotsAlong(way,id,{first,last})
   if(!quads.length||quads.some(test))continue
   if(kept.length&&quads.some(q=>kept.some(other=>Math.abs(q[0].x-other[0].x)<3&&Math.abs(q[0].z-other[0].z)<3&&overlaps(q,other))))continue
   return {quads,path:way,reason:'Switchbacks'}
  }
 }
 if(mode==='widen'){
  // A slit too narrow for another facade belongs to the existing bay.
  // Keep its ID, shop, floors and occupants, including across undo.
  let change
  space.near(first,o=>{
   if(!o.l.free||o.cell.id!==id||o.cell.detached||o.cell.apron||o.cell.zone!=null)return
   for(let k=0;k<4;k++){
    const a=o.q[k],b=o.q[(k+1)%4]
    if(distance(first,project(first,a,b))>=.48||a.faces.length>1||b.faces.length>1)continue
    const i=o.l.i
    remove.add(i)
    const next=fitEnd(space,o.q,k,q=>!test(q)&&q.every((v,j)=>{
     const w=q[(j+1)%4]
     return (w.x-v.x)*(first.z-v.z)>=(w.z-v.z)*(first.x-v.x)-1e-6
    }),.48)
    if(next){
     change={free:true,good:[next],bad,remove,patch:{[i]:o.cell},lots:{[i]:flatten(next)},path,
      quote:{cost:[0,0,0,0,0]},error:'',reason:'Extends the building',snap:{join:'widen'}}
     return true
    }
    remove.delete(i)
   }
  })
  return change
 }
 if(mode==='place'){
  const bay=squareBay(space,first,q=>{
   const ring=ringAt(space,centre(q),1.4)
   if(ring&&q.some((p,k)=>distance(project(ring.p,p,q[(k+1)%4]),ring.p)<ring.r+.11))return 'No room here'
   return test(q)
  })
  if(!bay||bay.error)return {error:bay?.error??'Tap beside a street',hint:!bay,path,good,bad:bay?[bay.q]:[],remove}
  let i=grid.base
  while(c.cells[i])i++
  if(i>=grid.base+extraLots)return {error:'No room here',path,good,bad:[bay.q],remove}
  patch[i]={id,h:1,plaza:true}
  if(!bay.lot.free)patch[i].join=bay.lot.i
  lots[i]=flatten(bay.q)
  const quote=quoteLine(game,c,id,{count:1,patch})
  return {free:true,place:true,area:{width:1,depth:1},path,good:[bay.q],bad,remove,patch,lots,quote,error:quote.error,reason:'Small square'}
 }
 if(single&&compound(id)&&mode==='estate'){
  const side=near&&dot(near.p,first,ref+right)<0?-1:1
  const centre=near?normal(near.p,ref,side*(halfWidth(near.cell.id)+.65)):first
  const facing=side>0?ref:ref+Math.PI
  shapes=[]
  for(let j=0;j<2;j++)for(let i=-1;i<=1;i++){
   if(!i&&!j&&id!=='market')continue
   shapes.push(box(normal(move(centre,facing,i),facing,j),facing,1,1))
  }
 }else if(zone||id==='pasture'||terrace(id)&&(!read||read.closed||read.kind==='line')){
  const flexible=id!=='monument'||t.kind==='plaza'
  area=zonePlots(path,ref,flexible)
  shapes=area.shapes
  if(flexible&&!area.organic&&!alt&&!t.rough){
   const fitted=fitPlot(space,area)
   if(fitted)area.fitted=true
   if(fitted&&fitted.every(q=>!test(q))){
    shapes=fitted;snap={edge:true}
   }else if(!near&&!read?.closed){
    // A diagonal drag may start well out in the grass. Try the kerb
    // at the other end before refusing the whole reservation.
    const edge=closest(space,raw.at(-1),1.65)
    if(edge&&shapes.some(q=>test(q))){
     const other=zonePlots([raw.at(-1),first],edge.t,true)
     const candidate=fitPlot(space,other)
     area.fitted=true
     if(candidate&&candidate.every(q=>!test(q))){
      area=other;area.fitted=true;shapes=candidate;snap={edge:true}
     }
    }
   }
  }
 }else if(mode==='corner'){
  shapes=t.quads
 }else if(mode==='infill'){
  shapes=[lot.corners]
 }else if(wall){
  const start=!alt&&wallPost(space,first)
  const a=start||first,b=raw.at(-1)
  const end=!alt&&wallPost(space,b,Math.min(.43,distance(a,b)*.48))
  const closed=path.length>3&&distance(path[0],path.at(-1))<.01
  if(single||!closed&&distance(a,end||b)<.13){
   return {hint:true,error:'Drag from post',post:a,fortified:t.fortified,good,bad,remove,path:[a]}
  }
  posts=[start,end]
  if(!closed){
   path[0]=a
   path[path.length-1]=end||b
  }
  shapes=wallRun(path,depth)
  if(!alt&&!t.rough&&!start&&!end&&path.length===2){
   const kerb=kerbRun(space,a,b,depth)
   if(kerb&&kerb.length>2){
    const run=wallRun(kerb,depth,.006)
    if(run.length&&run.every(q=>!test(q))){shapes=run;path=kerb;snap={edge:true}}
   }
  }
 }else if(road){
  // Streets come from the network planner: smooth centre line, squared
  // junctions, retraces that replace what they follow.
  net=planStreet(space,grid,raw,id,{alt,rough:t.rough,read,open:t.open})
  // Under the pointer, a square as wide as the street shows what the
  // stroke will lay down.
  if(net.tap)return {error:'Slide to draw',hint:true,good:[],bad:[],remove,path:raw,cursor:[box(first,ref,2*halfWidth(id),2*halfWidth(id))]}
  path=net.points
  remove=net.remove
  // The street it carries on from may touch its first lot.
  joined=new Set(net.meets.filter(m=>m?.kind==='continue'&&m.lot!=null).map(m=>m.lot))
  shapes=lotsAlong(net.points,id,{first:net.first,last:net.last,closed:net.closed})
  // A tangent constrained by a very short approach may fold a wide
  // ribbon back on itself. Keep the nodes fixed and relax the tangent.
  if(!net.closed&&net.meets.some(Boolean)&&(!shapes.length||shapes.some(q=>!validQuad(q,.03,.999)))){
   const a=path[0],b=path.at(-1)
   const head=heading(a,path[1]),tail=heading(path.at(-2),b)
   const lead=Math.min(distance(a,b)*.43,minimumRadius(id)*2.2)
   const u=move(a,head,lead),v=move(b,tail,-lead)
   const curve=Array.from({length:25},(_,i)=>{
    const t=i/24,mid=mix(u,v,t)
    return mix(mix(mix(a,u,t),mid,t),mix(mid,mix(v,b,t),t),t)
   })
   for(const next of [curve,[a,b]]){
    const quads=lotsAlong(next,id)
    if(!quads.length||quads.some(q=>!validQuad(q,.03,.999)))continue
    shapes=quads;path=next;break
   }
  }
 }else if(mode==='extension'&&(joint=attach(space,c.cells,single?[first]:raw,{tap:single,
  ok:q=>!site(q),same:cell=>kin(id,cell),modular:detached(id)}))){
  // Drawn from or beside a building of the same kind: part of it.
  shapes=joint.quads;snap={join:joint.kind}
 }else if(mode==='frontage'||mode==='opposite'){
  row=frontRow(space,single?[first]:raw,{opposite:mode==='opposite',ok:(q,g)=>!site(q,false,g),isolated,tap:single,depth:road||wall?undefined:depth,width,setback:isolated?0:setback(game,c,id,t.style||c.style)})
  if(row?.quads.length||row&&single){
   shapes=row.quads;snap={side:row.side}
   bad.push(...row.bad)
   if(!shapes.length)reason='No room here'
  }else row=null
 }
 if(!shapes&&['extension','frontage','opposite'].includes(mode))return
 if(!shapes){
  if(single){
   let p=first
   if(farm){shapes=[box(p,ref,1.24,.78)];reason='Farmhouse'}
   else shapes=alt?[box(p,ref,width,depth)]:infill(space,p,ref,isolated,width,depth)
  }else{
   if(!road&&!wall&&!alt&&!read&&!t.rough){
    // Curves stay curves; a square or a ring stays one.
    const closed=path.length>3&&distance(path[0],path.at(-1))<.01
    const sharp=path.some((p,k)=>k>0&&k<path.length-1&&Math.abs(turn(heading(p,path[k+1])-heading(path[k-1],p)))>.85)
    if(closed&&path.length!==5){const loop=centreLine(raw,{id:'home',closed:true});if(loop)path=loop.points}
    else if(!closed&&!sharp&&path.length>2){const line=centreLine(raw,{id:'home'});if(line)path=line.points}
   }
   shapes=segments(path,{road:road||wall,isolated:isolated&&!wall,depth,width})
  }
 }
 if(!isolated&&!alt&&!t.rough&&!read?.closed&&!detached(id)&&canArch({id})&&mode!=='estate'&&!['infill','corner'].includes(mode)&&shapes.length){
  // Move only exposed gables. Never pull a shared corner off a party wall.
  const ends=shapes.length===1?[0]:[0,shapes.length-1]
  for(const i of ends)for(const k of [1,3]){
   const q=shapes[i],g=row?.graze.get(q)
   if(shapes.some(r=>r!==q&&r.some(p=>distance(p,q[k])<.001||distance(p,q[(k+1)%4])<.001)))continue
   if(space.near(q[k],o=>!o.road&&o.q.some(p=>distance(p,q[k])<.001||distance(p,q[(k+1)%4])<.001)))continue
   const next=fitEnd(space,q,k,r=>!site(r,true,g)&&!shapes.some(v=>q!==v&&overlaps(r,v)))
   if(!next)continue
   // The frontage search may already have extended the stroke. Measure
   // the magnet once, from the original pointer, to avoid a double snap.
   if(!single&&row&&[first,raw.at(-1)].every(p=>distance(p,project(p,next[k],next[(k+1)%4]))>=1))continue
   shapes[i]=next
   if(g)row.graze.set(next,g)
  }
 }
 const errors=[]
 for(const q of shapes){
  const error=test(q)
  errors.push(error)
  if(error){bad.push(q);reason=error}
  else good.push(q)
 }
 // Never trust an offset until the terrain and all previous and new
 // footprints have passed the same checks as the original proposal.
 if(!alt&&!t.rough&&(wall||net)&&!remove.size&&bad.length&&!net?.closed&&
    errors.every(e=>!e||e==='No room here')&&distance(path[0],path.at(-1))>.1){
  const moved=clearEdge(space,shapes,errors,wall,posts??net.meets)
  if(moved){
   const old=good.splice(0)
   for(const q of moved){
    if(test(q))break
    good.push(q)
   }
   if(good.length===moved.length){
    shapes=moved;bad.length=0;errors.fill(undefined);reason='';snap={edge:true}
    path=[mix(good[0][0],good[0][3]),...good.map(q=>mix(q[1],q[2]))]
   }else{good.length=0;good.push(...old)}
  }
 }
 // A street the slope refuses: through the hill when it rises between
 // two easy ends, otherwise up it in switchbacks.
 let under=null
 const surface=bad.length===0
 if(net&&!remove.size&&!net.closed&&!shapes.some(crossingSea)&&(bad.length||t.bore||shapes.length>=3)&&errors.every(e=>!e||e==='Too steep')){
  // The rejected route must not act as an obstacle for its replacement.
  const direct=good.splice(0)
  const way=hillside(errors)
  if(way){bad.length=0;good.push(...way.quads);path=way.path;under=way.under;reason=way.reason;alternative=true}
  else good.push(...direct)
 }
 if(t.bore&&net&&!under&&errors.every(e=>!e||e==='Too steep')){
  return {error:'Cross a ridge',hint:true,path,context:shapes,good:[],bad:[],remove:new Set()}
 }
 // A street is built whole or not at all: no stray pieces.
 const context=[]
 if((road||wall)&&bad.length&&good.length){reason||='No room here';context.push(...good);good.length=0}
 if(joint&&good.length&&!bad.length)reason='Extends the building'
 if(canArch({id}))for(const q of good)space.near(centre(q),o=>{
  if(o.cell.id==='pasture'&&o.cell.zone==null&&overlaps(q,o.q))remove.add(o.l.i)
 })
 if(road&&!remove.size&&!good.length&&reason==='Too steep'&&shapes.length&&!net?.meets.some(Boolean)){
  search:for(const shift of [.45,-.45,.9,-.9,1.35,-1.35]){
   const option=shapes.map(q=>q.map(p=>normal(p,heading(path[0],path.at(-1)),shift)))
   if(option.every(q=>!test(q))){
    context.length=0;bad.length=0;good.push(...option);alternative=true;reason='Nearby route'
    const t=heading(path[0],path.at(-1))
    path=path.map(p=>normal(p,t,shift))
    break search
   }
  }
 }
 if(!good.length&&single&&mode==='free'&&!zone&&!road&&!wall&&!space.at(first)){
  search:for(let r=.25;r<=1.5;r+=.25)for(let k=0;k<12;k++){
   const q=box(move(first,k*Math.PI/6,r),ref,width,depth)
   if(!test(q)){good.push(q);alternative=true;break search}
  }
 }
 if(road&&bad.length&&remove.size){bad.push(...good);good.length=0;remove.clear()}
 let i=grid.base
 for(const q of good){
  while(c.cells[i]&&!remove.has(i)||t.taken?.has(i))i++
  if(i>=grid.base+extraLots)return {error:'No room here',bad:good,good:[],remove,path}
  lots[i]=flatten(q)
  const cell=patch[i++]={id,h:1}
  const deep=under?.get(q)
  if(deep){cell.tunnel=true;cell.point=deep}
  if(crossingSea(q))cell.trestle=true
  if(cell.trestle||reason==='Switchbacks'||reason==='Embankment'||onFoot(id)&&stepped(roadbed(q,sample),q)||net&&!under&&!remove.size&&
     (t.fillSlope||q.some((p,k)=>k<2&&Math.abs(sample(p.x,p.z)-sample(q[3-k].x,q[3-k].z))>.085))){
   const [a,b]=roadbed(q,sample,cell.trestle&&water)
   cell.graded=true
   cell.point={...centre(q),deck:(a+b)/2+.043}
  }
  if(canArch(cell)){
   const apron=shore(c,q)
   if(apron)cell.apron=apron
  }
  if(joint)cell.h=joint.h
  if(t.levels)cell.h=t.levels
  if(isolated&&mode!=='estate')cell.detached=true
  if(t.profile)cell.profile=t.profile
  if(t.finish)cell.finish=t.finish
  if(t.style&&canArch(cell))setStyle(c,cell,t.style)
  if(id==='fortress')cell.parts=Array(cell.h).fill(t.fortPart??0)
  if(wall){
   const a=mix(q[0],q[3]),b=mix(q[1],q[2])
   cell.spans=[[{...a,fortified:t.fortified,d:0,end:true},{...b,d:distance(a,b),end:true}]]
  }
  if(id==='pedestrian'&&Math.abs(sample(q[0].x,q[0].z)-sample(q[1].x,q[1].z))>.16)cell.profile=3
 }
 // A level run shares one stone edge across the water mask steps.
 const bays=Object.values(patch)
 if(bays.some(cell=>cell.trestle))reason='Wooden bridge'
 for(let i=0;i<bays.length;){
  const a=bays[i].apron
  if(!a){i++;continue}
  let j=i+1,w=a.width
  while(j<bays.length&&bays[j].apron?.k===a.k&&Math.abs(bays[j].apron.width-a.width)<=.6&&
   distance(good[j-1][1],good[j][0])<.01&&Math.cos(heading(...good[i])-heading(...good[j]))>.997){
   w=Math.max(w,bays[j].apron.width);j++
  }
  while(i<j)bays[i++].apron.width=w
 }
 const count=road||wall?Math.ceil(good.reduce((s,q)=>s+distance(mix(q[0],q[3]),mix(q[1],q[2])),0)-.001):good.length*(joint?.h??t.levels??1)
 const plan={patch,count:!road?count:Math.max(0,count-Math.floor([...remove].reduce((n,i)=>n+distance(...grid.lots[i].corners),0)+.001))}
 const quote=quoteLine(game,c,id,plan)
 const projectPlan=zone&&{id,kind:t.kind,lots:Object.keys(lots).map(Number),width:area.width,depth:area.depth,days:Math.min(100,4+count),cost:quote.cost,done:0}
 // Projects are paid in daily instalments, not on reservation.
 const error=!good.length||(zone||mode==='estate')&&bad.length?reason||'Too narrow':road&&path?.length>1&&endsOnWaterway(c,path)?'Reach the far bank':zone&&quote.error.startsWith('Il manque')?'':quote.error
 // A tidied shape remembers the stroke, so undo can give back the rough one.
 const rough=!t.rough&&(net?.perfect||(!row&&read?.perfect))?raw.map(p=>({x:p.x,z:p.z,i:p.i})):undefined
 let island
 if(!error&&net)for(const [end,m] of net.meets.entries())if(m?.kind==='hub'){
  island=previewIsland(space,m.at,end?path.at(-2):path[1],id,c.squares,grid.wet,halfWidth(id))
  if(island){reason='Roundabout';break}
 }
 return {free:true,area:area&&{width:area.width,depth:area.depth},obstacle,fortified:wall&&t.fortified,island,tunnel:under?{id,raw:raw.slice(),bore:!!t.bore,surface}:null,good,bad,context,remove,patch,lots,quote,error,projectPlan,reason,path,snap,alternative,rough,under:under&&new Set(under.keys())}
}
function housePath(read){
 if(read.kind==='ring'||read.closed)return read.control.map(p=>({x:p.x,z:p.z}))
 if(read.control.length===2||read.kind==='lines')return read.control.map(p=>({x:p.x,z:p.z}))
 return fillet(soften(read.control),{radius:.5})
}

// Run only after placing a detached home. Probe a bounded area of
// the street index. Never suggest a replacement, crossing or tunnel.
export function farmAccess(game,c,grid,i,sample,blocked){
 const lot=grid.lots[i]
 if(!lot?.free||c.cells[i]?.id!=='home'||!c.cells[i].detached||c.cells[i].apron)return
 const roads=new Map()
 for(let x=-8;x<=8;x+=4)for(let z=-8;z<=8;z+=4){
  grid.space.near({x:lot.x+x,z:lot.z+z},o=>{
   if(!o.road||o.cell.tunnel||o.cell.fly||o.cell.piers||o.cell.id==='bridge'||roads.has(o.l.i))return
   const p=project(lot,o.a,o.b),d=distance(lot,p)
   if(d<=12)roads.set(o.l.i,{p,d})
  })
 }
 const targets=[...roads.values()].sort((a,b)=>a.d-b.d)
 if(!targets.length||targets[0].d<1.65)return
 const doors=lot.corners.map((a,k)=>mix(a,lot.corners[(k+1)%4]))
 for(const {p} of targets.slice(0,5)){
  const edge=doors.sort((a,b)=>distance(a,p)-distance(b,p))[0]
  const start=move(edge,heading(lot,edge),.21)
  const d=draft(game,c,grid,[start,p],{id:'path',blocked},sample)
  if(!d.free||d.error||d.work||d.square||d.tunnel||Object.values(d.patch).some(c=>c.trestle)||d.remove.size||d.bad.length||!d.good.length)continue
  if(distance(d.path[0],start)>.35||distance(d.path.at(-1),p)>.55)continue
  return {...d,access:true,alternative:true,rough:null}
 }
}

export function commitFree(c,d){
 if(d.error)return false
 if(d.square){
  c.squares={...c.squares,[d.square.key]:d.square.r}
  return true
 }
 const free=c.free??={v:1,lots:{}}
 for(const i of d.remove){delete c.cells[i];delete free.lots[i]}
 for(const {i,q} of d.refit??[])free.lots[i]=flatten(q)
 Object.assign(free.lots,d.lots)
 if(!d.projectPlan){
  Object.assign(c.cells,d.patch)
  d.quote.cost.forEach((v,i)=>c.stock[i]-=v)
 }
 return true
}
