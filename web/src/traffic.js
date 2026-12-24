import {trafficIslands,circulate} from './roundabouts.js'
import {secluded,shift,foodShops,lunch,detour,nightLife,eveningWeight} from './routines.js'
import {trafficSpace,clearWheels,doorClearance} from './rightOfWay.js'
import {manors,units} from './households.js'
import {guards} from './defence.js'
import {urbanPlan,attendance} from './urban.js'
import TinyQueue from 'tinyqueue'
import {pastures,pastureYield} from './pastures.js'
import {portionsPerLot,kitchenDemand} from './provisions.js'
import {groundRoute,smooth,footPace} from './footpaths.js'
import {jobTable as jobs} from './society.js'
import {portOf,approach} from './ports.js'
import {shops,isResidence,usableFloors} from './commerce.js'
import {benchAt} from './squares.js'
import {network,inJunction} from './junctions.js'
import {terrace} from './roadside.js'
import {bikeRoad,isStreet,streetDoor} from './streets.js'
import {S} from './land.js'
import {planEdge,appendEdge,hasEdge} from './lines.js'
import {instalment} from './zones.js'

// Carry the road beyond the property line for the local view. Those
// outer lots are scenery only and never enter a save or the economy.
export function approaches(c,grid,visit){
 if(!Object.keys(c.gates??{}).length)return c.cells
 const display={...c.cells}
 for(const gate of Object.values(c.gates)){
  const e=grid.lots[gate.i]?.edges.find(f=>f.a===gate.i&&f.b===gate.j)
  if(!e||!hasEdge(c.cells,e,'boulevard'))continue
  const dist=v=>(v.x-gate.x)**2+(v.z-gate.z)**2
  let p=dist(e.p)<dist(e.q)?e.p:e.q
  const q=p===e.p?e.q:e.p,u=p.col-q.col,v=p.row-q.row
  for(let j=0;j<16;j++){
   const edge=p.edges.find(f=>[f.p,f.q].some(t=>t.col===p.col+u&&t.row===p.row+v))
   if(!edge||edge.b<0)break
   const {a,b,s,t}=edge
   if([a,b].some(i=>c.cells[i]||c.field.water[grid.lots[i].r]))break
   if(grid.lots[a].open&&grid.lots[b].open)break
   visit?.(gate,a,b)
   appendEdge(display,{lots:[[a,s],[b,t]]},'boulevard')
   p=edge.p===p?edge.q:edge.p
  }
 }
 return display
}

// The route is stored in travel order on the globe. Project the correct
// endpoint into each camp, then find a free double row facing inward.
export function gatesFor(game,c,grid){
 const a=game.camps.indexOf(c),gates=[]
 for(const r of game.roads){
  if(a!==r.a&&a!==r.b)continue
  const b=a===r.a?r.b:r.a,other=game.camps[b]
  const [lon,lat]=a===r.a?r.path[0]:r.path.at(-1)
  const x=((lon-c.center[0]+540)%360-180)*111319.49*Math.cos(c.center[1]*Math.PI/180)/S
  const z=(c.center[1]-lat)*111319.49/S
  c.gates??={}
  if(!c.gates[b]){
   const hub=grid.lots[grid.hubs[0]]
   const dx=hub.x-x,dz=hub.z-z,length=Math.hypot(dx,dz)||1
   const candidates=[]
   for(const e of grid.edges){
    if(e.b<0||!grid.lots[e.a].open||!grid.lots[e.b].open)continue
    const distance=Math.hypot((e.p.x+e.q.x)/2-x,(e.p.z+e.q.z)/2-z)
    if(distance>12)continue
    const vx=e.q.x-e.p.x,vz=e.q.z-e.p.z
    const dot=(dx*vx+dz*vz)/length/Math.hypot(vx,vz)
    candidates.push({edge:e,sign:dot>0?1:-1,cost:distance+2*(1-Math.abs(dot))})
   }
   let best
   for(const {edge,sign,cost} of candidates.sort((a,b)=>a.cost-b.cost)){
    if(best&&cost>best.score)break
    const start=sign>0?edge.p:edge.q,end=sign>0?edge.q:edge.p
    const u=end.col-start.col,v=end.row-start.row
    const edges=[]
    let p=start
    for(let n=0;n<5;n++){
     const next=p.edges.find(e=>[e.p,e.q].some(q=>q.col===p.col+u&&q.row===p.row+v))
     if(!next||!hasEdge(c.cells,next,'boulevard')&&planEdge(grid,c.cells,next,'boulevard').error)break
     edges.push(next)
     p=next.p===p?next.q:next.p
    }
    const score=cost+(5-edges.length)*1.5
    if(edges.length&&(!best||score<best.score))best={edges,start,score}
   }
   if(best){
    // Extend the outer end to the last buildable edge. Route endpoints
    // returned by the survey can be several parcels inside the boundary.
    const inner=best.edges[0].p===best.start?best.edges[0].q:best.edges[0].p
    const u=best.start.col-inner.col,v=best.start.row-inner.row
    // Follow the lattice until the boundary even on long diagonals.
    // Each step advances exactly one row or column.
    for(;;){
     const p=best.start
     const next=p.edges.find(e=>[e.p,e.q].some(q=>q.col===p.col+u&&q.row===p.row+v))
     if(!next||!hasEdge(c.cells,next,'boulevard')&&planEdge(grid,c.cells,next,'boulevard').error)break
     best.edges.unshift(next)
     best.start=next.p===p?next.q:next.p
    }
    for(const e of best.edges)if(!hasEdge(c.cells,e,'boulevard')){
     appendEdge(c.cells,planEdge(grid,c.cells,e,'boulevard'),'boulevard')
    }
    const {start,edges:[e]}=best
    const q=e.p===start?e.q:e.p
    c.gates[b]={x:start.x,z:start.z,i:e.a,j:e.b,dx:start.x-q.x,dz:start.z-q.z}
   }else{
    // A fully occupied approach must never displace a resident.
    const i=grid.nearest(x,z,l=>isStreet(c.cells[l.i]?.id))
    const lot=grid.lots[i<0?grid.nearest(x,z,l=>l.open):i]
    c.gates[b]={x:lot.x,z:lot.z,i:lot.i}
   }
  }
  const gate=c.gates[b]
  const edge=grid.lots[gate.i]?.edges.find(e=>e.b===gate.j&&e.a===gate.i)
  if(edge){
   const {p,q}=edge
   const dir=(p.x-q.x)*gate.dx+(p.z-q.z)*gate.dz>0?1:-1
   const tip=dir>0?p:q
   Object.assign(gate,{x:tip.x,z:tip.z,dx:dir*(p.x-q.x),dz:dir*(p.z-q.z)})
  }
  gates.push({...gate,name:other.name,b})
 }
 // A natural way enters wherever the camp's edge faces the other camp.
 for(const r of game.trails??[]){
  if(a!==r.a&&a!==r.b)continue
  const b=a===r.a?r.b:r.a
  if(gates.some(g=>g.b===b)||!r.path?.length)continue
  const path=a===r.a?r.path:r.path.slice().reverse()
  const local=([lon,lat])=>({x:((lon-c.center[0]+540)%360-180)*111319.49*Math.cos(c.center[1]*Math.PI/180)/S,z:(c.center[1]-lat)*111319.49/S})
  const out=path.map(local).find(p=>Math.hypot(p.x,p.z)>90)??local(path.at(-1))
  const i=grid.nearest(out.x,out.z,l=>l.open&&!c.cells[l.i])
  if(i<0)continue
  const l=grid.lots[i],len=Math.hypot(out.x-l.x,out.z-l.z)||1
  gates.push({i,x:l.x,z:l.z,dx:(out.x-l.x)/len,dz:(out.z-l.z)/len,ground:true,b,name:game.camps[b].name})
 }
 const destinations=new Set(),port=portOf(c)
 for(const r of [...(game.shipping??[]),...(game.transit??[]),...(game.mail??[])]){
  if(!r.sea||r.due<game.day)continue
  if(a!==r.a&&a!==r.b)continue
  const b=a===r.a?r.b:r.a,i=port
  if(i==null||destinations.has(b))continue
  destinations.add(b)
  const {x,z}=grid.lots[i],water=approach(c,i)
  gates.push({i,x,z,dx:water[0].x-x,dz:water[0].z-z,water,b,name:game.camps[b].name})
 }
 if((c.balance?.river||c.balance?.arrival)&&port!=null&&c.cells[port].channel!=null){
  const {x,z}=grid.lots[port],water=approach(c,port)
  gates.push({i:port,x,z,dx:water[0].x-x,dz:water[0].z-z,water,b:-1,name:'Hors territoire'})
 }
 return gates
}

