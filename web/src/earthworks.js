import {distance,heading,mix,move} from './stroke.js'

// A cross section touches the high bank and stays level out to the
// retaining face. Both adjacent bays use the very same end points.
export function roadbed(q,sample){
 const high=(a,b)=>{
  const m=mix(a,b)
  return Math.max(sample(a.x,a.z),sample(b.x,b.z),sample(m.x,m.z))
 }
 return [high(q[0],q[3]),high(q[1],q[2])]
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
   under.set(q,{x:o.x,z:o.z,deck:y})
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
