import {designFor,partStyle} from './designs.js'
import {dirs,N} from './land.js'
import {chord,drawDeck} from './waterfront.js'
import {berth,portOf,approach} from './ports.js'
import {raster} from './mesh.js'
import {styles,options,arcadeFamily} from './styles.js'
import {manors} from './households.js'
import {usableFloors} from './commerce.js'

export const marineTool=(id,free)=>id==='marina'||free&&(id==='port'||id==='quay')
// On a small screen a tap anywhere near a pontoon should join the
// centreline. Project within the picked parcel to keep chord ownership.
export function pierPoint(cell,hit){
 let best=.32,point=hit
 for(const {p,q} of cell?.piers??[]){
  const dx=q.x-p.x,dz=q.z-p.z
  const t=Math.min(.99999,Math.max(.00001,((hit.x-p.x)*dx+(hit.z-p.z)*dz)/(dx*dx+dz*dz||1)))
  const x=p.x+t*dx,z=p.z+t*dz,d=Math.hypot(x-hit.x,z-hit.z)
  if(d<best){best=d;point={x,z,i:hit.i}}
 }
 return point
}
export function pierPlan(c,grid,a,b,id,sample){
 const run=chord(grid,a,b),water=c.field.water,patch={}
 const distance=Math.hypot(a.x-b.x,a.z-b.z)
 if(distance<.65||run.length<2||run.at(-1).lot.i!==b.i)return {error:'Choisis deux points distincts sur la rive ou l’eau.'}
 const main=portOf(c),base=main==null?null:c.cells[main]
 const channel=base?approach(c,main):[]
 const near=l=>l.corners.some(p=>p.faces.some(i=>c.cells[i]?.id===id))
 const marina=id==='marina'
 const shore=l=>l.open||l.bank||marina&&(l.gentle||l.stair||
  l.corners.some(p=>p.faces.some(i=>grid.lots[i]?.open)))
 const coastal=l=>{
  if(!marina)return dirs.some(d=>[1,2,3].some(k=>water[l.r+k*d]))
  for(let x=-5;x<=5;x++)for(let z=-5;z<=5;z++)
   if(x*x+z*z<=25&&water[l.r+x+N*z])return true
  return false
 }
 const entry=run.find(({lot})=>shore(lot)&&coastal(lot))
 const bank=marina&&run.some(({lot})=>water[lot.r]&&lot.corners.some(p=>p.faces.some(i=>grid.lots[i]?.open||grid.lots[i]?.bank)))
 if(!entry&&!bank&&!run.some(({lot})=>near(lot)))return {error:'Relie la digue à la rive ou à un quai existant.'}
 const blocked=new Set(run.filter(({lot})=>water[lot.r]).map(({lot})=>lot.r))
 const anchor=id==='port'&&main==null?run.find(({lot})=>berth(c,lot,blocked)):null
 if(id==='port'&&(main==null?!anchor:!run.some(({lot})=>near(lot))))return {error:'Pars du port ou d’une rive navigable.'}
 const root=main??anchor?.lot.i
 const at=t=>{
  const x=a.x+t*(b.x-a.x),z=a.z+t*(b.z-a.z)
  return {x,z,deck:sample(x,z)+.09}
 }
 for(const [j,{lot:l,t,end}] of run.entries()){
  const old=c.cells[l.i]
  if(old&&(old.id!==id||!marina&&j&&j!==run.length-1))return {error:'Une construction occupe ce tracé.'}
  if(!water[l.r]&&!(shore(l)&&coastal(l)))return {error:marina?'Reste près de la rive ou prolonge un ponton.':'Reste à moins de trois cases de la rive.'}
  if(water[l.r]&&channel.some(p=>raster(p.x,p.z)===l.r))return {error:'Laisse libre le chenal du port.'}
  const p=at(t),q=at(end),mid=at((t+end)/2)
  if(old&&id==='port'&&!old.piers)continue
  if(old?.piers?.some(s=>Math.hypot(s.p.x-p.x,s.p.z-p.z,s.q.x-q.x,s.q.z-q.z)<.02||
   Math.hypot(s.q.x-p.x,s.q.z-p.z,s.p.x-q.x,s.p.z-q.z)<.02))continue
  const pier={p,q,wet:!!water[l.r]}
  // Reuse a saved joint height when an extension starts on the same slope.
  if(marina)for(const v of [p,q])for(const s of old?.piers??[])for(const w of [s.p,s.q])
   if(Math.hypot(w.x-v.x,w.z-v.z)<.03)v.deck=w.deck
  const cell=patch[l.i]={id,h:1,...old,piers:[...old?.piers??[],pier]}
  if(id==='port'){
   if(!old)Object.assign(cell,l.i===root?berth(c,l,blocked):{wing:root,shore:l.r})
  }else if(id==='quay')cell.point??=mid
 }
 if(!Object.keys(patch).length)return {error:'Quai déjà construit.'}
 return {patch,count:Object.keys(patch).length}
}

