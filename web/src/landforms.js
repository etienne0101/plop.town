// Large landforms drawn over the surveyed ground: sand seas whose crests
// never repeat, sheer sea cliffs and lone rock towers. They are scenery.
// The survey, the building grid and saves stay untouched, and the forms
// step back as soon as something is built nearby.
import * as T from 'three'
import {N,M,X,Y,ids} from './land.js'
import {raster} from './mesh.js'
import {noise} from './biomes.js'
import {wetness} from './coast.js'

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const lerp=(a,b,t)=>a+(b-a)*t
const tile=16,step=.5,n=tile/step
const hash=k=>{k=Math.imul(k^(k>>>15),0x2c1b3c6d);k=Math.imul(k^(k>>>12),0x297a2d39);return ((k^(k>>>15))>>>0)/4294967296}
function bilinear(data,x,z){
 const u=Math.max(0,Math.min(N-1.001,x+M)),v=Math.max(0,Math.min(N-1.001,z+M)),a=Math.floor(u),b=Math.floor(v),k=b*N+a
 return lerp(lerp(data[k],data[k+1],u-a),lerp(data[k+N],data[k+N+1],u-a),v-b)
}
// Gentle windward slope, crisp crest, steep slip face.
const crest=p=>{const f=p-Math.floor(p);return f<.72?.3*smooth(f/.72)+.7*(f/.72)**1.7:Math.pow(1-(f-.72)/.28,1.15)}

export function duneField(scape,mask){
 const sand=new Float32Array(N*N),shore=new Float32Array(N*N)
 let any=false
 for(const i of ids){
  if(scape.soil[i]==='dune'){sand[i]=1;any=true}
  else if(scape.soil[i]==='beach'&&scape.coast[i]>1&&scape.near[i]>1){shore[i]=1;any=true}
 }
 if(!any)return null
 // Averages over a few survey cells: borders fade, wide ergs swell.
 const blur=(src,r)=>{
  let out=src
  for(const d of [1,N]){
   const from=out;out=new Float32Array(N*N)
   for(let i=0;i<N*N;i++){let s=0;for(let k=-r;k<=r;k++)s+=from[i+k*d]??0;out[i]=s/(2*r+1)}
  }
  return out
 }
 const soft=blur(sand,2),wide=blur(sand,6),fringe=blur(shore,1)
 const wild=blur(Float32Array.from(sand,(_,i)=>mask[i]?0:1),4)
 const ca=Math.cos(scape.wind),sa=Math.sin(scape.wind),{ox,oz}=scape
 return (x,z)=>{
  if(Math.abs(x)>M-1||Math.abs(z)>M-1)return -1
  const s=bilinear(soft,x,z),f=bilinear(fringe,x,z)
  if(s<.2&&f<.4)return -1
  const u=x*ca+z*sa+ox,v=z*ca-x*sa+oz
  const bend=noise(u,v,13),drift=noise(u+31,v,4.6),swell=noise(u-17,v+9,19)
  const ripple=crest((u+3.4*drift+1.6*bend)/(1.9+.9*Math.round(swell)))
  if(s<.2)return smooth((f-.4)/.5)*(.05+.24*ripple*smooth((drift-.25)*2.2))-.04
  const open=(.3+.7*smooth((bilinear(wide,x,z)-.25)/.42))*lerp(.5,1,bilinear(wild,x,z))
  // Crest lines wander, split and die out with the slower noises.
  const ridge=crest((u+8.5*bend+2.4*drift)/9.4+.35*Math.sin(v*.11+swell*5))
  const second=crest((u*.82+v*.57+6*swell+1.5*drift)/6.1)
  const high=(.75+3.7*swell*swell)*open
  const star=smooth((noise(u+77,v-31,11)-.55)*4)
  const body=Math.max(ridge*high,second*high*.72*star)+.2*ripple*(.4+drift)*(1-.5*open)
  return smooth((s-.2)/.55)*(.06+body*(.55+.6*drift))-.05
 }
}

