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
export function shore(c,q){
 const m=centre(q)
 let edge,reach=.01
 for(let k=0;k<4;k++){
  const a=q[k],b=q[(k+1)%4],p=mix(a,b),t=heading(m,p)
  if(!wet(c,move(p,t,.36)))continue
  let d=0
  while(d<5&&wet(c,move(p,t,d+.36)))d++
  if(d<=reach||![.45,.95,1.45].some(s=>!wet(c,move(m,t,-s))))continue
  edge={k,deep:d>=5};reach=d
 }
 return edge
}

export function bridgeClear(space,points){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  if(space.near(mix(a,b),o=>o.cell.id==='bridge'&&distance(o.cell.point??o.l,project(o.cell.point??o.l,a,b))<2.4))return false
 }
 return true
}

// Use the existing batched stone and wood pieces. Coordinates are in
// the town frame, outside the architectural warp.
export function drawApron(l,edge,grid,cells,sample,put){
 const a=l.corners[edge.k],b=l.corners[(edge.k+1)%4],p=mix(a,b)
 const t=heading(a,b),n=t-Math.PI/2,w=distance(a,b),y=Math.max(...l.corners.map(v=>sample(v.x,v.z)))+.022
 const piece=(u,v,h,width,height,depth,color)=>{
  const q=move(move(p,t,u),n,v)
  put(0,q.x,y+h,q.z,width,height,depth,color,-t)
 }
 piece(0,.08,-.48,w,.48,.23,0x908373)
 piece(0,.1,0,w,.026,.24,0xd2c4aa)
 const prev=l.neighbors[edge.k]
 if(cells[prev]?.apron&&l.i%4!==0)return
 const length=edge.deep?.78:.26
 const tip=move(p,n,length+.25)
 if(grid.space.near(tip,o=>o.l.i!==l.i&&distance(o.l,tip)<.68))return
 const steps=edge.deep?9:4
 for(let i=0;i<steps;i++)piece(0,.24+i*length/steps,-.018-.017*Math.min(4,i),.23,.036,length/steps+.009,i%2?0xb58a5a:0xc59a69)
 for(const u of [-.1,.1])for(const v of [.25,.22+length])piece(u,v,-.46,.024,.53,.024,0x6b503b)
}
