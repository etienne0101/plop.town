// Streets that reach the edge of a district, so the neighbouring district
// can continue them. Each district keeps its own grid and lot numbers:
// a crossing is two street ends facing each other across the seam.
import {M} from './land.js'

export const BAND=M-3
export const sides={e:[1,0],w:[-1,0],s:[0,1],n:[0,-1]}
export const seamStreets=['path','pedestrian','roman','avenue','cycleway']
export const sideOf=(dx,dy)=>Object.keys(sides).find(k=>sides[k][0]===dx&&sides[k][1]===dy)
const LIMIT=400

// The saved list is only a summary of the town's own streets: an invalid
// one is dropped and rebuilt on the next visit.
export function validSeam(seam){
 return Array.isArray(seam)&&seam.length<=LIMIT&&seam.every(e=>Array.isArray(e)&&e.length===3&&
  Object.hasOwn(sides,e[0])&&Number.isFinite(e[1])&&Math.abs(e[1])<=M&&seamStreets.includes(e[2]))
}

// One entry per street end that leaves the town toward an edge. A street
// running along the edge is not an end, only the lot where it turns out.
export function seamOf(grid,cells){
 const out=[]
 for(const [key,cell] of Object.entries(cells)){
  if(!seamStreets.includes(cell?.id))continue
  const l=grid.lots[key]
  if(!l)continue
  for(const [s,[dx,dy]] of Object.entries(sides)){
   const depth=dx*l.x+dy*l.z
   if(depth<BAND)continue
   const inward=l.neighbors.some(j=>j>=0&&grid.lots[j]&&seamStreets.includes(cells[j]?.id)&&dx*grid.lots[j].x+dy*grid.lots[j].z<depth-.4)
   if(inward)out.push({s,t:Math.round(100*(dx?l.z:l.x))/100,id:cell.id,x:l.x,z:l.z,depth})
  }
 }
 // Keep the outermost lot where two ends nearly touch.
 out.sort((a,b)=>b.depth-a.depth)
 const kept=[]
 for(const e of out)if(!kept.some(k=>k.s===e.s&&Math.abs(k.t-e.t)<.8))kept.push(e)
 return kept.sort((a,b)=>a.s.localeCompare(b.s)||a.t-b.t).slice(0,LIMIT)
}
export const saved=list=>list.map(e=>[e.s,e.t,e.id])

// Pair the ends on both sides, nearest first. Unpaired ends of the
// neighbour are arrivals: places where a street can continue.
export function matchSeam(mine,theirs,tolerance=1.5){
 const pairs=[],left=new Set(),right=new Set(),joined=[]
 mine.forEach((a,i)=>theirs.forEach((b,j)=>{
  const d=Math.abs(a.t-b.t)
  if(d<=tolerance)pairs.push([d,i,j])
 }))
 pairs.sort((p,q)=>p[0]-q[0]||p[1]-q[1]||p[2]-q[2])
 for(const [,i,j] of pairs){
  if(left.has(i)||right.has(j))continue
  left.add(i);right.add(j)
  joined.push({mine:mine[i],theirs:theirs[j],t:(mine[i].t+theirs[j].t)/2})
 }
 return {joined,arrivals:theirs.filter((_,j)=>!right.has(j))}
}

// Cardinal neighbours only. A neighbour without a valid summary has not
// been visited since this change and shows nothing yet.
export function seamLinks(mine,neighbours){
 const out=[]
 for(const n of neighbours??[]){
  if(Math.abs(n.x)+Math.abs(n.y)!==1||!validSeam(n.camp?.seam))continue
  const side=sideOf(n.x,n.y),back=sideOf(-n.x,-n.y)
  const theirs=n.camp.seam.filter(e=>e[0]===back).map(([,t,id])=>({t,id}))
  out.push({side,...matchSeam(mine.filter(e=>e.s===side),theirs)})
 }
 return out
}