const hash=n=>Math.abs(Math.sin(31.857*n+1)*5134.76)%1
export const cycle=180
export const clockHour=t=>6+16*(t%cycle)/cycle
export const atHour=h=>(h-6)*cycle/16

// Build the network only when the plan changes. A route is shared by
// everyone making the same journey. Never interpolate across a gap.
export function streetGraph(grid,cells){
 const roads=new Set(Object.keys(cells).map(Number).filter(i=>isStreet(cells[i].id)||cells[i].porch!=null))
 const links=new Map(),component=new Map()
 const openSide=(i,side)=>cells[i].porch==null||cells[i].porch===side%2
 for(const i of roads)links.set(i,grid.lots[i].neighbors.filter((j,side)=>
  roads.has(j)&&openSide(i,side)&&openSide(j,grid.lots[j].neighbors.indexOf(i))))
 // Quays and oblique bridges can cross a corner without a shared side.
 for(const i of roads)for(const j of [...grid.lots[i].links??[],...grid.lots[i].paving?.map(p=>p.i)??[],cells[i].over?.b,cells[i].next,cells[i].join,...(cells[i].oblique??[]).filter(j=>cells[j]?.oblique?.includes(i))]){
  if(!roads.has(j)||links.get(i).includes(j))continue
  links.get(i).push(j);links.get(j).push(i)
 }
 for(const i of roads)if(!component.has(i)){
  const queue=[i];component.set(i,i)
  for(const v of queue)for(const j of links.get(v))if(!component.has(j)){
   queue.push(j);component.set(j,i)
  }
 }
 // Share one tree per origin. Keep BFS for towns with uniform streets.
 const paths=new Map(),trees=new Map(),dense=new Map(),lots=[...roads]
 lots.forEach((i,k)=>dense.set(i,k))
 const near=lots.map(i=>links.get(i).map(j=>dense.get(j)))
 const weighted=lots.some(i=>cells[i].over||bikeRoad(cells[i])||cells[i].oblique?.length)
 const weights=weighted&&lots.map((a,k)=>near[k].map(n=>{
  const b=lots[n],p=grid.lots[a],q=grid.lots[b]
  const cost=i=>bikeRoad(cells[i])?1/2.35:1
  return Math.hypot(p.x-q.x,p.z-q.z)*(cost(a)+cost(b))/2
 }))
 function tree(a){
  let prev=trees.get(a)
  if(prev)return prev
  prev=new Int32Array(lots.length).fill(-2)
  const start=dense.get(a),queue=new Int32Array(lots.length)
  prev[start]=-1;queue[0]=start
  if(weighted){
   const dist=new Float64Array(lots.length).fill(Infinity)
   dist[start]=0
   const heap=new TinyQueue([[start,0]],(a,b)=>a[1]-b[1])
   while(heap.length){
    const [i,d]=heap.pop()
    if(d>dist[i])continue
    near[i].forEach((j,k)=>{
     const next=d+weights[i][k]
     if(next>=dist[j])return
     dist[j]=next;prev[j]=i;heap.push([j,next])
    })
   }
  }else for(let head=0,tail=1;head<tail;head++){
   const i=queue[head]
   for(const j of near[i])if(prev[j]===-2){prev[j]=i;queue[tail++]=j}
  }
  trees.set(a,prev)
  return prev
 }
 function route(a,b){
  if(!roads.has(a)||component.get(a)!==component.get(b))return []
  const key=a+':'+b
  if(paths.has(key))return paths.get(key)
  const prev=tree(a),path=[]
  for(let k=dense.get(b);k!==-1;k=prev[k])path.push(lots[k])
  paths.set(key,path.reverse())
  return path
 }
 function entrances(lots){
  const result=new Map()
  for(const i of lots){
   const j=streetDoor(grid,cells,i)
   if(j!=null&&!result.has(component.get(j)))result.set(component.get(j),{i,j})
  }
  return result
 }
 return {roads,component,links,route,entrances}
}

