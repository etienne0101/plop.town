import {groundProfile} from './foundations.js'
import {terrace,crossesStreet} from './roadside.js'
import {clearance} from './commerce.js'
import {garrison} from './defence.js'
import {build,canArch} from './game.js'
import {isStreet} from './streets.js'

// Keep the previous lot until the pointer has crossed the seam. A nearby
// frontage wins close calls, but a deliberate turn always leaves it.
export function guidedLot(grid,cells,hit,previous){
 const lot=grid.lots[hit.i]
 if(!lot.open&&!lot.gentle&&!lot.basement||cells[hit.i]&&!isStreet(cells[hit.i].id))return hit
 const prev=grid.lots[previous],street=isStreet(cells[hit.i]?.id)
 const options=new Set([hit.i,...lot.neighbors,...lot.corners.flatMap(p=>p.faces)])
 let best=Infinity,i=hit.i
 for(const j of options){
  const l=grid.lots[j]
  if(!l?.open&&!l?.gentle&&!l?.basement||cells[j])continue
  const near=l.neighbors.filter(k=>isStreet(cells[k]?.id))
  const d=Math.hypot(hit.x-l.x,hit.z-l.z)
  if(d>(street?1.58:1.04)||street&&!near.length)continue
  let score=d
  if(prev){
   const gap=Math.hypot(l.x-prev.x,l.z-prev.z)
   // Keep the same bank while drawing over a road, including at bends.
   if(street&&gap>1.75&&Math.hypot(prev.x-hit.x,prev.z-hit.z)<1.85)continue
   score+=Math.min(3,gap)*(street?.36:.08)
   if(prev.neighbors.includes(j))score-=.18
   if(near.length&&prev.neighbors.some(k=>isStreet(cells[k]?.id)))score-=.23
  }
  if(near.length)score-=.25
  else if(l.neighbors.some(k=>cells[k]))score-=.12
  if(score<best){best=score;i=j}
 }
 if(street&&i!==hit.i)return {...hit,i,x:grid.lots[i].x,z:grid.lots[i].z}
 return {...hit,i}
}

export function buildingDraft(game,camp,grid,id,path,finish=0,part=0){
 // Existing roofs only need local copies. Read neighbours through the
 // original table, and keep enumeration for prerequisite checks.
 const local=path.size&&camp.cells[path.keys().next().value]&&!game.catalog[id].requires&&id!=='fortress'
 const cells=local?Object.create(camp.cells):{...camp.cells}
 const stock=[...(camp.stock??game.stock)],next={...camp,cells,stock}
 for(const i of path.keys()){
  if(cells[i])cells[i]={...cells[i]}
  const error=build(game,next,i,id,false,grid,null,part)
  if(error)return {error}
  if(terrace(id))cells[i].finish=finish
 }
 return {grid,offsets:{},next}
}

// Prefer a continuous frontage over a shortcut across the inside of a
// curve. At an outside corner one plot touches the road only at a vertex.
export function alongStreet(grid,cells,start,end,allowed){
 const street=i=>isStreet(cells[i]?.id)
 const edge=i=>grid.lots[i].neighbors.some(street)
 if(!edge(start)||!edge(end))return []
 const queue=[start],parent=new Map([[start,null]])
 for(let n=0;n<queue.length&&n<80;n++){
  const i=queue[n]
  for(const j of grid.lots[i].neighbors){
   if(j<0||parent.has(j)||!allowed(j))continue
   if(!edge(j)&&(!edge(i)||!grid.lots[j].corners.some(p=>p.faces.some(street))))continue
   parent.set(j,i)
   if(j===end){
    const steps=[]
    for(let k=end;k!==start;k=parent.get(k))steps.unshift(k)
    const a=grid.lots[start],b=grid.lots[end]
    return steps.length<=Math.ceil(1.6*Math.hypot(a.x-b.x,a.z-b.z))+1?steps:[]
   }
   queue.push(j)
  }
 }
 return []
}

