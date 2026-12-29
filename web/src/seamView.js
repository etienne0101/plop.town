import * as T from 'three'
import {CUT_HALF} from './land.js'
import {validDistrict} from './districtPromotion.js'
import {carriage,paveCode,liftOf} from './junctionView.js'
import {streetMaterial} from './drawView.js'
import {sides,seamOf,saved,seamLinks} from './seam.js'

const width={path:.42,cycleway:.5,pedestrian:.62,roman:.78,avenue:.86}
const edge=CUT_HALF-.05

// Pave the strip between a street end and the edge of the district, and
// mark where a neighbour's street arrives. Decorative and never picked.
export function seamOverlay(scene,camp,grid,cells,sample,neighbours,material){
 const group=new T.Group()
 group.name='seams'
 const hint=new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide})
 const road=streetMaterial(material)
 scene.add(group)
 let timer=0,last=''
 const height=(x,z)=>sample(T.MathUtils.clamp(x,-edge,edge),T.MathUtils.clamp(z,-edge,edge))
 function strip(points,id,vertices,colors,paves){
  const w=width[id]/2,lift=liftOf(id),c=new T.Color(carriage(id)),code=paveCode[id]??0
  const ring=[]
  for(let k=0;k<points.length;k++){
   const a=points[Math.max(0,k-1)],b=points[Math.min(points.length-1,k+1)]
   const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz)||1
   const [x,z]=points[k],nx=-dz/d*w,nz=dx/d*w
   ring.push([[x+nx,z+nz],[x-nx,z-nz]])
  }
  const put=([x,z])=>{vertices.push(x,height(x,z)+lift,z);colors.push(c.r,c.g,c.b);paves.push(x,z,code)}
  for(let k=1;k<ring.length;k++){
   const [a,b]=ring[k-1],[p,q]=ring[k]
   put(a);put(b);put(p);put(p);put(b);put(q)
  }
 }
 const line=(from,to)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])/.5)),out=[]
  for(let k=0;k<=n;k++)out.push([from[0]+(to[0]-from[0])*k/n,from[1]+(to[1]-from[1])*k/n])
  return out
 }
 const at=(side,t,depth)=>{const [dx,dy]=sides[side];return dx?[dx*depth,t]:[t,dy*depth]}
 function mesh(vertices,colors,paves,mat){
  if(!vertices.length)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('pave',new T.Float32BufferAttribute(paves,3))
  geo.computeVertexNormals()
  const m=new T.Mesh(geo,mat)
  m.receiveShadow=true;m.raycast=()=>{}
  group.add(m)
 }
 function clear(){
  for(const m of group.children)m.geometry.dispose()
  group.clear()
 }
 // The saved summary follows every edit at once, before the next save.
 function summarise(){
  const mine=seamOf(grid,cells)
  if(validDistrict(camp.district))camp.seam=saved(mine)
  return mine
 }
 function refresh(){
  const mine=summarise()
  const links=seamLinks(mine,neighbours)
  // Heights are part of the key, so earthworks at the edge move the strips.
  const y=(x,z)=>Math.round(100*height(x,z))
  const key=JSON.stringify(links.map(l=>[l.side,l.joined.map(j=>[j.mine.x,j.mine.z,j.t,j.mine.id,y(j.mine.x,j.mine.z),y(...at(l.side,j.t,edge))]),
   l.arrivals.map(a=>[a.t,a.id,y(...at(l.side,a.t,edge))])]))
  if(key===last)return false
  last=key;clear()
  const road3=[[],[],[]],hint3=[[],[],[]]
  for(const l of links){
   for(const j of l.joined)strip([[j.mine.x,j.mine.z],...line(at(l.side,j.t,j.mine.depth+.5),at(l.side,j.t,edge))],j.mine.id,...road3)
   // A faint start of the street that comes from the other side.
   for(const a of l.arrivals)strip(line(at(l.side,a.t,edge),at(l.side,a.t,edge-1.6)),a.id,...hint3)
  }
  mesh(...road3,road);mesh(...hint3,hint)
  return true
 }
 return {
  refresh,
  links:()=>seamLinks(seamOf(grid,cells),neighbours),
  // Coalesce a burst of edits into one cheap pass over the town's cells.
  schedule(draw){summarise();clearTimeout(timer);timer=setTimeout(()=>{if(refresh())draw?.()},180)},
  dispose(){clearTimeout(timer);clear();scene.remove(group);hint.dispose()}
 }
}
