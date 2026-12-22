import {distance,move,heading,project} from './stroke.js'
import {crossings} from './footprints.js'

// A crossing of four streets opens into a small paved square. The player
// drags its centre to widen it; past a lot in radius it becomes a
// roundabout with a planted island. Buildings around set the limit.
export const squareKey=p=>Math.round(p.x*10)+','+Math.round(p.z*10)
export function squareRadius(node,squares={}){
 const r=squares[squareKey(node.p)]
 if(r!=null&&(node.arms.length<=4||r>=1))return Math.min(node.limit??2.6,r)
 if(node.arms.length>4){
  const width=Math.max(...node.arms.map(a=>a.width))
  return Math.min(node.limit??2.6,Math.max(1.12,.24+width/Math.sin(Math.PI/node.arms.length)))
 }
 return node.arms.length===4&&node.arms.every(a=>!a.path)?Math.min(node.limit??.6,.6):0
}
// Terrain units are 12.5 m. Leave a planted island and two kerbs even
// when the carriageway has room for two circulating lanes.
export function roundabout(r,arms=[]){
 if(r<1&&!(arms.length>4&&r>=.58))return null
 const lanes=r>=1.6?2:1
 const width=lanes===2 ? .88 : Math.min(.54,r*.62)
 const cycle=arms.length>0&&arms.every(a=>a.id==='cycleway')
 return {r,lanes,cycle,island:r-width,width}
}

export function squareRoom(space,p,limit=2.6,wet){
 let room=limit
 // A square needs dry pavement up to its outer kerb. The water mask
 // represents unit squares centred on integer terrain coordinates.
 if(wet)for(let z=Math.round(p.z)-3;z<=Math.round(p.z)+3;z++)for(let x=Math.round(p.x)-3;x<=Math.round(p.x)+3;x++){
  if(wet(x,z))room=Math.min(room,Math.hypot(Math.max(0,Math.abs(p.x-x)-.5),Math.max(0,Math.abs(p.z-z)-.5)))
 }
 space?.near(p,o=>{
  if(o.road)return
  for(let k=0;k<4;k++){const q=project(p,o.q[k],o.q[(k+1)%4]);room=Math.min(room,distance(p,q)-.08)}
 })
 return Math.max(0,room)
}

// Each outer kerb projects .11 beyond the running surface. Keep a
// strip between neighbouring kerbs, including when reopening old saves.
const separation=.26
const bucket=p=>Math.floor(p.x/6)+64*Math.floor(p.z/6)
function nearby(index,p,visit){
 if(!index)return
 const k=bucket(p)
 for(let j=k-64;j<=k+64;j+=64)for(let i=j-1;i<=j+1;i++){
  const list=index.get(i)
  if(list)for(const n of list)visit(n,distance(n.p,p))
 }
}
export function ringAt(space,p,margin=.2){
 let hit,best=margin
 nearby(space?.rings,p,(n,d)=>{
  if(d-n.r<best){hit=n;best=d-n.r}
 })
 return hit
}
export function roomBetween(space,p,limit=2.5){
 nearby(space?.rings,p,(n,d)=>{
  if(d>.001)limit=Math.min(limit,d-n.r-separation)
 })
 return Math.max(0,limit)
}

