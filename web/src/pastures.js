import {contact} from './plotFit.js'
import {X,Y} from './land.js'
import {isStreet} from './streets.js'

export const herdNames=['Troupeau local','Vaches','Moutons','Chèvres','Vaches et moutons','Moutons et chèvres','Troupeau mixte']
const herds=[null,['cow'],['sheep'],['goat'],['cow','sheep'],['sheep','goat'],['cow','sheep','goat']]
export function herdFor(profile,region,seed){
 const pool=['desert','semiarid','americanDesert','coldDesert','mediterranean'].includes(region)?[3,5,3,2]:
  ['montane','alpine','steppe'].includes(region)?[5,2,3,6]:
  ['boreal','tundra'].includes(region)?[2,4,2,5]:
  region==='savanna'?[1,3,6,5]:[1,4,2,1,6]
 return herds[Number.isInteger(profile)&&herds[profile]?profile:pool[Math.floor(rand(seed)*pool.length)]]
}

export const pastureYield=5
const rand=n=>Math.abs(Math.sin(n*73.31+4)*7432.1)%1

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
      if(j<0||members.has(j))return
      const p=grid.lots[j],dist=(p.x-r.x)**2+(p.z-r.z)**2
      if(dist<edge){edge=dist;side=k}
     })
    }
   }
  }
  const size=lots.length,max=size>=36?6:size>=20?4:size>=6?2:1
  const origin=grid.lots[gate],s=(side+(origin.rotation??0)+4)%4
  const u=[1,0,-1,0][s],v=[0,1,0,-1][s]
  let shed=[gate]
  for(const [w,d] of [[3,2],[2,2],[2,1],[1,2]]){
   if(w*d>max||shed.length>=w*d)continue
   for(const offset of w===3?[1,0,2]:w===2?[0,1]:[0]){
    const block=[]
    for(let a=-offset;a<w-offset;a++)for(let b=0;b<d;b++){
     const i=grid.lotAt(origin.col+a*v-b*u,origin.row-a*u-b*v)?.i
     if(members.has(i))block.push(i)
    }
    if(block.length===w*d){shed=block;break}
   }
  }
  farms.push({profile,lots,gate,side,shed:new Set(shed),members})
 }
 return farms
}

