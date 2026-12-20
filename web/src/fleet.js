import {seaLink} from './ports.js'

// Boats under way between two camps, placed along the drawn channel. A trip
// fills the days from its departure to its arrival day included; `phase`
// (0 to 1) is the time of day, so a boat leaves port on its departure day
// and ties up during its arrival day.
const rad=Math.PI/180
// Routes are replaced as a whole on recalculation. Share the distance
// index across vessels in both directions and let closed routes expire.
const distances=new WeakMap()
function measure(path){
 if(distances.has(path))return distances.get(path)
 const lengths=new Float64Array(path.length)
 for(let i=1;i<path.length;i++){
  const [x,y]=path[i-1],[u,v]=path[i]
  lengths[i]=lengths[i-1]+Math.hypot((u-x)*Math.cos((y+v)*rad/2),v-y)
 }
 distances.set(path,lengths)
 return lengths
}
export function along(path,t,reverse=false){
 const lengths=measure(path),goal=Math.max(0,Math.min(1,reverse?1-t:t))*lengths.at(-1)
 let i=1,end=path.length-1
 while(i<end){
  const mid=(i+end)>>1
  if(lengths[mid]<goal||reverse&&lengths[mid]===goal)i=mid+1
  else end=mid
 }
 const [x,y]=path[i-1],[u,v]=path[i],span=lengths[i]-lengths[i-1]||1,k=(goal-lengths[i-1])/span
 const direction=reverse?-1:1
 const bearing=Math.atan2(direction*(u-x)*Math.cos((reverse?v:y)*rad),direction*(v-y))/rad
 return {at:[x+(u-x)*k,y+(v-y)*k],bearing}
}
// The globe illustrates active traffic without advancing the simulation.
// Spread identical sailings along a channel and vary their cruising speeds.
export function activeTrips(g){
 const trips=[],counts=new Map()
 let index=0
 for(const m of [...(g.transit??[]),...(g.mail??[])]){
  if(!m.sea||m.received||m.sent==null||m.due<g.day||m.sent>g.day)continue
  const line=seaLink(g,m.a,m.b)
  if(!(line?.path?.length>=2))continue
  const path=line.path,reverse=line.a!==m.a
  const seed=++index+31*m.a+47*m.b+13*m.sent
  const speed=.72+.63*((seed*.61803398875)%1)
  const duration=Math.max(9000,measure(path).at(-1)*2500000)/speed
  const rank=counts.get(path)||0
  counts.set(path,rank+1)
  trips.push({path,reverse,m,duration,rank,offset:(seed*.41421356237)%1})
 }
 return trips
}

export function voyages(g,phase){
 const boats=[]
 for(const {path,reverse,m} of activeTrips(g)){
  // Ties up at about 2 p.m. on the arrival day, then stays at the quay.
  const raw=(g.day-m.sent+phase)/(m.due-m.sent+.6),t=Math.min(1,raw)
  const {at,bearing}=along(path,t,reverse)
  const cargo=(m.food||0)+(m.goods??[]).reduce((n,q)=>n+q,0)
  boats.push({type:'Feature',properties:{bearing,cargo,people:m.visitors||0,docked:raw>=1?1:0},geometry:{type:'Point',coordinates:at}})
 }
 return boats
}
