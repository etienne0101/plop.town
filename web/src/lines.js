import TinyQueue from "tinyqueue"
import {isStreet} from './streets.js'
// A boulevard is a chain of shared edges, not a series of disjoint pairs.
// At a turn one inner parcel carries two sides of the median.
export const isLine=id=>id==='boulevard'||id==='wall'
export const sides=e=>[[e.a,e.s],[e.b,e.t]].filter(([i])=>i>=0)
export const hasEdge=(cells,e,id)=>sides(e).some(([i,j])=>cells[i]?.id===id&&(cells[i].edges&(1<<j)))
export function planEdge(grid,cells,e,id){
 if(!e)return {error:'Choisis un bord de parcelle.'}
 if(hasEdge(cells,e,id))return {error:'Tronçon déjà en place.'}
 const choices=sides(e).filter(([i])=>grid.lots[i].open&&(!cells[i]||cells[i].id===id))
 if(id==='wall'){
  if(hasEdge(cells,e,'boulevard'))return {error:'Boulevard sur cette arête.'}
  if(!choices.length)return {error:'Aucun côté libre pour le mur.'}
  return {lots:[choices.find(([i])=>cells[i])??choices[0]]}
 }
 // Keep the outer quarter of a new bend clear as well as its two lanes.
 for(const v of [e.p,e.q]){
  if(!v?.edges?.some(edge=>edge!==e&&hasEdge(cells,edge,id)))continue
  if(v.faces.some(i=>cells[i]&&!isStreet(cells[i].id)))return {error:'La rue traverse ce terrain. Décale la zone d’une case.'}
 }
 if(choices.length!==2)return {error:'Le boulevard requiert deux parcelles libres ou déjà desservies.'}
 return {lots:choices}
}
export function appendEdge(cells,plan,id){
 for(const [i,j] of plan.lots){
  const c=cells[i]??={id,h:1,edges:0}
  c.edges|=1<<j
 }
}
export function eraseEdge(cells,e,id){
 for(const [i,j] of sides(e))if(cells[i]?.id===id){
  const c=cells[i]
  c.edges&=~(1<<j)
  if(!c.edges)delete cells[i]
 }
}
export function continuations(e,tip){
 const tail=tip===e.p?e.q:e.p
 const dx=tip.x-tail.x,dz=tip.z-tail.z
 return tip.edges.filter(edge=>edge!==e).map(edge=>{
  const to=edge.p===tip?edge.q:edge.p
  const x=to.x-tip.x,z=to.z-tip.z
  return {edge,tip:to,angle:Math.atan2(dx*z-dz*x,dx*x+dz*z)}
 }).sort((a,b)=>a.angle-b.angle)
}
export function turn(e,tip,kind){
 const all=continuations(e,tip)
 if(kind==='left')return all.find(v=>v.angle<-.38)
 if(kind==='right')return all.findLast(v=>v.angle>.38)
 return all.filter(v=>Math.abs(v.angle)<1.15).sort((a,b)=>Math.abs(a.angle)-Math.abs(b.angle))[0]
}
export function edgeDistance(e,x,z){
 const dx=e.q.x-e.p.x,dz=e.q.z-e.p.z
 const t=Math.max(0,Math.min(1,((x-e.p.x)*dx+(z-e.p.z)*dz)/(dx*dx+dz*dz)))
 return Math.hypot(x-e.p.x-t*dx,z-e.p.z-t*dz)
}
export function walk(grid,start,goal,passable){
 if(start===goal)return []
 const prev=new Map([[start,null]]),queue=[start],point=grid.lots[goal]
 for(let n=0;n<queue.length&&n<280;n++){
  const i=queue[n]
  const order=grid.lots[i].neighbors.filter(j=>j>=0&&!prev.has(j)&&passable(j))
  const d=j=>(grid.lots[j].x-point.x)**2+(grid.lots[j].z-point.z)**2
  for(const j of order.sort((a,b)=>d(a)-d(b))){
   prev.set(j,i);queue.push(j)
   if(j===goal){
    const result=[]
    for(let k=j;k!==start;k=prev.get(k))result.push(k)
    return result.reverse()
   }
  }
 }
 return []
}
export function streetMask(grid,cells,i){
 const bits=grid.lots[i].neighbors.reduce((m,j,k)=>m+(isStreet(cells[j]?.id)||cells[j]?.porch===grid.lots[j]?.neighbors.indexOf(i)%2?1<<k:0),0)
 return bits===0?(cells[i].vertical?10:5):bits===1||bits===4?5:bits===2||bits===8?10:bits
}