export function drawPasture(farm,grid,sample,put,set,triangle,region){
 const {lots,gate,side,shed,members}=farm
 const earth=0xb69c69,wood=0x75432b,oak=0xb17c46,cream=0xffedc6
 const seed=lots[0],size=lots.length
 const stock=herdFor(farm.profile,region,seed)
 let animalIndex=0
 const entrance=grid.lots[gate]
 const facesFront=(k,l)=>(k+(l.rotation??0)+4)%4===(side+(entrance.rotation??0)+4)%4
 const field=lots.filter(i=>!shed.has(i))
 const plot=size>=7?field.find(i=>grid.lots[i].neighbors.some(j=>!members.has(j))):null
 const herd=new Set(field.filter(i=>i!==plot&&rand(i+17)<.46).slice(0,Math.min(22,Math.ceil(size/3))))
 for(const i of field){
  if(herd.size>=stock.length)break
  if(i!==plot)herd.add(i)
 }
 for(const i of lots){
  set(i)
  const l=grid.lots[i],x=X(i),z=Y(i)
  const grade=(a,b)=>sample(...grid.at(i,a,b))
  const y=grade(0,0)+.028
  const part=(shape,a,b,h,w,t,d,c,r=0)=>put(shape,x+a,h,z+b,w,t,d,c,r)
  const box=(...args)=>part(0,...args)
  const mowing=Math.floor(l.col/3)+Math.floor(l.row/4)*7
  const grass=[0x9eb963,0x96b35a,0x8eac55,0xadc36e][Math.floor(rand(mowing+seed)*4)]
  for(let k=0;k<4;k++){
   const j=l.neighbors[k],outside=!members.has(j)
   triangle(i,l,l.corners[(k+1)%4],l.corners[k],shed.has(i)?earth:grass)
   if(outside&&l.free&&contact(grid.space,l.corners[(k+1)%4],l.corners[(k+2)%4]))continue
   if(shed.has(i)&&(members.has(j)||facesFront(k,l)))continue
   if(!outside&&(j<i||shed.has(i)||shed.has(j)||size<12))continue
   const m=grid.lots[j]
   if(!outside&&Math.floor(l.col/5)===Math.floor(m.col/5)&&Math.floor(l.row/5)===Math.floor(m.row/5))continue
   const u=[1,0,-1,0][k],v=[0,1,0,-1][k],angle=Math.atan2(u,v)
   const line=outside?0:l.col===m.col?Math.max(l.row,m.row):Math.max(l.col,m.col)
   const water=!outside&&rand(seed+line+(l.col===m.col?31:0))<.5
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
  if(i===plot){
   box(0,0,y-.067,.77,.084,.73,0x855b37)
   for(let k=-2;k<=2;k++)box(k*.142,0,y+.016,.096,.054,.682,k%2?0x547939:0xb9bb59)
  }else if(herd.has(i)||size===1){
   const species=stock[animalIndex++%stock.length],cow=species==='cow',goat=species==='goat'
   const coat=goat?(rand(i)<.5?0xb57641:0x73513a):cream
   const a=size===1?(side%2?.34:0):rand(i+2)*.34-.17
   const b=size===1?(side%2?0:.34):rand(i+3)*.34-.17
   const r=size===1?(side%2?0:Math.PI/2):rand(i+4)*6.28,scale=cow?1:goat?.72:.8
   const h=grade(a,b)+.028
   const animal=(shape,x,z,y,w,t,d,color)=>part(shape,a+scale*(x*Math.cos(r)+z*Math.sin(r)),b+scale*(z*Math.cos(r)-x*Math.sin(r)),h+y*scale,w*scale,t*scale,d*scale,color,r)
   for(const s of [-1,1])for(const f of [-1,1])animal(0,s*.041,f*.073,0,.027,goat?.119:.084,.03,0x483628)
   animal(cow||goat?0:2,0,0,goat?.104:.069,goat?.105:.131,cow?.108:goat?.09:.146,.235,coat)
   if(goat){
    for(const s of [-1,1])animal(3,.031*s,.123,.205,.032,.079,.035,0xf9e1ae)
    animal(0,0,.166,.091,.04,.064,.036,0x473326)
   }
   if(cow)animal(0,0,-.028,.07,.135,.111,.078,0x593c2c)
   animal(0,0,.134,.107,.091,.094,.095,cow?0x794830:goat?coat:0x49392f)
   animal(0,0,.184,.106,.08,.039,.036,0xd89d7a)
  }else if(!shed.has(i)&&rand(i+29)<.19){
   box(0,0,y-.052,.05,.36,.05,wood)
   part(5,0,0,y+.164,.461,.413,.445,0x597d36)
   part(5,.081,-.063,y+.31,.396,.39,.367,0x7c983c)
  }else if(!shed.has(i)&&rand(i+39)<.18){
   for(const a of [-.13,.13]){
    box(a,0,y-.015,.221,.166,.237,0xd3a54c)
    box(a,0,y-.015,.022,.17,.242,0x996c36)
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
 at(0,0,0,0,w,h,d,wood)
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
 at(4,0,0,h,w+.112,rise,d+.117,0x9d442b)
 // Loft vent, lintel and the two sliding leaves, set back under the eaves.
 at(0,dx,d/2+.05,h*.81,door+.115,.032,.04,cream)
 at(0,0,d/2+.076,h+rise*.13,.119,rise*.32,.019,0x423323)
 for(const s of [-1,1]){
  at(0,s*.058,d/2+.09,h+rise*.12,.015,rise*.35,.016,cream)
  at(0,dx+s*door*.38,d/2+.046,0,door*.235,h*.78,.02,0xa95534)
  for(const t of [.09,.64])at(0,dx+s*door*.38,d/2+.061,h*t,door*.237,.017,.018,oak)
 }
 at(0,0,0,h+rise-.022,.061,.043,d+.14,0xc16a42)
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