// Offset a pedestrian's route before interpolation, keeping the same side
// through bends instead of cutting diagonally across the bicycle lane.
function sidewalkPoints(points,track){
 const unit=(a,b)=>{
  const dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz)||1
  return [dz/n,-dx/n]
 }
 return points.map((p,k)=>{
  if(!track(k))return p
  const a=points[k-1],b=points[k+1]
  if(!a&&!b)return p
  const u=a&&track(k-1)?unit(a,p):b?unit(p,b):unit(a,p)
  const v=b&&track(k+1)?unit(p,b):u
  const scale=.36/Math.max(1,1+u[0]*v[0]+u[1]*v[1])
  return {...p,x:p.x+(u[0]+v[0])*scale,z:p.z+(u[1]+v[1])*scale}
 })
}
export function trafficPlan(c,grid,game,gates=[],urban=urbanPlan(c,grid,game.day)){
 const graph=streetGraph(grid,c.cells),{roads,links,component,entrances,route}=graph
 const islands=trafficIslands(grid,c.cells,c.squares)
 const homes=[],workplaces=[],visits=[],suppliers=[],sites=[],markets=[],people=[],trips=[],flow=new Map()
 const hub=grid.lots[grid.hubs[0]],distance=i=>(grid.lots[i].x-hub.x)**2+(grid.lots[i].z-hub.z)**2
 const depots=new Map()
 for(const i of roads){
  const id=component.get(i),old=depots.get(id)
  if(old==null||distance(i)<distance(old))depots.set(id,i)
 }
 const posts=new Map(),privateVenues=[],evening=[]
 const groups=manors(c,grid)
 const depot=[...depots.values()].sort((a,b)=>distance(a)-distance(b))[0]
 for(const [key,cell] of Object.entries(c.cells)){
  const i=+key,{id,h,zone}=cell
  if(id==='pasture'||id==='span'||isStreet(id)||id==='wall'||zone!=null&&zone!==i)continue
  const z=c.zones?.[zone],doors=entrances(groups.get(i)??z?.lots??[i])
  const p={i,id,doors,slots:0}
  if(units(cell,i,groups))homes.push({...p,slots:game.rules.housing*units(cell,i,groups)})
  if(terrace(id)){visits.push(p);continue}
  if(isResidence(id)||!usableFloors(cell))continue
  if(!game.catalog[id]?.enabled)continue
  if(eveningWeight[id])evening.push(p)
  if(shops[id]?.discreet){
   p.exposed=!secluded(grid,c.cells,i,links)
   privateVenues.push(p)
   if(p.exposed){
    for(const {j} of doors.values())posts.set(j,i)
    continue
   }
  }
  const building=z&&z.done<z.days
  p.slots=id==='fortress'?guards(cell):z?Math.min(16,Math.ceil(Math.sqrt(z.lots.length))*(building?2:1)):(shops[id]?.jobs??jobs[id]??1)*usableFloors(cell)
  if(building){p.due=instalment(z);sites.push(p)}
  else if(shops[id]||['school','library','college','garden','monument','marina'].includes(id))visits.push(p)
  if(id==='market'||id==='grocer')markets.push(p)
  const output=game.catalog[id]?.yielding
  if(output&&output[1])suppliers.push({...p,good:output[0],qty:Math.round(output[1]*usableFloors(cell)*game.rates[c.site.region][output[0]])})
  workplaces.push(p)
 }
 const appeal=i=>{
  const p=urban.areas.get(i)
  return p?Math.round((p.visit+p.shop)/2)+(p.event?18:0):0
 }
 visits.sort((a,b)=>appeal(b.i)-appeal(a.i))
 const farms=[]
 let area=0
 if(game.catalog.pasture?.enabled)for(const {gate,lots} of pastures(grid,c.cells)){
  const slots=Math.ceil((area+lots.length)/6)-Math.ceil(area/6)
  area+=lots.length
  const p={i:gate,id:'pasture',doors:entrances([gate]),slots,qty:lots.length*pastureYield}
  farms.push(p)
  if(slots)workplaces.push(p)
 }
 // The initial settlers live at the camp centre until houses are available.
 homes.sort((a,b)=>(urban.areas.get(b.i)?.home??0)-(urban.areas.get(a.i)?.home??0)||distance(a.i)-distance(b.i))
 homes.push({i:grid.hubs[0],slots:game.rules.settlers,doors:depot!=null?new Map([[component.get(depot),{i:depot,j:depot}]]):new Map()})
 const byComponent=new Map()
 for(const w of workplaces)for(const id of w.doors.keys()){
  if(!byComponent.has(id))byComponent.set(id,[])
  byComponent.get(id).push(w)
 }
 function add(from,to,hour,person,cargo=null,list=trips){
  const path=route(from.j,to.j)
  if(!path.length)return
  let points=[]
  for(const [k,i] of path.entries()){
   const j=path[k-1],a=c.cells[j]?.over,b=c.cells[i]?.over
   const crossing=a?.b===i?a:b&&b.b===j?b:null
   if(!crossing){points.push(c.cells[i]?.point??grid.lots[i]);continue}
   points.pop()
   const line=crossing.a===j?crossing.points:[...crossing.points].reverse()
   for(const p of line)points.push({...p,upper:crossing.id})
  }
  function threshold({i,j}){
   const a=grid.lots[i],b=grid.lots[j]
   const side=a.neighbors.indexOf(j)
   if(grid.at&&side>=0){
    const u=[.52,0,-.52,0][side],v=[0,.52,0,-.52][side]
    const [x,z]=grid.at(i,u,v)
    return {x,z}
   }
   return {x:a.x*.48+b.x*.52,z:a.z*.48+b.z*.52}
  }
  if(from.gate)points.unshift(...from.outside.slice().reverse())
  else if(from.i!==from.j)points.unshift(threshold(from))
  if(to.gate)points.push(...to.outside)
  else if(to.i!==to.j)points.push(threshold(to))
  if(points.length<2)return
  // A rebuffed caller turns on the pavement before the guard. The
  // matching return leg starts at the very same point, facing away.
  if(from.rebuff||to.rebuff){
   const k=from.rebuff?0:points.length-1
   const a=points[k],b=points[from.rebuff?1:k-1]
   const f=Math.min(.68,.29/Math.max(.001,Math.hypot(b.x-a.x,b.z-a.z)))
   points[k]={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f}
  }
  const elevated=points.some(p=>p.upper)
  const hasTrack=points.some(p=>p.upper==='cycleway'||bikeRoad(c.cells[p.i]))
  const walking=hasTrack&&!cargo&&person<500000&&person%4>=2
  const bike=hasTrack&&!walking&&!from.rebuff&&!to.rebuff
  const offset=from.gate?from.outside.length:Number(from.i!==from.j)
  let diverted=false
  const track=k=>Number(elevated||diverted?points[k]?.upper==='cycleway'||bikeRoad(c.cells[points[k]?.i]):bikeRoad(c.cells[path[k-offset]]))
  const sidewalk=walking
  const bypass=!cargo&&!hasTrack&&!elevated&&posts.size>0&&path.some(i=>posts.has(i))
  if(bypass)points=detour(points,posts,person)
  if(walking)points=sidewalkPoints(points,track)
  if(islands&&!elevated){
   const next=circulate(points,path,islands,person)
   diverted=next!==points;points=next
  }
  const lengths=[0]
  for(let k=1;k<points.length;k++)lengths.push(lengths[k-1]+Math.hypot(points[k].x-points[k-1].x,points[k].z-points[k-1].z))
  const length=lengths.at(-1)
  if(length<.1)return
  const pace=cargo?.312+hash(person)*.06:.166+hash(person)*.094
  const vehicle=from.rebuff||to.rebuff||walking?null:bike?(cargo?'trailer':person%4?'bike':'trike'):cargo?(cargo.qty<=2?'barrow':'cart'):person<300000&&person%7===3&&length>3?'bike':null
  // Integrate travel time per segment, retaining physical distances for steering.
  const times=bike?[0]:lengths
  if(bike){
   for(let k=1;k<points.length;k++){
    const fraction=(track(k-1)+track(k))*.5
    times.push(times[k-1]+(lengths[k]-lengths[k-1])*((1-fraction)/1.55+fraction/2.35))
   }
  }
  const speed=bike?length/times.at(-1):vehicle==='bike'?1.55:vehicle==='barrow'?.78:1
  const duration=Math.min(cargo?60:70,length/pace)/speed
  const gate=from.gate||to.gate
  const crossing=gate?times[from.gate?from.outside.length:points.length-to.outside.length-1]/times.at(-1)*duration:0
  const start=Math.max(0,Math.min(cycle-duration,atHour(hour)-crossing))
  const trip={path,points,lengths,elevated,sidewalk,bypass:bypass||diverted,times:bike?times:null,length,start,duration,person,cargo,vehicle,door:to,origin:from.i,...(gate?{gate:gate.b,sea:!!gate.water,inbound:!!from.gate,crossing}:null)}
  if(vehicle)trip.clearance=doorClearance(trip,from,to)
  list.push(trip)
  return trip
 }
 const night=nightLife(homes,evening,add,cycle,hash,c.pop)
 const errands=visits.filter(v=>foodShops.has(v.id))
 const meals=visits.filter(v=>lunch.has(v.id))
 function nearby(pool,net,door,seed){
  let choice,dist=Infinity
  const a=grid.lots[door.j]
  for(let k=0;k<Math.min(6,pool.length);k++){
   const target=pool[(Math.floor(hash(seed)*pool.length)+k)%pool.length].doors.get(net)
   if(!target||target.i===door.i)continue
   const b=grid.lots[target.j],d=(a.x-b.x)**2+(a.z-b.z)**2
   if(d<dist){choice=target;dist=d}
  }
  return choice
 }
 // Off-road journeys over open ground, at a slower pace. Each route is
 // kept so the day's walking wears a visible trail into the ground.
 const trails=new Map(),trodden=new Set()
 for(const [a,b,x,y,last] of c.footprints??[])if(x+y-(game.day-last)>2){trodden.add(a);trodden.add(b)}
 function walkTo(from,to,hour,person,reach=60){
  const key=from+':'+to
  let path=trails.get(key)?.path
  if(path===undefined){
   path=groundRoute(c,grid,from,to,reach,trodden)
   for(const i of path??[])trodden.add(i)
   trails.set(key,{path,count:0})
  }
  if(!path||path.length<2)return false
  trails.get(key).count++
  const sidewalk=path.some(i=>bikeRoad(c.cells[i]))
  const raw=path.map(i=>grid.lots[i]).map(l=>({x:l.x,z:l.z}))
  const points=sidewalk?sidewalkPoints(raw,k=>bikeRoad(c.cells[path[k]])):smooth(raw)
  const lengths=[0]
  for(let k=1;k<points.length;k++)lengths.push(lengths[k-1]+Math.hypot(points[k].x-points[k-1].x,points[k].z-points[k-1].z))
  const length=lengths.at(-1)
  if(length<.1)return false
  const duration=Math.min(90,length/((.166+hash(person)*.094)*footPace))
  const start=Math.max(0,Math.min(cycle-duration,atHour(hour)))
  trips.push({path,points,lengths,length,start,duration,person,sidewalk,ground:true})
  return true
 }
 // Fit the actual walk into the day before adding optional stops.
 // Long return walks can require leaving home earlier than planned.
 function fitPair(out,back,stay){
  if(!out||!back)return
  const latest=cycle-back.duration
  back.start=Math.min(latest,Math.max(back.start,out.start+out.duration+stay))
  out.start=Math.max(0,Math.min(out.start,back.start-out.duration-stay))
 }
 const queues=new Map()
 for(const home of homes){
  if(people.length>=c.pop)break
  for(let n=0;n<home.slots&&people.length<c.pop;n++){
   const id=people.length,p={id,home:home.i,work:null}
   people.push(p)
   for(const [net,from] of home.doors){
    const choices=byComponent.get(net)??[]
    let k=queues.get(net)??0
    while(k<choices.length&&!choices[k].slots)k++
    queues.set(net,k)
    if(!choices[k])continue
    // Bound the search even when the whole town shares one network.
    // Prefer nearby openings, rotating the remaining offers as before.
    let best=k,score=Infinity
    const a=grid.lots[from.j]
    for(let j=k;j<Math.min(k+8,choices.length);j++){
     if(!choices[j].slots)continue
     const b=grid.lots[choices[j].doors.get(net).j]
     const d=(a.x-b.x)**2+(a.z-b.z)**2+2*(j-k)
     if(d<score){score=d;best=j}
    }
    const w=choices[best]
    choices[best]=choices[k]
    // Fill one post at a time at each workplace on this network.
    if(w.slots>1)choices.push(w)
    queues.set(net,k+1)
    const to=w.doors.get(net)
    p.work=w.i;w.slots--
    Object.assign(p,shift(w.id,id,game.day,hash))
    const commute=add(from,to,p.start,id)
    const seed=id*73+game.day
    const stop=nearby(p.end<18?errands:meals,net,to,seed)
    const before=trips.length
    if(stop&&hash(seed+24)<.48&&stop.i!==from.i&&p.end<19.5){
     const shop=add(to,stop,p.end,id),back=add(stop,from,p.end,id)
     if(shop&&back&&shop.start+shop.duration+7+back.duration<=cycle){
      back.start=shop.start+shop.duration+7
     }else trips.length=before
    }
    if(before===trips.length)fitPair(commute,add(to,from,p.end,id),14)
    if(commute&&trips[before]){
     p.start=clockHour(commute.start)
     p.end=clockHour(trips[before].start)
    }
    const noon=11.15+hash(seed+16)*2.18
    if(commute&&commute.start+commute.duration+5<atHour(noon)&&noon+1.4<p.end&&hash(seed)<.55){
     const target=nearby(meals.length?meals:visits,net,to,seed+32)
     if(target){
      const a=trips.length
      const out=add(to,target,noon,id),back=add(target,to,noon,id)
      if(out&&back&&out.start+out.duration+6+back.duration<atHour(p.end)-3)back.start=out.start+out.duration+6
      else trips.length=a
     }
    }
    break
   }
   if(p.work==null){
    // No street to a job: walk across the fields to the nearest free post.
    const h=grid.lots[home.i]
    let best=null,far=Infinity
    for(const w of workplaces){
     if(!w.slots)continue
     const l=grid.lots[w.i],d=Math.hypot(l.x-h.x,l.z-h.z)
     if(d<far&&d<45){far=d;best=w}
    }
    if(best){
     Object.assign(p,shift(best.id,id,game.day,hash))
     if(walkTo(home.i,best.i,p.start,id)){
      if(walkTo(best.i,home.i,p.end,id)){
       fitPair(trips.at(-2),trips.at(-1),8)
       p.start=clockHour(trips.at(-2).start);p.end=clockHour(trips.at(-1).start)
      }
      p.work=best.i;best.slots--
     }
    }
   }
   if(p.work==null)for(const [net,from] of home.doors){
    const choice=visits[Math.floor(hash(id+91)**2*visits.length)]
    const visit=choice?.doors.has(net)?choice:visits.find(v=>v.doors.has(net))
    const target=visit?.doors.get(net)??{i:depots.get(net),j:depots.get(net)}
    const hour=7+hash(id+91)*6
    fitPair(add(from,target,hour,id),add(target,from,hour+1+hash(id+73)*2,id),7)
    break
   }
  }
 }
 while(people.length<c.pop)people.push({id:people.length,home:grid.hubs[0],work:null})
 // Notable families live in manors and castles. They do not commute: they
 // stroll to prestige houses, cafés, gardens and the university, which
 // fills the richer streets through the day. More when their demand is met.
 const fine=visits.filter(v=>shops[v.id]?.prestige||['college','garden','monument','cafe','restaurant','marina','playhouse'].includes(v.id)).concat(privateVenues.filter(v=>v.exposed))
 for(const home of homes){
  const seat=({manor:1,castle:2})[c.cells[home.i]?.id]
  if(!seat||!fine.length)continue
  const families=seat*units(c.cells[home.i],home.i,groups)*2
  for(let f=0;f<families;f++){
   const id=300000+home.i*16+f
   for(const [net,from] of home.doors){
    const near=fine.filter(v=>v.doors.has(net))
    const privateStops=privateVenues.filter(v=>v.doors.has(net))
    if(!near.length&&!privateStops.length)continue
    let ready=atHour(7.5+hash(id)*2.7)
    for(let k=0;k<(f%2?2:3);k++){
     const pool=!k&&privateStops.length?privateStops:near
     if(!pool.length||ready>=cycle)break
     const index=pool===privateStops?(f+game.day+home.i)%pool.length:Math.floor(hash(id*3+k+game.day)*pool.length)
     const to=pool[index].doors.get(net)
     const start=trips.length
     const out=add(from,to,6,id),back=add(to,from,6,id)
     if(!out||!back){trips.length=start;continue}
     const stay=8+hash(id+k+7)*13
     const last=cycle-out.duration-back.duration-stay
     if(k&&last<ready){trips.length=start;break}
     out.start=Math.min(last,ready)
     back.start=out.start+out.duration+stay
     ready=back.start+back.duration+9+hash(id+k+83)*26
    }
    break
   }
  }
 }
 function storage(net){
  return markets.find(m=>m.doors.has(net))?.doors.get(net)??{i:depots.get(net),j:depots.get(net)}
 }
 // Allocate each load once. A worksite only receives its next
 // instalment. Excess goes to a market or the district store.
 for(const s of suppliers)for(const [net,from] of s.doors){
  let left=s.qty,dispatch=7.1+hash(s.i)*.8
  function ship(to,qty){
   const count=Math.min(5,Math.ceil(qty/4))
   for(let n=0;n<count;n++){
    const load=Math.ceil(qty/(count-n))
    add(from,to,dispatch,s.i,{good:s.good,qty:load})
    qty-=load;left-=load;dispatch+=2.5
    if(dispatch>19)dispatch-=11
   }
  }
  for(const site of sites){
   if(!left)break
   if(!site.doors.has(net))continue
   const qty=Math.min(left,site.due[s.good])
   if(!qty)continue
   ship(site.doors.get(net),qty);site.due[s.good]-=qty
  }
  if(left)ship(storage(net),left)
  break
 }
 // One consolidated collection per kitchen garden and a bounded set of
 // local delivery rounds. Quantities come from the last settled day.
 const attractions=new Map(visits.map(p=>[p.i,p]))
 const store=markets[0]?.i??grid.hubs[0]
 function localLoad(place,qty,collect,k){
  if(!qty)return
  const cargo={good:5,qty,food:qty,local:true},hour=collect?6.2+k*.61+hash(place.i)*.32:10.4+k*.38
  for(const [net,door] of place.doors){
   const depot=storage(net)
   add(collect?door:depot,collect?depot:door,hour,place.i,cargo)
   return
  }
  if(k<6&&walkTo(collect?place.i:store,collect?store:place.i,hour,place.i))trips.at(-1).cargo=cargo
 }
 if(c.balance){
  const farm=farms.concat(visits.filter(p=>{
   if(p.id!=='garden')return false
   const z=c.zones?.[c.cells[p.i].zone]
   return !z||['crops','vineyard','vegetable'].includes(z.kind)&&z.done>=z.days
  }))
  let left=c.balance.harvest
  for(let k=0;k<Math.min(16,farm.length);k++){
   const p=farm[(k+(farm.length>16?game.day*16:0))%farm.length]
   const qty=Math.min(left,p.qty??portionsPerLot*(c.zones?.[c.cells[p.i].zone]?.lots.length??1))
   localLoad(p,qty,true,k);left-=qty
  }
  left=c.balance.consumed
  let stop=0
  for(const p of visits){
   if(!left||stop>=12)break
   const qty=Math.min(left,kitchenDemand(c.cells[p.i]))
   if(qty){localLoad(p,qty,false,stop++);left-=qty}
  }
  for(const p of homes){
   if(!left||stop>=20)break
   if(p.i===grid.hubs[0])continue
   const qty=Math.min(left,p.slots)
   localLoad(p,qty,false,stop++);left-=qty
  }
 }
 const index=game.camps.indexOf(c)
 const lanes=new Map()
 if(gates.length)approaches(c,grid,(gate,a,b)=>{
  // Match each continuation to the same side even when edge orientation flips.
  const out=lanes.get(gate.i)??[[],[]]
  const last=out[0].at(-1)??grid.lots[gate.i]
  if(!last.neighbors.includes(a))[a,b]=[b,a]
  out[0].push(grid.lots[a]);out[1].push(grid.lots[b]);lanes.set(gate.i,out)
 })
 const shipments=[...game.mail,...(game.transit??[])]
 const arrival=c.balance?.arrival
 if(arrival&&gates.some(g=>g.b===-1)){
  if(arrival.tourists)shipments.push({...arrival,a:index,b:-1,sea:true,returning:true,visitors:arrival.tourists,external:true,goods:[],food:0})
  shipments.push({...arrival,a:-1,b:index,due:game.day,sea:true,visitors:arrival.tourists,external:true})
 }
 let arrivals=0,departures=0,dispatch=0
 const portDoors=gates.some(g=>g.water)?entrances(Object.keys(c.cells).map(Number).filter(i=>c.cells[i].id==='port')):null
 for(const gate of gates){
  for(const m of shipments){
   if(!!m.sea!==!!gate.water||!!m.natural!==!!gate.ground)continue
   const out=m.a===index&&m.b===gate.b,incoming=m.b===index&&m.a===gate.b
   if(!out&&!incoming)continue
   if(out&&(m.received||m.sent!=null&&m.sent!==game.day))continue
   if(incoming&&m.due!==game.day)continue
   const atDestination=incoming!==!!m.returning
   const passenger=n=>atDestination?attractions.get(m.targets?.[n]):null
   const role=n=>n<m.students?'student':m.tourists?'tourist':'visitor'
   const loads=[]
   if(m.goods.some(Boolean)||m.books||m.letter)loads.push({good:m.goods.findIndex(Boolean),qty:m.goods.reduce((n,t)=>n+t,0)+(m.books||0),...(m.visitors==null?{post:gate.name}:{trade:gate.name})})
   if(m.food)loads.push({good:5,food:m.food,qty:m.food,trade:gate.name})
   function tag(before,n){
    if(trips.length===before)return
    const trip=trips.at(-1)
    trip.purpose=role(n)
    trip.destination=passenger(n)?.i
   }
   if(gate.ground){
    const travel=(target,hour,id,cargo)=>{
     if(out?walkTo(target,gate.i,hour,id,110):walkTo(gate.i,target,hour,id,110)){
      Object.assign(trips.at(-1),{gate:gate.b,inbound:incoming,crossing:0,...(cargo?{cargo}:null)})
     }
    }
    for(let n=0;n<m.visitors;n++){
     const before=trips.length
     travel(passenger(n)?.i??store,(m.returning?16:8.2)+n*.35,400000+gate.i*8+n)
     tag(before,n)
    }
    for(const [k,cargo] of loads.entries())travel(store,11+k,gate.i,cargo)
    continue
   }
   if(gate.water){
    // Animate the surveyed approach only. The rest of the trip runs on
    // the calendar. Unload before the first cart or passenger leaves.
    const points=gate.water.slice()
    if(incoming)points.reverse()
    const lengths=[0]
    for(let k=1;k<points.length;k++)lengths.push(lengths[k-1]+1)
    const length=lengths.at(-1),duration=length/.55
    const berthTime=out?(m.external?Math.min(154,cycle-duration-1):110+(departures++%6)*7):Math.max(duration+1,29)+(arrivals++%6)*7
    const good=m.food?5:m.goods.findIndex(Boolean),moored=3.5
    trips.push({boat:true,sea:true,gate:gate.b,inbound:incoming,person:gate.i,good,visitors:m.visitors||0,
     path:[],points,lengths,length,moored,duration:duration+moored,start:berthTime-(out?moored:duration),crossing:out?moored:duration})
    const doors=portDoors
    const net=[...doors.keys()].sort((a,b)=>distance(depots.get(a))-distance(depots.get(b)))[0]
    const end=net==null?null:{...doors.get(net),gate,outside:[grid.lots[doors.get(net).i]]}
    function transfer(dest,n,cargo,place){
     const moment=berthTime+(out?-1:1)*(1.5+n*Math.min(1.2,26/Math.max(1,m.visitors||0)))
     const before=trips.length
     const hour=6+moment*16/cycle,id=(m.external?250000:200000)+gate.i+n
     if(!end||place&&!place.doors.has(net)){
      const i=place?.i??store
      if(out?walkTo(i,gate.i,hour,id,110):walkTo(gate.i,i,hour,id,110))
       Object.assign(trips.at(-1),{sea:true,gate:gate.b,inbound:incoming,cargo})
     }else add(out?dest:end,out?end:dest,hour,id,cargo)
     if(trips.length>before){
      const t=trips.at(-1)
      t.crossing=out?t.duration:0
      t.start=Math.max(0,Math.min(cycle-t.duration,moment-t.crossing))
     }
    }
    for(const [k,cargo] of loads.entries()){
     const target=(out?suppliers:sites).find(p=>p.doors.has(net)&&(out?p.good===cargo.good:p.due[cargo.good]))?.doors.get(net)
     transfer(target??storage(net),k,cargo)
    }
    const stops=[...visits,...homes].filter(p=>p.doors.has(net))
    for(let n=0;n<m.visitors;n++){
     const before=trips.length
     transfer(passenger(n)?.doors.get(net)??stops[n%stops.length]?.doors.get(net)??storage(net),n+loads.length,null,passenger(n))
     tag(before,n)
    }
    continue
   }
   const side=Number(incoming&&roads.has(gate.j))
   const i=side?gate.j:gate.i
   if(!roads.has(i))continue
   const net=component.get(i),post=storage(net)
   const outside=lanes.get(gate.i)?.[side]??[]
   const end={i,j:i,gate,outside:outside.length?outside:[gate]}
   const go=(dest,hour,id,cargo)=>add(out?dest:end,out?end:dest,hour,id,cargo)
   for(const [k,cargo] of loads.entries())go(post,8+(dispatch++*2.71)%10,i+k,cargo)
   for(let n=0;n<(m.visitors||0);n++){
    const before=trips.length,place=passenger(n)
    const hour=(m.returning?16:role(n)==='student'?8:place?.id==='bar'?13:10.25)+n*.24
    const door=place?.doors.get(net)
    if(place&&!door){
     if(out?walkTo(place.i,i,hour,100000+i+n,110):walkTo(i,place.i,hour,100000+i+n,110))
      Object.assign(trips.at(-1),{gate:gate.b,inbound:incoming,crossing:0})
    }else go(door??post,hour,100000+i+n)
    tag(before,n)
   }
  }
 }
 // Off-map buyers never become real camps. A few consolidated loads
 // represent the ledger, independently of how many parcels produced it.
 if(c.balance?.freight){
  const {river,freight,outside}=c.balance
  const port=portOf(c),water=river&&port!=null&&c.cells[port].channel!=null?approach(c,port):null
  const exit=gates.find(g=>!g.water&&roads.has(g.i))
  const pier=water?[...entrances([port]).values()][0]:null
  let offset=0
  for(const sea of [true,false]){
   const amount=sea?river:freight-river
   if(!amount)continue
   const count=Math.min(sea?2:3,Math.ceil(amount/18))
   for(let k=0;k<count;k++){
    const qty=Math.floor(amount*(k+1)/count)-Math.floor(amount*k/count)
    const food=Math.min(qty,Math.max(0,outside-offset))
    offset+=qty
    const good=food?5:c.balance.externalGoods.findIndex(Boolean)
    const cargo={qty,good,food,trade:'Hors territoire',external:true}
    const person=870000+Number(sea)*10+k
    const hour=sea?9.4+5*k:10.7+3.4*k
    if(sea&&water){
     const before=trips.length
     if(pier)add(storage(component.get(pier.j)),pier,hour,person,cargo)
     else if(walkTo(store,port,hour,person,95))trips.at(-1).cargo=cargo
     // Work backwards from sailing time so long inland transfers still
     // finish before the last ship leaves the scene.
     const loaded=91+49*k
     if(trips.length>before){
      const transfer=trips.at(-1)
      transfer.sea=true
      transfer.start=loaded-transfer.duration
     }
     const lengths=[0]
     for(let n=1;n<water.length;n++)lengths.push(lengths[n-1]+Math.hypot(water[n].x-water[n-1].x,water[n].z-water[n-1].z))
     const length=lengths.at(-1),duration=Math.min(38,3+length/.55)
     if(length&&loaded+duration<cycle)trips.push({boat:true,sea:true,gate:-1,external:true,inbound:false,person,good,visitors:0,
      path:[],points:water,lengths,length,moored:3,duration,start:loaded,crossing:3})
    }else if(!sea&&exit){
     const lane=lanes.get(exit.i)?.[0]
     const end={i:exit.i,j:exit.i,gate:exit,outside:lane?.length?lane:[exit]}
     add(storage(component.get(exit.i)),end,hour,person,cargo)
    }else if(!sea&&depot!=null){
     // An isolated camp shows the domestic leg up to its outermost
     // accessible road. The remaining leg is off the local street map.
     const net=component.get(depot)
     let edge=depot
     for(const j of roads)if(component.get(j)===net&&distance(j)>distance(edge))edge=j
     add(storage(net),{i:edge,j:edge},hour,person,cargo)
    }
   }
  }
 }
 // Fill long gaps with short round trips to nearby shops. Use existing
 // residents and their actual starting doors, never duplicate a worker.
 if(visits.length>1){
  const runs=new Map()
  for(const t of trips)if(!t.ground&&!t.cargo&&!t.boat&&t.gate==null&&t.person<c.pop){
   if(!runs.has(t.person))runs.set(t.person,[])
   runs.get(t.person).push(t)
  }
  const destinations=new Map()
  for(const v of visits)for(const [net,door] of v.doors){
   if(!destinations.has(net))destinations.set(net,[])
   const bag=destinations.get(net)
   bag.push(door)
   if(appeal(v.i)>60)bag.push(door)
   if(urban.areas.get(v.i)?.event)bag.push(door)
  }
  let rounds=0
  for(const [person,list] of runs){
   if(rounds>=180)break
   list.sort((a,b)=>a.start-b.start)
   for(let j=0;j<list.length;j++){
    const t=list[j],next=list[j+1],end=next?.start??cycle
    const earliest=t.start+t.duration+5
    if(end-earliest<25||!t.door||next&&next.origin!==t.door.i)continue
    if(people[person]?.work===t.door.i)continue
    const from=t.door,stops=destinations.get(component.get(from.j))
    if(!stops)continue
    const after=trips.length
    for(let n=0;n<Math.min(5,stops.length);n++){
     const to=stops[(person*7+n)%stops.length]
     if(to.i===from.i||route(from.j,to.j).length>6)continue
     add(from,to,6+earliest*16/cycle,person)
     if(trips.length===after)continue
     add(to,from,6+earliest*16/cycle,person)
     const a=trips[after],b=trips[after+1]
     const spare=b?end-earliest-a.duration-b.duration-11:-1
     if(spare<0){trips.length=after;continue}
     a.start=earliest+spare*hash(person+27)
     b.start=a.start+a.duration+6
     rounds++;break
    }
    if(trips.length>after)break
   }
  }
 }
 // Leisure rides keep a quiet path in use between commutes. Limit
 // their number by population and the size of each connected track.
 const tracks=new Set([...roads].filter(i=>bikeRoad(c.cells[i])))
 const busy=new Set()
 for(const t of trips)if(t.vehicle)for(const i of t.path)if(tracks.has(i))busy.add(i)
 let riders=Math.min(32,Math.ceil(c.pop/5))
 while(tracks.size&&riders>0){
  const first=tracks.values().next().value,group=[first]
  tracks.delete(first)
  for(const i of group)for(const j of links.get(i))if(tracks.delete(j))group.push(j)
  if(group.length<3||group.every(i=>busy.has(i)))continue
  const end=group.at(-1),start=group.find(i=>links.get(i).length===1&&i!==end)??first
  const from={i:start,j:start},to={i:end,j:end}
  const count=Math.min(riders,Math.ceil(group.length/3))
  for(let n=0;n<count;n++){
   const person=500000+riders--
   let a=from,b=to
   for(let t=2+7*n;t<cycle-4;){
    const before=trips.length
    add(a,b,6+t*16/cycle,person)
    if(trips.length===before)break
    const trip=trips.at(-1)
    if(t+trip.duration>cycle){trips.pop();break}
    trip.leisure=true
    t+=trip.duration+4+hash(person)*5
    ;[a,b]=[b,a]
   }
  }
 }
 // Space departures at the same doorway before deciding on breaks.
 // Do not clump late trips at the end of the animation cycle.
 const doors=new Map()
 for(const t of trips.slice().sort((a,b)=>a.start-b.start)){
  if(t.sea)continue
  const first=t.path[0],second=t.path[1]??-1
  const key=first*65536+second+1
  const ready=doors.get(key)??0
  const delay=Math.min(3.2,Math.max(0,ready-t.start))
  if(t.start+t.duration+delay<=cycle)t.start+=delay
  doors.set(key,t.start+(t.cargo?1.5:t.vehicle?.95:.65))
 }
 // Reserve one seat and one time interval. Breaks fit in the gap
 // before the next appointment, so nobody can appear in two places.
 const freeAt=new Map(),seats=new Map(),next=new Map()
 const walk=trips.filter(t=>!t.cargo&&!t.boat).sort((a,b)=>b.start-a.start)
 for(const t of walk){
  t.deadline=next.get(t.person)??cycle
  if(t.gate==null&&t.start+t.duration>t.deadline)t.start=Math.max(0,t.deadline-t.duration)
  next.set(t.person,t.start)
 }
 for(let j=walk.length-1;j>=0;j--){
  const t=walk[j],id=t.person
  if(t.bypass||t.vehicle||t.elevated||t.sidewalk||t.gate!=null||t.ground||hash(id+Math.floor(t.start)*31)>.42||t.path.length<3)continue
  const duration=Math.min(3.8+hash(id+54)*5,t.deadline-t.start-t.duration-.1)
  if(duration<2)continue
  for(let n=1;n<t.path.length-1;n++){
   const k=1+(n-1+id)%(t.path.length-2),i=t.path[k]
   if(!seats.has(i)){
    // No bench stands inside a junction, so nobody sits there either.
    const bench=benchAt(grid,c.cells,i),near=bench&&grid.lots[i].free&&grid.space?network(grid,c.cells,c.squares).around.get(i):null
    seats.set(i,near?.some(n=>inJunction(n,bench))?undefined:bench)
   }
   const seat=seats.get(i)
   if(!seat)continue
   const index=t.points[0]===grid.lots[t.path[0]]?k:k+1
   const at=t.lengths[index]/t.length*t.duration
   if(at<2||t.duration-at<2||(freeAt.get(i)??0)>t.start+at-2)continue
   t.rest={seat,i,at,duration}
   t.duration+=duration
   freeAt.set(i,t.start+at+duration+2)
   break
  }
 }
 const peak=new Map()
 const schedule=Array.from({length:cycle},()=>[])
 // Cull by time before projection. Adjacent seconds share references.
 for(const trip of trips){
  for(let t=Math.max(0,Math.floor(trip.start));t<Math.min(cycle,trip.start+trip.duration);t++)schedule[t].push(trip)
  let step=0
  for(const i of trip.path){
   const hour=Math.max(0,Math.min(15,Math.floor(clockHour(trip.start+step++*trip.duration/trip.path.length))-6))
   if(!peak.has(i))peak.set(i,new Uint16Array(16))
   peak.get(i)[hour]++
   if(!flow.has(i))flow.set(i,{foot:0,carts:0})
   const f=flow.get(i)
   f[trip.cargo?'carts':'foot']++
   if(['bike','trike','trailer'].includes(trip.vehicle))f.bikes=(f.bikes??0)+1
  }
 }
 attendance(urban,flow)
 for(const trip of trips){
  const p=urban.areas.get(trip.destination??trip.door?.i??trip.path.at(-1))
  if(!trip.cargo&&!trip.purpose&&trip.person<300000&&p){
   if(p.name==='La Marine')trip.purpose='sailor'
   else if(p.name==='Les Ateliers'||p.name==='Les Prés')trip.purpose='artisan'
   else if(p.score>61&&trip.person%3===1)trip.purpose='promenade'
  }
 }
 return {urban,peak,roads,links,people,trips,flow,schedule,night,posts,privateVenues,employed:people.filter(p=>p.work!=null).length,
  trails:[...trails.values()].filter(t=>t.path&&t.count).map(t=>({path:t.path,count:t.count}))}
}

