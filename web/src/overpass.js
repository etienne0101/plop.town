import {S} from './land.js'
import {isStreet} from './streets.js'
import {chord,waterfront} from './waterfront.js'

// Start with the shallowest feasible ramps, keeping some grade in reserve
// to round their ends. Relax curvature without lowering any clearance.
export function smoothProfile(points,limit){
 const n=points.length-1,base=points.map(p=>p.deck),s=[0]
 for(let i=1;i<=n;i++)s.push(s[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z))
 let required=0
 for(let i=0;i<=n;i++){
  if(i)required=Math.max(required,(base[i]-base[0])/s[i])
  if(i<n)required=Math.max(required,(base[i]-base[n])/(s[n]-s[i]))
 }
 if(required>limit+1e-9)return false
 const grade=Math.min(limit,required*1.42)
 const y=base.slice(),step=s.map((v,i)=>i?(v-s[i-1])*grade:0)
 for(let i=1;i<=n;i++)y[i]=Math.max(y[i],y[i-1]-step[i])
 for(let i=n-1;i>=0;i--)y[i]=Math.max(y[i],y[i+1]-step[i+1])
 // Minimise the second differences. Virtual level samples at both ends
 // ease the transition to the street. Alternate directions for symmetry.
 for(let pass=0;pass<360;pass++){
  for(let j=1;j<n;j++){
   const i=pass%2?n-j:j
   const low=Math.max(base[i],y[i-1]-step[i],y[i+1]-step[i+1])
   const high=Math.min(y[i-1]+step[i],y[i+1]+step[i+1])
   const target=(4*(y[i-1]+y[i+1])-y[Math.max(0,i-2)]-y[Math.min(n,i+2)])/6
   y[i]=Math.max(low,Math.min(high,target))
  }
 }
 for(let i=1;i<n;i++)points[i].deck=y[i]
 return true
}

const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
// Turn the last few metres into the incoming road, even on a skew grid.
function landing(grid,cells,lot,ux,uz){
 const options=[...lot.neighbors,...(cells[lot.i]?.oblique??[])]
 let best=.65,bend=0
 for(const i of options){
  if(!elevatedRoad(cells[i]?.id))continue
  const l=grid.lots[i],x=lot.x-l.x,z=lot.z-l.z
  const dot=x*ux+z*uz,score=dot/Math.hypot(x,z)
  if(score>best){best=score;bend=(ux*z-uz*x)/dot}
 }
 return bend
}

export const elevatedRoad=id=>isStreet(id)&&!waterfront(id)
// Only separate a through crossing. Junctions, shared stretches and short
// strokes remain connected at street level. Use a short span on long runs.
const rank={path:1,pedestrian:1,cycleway:1,roman:2,avenue:3,boulevard:4}
export function automaticCrossing(c,grid,a,b,id,sample,rules,ground){
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
 if(len<4||!rank[id]||!a.open||!b.open||c.cells[a.i]?.fly||c.cells[b.i]?.fly)return ground
 const run=chord(grid,a,b)
 if(run.at(-1)?.lot!==b)return ground
 let first=-1,last=-1,larger=true
 for(let j=1;j<run.length-1;j++){
  const lot=run[j].lot,old=c.cells[lot.i]
  if(!old)continue
  if(!rank[old.id]||old.fly||first>=0&&j!==first+1)return ground
  let left=false,right=false
  for(const i of [...lot.neighbors,...old.oblique??[]]){
   if(!rank[c.cells[i]?.id])continue
   if(old.id==='boulevard'&&c.cells[i].id==='boulevard'&&
    (run[j-1].lot.i===i||run[j+1].lot.i===i))continue
   const p=grid.lots[i],x=p.x-lot.x,z=p.z-lot.z
   const side=(dx*z-dz*x)/len
   if(Math.abs(side)<.52*Math.hypot(x,z))return ground
   if(side>0)left=true
   else right=true
  }
  if(!left||!right)return ground
  if(first<0)first=j
  last=j
  larger&&=rank[old.id]>rank[id]
 }
 if(first<0)return ground
 const distance=l=>Math.hypot(l.x-a.x,l.z-a.z)
 const start=distance(run[first].lot),end=distance(run[last].lot)
 if(start<2||len-end<2)return ground
 let from=a,to=b,approaches=0,outside={}
 // Keep the original diagonal links on either side of the ramps.
 const path=ground.path
 if(path&&start+len-end>9){
  const lo=path.indexOf(run[first].lot.i),hi=path.indexOf(run[last].lot.i)
  if(lo<0||hi<lo)return ground
  let i=lo,j=hi
  while(i>0&&start-distance(grid.lots[path[i]])<3.8)i--
  while(j+1<path.length&&distance(grid.lots[path[j]])-end<3.8)j++
  from=grid.lots[path[i]];to=grid.lots[path[j]]
  if(c.cells[from.i]||c.cells[to.i])return ground
  for(let k=0;k<path.length;k++)if(k<i||k>j){
   const key=path[k]
   if(c.cells[key]||!ground.patch[key])return ground
   outside[key]=ground.patch[key];approaches++
  }
 }
 const plan=overpass(c,grid,from,to,id,rules.span,sample,{...rules,allowTunnel:larger})
 if(!plan.deck||!plan.patch[run[first].lot.i]||!plan.patch[run[last].lot.i]||!plan.deck.points.some(p=>p.under))return ground
 if(approaches){
  for(const lot of [from,to]){
   const links=ground.patch[lot.i]?.oblique?.filter(i=>outside[i])
   if(links?.length)plan.patch[lot.i].oblique=links
  }
  Object.assign(plan.patch,outside)
  plan.approaches=approaches
 }
 return plan
}

