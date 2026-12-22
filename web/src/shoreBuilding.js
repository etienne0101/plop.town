import {raster} from './mesh.js'
import {distance,move,mix,heading,project} from './stroke.js'
import {centre} from './footprints.js'

const wet=(c,p)=>!!c.field.water[raster(p.x,p.z)]

// The water gradient points out from the bank. A building can gain a
// terrace over shallow water, never an isolated foundation at sea.
export function seaward(c,p){
 let x=0,z=0
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
  if(!wet(c,{x:p.x+i,z:p.z+j}))continue
  x+=i;z+=j
 }
 if(Math.hypot(x,z)>3)return Math.atan2(z,x)
}
// Distance from a house centre to the nearest dry pixel boundary, in
// survey units (four lots = 50 m). Include diagonal and very thin banks.
export function nearestBank(c,p,alternatives){
 let best=4,tip
 const x=Math.round(p.x),z=Math.round(p.z)
 for(let i=x-5;i<=x+5;i++)for(let j=z-5;j<=z+5;j++){
  if(c.field.water[raster(i,j)])continue
  const q={x:i+Math.max(-.5,Math.min(.5,p.x-i)),z:j+Math.max(-.5,Math.min(.5,p.z-j))}
  const d=distance(p,q)
  if(d>4)continue
  const point=mix(q,{x:i,z:j},.22)
  alternatives?.push(point)
  if(d<=best){best=d;tip=point}
 }
 return tip
}

export function shore(c,q){
 const m=centre(q)
 const water=wet(c,m),land=water&&nearestBank(c,m)
 if(water&&!land)return
 let normal=water?heading(land,m):null,best,score=-Infinity
 for(let k=0;k<4;k++){
  const a=q[k],b=q[(k+1)%4],p=mix(a,b),n=heading(a,b)-Math.PI/2
  // Water samples lie on integer centres. A row one lot inland can
  // have its outside edge just short of the first wet sample.
  const first=[.12,.42,.72,1.02].find(d=>wet(c,move(p,n,d)))
  if(first==null)continue
  let reach=1
  while(reach<5&&wet(c,move(p,n,first+reach)))reach++
  normal??=seaward(c,m)
  const value=reach-first*2+(normal==null?0:Math.cos(n-normal)*3)
  if(value<=score)continue
  score=value
  let lo=0,hi=first
  for(let i=0;i<4;i++){
   const mid=(lo+hi)/2
   if(wet(c,move(p,n,mid)))hi=mid
   else lo=mid
  }
  best={k,deep:reach>=5,width:Math.max(.36,Math.round((hi+.19)*10)/10)}
 }
 if(!best){
  const k=q.findIndex((p,k)=>wet(c,p)||wet(c,move(p,heading(p,q[(k+1)%4])-Math.PI/2,.22)))
  if(k>=0)return {k,deep:false,width:.3}
 }
 return best
}

export function apronFootprint(q,edge){
 const a=q[edge.k],b=q[(edge.k+1)%4],n=heading(a,b)-Math.PI/2,d=edge.width??.36
 return [a,b,move(b,n,d),move(a,n,d)]
}

export function bridgeClear(space,points){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  if(space.near(mix(a,b),o=>o.cell.id==='bridge'&&distance(o.cell.point??o.l,project(o.cell.point??o.l,a,b))<2.4))return false
 }
 return true
}