// The visible shoreline, chained into lines that keep the land on one side.
export function shorelines(wet){
 const next=new Map(),at=new Map()
 const point=(i,j)=>{
  const key=i<j?i*(N*N)+j:j*(N*N)+i
  if(!at.has(key)){const t=(.5-wet[i])/(wet[j]-wet[i]);at.set(key,{x:lerp(X(i),X(j),t),z:lerp(Y(i),Y(j),t)})}
  return key
 }
 const turns=[[],[3,0],[0,1],[3,1],[1,2],[3,0,1,2],[0,2],[3,2],[2,3],[2,0],[0,1,2,3],[2,1],[1,3],[1,0],[0,3],[]]
 for(let b=0;b<N-1;b++)for(let a=0;a<N-1;a++){
  const k=b*N+a,c=[k,k+1,k+N+1,k+N]
  let m=0
  for(let j=0;j<4;j++)if(wet[c[j]]>.5)m|=1<<j
  const t=turns[m]
  for(let j=0;j<t.length;j+=2)next.set(point(c[t[j]],c[(t[j]+1)%4]),point(c[t[j+1]],c[(t[j+1]+1)%4]))
 }
 const ends=new Set(next.values()),lines=[]
 const walk=k=>{const line=[at.get(k)];while(next.has(k)){const j=next.get(k);next.delete(k);k=j;line.push(at.get(k))}lines.push(line)}
 for(const k of [...next.keys()])if(!ends.has(k)&&next.has(k))walk(k)
 for(const k of [...next.keys()])if(next.has(k))walk(k)
 return lines
}
export const palettes={
 chalk:[0xe9dfc9,0xd3c5ab,0xf1ead9,0xb9ab93],rose:[0xc98f7c,0xb27764,0xdba992,0x92604f],basalt:[0x55504d,0x6b6460,0x413d3c,0x7d746c],
 grey:[0x9c9a90,0x7f8079,0xb5b0a2,0x686b68],sand:[0xc08150,0xa9683f,0xd79d66,0x8b5334],red:[0xb5532f,0x9c4227,0xc96f45,0x7d3421]
}
// Mix along the palette: sediment beds, then broad weathered patches.
const beds=(col,t,patch)=>col[0].map((v,k)=>lerp(lerp(col[1][k],v,smooth(t*1.5-.25)),col[patch>.5?2:3][k],.55*Math.abs(patch-.5)*2))
const rgb=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255].map(v=>v**2.2)

