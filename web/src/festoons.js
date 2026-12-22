import {mix,distance} from './stroke.js'
import {isStreet} from './streets.js'
import {built} from './courtyard.js'

const random=n=>Math.abs(Math.sin(n*37.137+2)*13752.43)%1
const road=c=>c&&isStreet(c.id)&&!['quay','bridge'].includes(c.id)
const support=(cells,i)=>built(cells,i,isStreet)&&!['garden','port','gold','quarry','monument'].includes(cells[i].id)

// Intersect a street cross section with the nearest facade on either
// side. This also works when a shop is set back behind a small square.
function across(grid,cells,l){
 const [a,b,c,d]=l.corners,p=mix(a,b),q=mix(d,c),len=distance(p,q)
 const x=(q.x-p.x)/len,z=(q.z-p.z)/len
 const hits=[null,null]
 grid.space.near(l,o=>{
  if(o.road||o.cell.zone==null&&!support(cells,o.l.i)&&o.cell.id!=='wall')return
  for(let k=0;k<4;k++){
   const a=o.q[k],b=o.q[(k+1)%4],u=b.x-a.x,v=b.z-a.z
   const det=x*v-z*u
   if(Math.abs(det)<.001)continue
   const s=((a.x-p.x)*v-(a.z-p.z)*u)/det,t=((a.x-p.x)*z-(a.z-p.z)*x)/det
   if(t<0||t>1||s < -1.55||s>len+1.55)continue
   const side=s>len/2?1:0,r=Math.abs(s-len/2)
   if(!hits[side]||r<hits[side].r)hits[side]={i:o.l.i,r,at:mix(a,b,t)}
  }
 })
 if(hits.every(h=>h&&support(cells,h.i))&&hits[0].i!==hits[1].i){
  return {a:hits[0].i,b:hits[1].i,i:l.i,j:l.i,hooks:hits.map(h=>h.at)}
 }
}

// Walk the two edges of a street in lattice coordinates, including the
// two lanes of a boulevard. One cable every three or four eligible bays.
export function crossings(grid,cells){
 const spans=[],used=new Set(),free=[],anchors=new Set()
 for(const key in cells){
  if(!road(cells[key]))continue
  const lot=grid.lots[key]
  if(lot.free){
   if(!grid.space||cells[key].plaza||cells[key].tunnel||cells[key].fly||free.length>=192)continue
   if(grid.space.near(lot,o=>anchors.has(o.l)&&distance(o.l,lot)<2.35))continue
   const span=across(grid,cells,lot)
   if(!span||used.has(span.a)||used.has(span.b))continue
   free.push(span);used.add(span.a);used.add(span.b)
   anchors.add(lot)
   continue
  }
  for(const axis of [0,1]){
   const at=(d,e)=>grid.lotAt(lot.col+(axis?e:d),lot.row+(axis?d:e))?.i
   const a=at(-1,0)
   if(!support(cells,a))continue
   let width=1
   while(width<4&&road(cells[at(width,0)]))width++
   if(width===4)continue
   const row=axis?lot.col:lot.row
   const dir=Math.floor(row/3)%2?-1:1
   const offsets=row%2?[0,dir,-dir]:[dir,0,-dir]
   for(const shift of offsets){
    const b=at(width,shift)
    if(!support(cells,b))continue
    let clear=true
    for(let j=0;j<width;j++)if(!road(cells[at(j,shift)]))clear=false
    if(!clear)continue
    spans.push({a,b,axis,i:lot.i,j:at(width-1,shift),row:axis?lot.col:lot.row,line:axis?lot.row:lot.col})
    break
   }
  }
 }
 spans.sort((a,b)=>a.axis-b.axis||a.line-b.line||a.row-b.row)
 const out=[]
 let prev
 for(const span of spans){
  if(used.has(span.a)||used.has(span.b))continue
  if(prev&&prev.axis===span.axis&&prev.line===span.line&&span.row-prev.row<3)continue
  used.add(span.a);used.add(span.b);prev=span
  out.push(span)
 }
 return out.concat(free)
}