// Search on lattice vertices. Prefer continuous rows and stay close to
// the pointer's chord. Existing segments connect without a second charge.
export function traceLine(grid,cells,start,end,id,detour=false){
 if(start===end)return {error:'Choisis un autre point d’arrivée.'}
 const distance=v=>Math.abs(v.col-end.col)+Math.abs(v.row-end.row)
 const dx=end.col-start.col,dz=end.row-start.row,length=Math.hypot(dx,dz)
 const queue=new TinyQueue([],(a,b)=>a.score-b.score||a.rest-b.rest)
 const best=new Map()
 queue.push({v:start,cost:0,score:0})
 while(queue.length){
  const node=queue.pop(),{v,cost}=node
  if(cost>best.get(node.key))continue
  if(v===end){
   const path=[],patch={}
   for(let n=node;n.edge;n=n.prev)path.push(n.edge)
   path.reverse()
   let count=0
   const draft=Object.create(cells)
   for(const edge of path){
    if(hasEdge(cells,edge,id))continue
    const plan=planEdge(grid,draft,edge,id)
    if(plan.error)return plan
    for(const [i] of plan.lots)if(!patch[i])draft[i]=patch[i]={...(cells[i]??{id,h:1,edges:0})}
    appendEdge(draft,plan,id)
    count++
   }
   return {path,patch,count,error:count?'':'Tracé déjà construit.'}
  }
  for(const edge of v.edges){
   if(edge===node.edge)continue
   const w=edge.p===v?edge.q:edge.p
   const offset=Math.abs((w.col-start.col)*dz-(w.row-start.row)*dx)/length
   // Avoid sending a short gesture on a detour around the entire town.
   if(offset>(detour?Math.max(7,length*.48):Math.max(3,length*.3)))continue
   const axis=Number(v.row===w.row),key=2*w.id+axis
   const next=cost+1+offset*.28+(node.edge&&axis!==node.axis?.8:0)
   if(next>=(best.get(key)??Infinity))continue
   if(!hasEdge(cells,edge,id)&&planEdge(grid,cells,edge,id).error)continue
   best.set(key,next)
   const rest=distance(w)
   queue.push({v:w,axis,key,prev:node,edge,cost:next,rest,score:next+rest})
  }
 }
 if(!detour)return traceLine(grid,cells,start,end,id,true)
 return {error:'Passage bloqué. Rapproche le point d’arrivée ou libère le passage.'}
}

// A* on lot centres for single-width roads. Prefer straight runs, leave
// existing paving intact and never charge it again at a junction.
export function traceStreet(grid,cells,start,end,id,free=false,steps=false,detour=false){
 const diagonal=!steps&&free||id==='cycleway'
 const queue=new TinyQueue([],(a,b)=>a.score-b.score||a.rest-b.rest)
 const best=new Map()
 const dx=end.col-start.col,dz=end.row-start.row,len=Math.hypot(dx,dz)||1
 const usable=l=>(l?.open||steps&&id==='pedestrian'&&l?.stair||id==='cycleway'&&l?.gentle)&&(!cells[l.i]||isStreet(cells[l.i].id))
 if(!usable(start)||!usable(end))return {error:'Choisis un terrain libre ou une voie.'}
 queue.push({v:start,score:0,cost:0})
 while(queue.length){
  const node=queue.pop(),{v,cost}=node
  if(node.key!=null&&cost>best.get(node.key))continue
  if(v===end){
   const patch={},path=[]
   for(let n=node;n;n=n.prev){
    const i=n.v.i
    path.push(i)
    if(!cells[i])patch[i]={id,h:1}
   }
   let added=false
   for(let k=1;k<path.length;k++){
    const a=path[k-1],b=path[k]
    if(grid.lots[a].neighbors.includes(b))continue
    if(!cells[a]?.oblique?.includes(b))added=true
    for(const [i,j] of [[a,b],[b,a]]){
     const cell=patch[i]??={...cells[i]}
     cell.oblique=[...new Set([...(cell.oblique??[]),j])]
    }
   }
   const count=Object.keys(patch).filter(i=>!cells[i]).length
   return {count,path:path.reverse(),patch,error:count||added?'':'Voie déjà construite.'}
  }
  const options=v.neighbors.slice()
  if(diagonal)for(const corner of v.corners){
   if(corner.faces.length!==4||!corner.faces.every(i=>usable(grid.lots[i])))continue
   const j=corner.faces.find(i=>i!==v.i&&!v.neighbors.includes(i))
   if(j!=null&&[v.i,j].every(i=>!['bridge','quay','boulevard'].includes(cells[i]?.id)))options.push(j)
  }
  for(const i of options){
   const w=grid.lots[i]
   if(!usable(w)||node.prev?.v===w)continue
   const cross=Math.abs((w.col-start.col)*dz-(w.row-start.row)*dx)/len
   if(cross>(detour?Math.max(6,len*.45):Math.max(3,len*.28)))continue
   const u=w.col-v.col,r=w.row-v.row,axis=(u+1)*3+r+1,key=i*9+axis
   const next=cost+Math.hypot(u,r)+cross*(diagonal?.42:.18)+(node.prev&&node.axis!==axis?(diagonal?.25:.67):0)
   if(next>=(best.get(key)??Infinity))continue
   best.set(key,next)
   const rest=diagonal?Math.hypot(w.col-end.col,w.row-end.row):Math.abs(w.col-end.col)+Math.abs(w.row-end.row)
   queue.push({v:w,prev:node,cost:next,score:next+rest,rest,axis})
  }
 }
 if(!detour)return traceStreet(grid,cells,start,end,id,free,steps,true)
 return {error:'Passage bloqué · Rapproche le point d’arrivée'}
}