export function drawPier(cell,sample,put){
 for(const {p,q,wet} of cell.piers){
  const length=Math.hypot(q.x-p.x,q.z-p.z)
  if(length<.001)continue
  if(cell.id==='quay'||cell.id==='port'||!wet&&Math.abs(q.deck-p.deck)<length*.22){
   drawDeck({id:'quay',point:p,next:1,bollard:length>.62},{1:{point:q}},sample,put)
   continue
  }
  const u=(q.x-p.x)/length,v=(q.z-p.z)/length,angle=Math.atan2(-v,u)
  for(const side of [-1,1])put(6,p.x-side*v*.15,p.deck-.39,p.z+side*u*.15,.058,.49,.058,0x644936)
  const n=Math.ceil(length/.1),rise=q.deck-p.deck
  const slope=Math.atan2(rise,length)
  for(const side of [-1,1])put(0,(p.x+q.x)/2-side*v*.14,(p.deck+q.deck)/2-.115,(p.z+q.z)/2+side*u*.14,Math.hypot(length,rise),.09,.05,0x6f4932,angle,slope)
  for(let k=0;k<n;k++){
   const t=(k+.5)/n
   put(0,p.x+t*u*length,p.deck+(q.deck-p.deck)*t-.04,p.z+t*v*length,Math.hypot(length,rise)/n+.004,.064,.38,k%2?0xc28e5a:0xd5ab79,angle,slope)
  }
 }
}

export function marina(c,grid,sample,put){
 const lots=Object.keys(c.cells).filter(i=>c.cells[i].id==='marina').map(i=>grid.lots[i])
 if(!lots.length)return 0
 const {demand,tier,wealth}=fleetClass(c,grid)
 const occupied=new Set(Object.keys(c.cells).map(i=>grid.lots[i].r)),boats=[]
 const main=portOf(c)
 if(main!=null)for(const p of approach(c,main))occupied.add(raster(p.x,p.z))
 const piers=lots.flatMap(l=>c.cells[l.i].piers??[])
 const style=waterfrontStyle(c,'marina')
 const remaining=new Set(lots.map(l=>l.i))
 for(const i of remaining){
  const group=[i]
  remaining.delete(i)
  for(const j of group)for(const v of grid.lots[j].corners)for(const k of v.faces)if(remaining.delete(k))group.push(k)
  markEnd(group.flatMap(j=>c.cells[j].piers??[]))
 }
 function markEnd(piers){
  // The outer end is the terminal joint farthest from a landfall.
  const joints=new Map(),anchors=[]
  for(const {p,q,wet} of piers)for(const v of [p,q]){
   const key=Math.round(v.x*1000)+','+Math.round(v.z*1000)
   joints.set(key,joints.has(key)?null:v)
   if(!wet)anchors.push(v)
  }
  const depth=p=>{
   if(!c.field.water[raster(p.x,p.z)])return -1
   let d=Infinity
   for(const a of anchors)d=Math.min(d,Math.hypot(a.x-p.x,a.z-p.z))
   return d
  }
  const ends=[...joints.values()].filter(Boolean)
  const tip=ends.map(p=>({p,d:depth(p)})).sort((a,b)=>b.d-a.d)[0]?.p??piers[0]?.q
  if(!tip)return 0
  lighthouse(tip,piers.reduce((n,s)=>n+Math.hypot(s.q.x-s.p.x,s.q.z-s.p.z),0),style,put,lightModel(c))
 }
 // Try the largest yachts first, then a smaller hull in tight water.
 const berths=[demand,Math.ceil(wealth/6),Math.floor(wealth/10)]
 for(let size=tier;size>=0;size--)for(const {p,q} of piers){
  if(!berths[size])continue
  const len=Math.hypot(q.x-p.x,q.z-p.z)
  if(len<.24)continue
  const u=(q.x-p.x)/len,v=(q.z-p.z)/len
  const half=[.47,.71,.98][size],beam=[.17,.39,.365][size]
  for(const sign of [-1,1]){
   if(boats.length>=demand)return boats.length
   if(!berths[size])break
   const side=sign*(.9+beam+size*.095)
   const x=(q.x+p.x)/2-v*side,z=(q.z+p.z)/2+u*side
   if(boats.some(b=>Math.hypot(b.x-x,b.z-z)<b.half+half+.12))continue
   let clear=true
   for(const a of [-half,-half/2,0,half/2,half])for(const b of [-beam,0,beam]){
    const r=raster(x+a*u-b*v,z+a*v+b*u)
    if(!c.field.water[r]||occupied.has(r))clear=false
   }
   if(!clear)continue
   berths[size]--
   boats.push({x,z,half})
   const y=sample(x,z),angle=Math.atan2(-v,u)
   const part=(a,b,h,w,t,d,col,shape=0)=>put(shape,x+a*u-b*v,y+h,z+a*v+b*u,w,t,d,col,angle)
   yacht(part,size,[0x22667a,0xa34338,0x274066][boats.length%3])
  }
 }
 return boats.length
}