// Boulevard tools select corners. Try the two parallel rows facing
// inwards at both ends before giving up on a blocked double-width route.
export function boulevardCrossing(c,grid,start,end,sample,rules,ground){
 if(!ground.error||ground.patch)return ground
 const dx=end.x-start.x,dz=end.z-start.z
 if(Math.hypot(dx,dz)<5)return ground
 const rows=(p,sign)=>p.faces.map(i=>grid.lots[i]).filter(l=>l.open&&!c.cells[l.i]&&
  sign*((l.x-p.x)*dx+(l.z-p.z)*dz)>0)
 const side=(p,l)=>(l.x-p.x)*dz-(l.z-p.z)*dx
 for(const a of rows(start,1))for(const b of rows(end,-1)){
  if(side(start,a)*side(end,b)<0)continue
  const plan=automaticCrossing(c,grid,a,b,'boulevard',sample,rules,ground)
  if(plan.deck)return plan
 }
 return ground
}

// A minor road can stay at grade inside a ridge. Require headroom across
// the full road width, and reject hanging portals and any exposed span.
function tunnelProfile(points,sample,width,grade){
 const a=points[0],b=points.at(-1),len=Math.hypot(b.x-a.x,b.z-a.z)
 if(Math.abs(b.deck-a.deck)>len*grade)return false
 const u=(b.x-a.x)/len,v=(b.z-a.z)/len
 for(let k=1;k<points.length-1;k++){
  const {x,z,under}=points[k],y=a.deck+(b.deck-a.deck)*k/(points.length-1)
  for(const s of [-.48,0,.48]){
   const cover=sample(x-s*v*width,z+s*u*width)-y
   if(cover<(under?.46:-.06))return false
  }
 }
 points.forEach((p,k)=>p.deck=a.deck+(b.deck-a.deck)*k/(points.length-1))
 return true
}