// Linear distance along a polyline with a short look-ahead to soften turns.
export function position(trip,time,distance){
 const elapsed=time-trip.start,{rest,cargo,person,length,lengths,points}=trip
 if(distance==null&&(elapsed<0||elapsed>=trip.duration))return null
 const pause=rest?Math.max(0,Math.min(rest.duration,elapsed-rest.at)):0
 const t=trip.boat?Math.min(1,Math.max(0,(elapsed-(trip.inbound?0:trip.moored))/(trip.duration-trip.moored)))
  :(elapsed-pause)/(trip.duration-(rest?.duration??0))
 // Small variations along a continuous walk, with fixed arrival time.
 const rhythm=cargo||trip.boat?0:.029*Math.sin(t*Math.PI)*Math.sin(t*length*2.4+person)
 let s=Math.max(0,Math.min(length,t*length+rhythm))
 if(trip.times){
  const times=trip.times,u=t*times.at(-1)
  let lo=0,hi=times.length-1
  while(hi-lo>1){const mid=(lo+hi)>>1;if(times[mid]<u)lo=mid;else hi=mid}
  s=lengths[lo]+(lengths[hi]-lengths[lo])*(u-times[lo])/(times[hi]-times[lo]||1)
 }
 if(distance!=null)s=distance
 function point(d){
  let lo=0,hi=points.length-1
  while(hi-lo>1){const mid=(lo+hi)>>1;if(lengths[mid]<d)lo=mid;else hi=mid}
  const a=points[lo],b=points[hi],f=(d-lengths[lo])/(lengths[hi]-lengths[lo])
  return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,deck:a.deck!=null&&b.deck!=null?a.deck+(b.deck-a.deck)*f:undefined}
 }
 const reach=Math.min(length*.28,trip.sidewalk?.095:cargo?.33:.23)
 const d=trip.clearance?trip.clearance.start+s*trip.clearance.span:s
 const a=point(Math.max(0,d-reach)),b=point(Math.min(length,d+reach)),p=point(d)
 let yaw=Math.atan2(b.x-a.x,b.z-a.z),sit=0
 const lane=(trip.boat||trip.sidewalk||trip.bypass?0:trip.vehicle==='cart'?.156:trip.vehicle?.132:cargo?.09:(.162+.102*(hash(person+143)-.5)))*Math.min(1,d/.42,(length-d)/.42)
 let x=(p.x*2+a.x+b.x)*.25+Math.cos(yaw)*lane,z=(p.z*2+a.z+b.z)*.25-Math.sin(yaw)*lane
 if(trip.boat&&(t===0||t===1)){x=p.x;z=p.z}
 if(rest){
  const gap=Math.max(0,rest.at-elapsed,elapsed-rest.at-rest.duration)
  const f=Math.max(0,1-gap/1.95),weight=f*f*(3-2*f)
  if(weight===1){x=rest.seat.x;z=rest.seat.z}
  else{x+=(rest.seat.x-x)*weight;z+=(rest.seat.z-z)*weight}
  const dy=rest.seat.yaw-yaw
  yaw+=Math.atan2(Math.sin(dy),Math.cos(dy))*weight
  sit=Math.max(0,1-gap/.48)
 }
 return p.deck==null?{x,z,yaw,s,sit}:{x,z,yaw,s,sit,deck:p.deck}
}

