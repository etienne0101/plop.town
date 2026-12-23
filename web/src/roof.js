import {terrace} from './roadside.js'
import {built,courtPlan} from './courtyard.js'
import {isStreet} from './streets.js'
import {dirs,N,X,Y} from './land.js'

export function buildings(cells,grid){
 const unseen=new Set(Object.keys(cells).map(Number).filter(i=>cells[i].id!=='span'&&!terrace(cells[i].id)&&!isStreet(cells[i].id)&&!['pasture','garden','monument','wall','path','quarry','gold','port','marina'].includes(cells[i].id)))
 const groups=[]
 for(const i of unseen){
  const group=[i]
  unseen.delete(i)
  for(const j of group)for(const k of grid?grid.lots[j].neighbors:dirs.map(d=>j+d)){
   if(unseen.has(k)&&cells[k].id===cells[i].id&&cells[k].style===cells[i].style){group.push(k);unseen.delete(k)}
  }
  groups.push(group)
 }
 return groups
}
export function deck(cells,i){
 const {h,id}=cells[i]
 const supports=j=>cells[j]?.id===id&&cells[j].style===cells[i].style&&cells[j].h>=h
 if(dirs.every(d=>supports(i+d)&&cells[i+d].h>h))return true
 const shifts=[-1,0,1]
 return shifts.some(a=>shifts.some(b=>shifts.every(u=>shifts.every(v=>supports(i+a+u+(b+v)*N)))))
}
// Shared half-grid samples form valleys at re-entrant corners, hips at
// convex corners and a high, continuous ridge across double-width wings.
export function roofCell(i,has,gable,grid){
 const x=X(i),z=Y(i),triangles=[],ends=[]
 const point=(u,v,l)=>[x+u*.5,l,z+v*.5]
 const adj=d=>grid?grid.lots[i].neighbors[dirs.indexOf(d)]:i+d
 const corner=(d,e)=>{
  if(!grid)return Number(has(adj(d))&&has(adj(e))&&has(i+d+e))*2
  const p=grid.lots[i].corners[(dirs.indexOf(d)+(dirs[(dirs.indexOf(d)+1)%4]===e?2:1))%4]
  return p.faces.every(has)?2:0
 }
 const pivot=point(0,0,1)
 for(let j=0;j<4;j++){
  const d=dirs[j],e=dirs[(j+1)%4],u=Number(d===1)-Number(d===-1),v=(d-u)/N
  const left=point(u+v,v-u,corner(d,-e)),right=point(u-v,v+u,corner(d,e))
  const peak=gable&&!has(adj(d))&&!has(adj(e))&&!has(adj(-e))&&(has(adj(-d))||!!u&&!has(adj(-d)))
  const middle=point(u,v,has(adj(d))?(left[1]&&right[1]?2:1):Number(peak))
  triangles.push([pivot,middle,left],[pivot,right,middle])
  if(peak)ends.push([left,middle,right])
 }
 return {triangles,ends}
}

export function terraces(cells,grid,group,courts=new Map()){
 const tiles=new Set(),left=new Set(group)
 // A recessed terrace can span a whole connected floor, including narrow
 // wings that would not qualify for a flat roof by themselves.
 for(const first of left){
  const floor=[first],{h}=cells[first]
  left.delete(first)
  let enclosed=true
  for(const i of floor)for(const j of grid.lots[i].neighbors){
   if(cells[j]?.id===cells[first].id&&cells[j].h===h){
    if(left.delete(j))floor.push(j)
   }else if(!built(cells,j,isStreet)||cells[j].h<=h)enclosed=false
  }
  if(!enclosed)continue
  const plan=courtPlan(grid,floor,cells)
  for(const i of floor){tiles.add(i);courts.set(i,plan)}
 }
 for(const i of group){
  const {id,h}=cells[i],lot=grid.lots[i]
  const supports=j=>cells[j]?.id===id&&cells[j].style===cells[i].style&&cells[j].h>=h
  if(courts.has(i))continue
  const around=new Set(lot.corners.flatMap(p=>p.faces))
  if(around.size>=8&&[...around].every(supports))
   for(const j of around)if(cells[j].h===h)tiles.add(j)
 }
 return tiles
}

// One stairwell per connected level. Prefer a facade, then a shared
// lower terrace. An enclosed courtyard gets an interior flight.
export function stairwells(cells,grid,decks){
 const remaining=new Set(decks),stairs=new Map()
 const neighbors=i=>grid?grid.lots[i].neighbors:dirs.map(d=>i+d)
 for(const first of remaining){
  const level=cells[first].h,queue=[first]
  remaining.delete(first)
  let best
  for(const i of queue){
   const around=neighbors(i)
   for(const side of [1,0,2,3]){
    const j=around[side]
    if(remaining.has(j)&&cells[j].h===level){remaining.delete(j);queue.push(j)}
    const score=decks.has(j)&&cells[j].h===level-1?4:!cells[j]?3:cells[j].h<level?2:1
    if(!best||score>best.score)best={i,side,score}
   }
  }
  stairs.set(best.i,best.side)
 }
 return stairs
}