export function overpass(c,grid,a,b,id,span,sample,{bridgeGrade=25,stoneLimit=13,greenway=false,allowTunnel=false}={}){
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
 if(len<2||!a.open||!b.open)return {error:'Choisis deux appuis libres et plus éloignés.'}
 if(len*S>span)return {error:'Portée maximale · '+span+' m'}
 const run=chord(grid,a,b)
 if(run.at(-1)?.lot!==b)return {error:'Tracé hors de la cité.'}
 const n=Math.ceil(len*4),step=len/n,grade=bridgeGrade/100,width=id==='boulevard'?(greenway?2:1.36):id==='path'?.72:id==='pedestrian'?.56:1
 // Centre a green boulevard over the shared boundary of two rows.
 // Prefer the side already carrying a boulevard at either landing.
 const points=[],patch={},fly='p'+a.i+'-'+b.i
 const ends=new Set([a.i,b.i])
 const nearby=new Set()
 for(const {lot} of run)for(const p of lot.corners)for(const i of p.faces)nearby.add(grid.lots[i])
 function nearest(x,z){
  let best=Infinity,id=-1
  for(const l of nearby){
   const d=(x-l.x)**2+(z-l.z)**2
   if(d<best){best=d;id=l.i}
  }
  return id
 }
 const error='Allonge les rampes · pente maximale '+bridgeGrade+' %'
 for(const {lot} of run){
  const old=c.cells[lot.i]
  if(old&&(!elevatedRoad(old.id)||old.fly)||!greenway&&c.field.water[lot.r])return {error:'Passage occupé ou sur l’eau.'}
  const base=id==='boulevard'?'roman':id
  patch[lot.i]={...(old??{id:ends.has(lot.i)?base:'span',h:1,vertical:Math.abs(dz)>Math.abs(dx)}),fly,added:!old}
 }
 let start=a,end=b
 if(greenway){
  const sideLot=(l,s)=>l.neighbors.map(i=>grid.lots[i]).find(p=>p?.open&&
   s*((p.z-l.z)*dx-(p.x-l.x)*dz)>.69*len&&(!c.cells[p.i]||elevatedRoad(c.cells[p.i].id)&&!c.cells[p.i].fly))
  const pairs=[1,-1].map(s=>[sideLot(a,s),sideLot(b,s)]).filter(row=>row.every(Boolean))
  const score=row=>row.reduce((n,p)=>n+Number(c.cells[p.i]?.id==='boulevard'),0)
  if(!pairs.length)return {error:'Il faut deux cases libres à chaque extrémité.'}
  const [u,v]=pairs.sort((x,y)=>score(y)-score(x))[0]
  const mid=(p,q)=>({x:(p.x+q.x)/2,z:(p.z+q.z)/2})
  start=mid(a,u);end=mid(b,v)
  for(const l of [a,u,b,v]){
   ends.add(l.i)
   patch[l.i]={...(c.cells[l.i]??{id:'cycleway',h:1}),fly,added:!c.cells[l.i]}
  }
 }
 const left=landing(grid,c.cells,a,dx/len,dz/len),right=landing(grid,c.cells,b,-dx/len,-dz/len)
 const reach=Math.min(2.2,len*.45)
 const inset=d=>d*Math.max(0,1-d/reach)**2
 // Sample both edges too, including at very oblique crossings.
 for(let k=0;k<=n;k++){
  const offset=left*inset(k*step)-right*inset((n-k)*step)
  const x=start.x+(end.x-start.x)*k/n-offset*dz/len,z=start.z+(end.z-start.z)*k/n+offset*dx/len
  let floor=sample(x,z),under=false
  for(const side of greenway?[-.49,-.25,0,.25,.49]:[-.49,0,.49]){
   const u=x-side*width*dz/len,v=z+side*width*dx/len
   const i=nearest(u,v),old=c.cells[i]
   if(!greenway&&i>=0&&c.field.water[grid.lots[i].r])return {error:'Passage occupé ou sur l’eau.'}
   if(old&&(!elevatedRoad(old.id)||old.fly))return {error:'Le tablier touche une construction.'}
   if(greenway&&i>=0&&!patch[i]&&Math.abs(side)===.25)
    patch[i]={...(old??{id:'span',h:1}),fly,added:!old}
   if(!ends.has(i)&&old)under=true
   if(k&&k<n)floor=Math.max(floor,sample(u,v))
  }
  const ramp=Math.min(k,n-k)*step
  points.push({x,z,deck:floor+(under?.43:(greenway?.28:.10)*ease(ramp/2.6)),under})
 }
 const tunnel=allowTunnel&&tunnelProfile(points,sample,width,grade)
 if(!tunnel&&!smoothProfile(points,grade))return {error}
 const kind=tunnel||len<=stoneLimit?'stone':'wood'
 const deck={points,id:greenway?'cycleway':id,width,kind,a:a.i,b:b.i}
 if(tunnel)deck.tunnel=true
 patch[a.i].over=deck
 patch[b.i].back=a.i
 return {deck,patch,kind,count:Math.ceil(len)}
}

