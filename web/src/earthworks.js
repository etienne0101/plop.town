import {distance,heading,mix,move,project} from './stroke.js'

// A cross section touches the high bank and stays level out to the
// retaining face. Both adjacent bays use the very same end points.
export function roadbed(q,sample,wet){
 const high=(a,b)=>{
  const m=mix(a,b)
  const y=Math.max(sample(a.x,a.z),sample(b.x,b.z),sample(m.x,m.z))
  return y+(wet&&wet(m.x,m.z)?.235:0)
 }
 return [high(q[0],q[3]),high(q[1],q[2])]
}

// Footways climb a steep bay on steps instead of a ramp.
export const onFoot=id=>id==='pedestrian'||id==='path'
export const stepped=([a,b],q,slope=.2)=>Math.abs(b-a)>slope*distance(mix(q[0],q[3]),mix(q[1],q[2]))
// A flight between u0 and u1: level treads, upright risers and a low stone
// string along each side.
export function flight(at,deck,[u0,u1],{tread,wall,colors:[light,dark,edge]}){
 const level=u=>deck[0]+(deck[1]-deck[0])*u,rise=level(u1)-level(u0)
 const n=Math.max(1,Math.round(Math.abs(rise)/.05)),s=.075
 const xyz=(p,y)=>[p.x,y,p.z]
 for(let k=0;k<n;k++){
  const a=u0+(u1-u0)*k/n,b=u0+(u1-u0)*(k+1)/n,y=Math.max(level(a),level(b))+.03
  const low=rise>0?a:b
  tread([at(a,s),at(b,s),at(b,1-s),at(a,1-s)],y,k%2?light:dark)
  wall([xyz(at(low,s),y-Math.abs(rise)/n-.02),xyz(at(low,1-s),y-Math.abs(rise)/n-.02),xyz(at(low,1-s),y),xyz(at(low,s),y)],edge)
  for(const [v,w] of [[0,s],[1,1-s]]){
   const top=u=>level(u)+.095
   wall([xyz(at(a,v),top(a)),xyz(at(b,v),top(b)),xyz(at(b,w),top(b)),xyz(at(a,w),top(a))],0xe0d3b8)
   wall([xyz(at(a,w),level(a)-.03),xyz(at(b,w),level(b)-.03),xyz(at(b,w),top(b)),xyz(at(a,w),top(a))],0xb5a78c)
   wall([xyz(at(a,v),level(a)),xyz(at(b,v),level(b)),xyz(at(b,v),top(b)),xyz(at(a,v),top(a))],0xbfb196)
  }
 }
}

// Build the downhill shoulder and timber safety rails in the same static
// mesh as the road. Keep the outer kerb continuous around a hairpin.
export function embankment(at,deck,sample,wall,steps,cap=false){
 const xyz=(p,h)=>[p.x,h,p.z]
 const height=u=>deck[0]+(deck[1]-deck[0])*u
 for(const side of cap?[0]:[0,1]){
  const edge=u=>{
   const p=at(u,side),opposite=at(u,1-side),y=height(u)+.021
   const n=heading(opposite,p),drop=y-sample(p.x,p.z)
   const toe=move(p,n,Math.max(.018,Math.min(.14,drop*.48)))
   const rail=move(p,n,-.028)
   return {p,y,drop,toe,rail,n}
  }
  let a=edge(0)
  const post=s=>{
   const {rail:p,n,y}=s
   const v=[0,1,2,3].map(k=>move(p,n+Math.PI*(.25+k/2),.022))
   for(let j=0;j<4;j++){
    const b=v[j],c=v[(j+1)%4]
    wall([xyz(b,y),xyz(c,y),xyz(c,y+.125),xyz(b,y+.125)],j%2?0x755036:0x956d45)
   }
   wall(v.map(p=>xyz(p,y+.125)),0xd3b184)
  }
  for(let k=0;k<steps;k++){
   const b=edge((k+1)/steps)
   if(Math.max(a.drop,b.drop)>.028){
    const foot=s=>xyz(s.toe,sample(s.toe.x,s.toe.z)-.025)
    wall([foot(a),foot(b),xyz(b.p,b.y),xyz(a.p,a.y)],k%2?0xa1937a:0x968973)
    wall([xyz(a.p,a.y-.033),xyz(b.p,b.y-.033),xyz(b.p,b.y),xyz(a.p,a.y)],0xd5c4aa)
   }
   // Stop the fence where the grade levels off or changes side.
   if((a.drop+b.drop)/2>.075&&distance(a.rail,b.rail)>.005){
    post(a)
    if(k===steps-1||b.drop<=.075)post(b)
    for(const h of [.043,.091]){
     const end=(s,y,offset=0)=>xyz(move(s.rail,s.n,offset),s.y+y)
     wall([end(a,h),end(b,h),end(b,h+.021),end(a,h+.021)],0x8b5732)
     wall([end(a,h+.021),end(b,h+.021),end(b,h+.021,.019),end(a,h+.021,.019)],0xc49867)
    }
   }
   a=b
  }
 }
}

