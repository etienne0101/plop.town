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
 let best,score=-Infinity
 for(let k=0;k<4;k++){
  const a=q[k],b=q[(k+1)%4],p=mix(a,b),n=heading(a,b)-Math.PI/2
  // Water samples lie on integer centres. A row one lot inland can
  // have its outside edge just short of the first wet sample.
  const first=[.12,.42,.72,1.02].find(d=>wet(c,move(p,n,d)))
  if(first==null||![.4,.95,1.45].some(s=>!wet(c,move(m,n,-s))))continue
  let reach=1
  while(reach<5&&wet(c,move(p,n,first+reach)))reach++
  const normal=seaward(c,m)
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

// Use the existing batched stone and wood pieces. Coordinates are in
// the town frame, outside the architectural warp.
export function drawApron(l,edge,grid,cells,sample,put){
 const [a,b]=apronFootprint(l.corners,edge),p=mix(a,b)
 const t=heading(a,b),n=t-Math.PI/2,w=distance(a,b),d=edge.width??.36
 const y=Math.max(...l.corners.map(v=>sample(v.x,v.z)))+.035
 const at=v=>move(p,n,v)
 // Extending the terrace can put another house on the old edge.
 // Cover only the new outside wall. Keep the original lot for undo.
 if(grid.space.near(at(d/2),o=>o.l.i!==l.i&&distance(o.l,at(d/2))<.43))return
 const piece=(u,v,h,width,height,depth,color,main=false)=>{
  const q=move(at(v),t,u)
  put(0,q.x,y+h,q.z,width,height,depth,color,-t,0,main)
 }
 piece(0,d/2,-.56,w+.012,.56,d+.02,0x998b77,true)
 piece(0,d/2,0,w+.012,.032,d+.02,0xd6c9ad,true)
 piece(0,d-.018,.031,w+.006,.021,.06,0xf0debc,true)
 // Timber bollards with a dark cap, one at each bay joint.
 piece(w*.4,d-.08,.03,.038,.078,.038,0x65513e)
 piece(w*.4,d-.08,.108,.052,.014,.052,0x373c3f)
 const previous=l.neighbors[(edge.k+2)%4]
 if(cells[previous]?.apron&&l.i%4!==0)return
 const length=edge.deep?.93:.33
 const tip=at(length+d)
 if(grid.space.near(tip,o=>o.l.i!==l.i&&distance(o.l,tip)<.68))return
 // A short flight leads to the water on narrow banks, or onto a
 // landing and a timber pier where the channel is wide enough.
 const steps=edge.deep?12:5,drop=Math.max(.012,Math.min(.05,(y-sample(tip.x,tip.z)-.015)/4))
 for(let i=0;i<steps;i++){
  const h=.021-drop*Math.min(4,i)
  piece(0,d+(i+.5)*length/steps,h-.037,.255,.038,length/steps-.002,i%2?0xb78b5e:0xc89d6d,true)
 }
 for(const u of [-.108,.108])for(const v of [.046,length-.05]){
  piece(u,d+v,-.55,.032,.64,.032,0x65452f)
  piece(u,d+v,.09,.04,.013,.04,0xe2d4af)
 }
}
