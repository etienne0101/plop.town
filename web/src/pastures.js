import {contact} from './plotFit.js'
import {X,Y} from './land.js'
import {isStreet} from './streets.js'
import {drawAnimal,breeds} from './herds.js'

export const herdNames=['Troupeau local','Vaches','Moutons','Chèvres','Vaches et moutons','Moutons et chèvres','Troupeau mixte']
const herds=[null,['cow'],['sheep'],['goat'],['cow','sheep'],['sheep','goat'],['cow','sheep','goat']]
const arid=new Set(['desert','semiarid','americanDesert','coldDesert'])
// A local herd follows the land: goats where it is dry, sheep on slopes,
// on the steppe and in the tundra, cattle on temperate plains.
export const steep=.09
export function herdFor(profile,region,seed,slope=0){
 if(Number.isInteger(profile)&&herds[profile])return herds[profile]
 if(arid.has(region))return herds[3]
 if(slope>=steep||region==='tundra'||region==='steppe')return herds[2]
 if(region==='mediterranean')return herds[rand(seed)<.5?2:5]
 return herds[region==='boreal'&&rand(seed)<.5?2:1]
}
// The look of the farm: dry ground and low stones, open hillside grazing,
// or a meadow between hedges.
export const landOf=(region,slope=0)=>arid.has(region)?'dry':slope>=steep?'hill':'meadow'
export function slopeOf(farm,grid,sample){
 let sum=0
 const step=Math.ceil(farm.lots.length/24)
 let n=0
 for(let k=0;k<farm.lots.length;k+=step,n++){
  const {x,z}=grid.lots[farm.lots[k]]
  sum+=Math.hypot(sample(x+.5,z)-sample(x-.5,z),sample(x,z+.5)-sample(x,z-.5))
 }
 return sum/n
}
// Hedges split a meadow every five plots. Hillside and dry enclosures are
// few and large, and small ones stay whole.
export function split(plan,i,j,size,land){
 const [every,least]=land==='meadow'?[5,12]:[9,40]
 if(size<least)return false
 const [a,b]=plan.of(i),[c,d]=plan.of(j)
 return Math.floor(a/every)!==Math.floor(c/every)||Math.floor(b/every)!==Math.floor(d/every)
}
// What each plot of a farm carries, shared by the drawing and the herd.
export function layout(farm,grid,sample,region){
 const {lots,members}=farm,size=lots.length,seed=lots[0]
 const slope=slopeOf(farm,grid,sample),land=landOf(region,slope),busy=new Map()
 // A sheepfold or a goat shed is small, and needs little levelling.
 const shed=land==='meadow'||farm.shed.size<3?farm.shed:farm.barn(2)
 const field=lots.filter(i=>!shed.has(i))
 const plot=land==='meadow'&&size>=7?field.find(i=>grid.lots[i].neighbors.some(j=>!members.has(j))):null
 if(plot!=null)busy.set(plot,'crop')
 for(const i of field)if(i!==plot&&size>2){
  if(rand(i+29)<(land==='meadow'?.13:land==='dry'?.1:.05))busy.set(i,'tree')
  else if(land==='meadow'&&rand(i+39)<.13)busy.set(i,'hay')
  else if(land!=='meadow'&&rand(i+39)<.09)busy.set(i,'rock')
 }
 return {...farm,shed,seed,land,slope,busy,stock:herdFor(farm.profile,region,seed,slope),
  open:(i,j)=>!split(farm.plan,i,j,size,land)}
}

export const pastureYield=5
const rand=n=>Math.abs(Math.sin(n*73.31+4)*7432.1)%1