// Adjacent strips share their cross section, including the curb and the
// centre line. This avoids gaps and overlapping planks at changes of slope.
export function drawOverpass({points,width,id,kind,covered,tunnel},sample,put){
 const stone=kind!=='wood',rail=stone?0xa38f79:0x67442f
 const vertices=[],colors=[],n=points.length-1
 const frames=points.map((p,k)=>{
  const a=points[Math.max(0,k-1)],b=points[Math.min(n,k+1)]
  const d=Math.hypot(b.x-a.x,b.z-a.z),u=(b.x-a.x)/d,v=(b.z-a.z)/d
  const fade=ease(Math.min(k,n-k)/Math.min(5,n/2))
  const half=id==='cycleway'&&width<2?.48+(width/2-.48)*fade:width/2
  return (offset,h=0)=>{
   const x=p.x-offset*v*half,z=p.z+offset*u*half
   const surface=sample(x,z)
   const approach=tunnel&&sample(p.x,p.z)-p.deck<=.105
   const y=approach?Math.max(surface,p.deck):p.deck+(1-fade)*(surface-sample(p.x,p.z))
   return [x,y+.009+h,z]
  }
 })
 function panel(a,b,c,d,color){
  for(const p of [a,b,c,b,d,c]){vertices.push(...p);colors.push(...color)}
 }
 const trim=stone?[.39,.315,.238]:[.195,.089,.04]
 if(tunnel){
  // Recess the dark soffit behind a segmented cut-stone arch. The ridge
  // itself occludes traffic between the two portal mouths.
  for(const sign of [1,-1]){
   const cover=i=>sample(points[i].x,points[i].z)-points[i].deck
   let k=sign===1?1:n-1
   while((n/2-k)*sign>2&&cover(k+sign)<.105)k+=sign
   let end=k+sign
   while((n/2-end)*sign>0&&cover(end)<.49)end+=sign
   const f=frames[k],back=frames[k+sign],lip=frames[k-sign],buried=frames[end]
   const shade=[.024,.026,.033],edge=[.32,.29,.25]
   // Blend the crown into the hillside with a tapered earth bank, leaving
   // the stone ring and the short wing walls exposed.
   const bank=[.21,.28,.099],cap=[.27,.34,.128]
   const toe=(frame,s)=>{
    const p=frame(1.85*s)
    p[1]=sample(p[0],p[2])-.05
    return p
   }
   for(const s of [-1,1]){
    panel(f(s*.84,-.04),f(s*1.18,-.04),f(s*.84,.19),f(s*1.18,.19),trim)
    panel(f(s*1.18,-.04),lip(s*1.38,-.04),f(s*1.18,.19),lip(s*1.38,.05),edge)
    panel(f(s*1.18,-.15),back(s*1.18,-.15),f(s*1.18,.19),back(s*1.18,.19),edge)
    panel(toe(back,s),toe(buried,s),back(s*1.18,.19),buried(s*1.18,.19),bank)
    panel(f(s*1.18,-.02),toe(back,s),f(s*1.18,.19),back(s*1.18,.19),bank)
    panel(f(s*.84,0),back(s*.84,0),f(s*.84,.19),back(s*.84,.19),shade)
    panel(back(0,0),back(s*.84,0),back(0,.19),back(s*.84,.19),shade)
   }
   const arc=(point,j,outer)=>point(Math.cos(j*Math.PI/11)*(outer?1.18:.84),.19+Math.sin(j*Math.PI/11)*(outer?.29:.20))
   for(let j=0;j<11;j++){
    panel(arc(f,j),arc(f,j+1),arc(f,j,true),arc(f,j+1,true),j%2?trim:[.50,.43,.33])
    panel(arc(f,j,true),arc(f,j+1,true),arc(back,j,true),arc(back,j+1,true),edge)
    panel(arc(back,j,true),arc(back,j+1,true),arc(buried,j,true),arc(buried,j+1,true),cap)
    panel(arc(f,j),arc(f,j+1),arc(back,j),arc(back,j+1),shade)
    panel(back(0,.19),arc(back,j),back(0,.19),arc(back,j+1),shade)
   }
  }
 }
 for(let k=1;k<=n;k++){
  const a=frames[k-1],b=frames[k]
  if(covered&&!tunnel){
   for(const s of [-1,1]){
    panel(a(s*1.08,.422),a(0,.537),b(s*1.08,.422),b(0,.537),k%2?[.09,.146,.17]:[.11,.17,.19])
    if((k-1)%4===0||k===n){
     const [x,y,z]=(k===n?b:a)(s*.92)
     put(0,x,y,z,.042,.445,.042,0x365349)
    }
   }
  }
  const strip=(l,r,color,h=0)=>panel(a(l,h),a(r,h),b(l,h),b(r,h),color)
  if(id==='cycleway'){
   const t=k%2?1:.97
   const pink=[.63*t,.435*t,.394*t],walk=[.46,.43,.39]
   strip(-.025,.025,[.90,.74,.69])
   for(const sign of [-1,1]){
    const band=(l,r,col,h)=>sign>0?strip(l,r,col,h):strip(-r,-l,col,h)
    band(.025,.53,pink)
    band(.53,.56,[.36,.29,.25])
    band(.56,1,walk)
   }
   if(k<n){
    const joint=f=>{const x=a(f),y=b(f);return y.map((v,j)=>v+(x[j]-v)*.03+(j===1?.002:0))}
    for(const s of [-1,1])panel(joint(.026*s),joint(.53*s),b(.026*s,.002),b(.53*s,.002),[.49,.33,.30])
   }
  }else if(stone){
   strip(-.71,.71,[.39,.35,.29])
   for(const sign of [-1,1]){
    const band=(l,r,col)=>sign>0?strip(l,r,col):strip(-r,-l,col)
    band(.71,.75,[.275,.23,.18])
    band(.75,.79,[.78,.69,.53])
    band(.79,1,k%2?[.66,.56,.415]:[.63,.53,.39])
   }
  }else strip(-1,1,k%2?[.47,.245,.103]:[.41,.21,.088])
  if(tunnel)continue
  panel(a(1,-.086),a(-1,-.086),b(1,-.086),b(-1,-.086),trim)
  for(const s of [-1,1]){
   const l=s>0?b:a,r=s>0?a:b
   panel(l(s,.005),r(s,.005),l(s,-.086),r(s,-.086),trim)
   const railHeight=i=>.025+.106*ease(Math.min(i,n-i)/4)
   const [x,y,z]=a(s*.96,railHeight(k-1)),[X,Y,Z]=b(s*.96,railHeight(k))
   const dx=X-x,dz=Z-z,dy=Y-y,angle=Math.atan2(-dz,dx)
   put(0,(x+X)/2,(y+Y)/2-.016,(z+Z)/2,Math.hypot(dx,dy,dz)+.009,.032,.034,rail,angle,Math.atan2(dy,Math.hypot(dx,dz)))
   const floor=y-railHeight(k-1)
   if(k%2&&k>1&&k<n)put(0,x,floor-.018,z,.041,y-floor+.019,.041,rail,angle)
   if(k===2||k===n-1){
    const [u,h,v]=frames[k===2?1:n-1](s*.96)
    put(0,u,h-.012,v,.071,.105,.071,stone?0xb4a895:rail,angle)
    put(0,u,h+.093,v,.083,.017,.083,0xd3be98,angle)
   }
   const ground=sample(x,z)
   if(id!=='bridge'&&k%6===1&&floor-ground>.14&&!points.slice(Math.max(0,k-4),k+3).some(r=>r.under))
    put(0,x,ground-.03,z,.108,floor-ground,.106,stone?0x998775:rail,angle)
  }
 }
 return {vertices,colors}
}
