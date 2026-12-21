import {raster} from './mesh.js'
import {isStreet} from './streets.js'
import {isZone} from './zones.js'
import {quoteLine} from './game.js'
import {crossing,chord} from './waterfront.js'
import {pierPlan} from './marina.js'
import {spatial,centre,extraLots,roadWidth} from './footprints.js'
import {interpret,segments,distance,move,heading,project,mix,box,overlaps,flatten,validQuad,rounded} from './stroke.js'

const right=Math.PI/2
export const detached=id=>['castle','manor','fortress','parish','abbey','college'].includes(id)
const normal=(p,t,o)=>move(p,t+right,o)
const dot=(a,b,t)=>(b.x-a.x)*Math.cos(t)+(b.z-a.z)*Math.sin(t)
function closest(space,p,max,road=true){
 let hit
 space.near(p,item=>{
  if(item.road!==road)return
  const q=road?project(p,item.a,item.b):item.l,d=distance(p,q)
  if(d<max){hit={...item,p:q,d};max=d}
 })
 return hit
}
function along(space,path,depth,isolated,anchor){
 const first=path[0],last=path.at(-1)
 if(distance(first,last)<.1)return
 const left=closest(space,first,anchor?1.65:1.4),end=closest(space,last,1.45)
 if(!left||!end)return
 if(Math.abs(dot(first,last,left.t))<distance(first,last)*.62)return
 const side=anchor?.side??(dot(left.p,first,left.t+right)<0?-1:1)
 const out=[],front=new Map()
 let prev
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],n=Math.ceil(distance(a,b)/.3)
  for(let j=i===1?0:1;j<=n;j++){
   const p=mix(a,b,j/n),o=closest(space,p,1.6)
   if(!o)return
   const t=o.t+(Math.cos(o.t-left.t)<0?Math.PI:0)
   if(o.l.free&&!isolated){
    // Use the actual pavement edge, including the two different normals
    // of a tapered bend. Adjacent facades share their rear endpoints.
    const q=o.q,k=side*Math.cos(o.t-left.t)>0?2:0
    const extend=m=>move(q[m],heading(q[3-m],q[m]),depth)
    front.set(o.l.i,k?[q[3],q[2],extend(2),extend(3)]:[extend(0),extend(1),q[1],q[0]])
   }
   const q=normal(o.p,t,side*((roadWidth(o.cell.id)+depth)/2+(isolated?.2:0)))
   if(!prev||distance(q,prev)>.055)out.push(q)
   prev=q
  }
 }
 if(out.length>1)return {path:out,side,front:front.size>1&&Math.abs(Math.sin(left.t-end.t))>.015&&[...front.values()].every(q=>validQuad(q)&&Math.min(distance(q[0],q[1]),distance(q[2],q[3]))>=.45)?[...front.values()]:null}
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
  if(high-low<4&&high-low>=.45)return segments([move(p,t,low),move(p,t,high)],{depth})
  if(Math.abs(low+w/2)<.32)p=move(p,t,low+w/2)
  else if(Math.abs(high-w/2)<.32)p=move(p,t,high-w/2)
 }
 return [box(p,t,w,depth)]
}
function junction(space,p,to){
 const o=closest(space,p,.78)
 if(!o)return p
 // Use an existing side street's end as the centre of the opposite arm.
 let best=.8,result=o.p
 space.near(p,s=>{
  if(!s.road||Math.abs(Math.cos(s.t-o.t))>.5||dot(p,s.l,heading(p,to))>=0)return
  for(const q of [s.a,s.b]){
   const d=distance(q,o.p)
   if(d<best&&Math.abs(dot(o.p,q,o.t+right))<.12){best=d;result=q}
  }
 })
 return result
}
// A correction is confined to a continuous run of matching street pieces.
// Two independent intersections with the same road type are not a splice.
function correction(space,grid,c,path,id){
 const last=path.at(-1),range=.75*roadWidth(id)
 const a=closest(space,path[0],range),b=closest(space,last,range)
 if(!a?.l.free||!b?.l.free||[a,b].some(o=>o.cell.id!==id)||a.l===b.l)return
 const t=heading(path[0],path[1]),end=heading(path.at(-2),last)
 if(Math.abs(Math.cos(t-a.t))<.72||Math.abs(Math.cos(end-b.t))<.72)return
 const start=Math.cos(t-a.t)>0?0:2,seen=new Set()
 let p=a.l,side=start
 while(p&&seen.size<256&&!seen.has(p.i)&&c.cells[p.i]?.id===id){
  seen.add(p.i)
  if(p===b.l){
   const from=start?a.b:a.a,to=side?b.a:b.b
   const u=start?a.a:a.b,v=side?b.b:b.a
   const len=distance(from,to)
   if(len<.64||seen.size>2*path.reduce((s,q,k)=>k?s+distance(path[k-1],q):0,0)+3)return
   path.splice(0,1,from,mix(from,u,.35))
   path.splice(-1,1,mix(to,v,.35),to)
   return seen
  }
  const next=grid.lots[p.neighbors[side]]
  if(!next?.free)break
  side=(next.neighbors.indexOf(p.i)+2)%4
  p=next
 }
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
 const survey=p=>grid.lots[grid.nearest(p.x,p.z,l=>!l.free)]
 const run=chord(grid,survey(move(centre,t,-reach)),survey(move(centre,t,reach)))
 const wet=s=>c.field.water[s.lot.r],i=run.findIndex(wet),j=run.findLastIndex(wet)
 if(i<=0||j>=run.length-1)return
 const a=run[i-1].lot,b=run[j+1].lot
 if(distance(a,b)>=distance(from,to)||Math.cos(t-heading(a,b))<.94)return
 return [a,b]
}
function works(c,grid,path,id,t,sample,game){
 const a=path[0],b=path.at(-1),start=grid.lots[a.i],end=grid.lots[b.i]
 if(!start||!end||start.free||end.free||start===end)return ['port','marina','quay','bridge'].includes(id)?{error:'No room here'}:undefined
 const wet=l=>c.field.water[l.r]
 if(id==='marina'||id==='port'||id==='quay'&&(wet(end)&&!wet(start)||t.free))return pierPlan(c,grid,a,b,id,sample)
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
 let approaches=steps
 if(!t.alt&&id!=='bridge'){
  const span=perpendicular(c,grid,from,to)
  if(span){
   const connectors=[...chord(grid,start,span[0]),...chord(grid,span[1],end)]
   if(connectors.every(({lot})=>lot.open&&!wet(lot)&&(!c.cells[lot.i]||isStreet(c.cells[lot.i].id)))){
    from=span[0];to=span[1];approaches=connectors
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
   if(!next.error)return {...next,deck:true,alternative:true}
  }
 }
 if(plan.error||id==='bridge')return plan
 plan.deck=true
 plan.approaches=0
 for(const {lot} of approaches){
  if(plan.patch[lot.i]||isStreet(c.cells[lot.i]?.id))continue
  if(!lot.open||c.cells[lot.i])return {error:'No room here'}
  plan.patch[lot.i]={id,h:1,profile:t.profile};plan.approaches++
 }
 return plan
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
export function draft(game,c,grid,raw,t,sample=()=>0,anchor){
 const {id,isolated,alt}=t,road=isStreet(id),wall=id==='wall',zone=isZone(id),first=raw[0]
 const space=grid.space??=spatial(grid,c.cells)
 const reserved=grid.reserved??=new Set(c.site.bridges.flat())
 const single=raw.length===1||raw.length===2&&distance(first,raw[1])<.14
 const near=!alt&&closest(space,first,anchor?1.6:1.32)
 const neighbour=!near&&!alt&&closest(space,first,1.6,false)
 const lot=grid.lots[first.i]
 const ref=near?.t??neighbour?.t??(lot?heading(...lot.corners):0)
 let path=single?[first]:interpret(raw,ref,alt),snap=false,shapes,area
 const bad=[],good=[],patch={},lots={}
 let remove=new Set()
 if(single&&['port','marina','quay','bridge'].includes(id))return {error:'No room here',path,good,bad,remove}
 if(!single&&(road||id==='marina'||id==='port')){
  const work=works(c,grid,raw,id,t,sample,game)
  if(work){
   if(!work.patch)bad.push(box(mix(first,raw.at(-1)),heading(first,raw.at(-1)),distance(first,raw.at(-1)),.52))
   if(work.patch)for(const key in work.patch){
    const q=grid.lots[key].corners
    if(space.near(grid.lots[key],o=>o.l.free&&!o.road&&overlaps(o.q,q)))work.error='No room here'
    good.push(q)
   }
   const quote=quoteLine(game,c,id,work)
   return {work,good,bad,remove,quote,path,alternative:work.alternative,error:quote.error}
  }
 }
 const depth=road||wall?roadWidth(id):detached(id)?1:.88
 const width=detached(id)?1.15:1
 if(zone||id==='pasture'){
  area=zonePlots(path,ref,id!=='monument');shapes=area.shapes
 }else if(single&&!isolated&&!road&&!wall&&!alt&&lot?.open&&!lot.free&&!c.cells[lot.i]&&lot.neighbors.some(i=>c.cells[i])){
  shapes=[lot.corners]
 }else if(single){
  let p=first
  if(near&&!road&&!wall){
   const side=dot(near.p,p,ref+right)<0?-1:1
   p=normal(near.p,ref,side*((roadWidth(near.cell.id)+depth)/2+(isolated?.2:0)))
   snap={side}
  }
  shapes=road||wall||alt?[box(p,ref,width,depth)]:infill(space,p,ref,isolated,width,depth)
 }else{
  if(road){
   if(!alt&&distance(path[0],path.at(-1))>.8){
    const replace=correction(space,grid,c,path,id)
    if(replace)remove=replace
    else{
     for(const k of [path.length-1,0]){
      const j=k? k-1:1,p=junction(space,path[k],path[j])
      const street=closest(space,path[k],.78)
      if(street&&Math.abs(Math.cos(heading(p,path[j])-street.t))<.342){
       const n=normal(p,street.t,Math.sign(dot(p,path[j],street.t+right))*Math.min(.65,distance(p,path[j])*.35))
       path[k]=p
       if(k)path.splice(k,0,n)
       else path.splice(1,0,n)
       if(!k)break
      }else path[k]=p
     }
    }
   }
   path=rounded(path,id==='path'?.32:['avenue','boulevard'].includes(id)?1.6:.64)
  }else if(!alt&&!wall&&near){
   snap=along(space,path,depth,isolated,anchor)
   if(snap)path=snap.path
  }
  shapes=snap?.front??segments(path,{road:road||wall,isolated:isolated&&!wall,depth,width})
 }
 let reason='',alternative=false
 const test=q=>{
  if(!validQuad(q,(road||wall)?.03:.2,(road||wall)?.999:(area?.organic ? .9999 : .708))||q.some((p,k)=>distance(p,q[(k+1)%4])>3))return 'Too narrow'
  const p=centre(q)
  let high=-Infinity,low=Infinity
  for(const v of [p,...q]){
   const r=raster(v.x,v.z)
   if(Math.max(Math.abs(v.x),Math.abs(v.z))>72)return 'No room here'
   if(c.field.water[r])return 'On water'
   if(reserved.has(r))return 'No room here'
   if(v===p&&!c.site.mask[r]&&!(r===lot?.r&&(lot.basement&&!road||id==='pedestrian'&&lot.stair)))return 'Too steep'
   const y=sample(v.x,v.z);high=Math.max(high,y);low=Math.min(low,y)
  }
  if(high-low>(road?(id==='pedestrian'?.55:id==='path'?.35:.26):.55))return 'Too steep'
  const conflict=space.near(p,o=>{
   if(remove.has(o.l.i)||distance(o.l,p)>2.2||!overlaps(q,o.q))return false
   if(!road||!o.road)return true
   return single||Math.abs(Math.cos(heading(q[0],q[1])-o.t))>.86
  })
  if(conflict)return 'No room here'
  if(!road&&(!area||area.organic)&&good.some(other=>Math.abs(other[0].x-p.x)<3&&Math.abs(other[0].z-p.z)<3&&overlaps(q,other)))return 'No room here'
 }
 for(let q of shapes){
  let error=test(q)
  if(error&&snap&&!road&&!isolated){
   const street=closest(space,centre(q),1.55)
   if(street){
    const back=distance(street.p,q[0])>distance(street.p,q[3])?0:2
    const smaller=q.map((p,i)=>Math.floor(i/2)===back/2?mix(p,q[3-i],.29):p)
    if(!test(smaller)){q=smaller;error=''}
   }
  }
  if(error){bad.push(q);reason=error}
  else good.push(q)
 }
 if(road&&!remove.size&&!good.length&&reason==='Too steep'&&shapes.length){
  search:for(const shift of [.45,-.45,.9,-.9,1.35,-1.35]){
   const option=shapes.map(q=>q.map(p=>normal(p,heading(path[0],path.at(-1)),shift)))
   if(option.every(q=>!test(q))){good.push(...option);alternative=true;break search}
  }
 }
 if(!good.length&&single&&!zone&&!road&&!wall&&!space.at(first)){
  search:for(let r=.25;r<=1.5;r+=.25)for(let k=0;k<12;k++){
   const q=box(move(first,k*Math.PI/6,r),ref,width,depth)
   if(!test(q)){good.push(q);alternative=true;break search}
  }
 }
 if(bad.length&&remove.size){bad.push(...good);good.length=0;remove.clear()}
 let i=grid.base
 for(const q of good){
  while(c.cells[i]&&!remove.has(i))i++
  if(i>=grid.base+extraLots)return {error:'No room here',bad:good,good:[],remove,path}
  lots[i]=flatten(q)
  const cell=patch[i++]={id,h:1}
  if(isolated)cell.detached=true
  if(t.profile)cell.profile=t.profile
  if(t.finish)cell.finish=t.finish
  if(id==='fortress')cell.parts=[t.fortPart??0]
  if(wall)cell.spans=[[{...mix(q[0],q[3]),fortified:t.fortified,d:0,end:true},{...mix(q[1],q[2]),d:distance(q[0],q[1]),end:true}]]
  if(id==='pedestrian'&&Math.abs(sample(q[0].x,q[0].z)-sample(q[1].x,q[1].z))>.16)cell.profile=3
 }
 const count=road||wall?Math.ceil(good.reduce((s,q)=>s+distance(mix(q[0],q[3]),mix(q[1],q[2])),0)-.001):good.length
 const plan={patch,count:Math.max(0,count-Math.floor([...remove].reduce((n,i)=>n+distance(...grid.lots[i].corners),0)+.001))}
 const quote=quoteLine(game,c,id,plan)
 const projectPlan=zone&&{id,kind:t.kind,lots:Object.keys(lots).map(Number),width:area.width,depth:area.depth,days:Math.min(100,4+count),cost:quote.cost,done:0}
 // Projects are paid in daily instalments, not on reservation.
 const error=!good.length||zone&&bad.length?reason||'Too narrow':zone&&quote.error.startsWith('Il manque')?'':quote.error
 return {free:true,good,bad,remove,patch,lots,quote,error,projectPlan,reason,path,snap,alternative}
}

export function commitFree(c,d){
 if(d.error)return false
 const free=c.free??={v:1,lots:{}}
 for(const i of d.remove){delete c.cells[i];delete free.lots[i]}
 Object.assign(free.lots,d.lots)
 if(!d.projectPlan){
  Object.assign(c.cells,d.patch)
  d.quote.cost.forEach((v,i)=>c.stock[i]-=v)
 }
 return true
}