// Stable steering in street coordinates. A walker keeps the chosen side
// of a pass until clear, brakes early in a queue and returns gradually.
// Only the bounded on-screen group participates in avoidance.
export function separate(actors,scale=1,memory,time=0,sample){
 const space=trafficSpace(actors,scale,memory,time,position,sample)
 const apart=(a,b)=>Math.abs((a.height??0)-(b.height??0))>.28
 const bins=new Map()
 const key=(x,z)=>Math.floor(x*1.6)+4096*Math.floor(z*1.6)
 const add=(x,z,r,owner)=>{
  const k=key(x,z)
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push({x,z,r,owner})
 }
 for(const a of actors){
  const {p,trip}=a
  if(a.hidden)continue
  const old=a.box?null:memory?.get(trip),dt=old?time-old.time:Infinity
  a.old=dt>=0&&dt<.4?old:null
  if(a.old&&dt===0){Object.assign(p,old.p);continue}
  a.dt=Math.min(.08,dt)
  const angle=p.yaw
  a.u=Math.sin(angle);a.v=Math.cos(angle)
  a.speed=p.sit?0:trip.length/(trip.duration-(trip.rest?.duration??0))
  if(!Number.isFinite(a.speed))a.speed=0
  if(trip.vehicle==='bike'||trip.vehicle==='trike'||trip.vehicle==='trailer'){
   for(const d of [-.082,0,.082])add(p.x+d*scale*a.u,p.z+d*scale*a.v,.066*scale,a)
   if(trip.vehicle==='trailer')add(p.x-.225*scale*a.u,p.z-.225*scale*a.v,.091*scale,a)
  }else if(trip.cargo)for(const d of [-.17,.025,.21])add(p.x+d*scale*a.u,p.z+d*scale*a.v,.111*scale,a)
  else add(p.x,p.z,.055*scale,a)
 }
 // Use the uncorrected positions for prediction so the output never
 // feeds back as a change of passing side on the next frame.
 for(const a of actors){
  const {p,trip,old,dt,u,v}=a
  if(u==null)continue
  const {x,z}=p,k=key(x,z)
  let shift=0,wait=0,side=old?.side||0,pressure=0
  if(a.box)continue
  if(!trip.cargo&&p.sit<.05){
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const bucket=bins.get(k+i+4096*j)
    if(!bucket)continue
    for(const q of bucket){
     const b=q.owner
     if(b===a||apart(a,b))continue
     const along=(q.x-x)*u+(q.z-z)*v,cross=(q.x-x)*v-(q.z-z)*u
     const parallel=b.u*u+b.v*v
     const radius=q.r+.057*scale
     if(Math.abs(cross)>radius+.18||along<-.27||along>.58)continue
     const closing=a.speed-b.speed*parallel
     const lateral=(b.u*v-b.v*u)*b.speed
     const t=Math.max(0,Math.min(1.35,(along*closing-cross*lateral)/(closing*closing+lateral*lateral+.0001)))
     const miss=cross+t*lateral,dist=Math.hypot(along-t*closing,miss)
     if(dist>radius+.095)continue
     const following=parallel>.82&&!b.trip.cargo
     if(following&&(closing<-.001||Math.abs(closing)<=.001&&trip.person<b.trip.person))continue
     if(!following&&along<-.08&&!old?.side)continue
     const f=Math.min(1,(radius+.095-dist)/.104)
     if(f<pressure)continue
     pressure=f
     // Pass slower walkers on the inside of our lane. Yield to
     // crossing traffic and move away from the horses at the centre.
     if(!side)side=following?-1:Math.abs(miss)>.02?-Math.sign(miss):1
     shift=side*Math.min(.192,Math.max(.03,radius+side*miss+.024))*f
     if(Math.abs(parallel)<.82&&along>0)wait=Math.max(wait,.085*f)
    }
   }
   if(!pressure)side=0
   // A small stagger resolves simultaneous spawns even before the first
   // step. Use lane-local clearance, never a new arbitrary random offset.
   if(!old)for(const {owner} of bins.get(k)){
    if(owner===a)break
    if(owner.trip.cargo||apart(a,owner))continue
    const other=owner.p
    const dx=x+shift*v-wait*u-other.x,dz=z-shift*u-wait*v-other.z
    if(dx*dx+dz*dz<.0108*scale*scale)wait+=.113*scale
   }
   wait=Math.min(.34,wait)
  }
  if(old){
   const blend=1-Math.exp(-dt*(pressure?6.8:3.7))
   const damp=(from,to,rate)=>from+Math.max(-dt*rate,Math.min(dt*rate,(to-from)*blend))
   shift=damp(old.shift,shift,.153)
   wait=damp(old.wait,wait,.133)
  }
  if(trip.sidewalk)shift=Math.max(-.048,Math.min(.048,shift))
  const weight=(1-p.sit)*Math.min(1,p.s==null?1:p.s*5,trip.length==null?1:(trip.length-p.s)*5)
  p.x+=(shift*v-wait*u)*weight;p.z-=(shift*u+wait*v)*weight
  a.side=side;a.wait=wait;a.shift=shift;a.weight=weight
 }
 // When two walkers overtake a third at once, both can be steering into
 // the same space. Resolve only the remaining shoulder contacts, locally.
 // Carry these small corrections into the next frame so there is no snap
 // back to the nominal lane at the edge of a spatial bucket.
 const contacts=[],nearby=bins,diameter=.105*scale
 nearby.clear()
 for(const a of actors){
  if(a.u==null||a.box)continue
  const {x,z}=a.p,k=key(x,z)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const group=nearby.get(k+i+4096*j)
   if(group)for(const b of group){
    if(!apart(a,b)&&Math.abs(x-b.p.x)<diameter+.02&&Math.abs(z-b.p.z)<diameter+.02)contacts.push(a,b)
   }
  }
  if(!nearby.has(k))nearby.set(k,[])
  nearby.get(k).push(a)
 }
 function push(a,x,z){
  a.p.x+=x;a.p.z+=z
  a.shift+=a.v*x-a.u*z
  a.wait-=a.u*x+a.v*z
 }
 for(let pass=0;pass<3;pass++)for(let i=0;i<contacts.length;i+=2){
  const a=contacts[i],b=contacts[i+1],weight=a.weight+b.weight
  if(weight<.05)continue
  const dx=a.p.x-b.p.x,dz=a.p.z-b.p.z,d=Math.hypot(dx,dz)
  if(d>=diameter||d<1e-7)continue
  const step=(diameter-d)/(d*weight)
  push(a,dx*step*a.weight,dz*step*a.weight)
  push(b,-dx*step*b.weight,-dz*step*b.weight)
 }
 for(const a of actors){
  if(a.box||a.hidden)continue
  if(space)clearWheels(a,space,scale)
  const {p,trip,old,dt,side,wait,shift,u}=a
  if(u==null)continue
  if(old){
   const dx=p.x-old.p.x,dz=p.z-old.p.z,len=Math.hypot(dx,dz)
   const angle=p.sit||len<.00015?p.yaw:Math.atan2(dx,dz)
   const turn=angle-old.p.yaw
   p.yaw=old.p.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*10))
   p.stride=old.p.stride+Math.min(len,dt*.362)*(1-p.sit)
  }else p.stride=p.s??0
  memory?.set(trip,{p,side,wait,shift,time})
 }
}