// The same layout governs drawing, traffic, picking and dragging.
// Resolve old conflicts deterministically without mutating saved radii
// or the graph. Reserve the busiest junctions before small paved squares.
export function squareNodes(grid,squares,nodes){
 const space=grid.space
 const keys=new Set(nodes.map(n=>squareKey(n.p)))
 const all=nodes.map(({p,arms})=>({p,arms}))
 for(const key in squares){
  if(keys.has(key)||!squares[key])continue
  const [x,z]=key.split(',').map(v=>+v/10),p={x,z},arms=[]
  space?.near(p,o=>{
   if(!o.road||o.cell.tunnel||distance(p,project(p,o.a,o.b))>.12)return
   for(const end of [o.a,o.b]){
    const t=heading(p,end)
    if(distance(p,end)<.1||arms.some(a=>Math.cos(t-a.t)>.96))continue
    arms.push({t,id:o.cell.id,width:distance(o.q[0],o.q[3])/2})
   }
  })
  if(arms.length)all.push({p,arms})
 }
 const rings=new Map()
 if(space){space.rings=rings;space.squares=squares;space.nodes=all}
 const ranked=all.map(n=>({n,r:squareRadius(n,squares)})).sort((a,b)=>
  (b.n.arms.length>4)-(a.n.arms.length>4)||b.r-a.r||b.n.arms.length-a.n.arms.length||
  a.n.p.x-b.n.p.x||a.n.p.z-b.n.p.z)
 for(const {n,r} of ranked){
  const room=Math.max(0,squareRoom(space,n.p,2.6,grid.wet)-.11)
  n.limit=roomBetween(space,n.p,room)
  n.r=Math.min(r,n.limit)
  if(n.r<.3||r>=1&&n.r<(n.arms.length>4?.58:1)){
   n.r=0
   if(r)n.hidden=true
   continue
  }
  const key=bucket(n.p)
  if(!rings.has(key))rings.set(key,[])
  rings.get(key).push(n)
 }
 // A previously accepted ring cannot grow into a later neighbour.
 for(const n of all)n.limit=roomBetween(space,n.p,n.limit)
 return all.filter(n=>!n.hidden&&n.limit>=.3)
}

// Read the local approaches before committing a new arm, including a
// crossing in the middle of a segment or at a shared section.
export function previewIsland(space,p,toward,id,squares,wet,width){
 const arms=[{t:heading(p,toward),width,id}]
 space.near(p,o=>{
  if(!o.road||o.cell.tunnel||distance(p,project(p,o.a,o.b))>.04)return
  for(const q of [o.a,o.b]){
   if(distance(p,q)<.02)continue
   const t=heading(p,q)
   if(!arms.some(a=>Math.cos(t-a.t)>.96))arms.push({t,width:distance(o.q[0],o.q[3])/2,id:o.cell.id})
  }
 })
 if(arms.length<5)return
 const limit=roomBetween(space,p,squareRoom(space,p,2.6,wet)-.11)
 const ring=roundabout(squareRadius({p,arms,limit},squares),arms)
 if(ring)return {...ring,p}
}

// Index just the road plots that can take a traveller across an island.
// Preserve the graph and its flow counts. Bend physical paths before
// measuring duration, so bicycles and carts keep their approach speed.
export function trafficIslands(grid,cells,squares){
 if(!grid.space||grid.base==null)return
 const nodes=squareNodes(grid,squares,crossings(grid,cells))
 const index=new Map()
 for(const node of nodes){
  const r=node.r
  const ring=roundabout(r,node.arms)
  if(!ring)continue
  ring.p=node.p
  grid.space.near(node.p,o=>{
   if(o.road&&!o.cell.tunnel&&distance(o.l,node.p)<r+.12)index.set(o.l.i,ring)
  })
 }
 return index.size?index:null
}

export function circulate(points,path,index,person){
 let visited
 for(const i of path){
  const ring=index.get(i)
  if(!ring||visited?.has(ring))continue
  ;(visited??=new Set()).add(ring)
  const {p,r,island,width,lanes}=ring
  const a=points.findIndex(q=>distance(q,p)<r+.12)
  const b=points.findLastIndex(q=>distance(q,p)<r+.12)
  if(a<0||a===b&&distance(points[a],p)>island+.19)continue
  const from=points[Math.max(0,a-1)],to=points[Math.min(points.length-1,b+1)]
  const start=heading(p,from),end=heading(p,to)
  const turn=(start-end+Math.PI*2)%(Math.PI*2)
  const radius=island+width*(lanes===1 ? .52 : person%2 ? .74 : .28)
  const steps=Math.max(1,Math.ceil(turn/.27)),arc=[]
  for(let j=0;j<=steps;j++){
   const q=move(p,start-turn*j/steps,radius)
   if(!arc.length||distance(arc.at(-1),q)>.005)arc.push({...q,i:points[a].i})
  }
  points=[...points.slice(0,a),...arc,...points.slice(b+1)]
 }
 return points
}