// Noble homes provide owners. Their living space and the local prestige
// economy decide which types of craft can be moored in the town.
export function fleetClass(c,grid){
 let owners=manors(c,grid).size,wealth=0
 for(const cell of Object.values(c.cells)){
  const n=usableFloors(cell)
  if(cell.id==='castle')owners+=2*n
  wealth+=({castle:2,manor:1,bank:3,jeweler:2,notary:1}[cell.id]??0)*n
 }
 return {wealth,demand:Math.min(c.pop??0,owners),tier:wealth>=10?2:wealth>=4?1:0}
}

function yacht(part,size,trim){
 const ivory=0xfff8df,glass=0x254756,teak=0xb37c4d
 if(size===2){
  part(0,0,-.084,1.96,.31,.73,0x193749,5)
  part(0,0,.052,1.9,.209,.71,ivory,5)
  part(-.12,0,.14,1.39,.053,.51,teak)
  for(let j=0;j<2;j++){
   const w=1.12-j*.39,d=.478-j*.117,y=.192+j*.174
   part(-.09,0,y,w,.068,d,ivory)
   part(-.09,0,y+.068,w-.079,.082,d,glass)
   part(-.11,0,y+.15,w+.077,.031,d+.04,ivory)
  }
  part(-.18,0,.535,.025,.222,.026,glass)
  part(-.18,0,.717,.147,.046,.067,ivory)
  for(const s of [-1,1])for(let j=-2;j<=2;j++)part(j*.155,s*.294,.093,.088,.037,.037,glass)
  return
 }
 const twin=size===1,k=twin?1.48:1
 for(const b of twin?[-.27,.27]:[0]){
  part(0,b,-.032,.94*k,.129,twin?.22:.331,trim,5)
  part(0,b,.042,.834*k,.077,twin?.21:.295,ivory,5)
 }
 if(twin)part(-.04,0,.081,1.01,.053,.57,teak)
 part(-.096*k,0,.101,.299*k,.108,.19*k,ivory)
 part(-.096*k,0,.148,.242*k,.045,.2*k,glass)
 part(.07*k,0,.096,.019,.82*k,.019,0x744f36)
 part(.159*k,0,.818*k,.178*k,.071,.017,trim)
 part(-.105*k,0,.235,.364*k,.015,.024,trim)
 part(-.109*k,0,.25,.331*k,.78*k-.25,.017,ivory,4)
 part(.217*k,0,.219,.243*k,.61*k-.219,.014,0xf7eacf,4)
 part(.217*k,0,.199,.244*k,.02,.017,trim)
}