// A single coloured triangle buffer for all hanging textiles in town.
export function textiles(grid,cells,height,plans,triangle){
 const quad=(a,b,c,d,color,mode=0)=>{triangle(a,b,c,color,mode);triangle(a,c,d,color,mode)}
 const shaded=new Set()
 const colors=[0xb6453b,0xe9ae49,0x447b83,0xf8efd4,0x658653,0xcc6746]
 for(const {a,b,i,j,hooks} of crossings(grid,cells)){
  const hook=(s,t)=>{
   if(hooks){
    const v=hooks[s===a?0:1]
    return [v.x,height[s]+Math.min(3,cells[a].h,cells[b].h)*.5+.015,v.z]
   }
   const l=grid.lots[s],k=l.neighbors.indexOf(t)
   const u=l.corners[(k+1)%4],v=l.corners[(k+2)%4]
   return [(u.x+v.x)/2,height[s]+Math.min(3,cells[a].h,cells[b].h)*.5-.035,(u.z+v.z)/2]
  }
  const p=hook(a,i),q=hook(b,j),flags=(grid.lots[i].col+grid.lots[i].row)%6<3
  const len=Math.hypot(p[0]-q[0],p[2]-q[2])
  if(len<.2||Math.abs(p[1]-q[1])>len*.35)continue
  const n=Math.max(3,Math.round(len*(flags?4:6))),sag=Math.min(Math.min(cells[a].h,cells[b].h)===1?.092:.18,.052+len*.044)
  const point=(t,h=0)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t-sag*t*(1-t)*4-h,p[2]+(q[2]-p[2])*t]
  for(let k=0;k<n;k++){
   const t=k/n,u=(k+1)/n,m=(k+.5)/n
   quad(point(t),point(u),point(u,.012),point(t,.012),0x534233)
   const cable=t=>{
    const v=point(t)
    v[0]+=(q[2]-p[2])*.012/len;v[2]-=(q[0]-p[0])*.012/len
    return v
   }
   quad(point(t),point(u),cable(u),cable(t),0x604a35)
   const l=t+.16/n,r=u-.16/n,c=colors[(i+k)%colors.length]
   // A shallow fold catches light even when viewed from overhead.
   const hem=(t,h)=>{
    const v=point(t,h),wind=h*(.56+.14*Math.sin(13*t+i))/len
    v[0]+=(q[2]-p[2])*wind;v[2]-=(q[0]-p[0])*wind
    return v
   }
   // Tiny faceted bulbs and daytime fabric share the cable and batch.
   const bulb=point(m,.035),top=point(m,.003),bottom=point(m,.069)
   const rim=[[.032,0],[0,.032],[-.032,0],[0,-.032]].map(([x,z])=>[bulb[0]+x,bulb[1],bulb[2]+z])
   for(let j=0;j<4;j++){
    const u=rim[j],v=rim[(j+1)%4],light=k%3?0xffd27a:0xff9953
    triangle(top,u,v,light,2);triangle(v,u,bottom,light,2)
   }
   if(n>=6&&Math.abs(m-.5)<=1.01/n){
    // A continuous two-colour banner in the middle of a long crossing.
    quad(point(t),point(u),hem(u,.125),hem(t,.125),colors[i%3],1)
    quad(hem(t,.125),hem(u,.125),hem(u,.15),hem(t,.15),0xffe5a3,1)
   }else if(flags){
    quad(point(l),point(r),hem(r,.105),hem(l,.105),c,1)
    quad(hem(l,.105),hem(r,.105),hem(r,.14),hem(l,.14),colors[(i+k+2)%6],1)
   }else triangle(point(l),point(r),hem(m,.116),c,1)
  }
 }
 for(const {lots,centre} of plans){
  let count=0
  for(const i of lots){
   if(lots.length>1&&(i===centre||count>=Math.ceil(lots.length/5)))continue
   const l=grid.lots[i],sides=[]
   l.neighbors.forEach((j,k)=>{if(support(cells,j))sides.push(k)})
   const side=sides.find(k=>sides.includes((k+1)%4))
   if(side==null||count&&random(i+22)<.55)continue
   shaded.add(i);count++
   const corner=k=>{
    const v=l.corners[(side+k)%4]
    return [v.x,height[i]+.442+(k===2?.045:0),v.z]
   }
   const a=corner(1),b=corner(2),c=corner(3)
   const multi=random(centre+5)<.48
   const mix=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t)
   const fold=t=>{
    const p=mix(a,c,t)
    p[1]-=.31*t*(1-t)
    return p
   }
   for(let k=0;k<6;k++){
    const p=fold(k/6),q=fold((k+1)/6),r=mix(b,p,.62),s=mix(b,q,.62)
    r[1]-=.043;s[1]-=.043
    const color=multi?colors[(i+k)%6]:k%2?0xf3dfb8:0xfff0d4
    triangle(b,r,s,color);quad(r,p,q,s,color)
   }
  }
 }
 return shaded
}