export function cliffLines(camp,scape,sample){
 const {coast}=scape
 if(!camp.field.water.some((w,i)=>w&&coast[i]===0))return []
 const wet=wetness(camp.field.water),out=[]
 const grad=(x,z)=>{
  const u=bilinear(wet,x-.9,z)-bilinear(wet,x+.9,z),v=bilinear(wet,x,z-.9)-bilinear(wet,x,z+.9),d=Math.hypot(u,v)||1
  return [u/d,v/d]
 }
 for(const line of shorelines(wet)){
  const points=[]
  let rest=0
  for(let k=1;k<line.length;k++){
   const a=line[k-1],b=line[k],d=Math.hypot(b.x-a.x,b.z-a.z)
   for(;rest<=d;rest+=.36){
    const x=lerp(a.x,b.x,rest/(d||1)),z=lerp(a.z,b.z,rest/(d||1))
    if(Math.max(Math.abs(x),Math.abs(z))>M-3)continue
    const [u,v]=grad(x,z),r=raster(x-u*.8,z-v*.8)
    const foot=Math.min(sample(x,z),...[.5,1.2,1.9].map(s=>sample(x-u*s,z-v*s)))
    let lip=foot,back=1
    for(let s=.5;s<=2.5;s+=.4){const y=sample(x+u*s,z+v*s);if(y>lip+.06*(s-back)){lip=y;back=s}}
    points.push({x,z,u,v,foot,lip,back,force:coast[r]===0?smooth(((lip-foot)/(back+.5)-.3)/.28)*smooth((lip-foot-.3)/.4):0})
   }
   rest-=d
  }
  if(!points.some(p=>p.force>.35))continue
  // Even out heights and normals so that the wall flows along the coast.
  for(let pass=0;pass<3;pass++){
   const old=points.map(p=>({...p}))
   for(let k=1;k+1<points.length;k++)for(const key of ['force','lip','foot','back','u','v'])points[k][key]=(old[k-1][key]+2*old[k][key]+old[k+1][key])/4
  }
  for(let k=0;k<points.length-1;k+=36){
   const part=points.slice(k,k+37)
   if(part.some(p=>p.force>.02))out.push({points:part,from:k})
  }
 }
 return out
}
export function cliffMesh({points},force,sample,palette,seed){
 const rows=11,cap=5,rock=[],colors=[],top=[]
 const col=palette.map(rgb),wall=[],lawn=[],shade=[],weight=[]
 for(const [k,p] of points.entries()){
  const w=smooth(p.force)*force[k],H=p.lip-p.foot
  // Buttresses, gullies and thinner joints run down the whole face.
  const a=noise(p.x+seed,p.z,2.7),b=noise(p.x,p.z+seed,.95)
  const out=1.05*(a-.5)+.46*(b-.5),high=1-.16*noise(p.x-seed,p.z,1.7)*(H>.7?1:.4)
  const line=[]
  for(let j=rows;j>=0;j--){
   const q=j/rows,y=p.foot-.22+(H*high+.22)*q
   const bed=(y*1.9+.5*noise(p.x,p.z,6))%1,ledge=.17*(bed<0?bed+1:bed)
   let s=-.42+.62*q*q-out*(1-.35*q)+ledge+.08*(noise(p.x*3+j*7.7,p.z*3+seed,1.1)-.5)
   // The survey must never show through the wall, and its foot goes
   // straight down under the water.
   if(line.length&&y<p.foot+.05)s=Math.min(s,line[0].s-.03)
   else while(j<rows&&s>-2&&[0,.4].some(d=>sample(p.x+p.u*(s-d),p.z+p.v*(s-d))>y-.07))s-=.1
   line.unshift({s,y,q,bed:(bed+1)%1})
  }
  wall.push(line);shade.push(.66+.62*smooth(.55*a+.45*b));weight.push(w)
 }
 // Neighbouring sections agree on their overhang: no isolated teeth.
 for(let j=0;j<=rows;j++)for(let pass=0;pass<2;pass++){
  const old=wall.map(l=>l[j].s)
  for(let k=1;k+1<wall.length;k++){const a=old[k-1],b=old[k+1];wall[k][j].s=Math.min((a+2*old[k]+b)/4,old[k]+.04)}
 }
 for(const [k,p] of points.entries()){
  const w=weight[k],line=wall[k]=wall[k].map(({s,y,q,bed})=>{
   const x=p.x+p.u*s,z=p.z+p.v*s
   return [x,lerp(sample(x,z)-.14,y,w),z,w,q,bed,shade[k]]
  })
  const edge=line[rows],s0=(edge[0]-p.x)*p.u+(edge[2]-p.z)*p.v,s1=Math.max(p.back+.7,s0+.8)
  lawn.push(Array.from({length:cap+1},(_,j)=>{
   const t=j/cap,s=lerp(s0,s1,t),x=p.x+p.u*s,z=p.z+p.v*s,g=sample(x,z)
   return [x,j===cap?g-.06:Math.max(lerp(g-.1,g+.03,w),lerp(edge[1],g,smooth(t))),z,w]
  }))
 }
 const tri=(list,a,b,c)=>list.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2])
 for(let k=0;k+1<points.length;k++){
  if(Math.max(wall[k][0][3],wall[k+1][0][3])<.03)continue
  for(let j=0;j<rows;j++){
   const [a,b,c,d]=[wall[k][j],wall[k+1][j],wall[k+1][j+1],wall[k][j+1]]
   for(const t of [[a,c,b],[a,d,c]]){
    tri(rock,...t)
    const y=(a[1]+c[1])/2,m=noise(a[0]*1.3+y*.6,a[2]*1.3+y*3.1,1.2)
    const tone=beds(col,noise(y*3.4+.5*noise(a[0],a[2],7)+seed,4,1),noise(a[0]+seed,a[2],5)),wetFoot=(.52+.48*smooth((a[4]-.03)/.2))*a[6]*(a[5]>.72?.74:1)
    for(let e=0;e<3;e++)colors.push(...tone.map(v=>v*wetFoot*(.9+.2*m)))
   }
  }
  for(let j=0;j<cap;j++){tri(top,lawn[k][j],lawn[k+1][j+1],lawn[k+1][j]);tri(top,lawn[k][j],lawn[k][j+1],lawn[k+1][j+1])}
 }
 return {rock,colors,top}
}