// Rows and columns of a farm. Freely drawn plots have none of their own:
// count them along the edges of the first plot.
export function rows(lots,grid){
 const first=grid.lots[lots[0]]
 if(!first.free)return {of:i=>[grid.lots[i].col,grid.lots[i].row],at:(a,b)=>grid.lotAt(a,b)?.i}
 const [p,q]=first.corners,t=Math.atan2(q.z-p.z,q.x-p.x),u=Math.cos(t),v=Math.sin(t)
 const place=new Map(),taken=new Map()
 for(const i of lots){
  const l=grid.lots[i],x=l.x-first.x,z=l.z-first.z,at=[Math.round(x*u+z*v),Math.round(z*u-x*v)]
  place.set(i,at);if(!taken.has(at.join()))taken.set(at.join(),i)
 }
 return {of:i=>place.get(i),at:(a,b)=>taken.get(a+','+b),turn:t}
}
export function pastureRect(grid,a,b){
 const path=new Map()
 for(let x=Math.min(a.col,b.col);x<=Math.max(a.col,b.col);x++)
  for(let z=Math.min(a.row,b.row);z<=Math.max(a.row,b.row);z++){
   const l=grid.lotAt(x,z)
   if(!l)return null
   path.set(l.i,l)
  }
 return path
}

// Derive the gate and shed from the current parcels. A new road or a
// removed field can change the layout without invalidating a saved farm.
export function pastures(grid,cells){
 const left=new Set(),roads=[]
 for(const key in cells){
  if(cells[key].id==='pasture')left.add(+key)
  else if(isStreet(cells[key].id))roads.push(grid.lots[key])
 }
 const farms=[]
 for(const start of left){
  left.delete(start)
  const lots=[start],border=[],profile=cells[start].profile??0
  const same=j=>cells[j]?.id==='pasture'&&(cells[j].profile??0)===profile
  for(const i of lots){
   const l=grid.lots[i]
   for(const j of l.neighbors)if(same(j)&&left.delete(j))lots.push(j)
   if(l.neighbors.some(j=>!same(j)))border.push(i)
  }
  const members=new Set(lots)
  let gate=border[0]??start,side=1
  const facing=i=>grid.lots[i].neighbors.findIndex(j=>isStreet(cells[j]?.id))
  const access=border.filter(i=>facing(i)>=0)
  if(access.length){
   gate=access[Math.floor(access.length/2)]
   side=facing(gate)
  }else{
   // Compare distances on the deformed mesh, not the row numbers.
   let best=Infinity
   const target=roads.length?roads:[grid.lots[grid.hubs[0]]]
   for(const i of border){
    const l=grid.lots[i]
    for(const r of target){
     const d=(r.x-l.x)**2+(r.z-l.z)**2
     if(d>=best)continue
     best=d;gate=i
     let edge=Infinity
     l.neighbors.forEach((j,k)=>{
      if(j<0&&!l.free||members.has(j))return
      // No plot lies beyond the edge of a freely drawn field: use the edge.
      const a=l.corners[(k+1)%4],b=l.corners[(k+2)%4]
      const p=j<0?{x:a.x+b.x-l.x,z:a.z+b.z-l.z}:grid.lots[j],dist=(p.x-r.x)**2+(p.z-r.z)**2
      if(dist<edge){edge=dist;side=k}
     })
    }
   }
  }
  const size=lots.length,max=size>=36?6:size>=20?4:size>=6?2:1
  const plan=rows(lots,grid),origin=grid.lots[gate],[col,row]=plan.of(gate)
  let s=(side+(origin.rotation??0)+4)%4
  if(plan.turn!=null){
   const a=origin.corners[(side+1)%4],b=origin.corners[(side+2)%4]
   s=(Math.round((Math.atan2((a.z+b.z)/2-origin.z,(a.x+b.x)/2-origin.x)-plan.turn)/(Math.PI/2))+8)%4
  }
  const u=[1,0,-1,0][s],v=[0,1,0,-1][s]
  const barn=max=>{
   let shed=[gate]
   for(const [w,d] of [[3,2],[2,2],[2,1],[1,2]]){
    if(w*d>max||shed.length>=w*d)continue
    for(const offset of w===3?[1,0,2]:w===2?[0,1]:[0]){
     const block=[]
     for(let a=-offset;a<w-offset;a++)for(let b=0;b<d;b++){
      const i=plan.at(col+a*v-b*u,row-a*u-b*v)
      if(members.has(i))block.push(i)
     }
     if(block.length===w*d){shed=block;break}
    }
   }
   return new Set(shed)
  }
  farms.push({profile,lots,gate,side,shed:barn(max),members,plan,barn})
 }
 return farms
}