// Trace a short list of lattice control points into one atomic quote.
// Each leg sees earlier links, including both halves of diagonal joins.
export function composeStreet(grid,cells,a,b,id,mode,free=false,steps=false){
 if(!mode||steps)return traceStreet(grid,cells,a,b,id,free,steps)
 const x=b.col-a.col,z=b.row-a.row,d=Math.hypot(x,z)
 const error='Tracé impossible ici'
 if(d<2||!grid.lotAt)return {error}
 const lot=(u,v)=>grid.lotAt(Math.round(u),Math.round(v))
 const legs=[]
 if(mode==='parallel'){
  const dx=Math.round(-3*z/d),dz=Math.round(3*x/d)
  legs.push([a,b],[lot(a.col+dx,a.row+dz),lot(b.col+dx,b.row+dz)])
 }else{
  const count=mode==='round'?Math.min(48,Math.ceil(d*4)):Math.min(14,Math.ceil(d/2))
  let last=mode==='round'?b:a
  for(let k=1;k<=count;k++){
   const t=k/count,theta=2*Math.PI*t
   const u=mode==='round'?Math.cos(theta):t
   const v=mode==='round'?Math.sin(theta):(mode==='left'?-1:1)*t*(1-t)
   const next=lot(a.col+x*u-z*v,a.row+z*u+x*v)
   if(last!==next)legs.push([last,next])
   last=next
  }
 }
 const draft=Object.create(cells),patch={},path=[]
 for(const [start,end] of legs){
  if(!start||!end)return {error}
  const leg=traceStreet(grid,draft,start,end,id,true)
  if(!leg.patch)return {error:leg.error||error}
  Object.assign(draft,leg.patch);Object.assign(patch,leg.patch)
  path.push(...leg.path)
 }
 const count=Object.keys(patch).filter(i=>!cells[i]).length
 return {count,patch,path,error:Object.keys(patch).length?'':'Voie déjà construite.'}
}

// Follow a persistent footpath between forks. Stop at fences, water and
// occupied lots. Existing streets are never overwritten or rebilled.
export function improveTrail(c,grid,start){
 const links=new Map()
 for(const [i,j] of c.footprints??[]){
  if([i,j].some(k=>c.cells[k]||!grid.lots[k]?.open))continue
  for(const [a,b] of [[i,j],[j,i]]){
   if(!links.has(a))links.set(a,[])
   links.get(a).push(b)
  }
 }
 if(!links.has(start))return {error:'Pas de sentier sur cette case'}
 const patch={},path=[start],seen=new Set(path)
 for(const i of path){
  const neighbors=links.get(i)
  if(i!==start&&neighbors.length>2)continue
  for(const j of neighbors){
   if(seen.has(j))continue
   const l=grid.lots[i]
   if(!l.neighbors.includes(j)){
    const v=l.corners.find(v=>v.faces.includes(j))
    if(!v||v.faces.some(n=>!grid.lots[n].open||c.cells[n]&&!isStreet(c.cells[n].id)))continue
    for(const [a,b] of [[i,j],[j,i]]){
     const p=patch[a]??={id:'path',h:1}
     ;(p.oblique??=[]).push(b)
    }
   }
   path.push(j);seen.add(j)
  }
 }
 if(path.length<2)return {error:'Tracé impossible ici'}
 for(const i of path)patch[i]??={id:'path',h:1}
 return {path,count:path.length,patch}
}