// Find a covered chord through a ridge. The first and last bays can
// themselves be the portals. A plain incline never counts as a tunnel.
export function boreThrough(shapes,errors,sample,climb,manual=false){
 const n=shapes.length
 if(n<2)return
 const edge=(q,j)=>mix(q[j],q[3-j])
 const heights=[],lengths=[0]
 let lo=Infinity,hi=-Infinity
 for(let k=0;k<=n;k++){
  const p=k===n?edge(shapes[n-1],1):edge(shapes[k],0)
  const y=sample(p.x,p.z)
  heights.push(y);lo=Math.min(lo,y);hi=Math.max(hi,y)
  if(k)lengths.push(lengths[k-1]+distance(edge(shapes[k-1],0),p))
 }
 const minimum=manual?.15:.32
 if(hi-lo<minimum)return
 const left=errors.indexOf('Too steep'),right=errors.lastIndexOf('Too steep')+1
 const trySpan=(i,j)=>{
  const span=lengths[j]-lengths[i],rise=heights[j]-heights[i]
  if(span<1.2||Math.abs(rise)>span*climb)return
  const deck=s=>heights[i]+(s-lengths[i])*rise/span
  let cover=0
  for(let k=i;k<j;k++){
   const v=heights[k]-deck(lengths[k])
   if(v<-.025)return
   cover=Math.max(cover,v)
  }
  if(cover<minimum)return
  const under=new Map()
  for(let k=i;k<j;k++){
   const q=shapes[k],o=mix(edge(q,0),edge(q,1))
   const y=deck((lengths[k]+lengths[k+1])/2)
   if(sample(o.x,o.z)<y-.025)return
   // Keep both end elevations recoverable even when the next bay is removed.
   under.set(q,{x:o.x,z:o.z,deck:y,halfRise:(deck(lengths[k+1])-deck(lengths[k]))/2})
  }
  return under
 }
 // Try the toes of the steep slopes first. Uneven foothills may
 // require moving one portal down a few more sections.
 if(left>=0){
  for(let extra=0;extra<=6;extra++)for(let a=0;a<=extra;a++){
   const i=left-a,j=right+extra-a
   if(i<0||j>n)continue
   const span=trySpan(i,j)
   if(span)return span
  }
 }
 const under=trySpan(0,n)
 if(!under)return
 // Leave the approaches above ground on a wide valley floor.
 const gap=k=>heights[k]-heights[0]-(heights[n]-heights[0])*lengths[k]/lengths[n]
 let i=0,j=n
 while(i+2<j&&gap(i+1)<.025&&(left<0||i<left))i++
 while(i+2<j&&gap(j-1)<.025&&j>right)j--
 return trySpan(i,j)??under
}

// Follow the same swept edges as the road. A lighter cap catches the
// light over the two handrails. Leave open bays at street junctions.
export function timberSpan(at,deck,grid,lot,put,landings,quays=[]){
 const [y,end]=deck
 const beam=(a,b,h,k,height,depth,color,main=false)=>{
  const m=mix(a,b),w=distance(a,b)
  put(0,m.x,(h+k)/2,m.z,Math.hypot(w,k-h)+.013,height,depth,color,-heading(a,b),Math.atan2(k-h,w),main)
 }
 // Railings leave the way free where a pier lands and along a quay.
 const open=(a,b)=>landings?.some(p=>distance(p,project(p,a,b))<.154)||quays.some(([p,q])=>[a,b].some(v=>distance(v,project(v,p,q))<.5))
 for(const u of [0,1]){
  const m=at(u,.5)
  if(lot.neighbors[u?0:2]>=0||lot.links?.length||!grid.wet(m.x,m.z))continue
  const a=at(u,0),b=at(u,1),h=deck[u]
  beam(a,b,h-.061,h-.061,.088,.064,0x805232,true)
  if(open(a,b))continue
  beam(a,b,h+.078,h+.078,.022,.023,0x95643e)
  beam(a,b,h+.144,h+.144,.026,.044,0xd29c61,true)
  put(0,m.x,h+.023,m.z,.04,.151,.04,0x75482f,-heading(a,b))
 }
 for(const side of [0,1]){
  const point=u=>move(at(u,side),heading(at(u,side),at(u,1-side)),.028)
  const a=point(0),b=point(1),span=distance(a,b)
  const steps=Math.max(2,Math.ceil(span/.33))
  const level=u=>y+(end-y)*u
  const arch=u=>level(u)-.09-.15*(2*u-1)**2
  for(let j=0;j<=steps;j++){
   const u=j/steps,p=point(u),h=level(u)
   if(j===0||j===steps)put(0,p.x,h-.64,p.z,.081,.67,.081,0x735039,-heading(a,b),0,true)
   if(!j)continue
   const v=(j-1)/steps,q=point(v),l=level(v)
   beam(q,p,l-.055,h-.055,.08,.072,0x875939,true)
   beam(q,p,arch(v),arch(u),.048,.057,0xa47244,true)
   const other=grid.space.at(at((u+v)/2,side?1.04:-.04))
   if(other?.road||open(q,p))continue
   for(const [r,z] of j===1?[[q,l],[p,h]]:[[p,h]])put(0,r.x,z+.023,r.z,.04,.151,.04,0x75482f,-heading(a,b))
   beam(q,p,l+.078,h+.078,.022,.023,0x95643e)
   beam(q,p,l+.144,h+.144,.026,.044,0xd29c61,true)
  }
 }
}