// One or a few towers per dry region, each with its own plan and beds.
const towers={desert:'sand',americanDesert:'red',australian:'red',semiarid:'sand',coldDesert:'sand',savanna:'grey'}
function towerSites(scape,mask,field,anchor){
 if(!towers[scape.id])return []
 const out=[]
 for(let k=0;k<420&&out.length<6;k++){
  const x=(hash(scape.seed+k*3)-.5)*(2*M-14),z=(hash(scape.seed+k*3+1)-.5)*(2*M-14),r=raster(x,z)
  const R=1.5+2.5*hash(scape.seed+k*3+2)**1.6
  if(mask[r]||field.water[r]||scape.soil[r]==='oasis'||Math.hypot(x-X(anchor),z-Y(anchor))<11+R||out.some(p=>Math.hypot(p.x-x,p.z-z)<13+R))continue
  let clear=true
  for(let a=0;a<12;a++){const q=raster(x+(R+1.5)*Math.cos(a),z+(R+1.5)*Math.sin(a));if(mask[q]||field.water[q])clear=false}
  if(clear)out.push({x,z,R,seed:k*17+scape.seed%997})
 }
 return out
}
export function towerMesh({x,z,R,seed},id,sample){
 const sides=34,rows=13,H=R*(.55+.65*hash(seed+5)),dome=id==='australian'||id==='savanna'||id==='semiarid'||hash(seed+6)<.3
 const turn=hash(seed+7)*6.28,flat=.58+.34*hash(seed+8),col=palettes[towers[id]??'grey'].map(rgb)
 const ring=j=>Array.from({length:sides},(_,k)=>{
  const a=k*2*Math.PI/sides,q=j/rows
  const lobes=.95*(noise(9+2*Math.cos(a)+seed,9+2*Math.sin(a),1)-.5)+.42*(noise(30+5*Math.cos(a),30+5*Math.sin(a)+seed,1)-.5)
  // Rounded monolith, or a talus skirt below a stepped rock wall.
  const beds=.05*((q*5.3+lobes)%1)
  const profile=dome?1.12*Math.pow(Math.max(0,1-q**1.55),.62)-beds*.8:q<.26?1.32-1.7*q:q<.93?.86-.2*q-beds:.66-2.1*(q-.93)
  const r=R*profile*(1+lobes*(1.1-.3*q)),u=r*Math.cos(a),v=r*flat*Math.sin(a)
  const px=x+u*Math.cos(turn)-v*Math.sin(turn),pz=z+u*Math.sin(turn)+v*Math.cos(turn)
  const y=H*(dome?.82*Math.sin(q*Math.PI/2):q)*(1+(.34*(noise(px+seed,pz,1.3)-.5)+.5*lobes)*q)
  return [px,j?sample(x,z)*q+sample(px,pz)*(1-q)+y:sample(px,pz)-.3,pz]
 })
 const rings=Array.from({length:rows+1},(_,j)=>ring(j)),rock=[],colors=[]
 const peak=rings[rows].reduce((s,p)=>s.map((v,k)=>v+p[k]/sides),[0,0,0])
 const face=(a,b,c,j)=>{
  rock.push(...a,...b,...c)
  const y=rings[j][0][1],m=noise(a[0]*1.7,a[2]*1.7+y*2,1),tone=beds(col,noise(y*3.1+seed,3,1),noise(a[0]+seed,a[2],3)),f=(j<2?.84:1)*(.8+.34*m)*(j%3===1?.86:1)
  for(let e=0;e<3;e++)colors.push(...tone.map(v=>v*f))
 }
 for(let j=0;j<rows;j++)for(let k=0;k<sides;k++){
  const l=(k+1)%sides
  face(rings[j][k],rings[j+1][k],rings[j+1][l],j);face(rings[j][k],rings[j+1][l],rings[j][l],j)
 }
 for(let k=0;k<sides;k++)face(rings[rows][k],peak,rings[rows][(k+1)%sides],rows)
 return {rock,colors,top:[]}
}