// still: draw the herd with the town, for scenes without street life.
export function drawPasture(farm,grid,sample,put,set,triangle,region,still=true){
 const {lots,gate,side,shed,members,land,busy,stock,seed,open}=farm.busy?farm:layout(farm,grid,sample,region)
 const dry=land==='dry',hill=land==='hill'
 const earth=dry?0xc7a878:0xb69c69,wood=dry?0x8a5a3a:hill?0x5f5145:0x75432b,oak=dry?0xc2905a:hill?0x857463:0xb17c46,cream=0xffedc6
 const size=lots.length
 let animalIndex=0
 const entrance=grid.lots[gate]
 const outward=(l,k)=>{const a=l.corners[(k+1)%4],b=l.corners[(k+2)%4];return Math.atan2((a.z+b.z)/2-l.z,(a.x+b.x)/2-l.x)}
 const front0=outward(entrance,side)
 const facesFront=(k,l)=>l.free?Math.cos(outward(l,k)-front0)>.7:(k+(l.rotation??0)+4)%4===(side+(entrance.rotation??0)+4)%4
 for(const i of lots){
  set(i)
  const l=grid.lots[i],x=X(i),z=Y(i)
  const grade=(a,b)=>sample(...grid.at(i,a,b))
  const y=grade(0,0)+.028
  const part=(shape,a,b,h,w,t,d,c,r=0)=>put(shape,x+a,h,z+b,w,t,d,c,r)
  const box=(...args)=>part(0,...args)
  const [col,row]=farm.plan.of(i),mowing=Math.floor(col/3)+Math.floor(row/4)*7
  const grass=(dry?[0xcdb27c,0xc6a973,0xd2b985,0xbfa76c]:hill?[0x98b061,0x94ac5d,0x9cb466,0x90a95a]:[0x9eb963,0x96b35a,0x8eac55,0xadc36e])[Math.floor(rand(mowing+seed)*4)]
  for(let k=0;k<4;k++){
   const j=l.neighbors[k],outside=!members.has(j)
   triangle(i,l,l.corners[(k+1)%4],l.corners[k],shed.has(i)?earth:grass)
   if(outside&&l.free&&contact(grid.space,l.corners[(k+1)%4],l.corners[(k+2)%4]))continue
   if(shed.has(i)&&(members.has(j)||facesFront(k,l)))continue
   if(!outside&&(j<i||shed.has(i)||shed.has(j)||open(i,j)))continue
   const u=[1,0,-1,0][k],v=[0,1,0,-1][k],angle=Math.atan2(u,v)
   if(land!=='meadow'){enclose(i,k,u,v,angle,part,grade);continue}
   const [mc,mr]=outside?[col,row]:farm.plan.of(j),line=outside?0:col===mc?Math.max(row,mr):Math.max(col,mc)
   const water=!outside&&rand(seed+line+(col===mc?31:0))<.5
   // A faceted canopy rooted in the actual deformed parcel. The
   // shoulders and ridge share vertices across each short run.
   const point=(a,b,lift)=>{
    const [x,z]=grid.at(i,u*b+v*a,v*b-u*a)
    return {x,z,lift}
   }
   const key=i*17+k*83
   let prev
   for(let n=0;n<=4;n++){
    const a=n*.25-.5,h=.127+rand(key+n)*.112
    const row=water?[point(a,.33,0),point(a,.36,.018),point(a,.456,.018),point(a,.49,0)]:
     [point(a,.302+.042*rand(key+n+7),-.01),point(a,.344,h*.69),
      point(a,.385+rand(key+n+3)*.063,h),point(a,.49,h*.65),point(a,.5,-.01)]
    if(prev){
     const palette=water?[0x93774c,0x669f9b,0x876f43]:
      [0x405e30,rand(key+n+8)>.5?0x719343:0x62823a,rand(key+n+11)>.5?0x93a94c:0x809d44,0x496c35]
     for(let f=0;f<palette.length;f++){
      triangle(i,prev[f],prev[f+1],row[f],palette[f])
      triangle(i,row[f],prev[f+1],row[f+1],palette[f])
     }
    }
    if(!water&&(n===0||n===4))for(let f=1;f<row.length-1;f++)
     triangle(i,row[0],row[n?f+1:f],row[n?f:f+1],0x496c35)
    prev=row
   }
   if(!water&&rand(key+16)<.65){
    const shift=rand(key+9)*.56-.28,dx=u*.39+v*shift,dz=v*.39-u*shift
    part(5,dx,dz,grade(dx,dz)+.075,.31+rand(key+20)*.18,.166+rand(key+50)*.13,.24,rand(key+33)>.5?0x698e39:0x89a448,angle)
   }
   if(!water&&rand(key+32)<.23){
    const dx=u*.39,dz=v*.39,h=grade(dx,dz)
    box(dx,dz,h,.048,.296,.05,wood,angle)
    part(5,dx,dz,h+.215,.335,.32,.269,rand(key)>.45?0x648338:0x869c45,angle)
   }
  }
  const holds=busy.get(i)
  if(holds==='crop'){
   box(0,0,y-.067,.77,.084,.73,0x855b37)
   for(let k=-2;k<=2;k++)box(k*.142,0,y+.016,.096,.054,.682,k%2?0x547939:0xb9bb59)
  }else if(holds==='tree'){
   const low=dry?.62:1
   box(0,0,y-.052,.05,.36*low,.05,wood)
   part(5,0,0,y+.164*low,.461,.413*low,.445,dry?0x8a8f4d:0x597d36)
   part(5,.081,-.063,y+.31*low,.396,.39*low,.367,dry?0xa3a45c:0x7c983c)
  }else if(holds==='hay'){
   for(const a of [-.13,.13]){
    box(a,0,y-.015,.221,.166,.237,0xd3a54c)
    box(a,0,y-.015,.022,.17,.242,0x996c36)
   }
  }else if(holds==='rock'){
   const tone=dry?0xb08d64:0x9a998c
   part(5,-.05,.03,y-.09,.36,.21,.29,tone,rand(i)*6)
   part(5,.17,-.1,y-.07,.19,.14,.17,tone,rand(i+1)*6)
  }else if(still&&(size===1||!shed.has(i)&&rand(i+17)<.46)){
   const kind=stock[animalIndex++%stock.length],scale=breeds[kind].size
   const a=size===1?(side%2?.38:0):rand(i+2)*.34-.17,b=size===1?(side%2?0:.38):rand(i+3)*.34-.17
   const r=size===1?(side%2?0:Math.PI/2):rand(i+4)*6.28,h=grade(a,b)+.028
   drawAnimal((shape,x,y,z,w,t,d,color)=>part(shape?2:0,a+scale*(x*Math.cos(r)+z*Math.sin(r)),b+scale*(z*Math.cos(r)-x*Math.sin(r)),h+y*scale,w*scale,t*scale,d*scale,color,r),{kind,id:i,seed},{})
  }
 }
 // Hillside: thin weathered posts and one wire-like rail that disappear
 // from afar. Dry land: a knee-high line of loose stones with gaps.
 function enclose(i,k,u,v,angle,part,grade){
  const key=i*17+k*83
  for(let n=0;n<4;n++){
   const a=(n+.5)*.25-.5,dx=u*.462+v*a,dz=v*.462-u*a,h=grade(dx,dz)
   if(dry){
    if(rand(key+n)<.2)continue
    const w=.2+rand(key+n+5)*.05,t=.042+rand(key+n+9)*.03
    part(0,dx,dz,h-.012,w,t+.012,.062,[0xbd9b70,0xae8b62,0xc9a97d][n%3],angle+(rand(key+n+2)-.5)*.16)
   }else{
    if(n===0||n===2)part(0,dx,dz,h-.02,.013,.094,.013,0x8f8a72,angle)
    const p=grade(u*.462+v*(a-.125),v*.462-u*(a-.125)),q=grade(u*.462+v*(a+.125),v*.462-u*(a+.125))
    part(0,dx,dz,(p+q)/2+.056,.25,.006,.006,0x97916f,angle)
   }
  }
 }

 // Build the whole barn in one local frame, with a single pitched roof.
 set(-1)
 const front=entrance.corners[(side+1)%4],end=entrance.corners[(side+2)%4]
 const r=Math.atan2(end.z-front.z,front.x-end.x)
 const u=Math.sin(r),v=Math.cos(r)
 const points=[...shed].flatMap(i=>grid.lots[i].corners)
 const across=points.map(p=>v*p.x-u*p.z),along=points.map(p=>u*p.x+v*p.z)
 const centre=a=>(Math.min(...a)+Math.max(...a))/2
 const a=centre(across),b=centre(along)
 const levels=points.map(p=>sample(p.x,p.z))
 const low=Math.min(...levels)-.08,base=Math.max(...levels)+.04
 const w=(Math.max(...across)-Math.min(...across))*(size===1?.5:.78)
 const d=(Math.max(...along)-Math.min(...along))*.65
 const h=shed.size>2?.436:.319,rise=Math.min(.385,.145+w*.106)
 const at=(shape,x,z,y,width,t,depth,c,angle=0)=>put(shape,v*(a+x)+u*(b+z),base+y,v*(b+z)-u*(a+x),width,t,depth,c,r,angle)
 at(0,0,0,low-base,w,base-low,d,0xa18a68)
 at(0,0,0,0,w,h,d,dry?0xd2ab7c:hill?0x9c968a:wood)
 const boards=Math.ceil(w/.09)
 for(let k=0;k<boards;k++)at(0,((k+.5)/boards-.5)*w,d/2,0,w/boards*.94,h,.021,k%2?oak:0x985d36)
 const door=Math.min(.49,w*.54),dx=Math.max(-w*.5+door*.6,Math.min(w*.5-door*.6,v*entrance.x-u*entrance.z-a))
 at(0,dx,d/2+.021,0,door,h*.83,.03,0x35291f)
 for(const s of [-1,1]){
  at(0,dx+s*door*.55,d/2+.034,0,.042,h,.046,oak)
  at(0,s*w*.5,0,h*.44,.024,.103,d*.71,0x3a3532)
  at(0,0,s*d*.5,h-.042,w+.035,.054,.052,cream)
  at(4,0,s*(d/2+.061),h,w,rise-.025,.018,oak)
  for(const t of [-1,1])at(0,s*w*.495,t*d*.488,0,.05,h,.052,wood)
 }
 at(4,0,0,h,w+.112,rise,d+.117,dry?0xb87a4c:hill?0x5b6068:0x9d442b)
 // Loft vent, lintel and the two sliding leaves, set back under the eaves.
 at(0,dx,d/2+.05,h*.81,door+.115,.032,.04,cream)
 at(0,0,d/2+.076,h+rise*.13,.119,rise*.32,.019,0x423323)
 for(const s of [-1,1]){
  at(0,s*.058,d/2+.09,h+rise*.12,.015,rise*.35,.016,cream)
  at(0,dx+s*door*.38,d/2+.046,0,door*.235,h*.78,.02,0xa95534)
  for(const t of [.09,.64])at(0,dx+s*door*.38,d/2+.061,h*t,door*.237,.017,.018,oak)
 }
 at(0,0,0,h+rise-.022,.061,.043,d+.14,dry?0xc98d5d:hill?0x747a82:0xc16a42)
 for(const s of [-1,1]){
  at(0,s*w*.51,0,h-.018,.072,.045,d+.132,0x633b2a)
  if(w>1&&Math.abs(s*w*.326-dx)>door*.5+.14){
   at(0,s*w*.326,d/2+.02,h*.42,.232,.118,.022,0x302823)
   at(0,s*w*.326,d/2+.044,h*.42,.022,.118,.026,cream)
  }
 }
 if(shed.size>2){
  at(0,0,0,h+rise-.022,.24,.146,.248,cream)
  at(0,0,.123,h+rise+.018,.152,.065,.018,wood)
  at(1,0,0,h+rise+.12,.321,.145,.327,0x44505a)
  at(0,0,0,h+rise+.244,.017,.134,.017,wood)
  at(0,.048,0,h+rise+.323,.132,.049,.018,0xcc9f41)
 }
}