// Tower section, height, base width, taper, masonry, daymark,
// marked courses (bottom up), lantern cap, cap height and gallery.
const ivory=0xfff9eb,ink=0x181e24,red=0xb63929
const lights={
 iroise:[6,1.16,1,.31,ivory,ink,'2367',10,.21,6],
 channel:[6,1.08,.94,.23,ivory,red,'345',10,.15,6],
 northSea:[0,.99,.88,.19,0xa65335,ivory,'16',1,.24,0],
 skerry:[11,.72,1,.1,ivory,red,'789',10,.28,11],
 baltic:[6,1.22,.85,.03,red,ivory,'45',2,.15,6],
 atlantic:[0,1.03,.85,.05,ivory,red,'89',1,.19,0],
 med:[11,.81,1.04,.29,0xe9cf9e,0xb77345,'018',2,.22,11],
 maghreb:[0,1.11,.86,.13,0xffecc3,0x247567,'2789',1,.28,0],
 gulf:[6,.92,.75,.05,ivory,red,'0123456789',10,.22,6],
 pacific:[6,.97,1.09,.43,ivory,ink,'09',2,.16,6],
 cape:[11,1.23,.91,.23,0xf2deb7,ink,'012789',10,.24,11],
 harbour:[6,1,1,.26,ivory,red,'78',10,.21,6]
}
export function waterfrontStyle(c,id){
 const design=designFor(c)
 return design?partStyle(design,id):styles[c.style]??styles[options(c.code,c.center?.[1],c.center?.[0])[0]]
}
export function lightModel(c){
 const [country,part]=(c.code??'').split('-')
 const [lon,lat]=c.center??[0,47]
 if(!country){
  const style=waterfrontStyle(c,'port')
  if(style.id==='breton')return 'iroise'
  const region=arcadeFamily(c,style)
  if(region)return region
  if(style.id==='fjord'||style.id==='red')return 'skerry'
 }
 if(country==='FR'){
  if(['22','29','35','56'].includes(part))return 'iroise'
  return lat>48?'channel':lat<44&&lon>2?'med':'atlantic'
 }
 if(['GB','IE'].includes(country))return 'channel'
 if(['DE','NL','BE','DK'].includes(country))return 'northSea'
 if(['NO','IS','FO'].includes(country))return 'skerry'
 if(['SE','FI','LT','LV','EE','PL'].includes(country))return 'baltic'
 if(['IT','GR','TR','HR','MT','CY'].includes(country)||country==='ES'&&lon>-.8)return 'med'
 if(['MA','DZ','TN','LY','EG','OM','AE'].includes(country))return 'maghreb'
 if(['US','CA','MX'].includes(country))return lon<-115?'pacific':lat<32?'gulf':'atlantic'
 if(['JP','NZ','AU'].includes(country))return 'pacific'
 if(['PT','ES'].includes(country))return 'atlantic'
 if(lat<-25)return 'cape'
 if(Math.abs(lat)<24)return 'gulf'
 if(Math.abs(lat)>58)return 'skerry'
 return 'harbour'
}

export function lighthouse(p,length,style,put,model,depth=0){
 const [section,scale,foot,taper,stone,mark,stripes,cap,rise,deck]=lights[model]
 const wall=style.custom?style.wall:stone,band=style.custom?style.trim:mark
 const dark=style.custom?style.roof:ink
 const height=(.84+Math.min(1.48,.26*Math.sqrt(length)))*scale
 // Keep the main port's existing pier footprint and reach the seabed
 // even where the warehouse sits high above a cliff.
 const width=depth?Math.min(.414,(.333+.033*height)*foot):(.357+.081*height)*foot
 const tower=(y,w,h,color,shape=section)=>put(shape,p.x,p.deck+y,p.z,w,h,w,color,0,0,1)
 const bottom=depth||.56
 tower(-bottom,depth?.46:width*1.51,bottom+.08,0x797571)
 tower(.08,depth?.48:width*1.59,.081,0xe2d6be)
 const start=.161,top=start+height
 for(let j=0;j<10;j++){
  const w=width*(1-j*taper/10),y=start+j*height/10
  const tone=stripes.includes(String(j))?band:wall
  if(model==='gulf'&&j<7){
   // An open iron frame on piles, with a watch room above it.
   if(j===0)for(const a of [-1,1])for(const b of [-1,1]){
    put(0,p.x+a*width*.34,p.deck+y,p.z+b*width*.34,.043,height*.7,.043,band,0,0,1)
    put(0,p.x,p.deck+y,p.z+b*width*.34,.032,Math.hypot(height*.7,width*.68),.032,band,0,a*Math.atan2(width*.68,height*.7))
   }
   continue
  }
  tower(y,w,height/10+.003,tone)
  if(j%3===1)put(0,p.x,p.deck+y,p.z+w*.49,.067,.113,.026,0x34414a)
  if(model==='maghreb'&&j===6||model==='northSea'&&j===2||model==='gulf'&&j===7)tower(y,w*1.26,.05,band)
 }
 const gallery=width*(1.32-taper)
 tower(top,gallery*.87,.067,dark,deck)
 tower(top+.066,gallery,.054,ivory,deck)
 tower(top+.12,width*.65,.064,dark,6)
 tower(top+.184,width*.55,.241,depth?0xffdb78:0xffd473,6)
 for(let j=0;j<10;j++){
  const a=j*Math.PI/5
  for(const outer of [true,false]){
   const r=outer?gallery*.46:width*.28
   put(0,p.x+r*Math.cos(a),p.deck+top+.118,p.z+r*Math.sin(a),.017,outer?.121:.313,.017,dark)
  }
 }
 tower(top+.425,width*.728,.038,dark,6)
 tower(top+.463,width*.727,rise,band,cap)
 tower(top+.46+rise,.025,.144,dark,6)
}