export function landforms({camp,scape,mask,sample,terrain,parent,grid,anchor}){
 const dunes=duneField(scape,mask),group=new T.Group(),marks=new Uint8Array(N*N)
 const stone=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
 const chalk=scape.id==='mediterranean'||/^FR-(76|62|80)$/.test(camp.code)||/^GB/.test(camp.code)&&camp.center[1]<51.6
 const palette=palettes[chalk?'chalk':/^FR-(22|29|35|56|2A|2B)$/.test(camp.code)?'rose':scape.id==='island'||/^(IS|PT-20|CV)/.test(camp.code)?'basalt':towers[scape.id]??'grey']
 const parts=[]
 const cliffs=cliffLines(camp,scape,sample)
 for(const c of cliffs)parts.push({kind:'cliff',c,near:c.points,reach:2.6})
 for(const c of towerSites(scape,mask,camp.field,anchor))parts.push({kind:'tower',c,near:[c],reach:c.R*1.5+1.2})
 if(dunes)for(let z=-M;z<M;z+=tile)for(let x=-M;x<M;x+=tile)parts.push({kind:'dunes',x,z})
 // Distance to the nearest building or street, from the survey cells.
 const clearing=(x,z,near,far)=>{
  let d=far
  const a=Math.round(x)+M,b=Math.round(z)+M,r=Math.ceil(far)
  for(let j=Math.max(0,b-r);j<=Math.min(N-1,b+r);j++)for(let i=Math.max(0,a-r);i<=Math.min(N-1,a+r);i++)if(marks[j*N+i])d=Math.min(d,Math.hypot(i-M-x,j-M-z))
  return smooth((d-near)/(far-near))
 }
 const rise=(x,z)=>{
  const h=dunes(x,z)
  return h<=-.05?h:(h+.05)*clearing(x,z,1,3.6)-.05
 }
 function add(part,geo,material,cast){
  const mesh=new T.Mesh(geo,material)
  mesh.castShadow=cast;mesh.receiveShadow=true;mesh.userData.scenery=true
  geo.computeBoundingSphere();part.meshes.push(mesh);group.add(mesh)
 }
 // The ground shader reads these marks: 9 is loose sand, 19 is turf
 // on top of a cliff, away from the beach below.
 function groundMesh(part,positions,normals,index,mark,tops){
  const count=positions.length/3,geo=new T.BufferGeometry(),lots=new Uint16Array(count),uv=new Float32Array(count*2).fill(mark),tint=new Uint8Array(count*3).fill(200)
  if(tops)for(let k=0;k<count;k++)uv[2*k+1]=tops[k]+.5
  for(let k=0;k<count;k++)lots[k]=Math.max(0,grid.nearest(positions[3*k],positions[3*k+2]))
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(positions),3))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setAttribute('color',new T.BufferAttribute(tint,3,true));geo.setAttribute('lotIndex',new T.BufferAttribute(lots,1))
  if(scape.frozen)geo.setAttribute('iceCover',new T.BufferAttribute(new Uint8Array(count),1,true))
  if(index)geo.setIndex(index)
  if(normals)geo.setAttribute('normal',new T.BufferAttribute(normals,3));else geo.computeVertexNormals()
  add(part,geo,terrain,mark===9)
 }
 function build(part){
  for(const m of part.meshes??[]){group.remove(m);m.geometry.dispose()}
  part.meshes=[]
  if(part.kind==='dunes'){
   const w=n+3,h=new Float32Array(w*w)
   let any=false
   for(let j=0;j<w;j++)for(let i=0;i<w;i++){const v=h[j*w+i]=rise(part.x+(i-1)*step,part.z+(j-1)*step);if(v>0)any=true}
   if(!any)return
   const pos=[],nor=[],index=[],tops=[],id=new Int16Array(w*w).fill(-1),up=new T.Vector3()
   const y=(i,j)=>sample(part.x+(i-1)*step,part.z+(j-1)*step)+Math.max(-.05,h[j*w+i])
   const vertex=(i,j)=>{
    const k=j*w+i
    if(id[k]<0){
     id[k]=pos.length/3;pos.push(part.x+(i-1)*step,y(i,j),part.z+(j-1)*step)
     up.set(y(i-1,j)-y(i+1,j),2*step,y(i,j-1)-y(i,j+1)).normalize();nor.push(up.x,up.y,up.z);tops.push(Math.max(0,h[k]))
    }
    return id[k]
   }
   for(let j=1;j<=n;j++)for(let i=1;i<=n;i++){
    const k=j*w+i
    if(Math.max(h[k],h[k+1],h[k+w],h[k+w+1])<=0)continue
    const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1)
    // Follow the crest with the diagonal.
    if(Math.abs(h[k]-h[k+w+1])<Math.abs(h[k+1]-h[k+w]))index.push(a,d,c,a,c,b)
    else index.push(a,d,b,b,d,c)
   }
   groundMesh(part,pos,new Float32Array(nor),index,9,tops)
   return
  }
  const free=part.near.map(p=>clearing(p.x,p.z,part.kind==='tower'?part.reach-.1:.9,part.reach))
  if(part.kind==='tower'&&!free[0]||free.every(v=>!v))return
  const {rock,colors,top}=part.kind==='tower'?towerMesh(part.c,scape.id,sample):cliffMesh(part.c,free,sample,palette,scape.seed%613)
  if(rock.length){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(new Float32Array(rock),3))
   geo.setAttribute('color',new T.BufferAttribute(new Uint8Array(colors.map(v=>Math.min(255,v*255))),3,true))
   geo.computeVertexNormals();add(part,geo,stone,true)
  }
  if(top.length)groundMesh(part,top,null,null,19)
 }
 parent.add(group)
 let first=true
 return {
  group,
  // Height of loose sand over the survey, for trees and stones.
  at:dunes?(x,z)=>Math.max(0,rise(x,z)):()=>0,
  covers:(x,z)=>cliffs.some(c=>c.points.some(p=>p.force>.3&&Math.abs(p.x-x)<1.7&&Math.abs(p.z-z)<1.7))||parts.some(p=>p.kind==='tower'&&Math.hypot(p.c.x-x,p.c.z-z)<p.c.R*1.25),
  sandy:!!dunes,
  // Only the parts near a change are drawn again.
  clear(occupied){
   const next=new Uint8Array(N*N),changed=[]
   for(const i of occupied.keys()){const l=grid.lots[i];if(l)next[raster(l.x,l.z)]=1}
   for(let i=0;i<next.length;i++)if(next[i]!==marks[i]){changed.push([X(i),Y(i)]);marks[i]=next[i]}
   if(!first&&!changed.length)return
   for(const p of parts)if(first||changed.some(([x,z])=>p.kind==='dunes'?x>p.x-5&&x<p.x+tile+5&&z>p.z-5&&z<p.z+tile+5:p.near.some(q=>Math.abs(q.x-x)<p.reach+1&&Math.abs(q.z-z)<p.reach+1)))build(p)
   first=false
  },
  dispose(){for(const p of parts)for(const m of p.meshes??[])m.geometry.dispose();stone.dispose()}
 }
}