// A porch is a contiguous void below a stack of occupied floors.
// Draft on copies so cancelling a span never spends part of its cost.
export function porchDraft(game,camp,grid,id,path,fill=false,bases,height,sample,part=0){
 const cells={...camp.cells},stock=[...(camp.stock??game.stock)],next={...camp,cells,stock}
 const ids=[...path.keys()],first=ids[0],source=cells[first]
 const result={grid,next,offsets:{},levels:new Map(),count:0}
 const finish=()=>{
  const {error}=garrison(cells)
  return error?{error}:result
 }
 const axis=(i,previous)=>{
  const sides=grid.lots[i].neighbors
  const street=sides.findIndex(j=>isStreet(cells[j]?.id)||cells[j]?.porch===grid.lots[j]?.neighbors.indexOf(i)%2)
  if(street>=0)return street%2
  if(previous!=null)return (sides.indexOf(previous)+1)%2
  const wall=sides.findIndex(j=>cells[j])
  return wall<0?1:(wall+1)%2
 }
 if(!fill&&ids.some(i=>crossesStreet(grid.lots[i],cells)))return {error:'La rue traverse ce terrain. Décale la zone d’une case.'}
 if(source&&!canArch(source))return {error:'Choisis un bâtiment ou un terrain libre'}
 function open(i,direction){
  const c=cells[i]={...cells[i]},gap=clearance(c)
  if(c.porch==null&&bases&&bases.get(i)-groundProfile(i,height,grid,sample).high>=.46){
   c.porch=direction
   c.gap=0
   result.levels.set(i,-1)
   result.label='Porche dans le soubassement'
   return
  }
  // Lift an isolated ground floor intact, just like a new arcade span.
  if(c.h===1&&c.porch==null&&game.rules.floors>=2){
   c.h=2
   if(c.id==='fortress')c.parts=[0,c.parts?.[0]??0]
  }
  if(gap+1>=c.h-(c.homes??0))return 'Conserve un étage au-dessus du passage'
  c.porch??=direction
  c.gap=gap+1
  result.levels.set(i,gap)
  result.label='Ouverture · '+c.gap+' niveau'+(c.gap>1?'x':'')
 }
 // On a drawn street, a sweep along the facade selects the starting
 // bay. Only a stroke through the depth of the row can continue the arch.
 if(!fill&&source&&ids.length>1&&grid.lots[first].free){
  const sides=grid.lots[first].neighbors
  const road=sides.findIndex(j=>isStreet(cells[j]?.id))
  if(road>=0&&sides.indexOf(ids[1])%2!==road%2)ids.length=1
 }
 if(source&&ids.length>1&&ids.every(i=>canArch(cells[i]))&&!fill){
  for(const [k,i] of ids.entries()){
   const sides=grid.lots[i].neighbors
   const direction=sides.indexOf(ids[k-1]??ids[1])
   if(direction<0||k&&k+1<ids.length&&sides[(direction+2)%4]!==ids[k+1])return {error:'Trace le passage en ligne droite'}
   if(cells[i].porch!=null){
    if(cells[i].porch!==direction%2)return {error:'Un autre porche traverse déjà cette case'}
    continue
   }
   const error=open(i,direction%2)
   if(error)return {error}
  }
  result.label='Percer la galerie'
  return finish()
 }
 if(source&&ids.length===1){
  if(!fill){
   const error=open(first,axis(first))
   return error?{error}:finish()
  }
  const gap=clearance(source),c=cells[first]={...source}
  if(c.porch==null)return {error:'Aucun porche à combler'}
  if(!gap){
   delete c.porch
   delete c.gap
   result.levels.set(first,-1)
   result.label='Fermer le soubassement'
   return result
  }
  const cost=game.catalog[c.id].cost
  if(cost.some((v,k)=>stock[k]<v))return {error:'Réserves insuffisantes'}
  cost.forEach((v,k)=>stock[k]-=v)
  if(gap===1)delete c.porch
  if(gap<=2)delete c.gap
  else c.gap=gap-1
  result.levels.set(first,gap-1)
  result.count=1
  result.label='Reconstruire sous le plancher'
  return result
 }
 if(fill)return {error:'Vise un porche'}
 const level=source?Math.min(source.h-1,Math.max(clearance(source),path.get(first).level??source.h-1)):1
 if(level<1)return {error:'Pars du premier étage ou du toit'}
 if(level>=game.rules.floors)return {error:'Hauteur maximale'}
 const type=source?.id??id
 for(const [k,i] of ids.entries()){
  if(k===0&&source)continue
  if(cells[i])return {error:'Emplacement occupé'}
  const error=build(game,next,i,type,false,grid,null,part)
  if(error)return {error}
  Object.assign(cells[i],{h:level+1,porch:axis(i,ids[k-1]??ids[1]),gap:level})
  if(type==='fortress')cells[i].parts=[...Array(level).fill(0),part]
  result.levels.set(i,level)
  result.count++
 }
 result.label='Prolonger · niveau '+(level+1)
 return result
}
