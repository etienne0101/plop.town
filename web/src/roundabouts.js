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
 return node.arms.length===4&&node.arms.every(a=>!a.path)?.6:0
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

// Index just the road plots that can take a traveller across an island.
// Preserve the graph and its flow counts. Bend physical paths before
// measuring duration, so bicycles and carts keep their approach speed.
export function trafficIslands(grid,cells,squares){
 if(!grid.space||grid.base==null)return
 const nodes=crossings(grid,cells)
 const keys=new Set(nodes.map(n=>squareKey(n.p)))
 for(const key in squares)if(squares[key]>=1&&!keys.has(key)){
  const [x,z]=key.split(',').map(v=>+v/10)
  nodes.push({p:{x,z},arms:[]})
 }
 const index=new Map()
 for(const node of nodes){
  const radius=squareRadius(node,squares)
  if(radius<1&&node.arms.length<=4)continue
  const r=Math.min(radius,squareRoom(grid.space,node.p,2.6,grid.wet)-.1)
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