// Keep the original saved edge as a hint for inland terraces. Recompute
// the exposed sides when the neighbours change, including on old saves.
export function waterfront(c,q,edge,space,lot){
 const m=centre(q),sides=[]
 for(let k=0;k<4;k++){
  const a=q[k],b=q[(k+1)%4],p=mix(a,b),n=heading(a,b)-Math.PI/2
  if(lot&&!lot.free&&c.cells[lot.neighbors[(k+3)%4]])continue
  if(edge.k!==k&&![0,.25,.5,.75,1].some(s=>{
   const v=mix(a,b,s)
   return wet(c,v)||wet(c,move(v,n,.22))
  }))continue
  let width=edge.k===k?edge.width??.36:.27
  // A party wall has no quay. Stop the capstone at a neighbouring road.
  while(width>.04&&space?.at(move(p,n,width)))width-=.05
  if(width<.05||space?.at(move(p,n,.025)))continue
  sides.push({k,width,p,n})
 }
 const land=wet(c,m)&&nearestBank(c,m)
 let pier,score=Infinity
 function connect({p,n,width},tip){
  const a=move(p,n,tip?.026:width-.02)
  let b=tip||move(p,n,width+(edge.deep?.85:.34))
  if(Math.cos(n-heading(a,b))<.18)return
  const len=distance(a,b),t=heading(a,b)
  if(len<.06||len>score)return
  // The whole boardwalk, including both rows of piles, must fit.
  let road
  for(let j=1;j<=Math.ceil(len/.07);j++){
   const v=mix(a,b,Math.min(1,j*.07/len))
   for(const u of [0,-.123,.123]){
    const o=space?.at(move(v,t+Math.PI/2,u))
    if(!o||o.cell.tunnel||o.q===q)continue
    if(!o.road)return
    if(!u)road=o
   }
   if(road||tip&&!wet(c,v)){b=v;break}
  }
  const d=distance(a,b)
  if(tip&&!road&&wet(c,b))return
  if(d>.05&&d<score){pier={a,b,road};score=d}
 }
 if(land){
  for(const side of sides)connect(side,land)
  // A road on piles can run along another side of the house.
  space?.near(m,o=>{
   if(!o.cell.trestle)return
   const tip=project(m,o.a,o.b)
   if(distance(m,tip)>4)return
   for(const side of sides)connect(side,tip)
  })
  // Try a different landing if a house blocks the nearest beach.
  if(!pier){
   const tips=[]
   nearestBank(c,m,tips)
   tips.sort((a,b)=>distance(m,a)-distance(m,b))
   for(const tip of tips){
    for(const side of sides)connect(side,tip)
    if(pier)break
   }
  }
 }
 // On a building straddling the beach the nearest dry point may be
 // inside the footprint. Give its quay a short landing of its own.
 if(!pier&&(!land||q.some(p=>!wet(c,p)))){
  for(const side of sides)if(side.k===edge.k)connect(side)
  if(!pier)for(const side of sides)connect(side)
 }
 return {sides,pier}
}

export function drawApron(l,edge,grid,camp,sample,put){
 const {sides,pier}=waterfront(camp,l.corners,edge,grid.space,l)
 const y=Math.max(sample(l.x,l.z)+.064,...l.corners.map(v=>sample(v.x,v.z)+.025))
 for(const {k,width:d,p,n} of sides){
  const w=distance(l.corners[k],l.corners[(k+1)%4]),t=n+Math.PI/2
  const piece=(u,v,h,width,height,depth,color,main=false)=>{
   const q=move(move(p,n,v),t,u)
   put(0,q.x,y+h,q.z,width,height,depth,color,-t,0,main)
  }
  const end=j=>sides.find(s=>s.k===(k+j)%4)?.width??0
  const left=end(3),right=end(1),u=(right-left)/2,len=w+left+right
  piece(u,d/2,-.56,len+.012,.53,d+.02,0x998b77,true)
  piece(u,d/2,-.031,len+.012,.032,d+.02,0xd6c9ad,true)
  piece(u,d-.018,0,len+.006,.018,.055,0xf0debc,true)
  piece(w*.4,d-.08,0,.038,.078,.038,0x65513e)
  piece(w*.4,d-.08,.078,.052,.014,.052,0x373c3f)
 }
 if(!pier)return
 const {a,b}=pier,len=distance(a,b),t=heading(a,b),steps=Math.ceil(len/.078)
 const rise=(pier.road?.cell.point?.deck??sample(b.x,b.z)+.044)-y
 for(let i=0;i<steps;i++){
  const s=(i+.5)/steps,p=mix(a,b,s)
  put(0,p.x,y+rise*s-.014,p.z,len/steps-.001,.036,.255,i%2?0xb78b5e:0xc89d6d,-t,0,true)
 }
 const spans=Math.ceil(len/.76)
 for(let k=0;k<=spans;k++)for(const u of [-.108,.108]){
  const p=move(mix(a,b,k/spans),t+Math.PI/2,u),h=y+rise*k/spans
  put(0,p.x,h-.55,p.z,.032,.64,.032,0x65452f,-t)
  put(0,p.x,h+.09,p.z,.04,.013,.04,0xe2d4af,-t)
 }
 return pier
}
