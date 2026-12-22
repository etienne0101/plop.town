// Drawing over a town rearranges it. Buildings brushed by a new street
// give up a slice of their plot and keep their floors, shop and residents.
// Only the ones left without a usable plan disappear. Everything is worked
// out from the preview, so undo gives back the exact former plots.
import {distance,heading,mix,move,overlaps,validQuad,turn} from './stroke.js'
import {canArch} from './game.js'
import {halfWidth} from './streetNet.js'

const mark=p=>Math.round(p.x*500)+','+Math.round(p.z*500)
const most=10
const usable=q=>validQuad(q,.42,.8)&&Math.min(distance(q[0],q[1]),distance(q[2],q[3]))>=.46&&Math.min(distance(q[1],q[2]),distance(q[3],q[0]))>=.46
export const yielding=(o,road)=>road?!o.road&&canArch(o.cell)&&o.cell.zone==null&&!['castle','manor','fortress','parish','abbey','college'].includes(o.cell.id):
 o.road&&o.l.free&&!o.cell.tunnel&&!o.cell.fly&&!o.cell.trestle&&!o.cell.piers&&!['bridge','quay'].includes(o.cell.id)

export function recompose(space,quads,road){
 const hit=new Map()
 for(const q of quads)space.near(mix(q[0],q[2]),o=>{
  if(yielding(o,road)&&overlaps(q,o.q))hit.set(o.l.i,o)
 })
 if(!hit.size||hit.size>most)return null
 const remove=new Set(),refit=[]
 if(!road)return {remove:new Set(hit.keys()),refit}
 const clear=q=>!quads.some(r=>Math.abs(r[0].x-q[0].x)<4&&Math.abs(r[0].z-q[0].z)<4&&overlaps(r,q))
 // Slide the two corners facing the street back along the side walls.
 // Unequal slides turn the facade to follow the new kerb.
 const moved=new Map()
 for(const o of hit.values()){
  let best,cost=1.05
  if(o.l.free)for(let k=0;k<4;k++){
   const at=[k,(k+1)%4,(k+2)%4,(k+3)%4].map(i=>o.q[i])
   const a=distance(at[0],at[3]),b=distance(at[1],at[2])
   for(let i=0;i<=9;i++)for(let j=0;j<=9;j++){
    const s=(i+j)*.07+Math.abs(i-j)*.012
    if(!i&&!j||s>=cost||i*.07>a-.44||j*.07>b-.44)continue
    const u=mix(at[0],at[3],i*.07/a),v=mix(at[1],at[2],j*.07/b)
    const q=o.q.slice();q[k]=u;q[(k+1)%4]=v
    if(!usable(q)||!clear(q))continue
    best=[[at[0],u],[at[1],v]];cost=s
   }
  }
  if(!best){remove.add(o.l.i);continue}
  for(const [from,to] of best){
   const key=mark(from),old=moved.get(key)
   if(!old||distance(from,to)>distance(from,old.to))moved.set(key,{from,to})
  }
 }
 // Party walls keep a shared corner: a neighbour follows the same slide.
 const seen=new Set()
 for(const {from} of moved.values())space.near(from,o=>{
  if(o.road||seen.has(o.l.i)||remove.has(o.l.i)||!o.l.free||!canArch(o.cell))return
  const q=o.q.map(p=>moved.get(mark(p))?.to??p)
  if(q.every((p,i)=>p===o.q[i]))return
  seen.add(o.l.i)
  if(usable(q)&&clear(q))refit.push({i:o.l.i,q,h:o.cell.h??1})
  else if(hit.has(o.l.i))remove.add(o.l.i)
 })
 if(refit.some(({i,q})=>refit.some(r=>r.i!==i&&overlaps(r.q,q))))return {remove:new Set(hit.keys()),refit:[]}
 return {remove,refit}
}

// The two streets on either side of a place next to a junction.
export function wedge(nodes,p){
 let best,near=3.4
 for(const n of nodes){
  const d=distance(n.p,p)
  if(n.arms.length<3||d>=near||d<.05)continue
  const t=heading(n.p,p),arms=n.arms.map(a=>({...a,to:(turn(a.t-t)+2*Math.PI)%(2*Math.PI)})).sort((a,b)=>a.to-b.to)
  const after=arms[0],before=arms.at(-1)
  best={node:n,after,before,angle:after.to+2*Math.PI-before.to};near=d
 }
 return best
}
// A building that ends in a slim prow between two streets, as on the
// grand crossings: a narrow first bay, then wider ones behind it.
export function prow({node,after,before,angle},gap=.02){
 if(angle<.38||angle>1.36)return []
 const t=before.t+angle/2,half=angle/2
 const w1=(after.width??halfWidth(after.id))+gap,w2=(before.width??halfWidth(before.id))+gap
 const at=d=>{
  const m=move(node.p,t,d),side=(w,s)=>move(m,t+s*Math.PI/2,Math.max(.01,(d*Math.sin(half)-w)/Math.cos(half)))
  return [side(w2,-1),side(w1,1)]
 }
 const from=(width=>(width*Math.cos(half)+w1+w2)/(2*Math.sin(half)))(.54)
 let d=Math.max(from,(node.r??0)+.2),edge=at(d)
 const lots=[]
 while(lots.length<3){
  // Keep the back wall within the span of one roof.
  const step=Math.min(lots.length?.95:.8,(2.8-distance(...edge))/(2*Math.tan(half)))
  if(step<.5)break
  const next=at(d+=step)
  lots.push([edge[0],next[0],next[1],edge[1]]);edge=next
 }
 return lots
}