// Build one height field per connected storey. Each step is half a bay.
// A corner and the middle of a party wall belong to BOTH roof slopes,
// including on the irregular quadrilaterals of older towns.
export function roofPlan(group,cells,grid,omit,gabled,clipped=new Map()){
 const left=new Set(group.filter(i=>!omit.has(i))),plans=new Map()
 const neighbors=i=>grid?grid.lots[i].neighbors:dirs.map(d=>i+d)
 let main
 for(const first of left){
  const floor=[first],level=cells[first].h
  left.delete(first)
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity,cut=false
  for(const i of floor){
   const x=grid?grid.lots[i].col:X(i),z=grid?grid.lots[i].row:Y(i)
   minX=Math.min(minX,x);maxX=Math.max(maxX,x)
   minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)
   cut||=clipped.has(i)
   for(const j of neighbors(i))if(left.has(j)&&cells[j].h===level){left.delete(j);floor.push(j)}
  }
  const w=maxX-minX+1,d=maxZ-minZ+1
  const free=grid?.lots[first].free
  const rectangle=!cut&&(free?floor.length>1&&floor.every(i=>[1,3].every(k=>!floor.includes(neighbors(i)[k]))):w*d===floor.length)
  const alongZ=!free&&d>w,ends=gabled&&rectangle
  const points=new Map(),queue=[]
  const point=key=>{
   if(!points.has(key))points.set(key,{h:Infinity,near:[]})
   return points.get(key)
  }
  const link=(a,b)=>{a.near.push(b);b.near.push(a)}
  const boundary=p=>{if(p.h){p.h=0;queue.push(p)}}
  const centreX=floor.reduce((a,i)=>a+(grid?grid.lots[i].x:X(i)),0)/floor.length
  const centreZ=floor.reduce((a,i)=>a+(grid?grid.lots[i].z:Y(i)),0)/floor.length
  for(const i of floor){
   const lot=grid?.lots[i],rotation=lot?.rotation??0
   const centre=point(i),ring=[],gable=[],sides=neighbors(i)
   const same=sides.map(j=>cells[j]?.id===cells[i].id&&cells[j].style===cells[i].style&&cells[j].h===level&&!omit.has(j))
   for(let k=0;k<4;k++){
    const u=[1,0,-1,0][k],v=[0,1,0,-1][k]
    const corner=point(lot?lot.corners[(k+1)%4]:'c'+(2*i+u+v+N*(v-u)))
    const mid=point(lot?lot.edges[k]:'m'+(2*i+u+N*v))
    ring.push(corner,mid)
   }
   for(let k=0;k<8;k++){
    const p=ring[k],next=ring[(k+1)%8]
    link(centre,p);link(p,next)
    if(k%2===0)continue
    const side=(k-1)/2
    if(same[side])continue
    const tip=gabled&&!rectangle&&!cut&&same[(side+2)%4]&&!same[(side+1)%4]&&!same[(side+3)%4]
    if(tip||ends&&(side+rotation)%2===Number(alongZ))gable.push(side)
    else{boundary(ring[k-1]);boundary(p);boundary(next)}
   }
   plans.set(i,{centre,ring,gable,rotation})
  }
  for(const p of queue)for(const q of p.near)if(q.h===Infinity){
   q.h=p.h+1;queue.push(q)
  }
  let ridge
  for(const i of floor){
   const {centre,ring,rotation}=plans.get(i)
   const consider=(p,u,v)=>{
    if(ridge&&p.h<ridge.h)return
    const [x,z]=grid?grid.at(i,u,v):[X(i)+u,Y(i)+v]
    const dist=(x-centreX)**2+(z-centreZ)**2
    if(!ridge||p.h>ridge.h||dist<ridge.dist)
     ridge={i,u,v,h:p.h,dist,level,angle:(rotation-Number(alongZ))*Math.PI/2}
   }
   consider(centre,0,0)
   ring.forEach((p,k)=>consider(p,...rim[k]))
  }
  // A broad span needs a shallower pitch to keep the roof in proportion.
  const scale=Math.min(3.25/ridge.h,1/Math.sqrt(1+.46*(ridge.h-1)))
  const height=h=>scale*h
  for(const i of floor){
   const {centre,ring,gable}=plans.get(i),x=X(i),z=Y(i)
   const peak=[x,height(centre.h),z]
   const edge=ring.map((p,k)=>[x+rim[k][0],height(p.h),z+rim[k][1]])
   const triangles=[],walls=[],ends=[]
   for(let k=0;k<8;k+=2){
    const a=edge[k],b=edge[k+1],c=edge[(k+2)%8]
    // The bilinear lot transform is linear along each boundary.
    if(a[1]+c[1]===2*b[1])triangles.push([peak,c,a])
    else triangles.push([peak,b,a],[peak,c,b])
   }
   for(const side of gable){
    const a=edge[2*side],b=edge[2*side+1],c=edge[(2*side+2)%8]
    if(!a[1]&&!c[1])ends.push([a,b,c])
    else{
     const l=[a[0],0,a[2]],r=[c[0],0,c[2]]
     if(a[1])walls.push([l,a,b])
     walls.push([l,b,r])
     if(c[1])walls.push([r,b,c])
    }
   }
   plans.set(i,{triangles,walls,ends,edge,peak,rectangle,scale})
  }
  // The distance from the ridge to the eaves gives the usable span.
  // Adding a narrow service wing must not demote a full auditorium.
  ridge.width=ridge.h
  ridge.length=rectangle?(free?floor.length:Math.max(w,d)):ridge.width
  ridge.h=height(ridge.h)
  ridge.size=floor.length
  if(!main||level>main.level||level===main.level&&ridge.size>main.size)main=ridge
 }
 return {plans,main}
}
const rim=[[.5,-.5],[.5,0],[.5,.5],[0,.5],[-.5,.5],[-.5,0],[-.5,-.5],[0,-.5]]
