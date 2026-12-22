import {mix,distance,project} from './stroke.js'
import {shops} from './commerce.js'
import {isStreet} from './streets.js'

// A shared interior corner means a street is at least two lots wide.
// This also handles L-shaped squares without filling ordinary crossroads.
export function square(grid,cells,i){
 const id=cells[i]?.id
 if(cells[i]?.plaza)return true
 return ['roman','avenue','pedestrian'].includes(id)&&grid.lots[i].corners.some(v=>
  v.faces.length===4&&v.faces.every(j=>cells[j]?.id===id))
}
export function offset(side,a,b){
 const u=[1,0,-1,0][side],v=[0,1,0,-1][side]
 return [b*u+a*v,b*v-a*u]
}
// A small stone fountain stands where four lots of the same pedestrian or
// Roman square meet, away from the walking lines between lot centres.
// The lowest drawn lot around that corner owns it, and no other fountain
// may touch the same lots, so wide squares keep room to stroll.
const fountainIds=['roman','pedestrian']
const drawn=cell=>!(cell.id==='pedestrian'&&cell.profile>=2)
const cornerKey=v=>v.id??v.x*4096+v.z
function fountainCorner(cells,v){
 const id=cells[v.faces[0]]?.id
 return v.faces.length===4&&fountainIds.includes(id)&&v.faces.every(j=>cells[j]?.id===id)&&v.faces.some(j=>drawn(cells[j]))
}
export function fountain(grid,cells,i){
 const cell=cells[i]
 if(!fountainIds.includes(cell?.id)||!drawn(cell))return
 const l=grid.lots[i]
 for(const v of l.corners){
  if(!fountainCorner(cells,v)||Math.min(...v.faces.filter(j=>drawn(cells[j])))!==i)continue
  const near=new Set()
  for(const j of v.faces)for(const w of grid.lots[j].corners)if(w!==v)near.add(w)
  if([...near].some(w=>fountainCorner(cells,w)&&cornerKey(w)<cornerKey(v)))continue
  return {x:v.x-l.x,z:v.z-l.z}
 }
}
// Free facades can touch a pavement without sharing its two corners.
// Use the same table and chair coordinates for drawing and seated guests.
function outdoorTables(grid,cells,i){
 const lot=grid.lots[i],q=lot.corners
 let venue,side=1,best=.56
 for(const k of [1,0,2]){
  if(isStreet(cells[lot.neighbors[k]]?.id))continue
  const p=mix(q[(k+1)%4],q[(k+2)%4])
  grid.space?.near(p,o=>{
   if(!shops[o.cell.id]?.terrace||o.cell.porch!=null)return
   for(let j=0;j<4;j++){
    const v=project(p,o.q[j],o.q[(j+1)%4]),d=distance(p,v)
    if(d>=best||(v.x-p.x)*(p.x-lot.x)+(v.z-p.z)*(p.z-lot.z)<-.001)continue
    const m=mix(p,v)
    if(d>.06&&grid.space.at(m))continue
    side=k;venue=o.cell.id;best=d
   }
  })
 }
 // Space the lights out on a continuous promenade and vary the canvas
 // in groups so a long row still reads as several small terraces.
 const rowMate=lot.neighbors.some(j=>cells[j]?.plaza)
 const seats=[{type:'bench',side:(side+2)%4,a:-.096,b:.325},
  {type:rowMate&&i%4===1?'tree':'flowers',side:(side+2)%4,a:.173,b:.325}]
 if(!rowMate||i%2===0)seats.push({type:'lamp',side:(side+2)%4,a:.309,b:.351})
 const row=venue&&distance(q[(side+1)%4],q[(side+2)%4])>.82?[-.29,0,.29]:[0]
 for(const a of row)seats.push({type:'table',side,a,b:.237,color:shops[venue]?.color??[0xc57841,0x6c9687,0xe8bc71,0xb55c44][Math.floor(i/2)%4],dining:!!venue,venue})
 return seats
}
export function furniture(grid,cells,i){
 if(cells[i].plaza)return outdoorTables(grid,cells,i)
 const {neighbors}=grid.lots[i],id=cells[i].id
 const plaza=square(grid,cells,i),items=[]
 // Keep both diagonals clear. A lantern can stand on an unused corner.
 if(cells[i].oblique?.length){
  const corners=grid.lots[i].corners
  const used=corners.map(v=>v.faces.some(j=>cells[i].oblique.includes(j)))
  const corner=used.findIndex((busy,k)=>!busy&&!used[(k+2)%4])
  if(id==='avenue'){
   for(let k=0;k<4;k++){
    if(used[k]||!(used[(k+1)%4]||used[(k+3)%4]))continue
    if([neighbors[(k+2)%4],neighbors[(k+3)%4]].some(j=>isStreet(cells[j]?.id)))continue
    items.push({type:'tree',side:(k+3)%4,a:.36,b:.36})
   }
  }else if(corner>=0&&i%2===0)items.push({type:'lamp',side:(corner+3)%4,a:.33,b:.34})
  return items
 }
 if(id==='cycleway'){
  const side=neighbors.findIndex(j=>!isStreet(cells[j]?.id))
  if(side>=0&&i%2===0&&!cells[neighbors[side]])items.push({type:'lamp',side,a:0,b:.46})
  return items
 }
 const spring=plaza&&fountain(grid,cells,i)
 if(spring)items.push({type:'fountain',side:0,a:0,b:0,at:[spring.x,spring.z],roman:id==='roman'})
 const sides=[0,1,2,3].filter(s=>!isStreet(cells[neighbors[s]]?.id))
 const vacant=[]
 for(const side of sides){
  const neighbor=cells[neighbors[side]]
  if(neighbor?.porch!=null)continue
  const shop=shops[neighbor?.id]
  if(shop?.terrace){
   // Set tables only on the restaurant frontage. Keep the centre
   // and the corners of the square clear for through traffic.
   const crowded=sides.some(k=>k!==side&&shops[cells[neighbors[k]]?.id]?.terrace)
   const row=plaza?(crowded?[-.146,.146]:[-.286,0,.286]):[-.21,.21]
   for(const a of row)items.push({type:'table',side,a,b:plaza&&!crowded?.237:.292,color:shop.color,dining:plaza,venue:neighbor.id})
  }else if(!shop)vacant.push(side)
 }
 // Interior promenades can be bordered entirely by other paving.
 if(plaza&&id==='avenue'&&!vacant.length&&i%2===0){
  const side=[0,1,2,3].find(s=>!sides.includes(s))
  if(side!=null)items.push({type:'tree',side,a:.28,b:.32})
 }
 if(vacant.length){
  const side=vacant[i%vacant.length]
  const add=(type,a,b)=>items.push({type,side,a,b})
  if(id==='boulevard'?(grid.lots[i].col+grid.lots[i].row)%3===1:id!=='path'||i%3===0)add('bench',-.136,.329)
  if(plaza||id==='pedestrian'||(id==='path'?i%5===0:i%2===0))add('lamp',.298,.359)
  if(plaza)add('flowers',.119,.346)
  if(id==='avenue'){
   add('tree',.035,.415)
   if(vacant.length>1)items.push({type:'tree',side:vacant[(i+1)%vacant.length],a:0,b:.404})
  }
  if(plaza&&vacant.length>1){
   const other=vacant[(i+1)%vacant.length]
   if(id!=='avenue')items.push({type:'table',side:other,a:0,b:.322,color:0xab6742})
   else items.push({type:'flowers',side:other,a:-.177,b:.352})
  }
 }
 return items
}

export function benchAt(grid,cells,i){
 const bench=furniture(grid,cells,i).find(item=>item.type==='bench')
 if(!bench)return
 const {side,a,b}=bench
 const [x,z]=grid.at(i,...offset(side,a,b))
 const [u,v]=grid.at(i,...offset(side,a,0))
 return {x,z,yaw:Math.atan2(u-x,v-z)}
}

// tree(x, z), when given, replaces the default street tree.
export function furnish(grid,cells,i,place,tree,keep){
 for(const {type,side,a,b,color,dining,at,roman} of furniture(grid,cells,i)){
  const [x,z]=at??offset(side,a,b)
  if(keep&&!keep(x,z))continue
  const angle=[Math.PI/2,0,-Math.PI/2,Math.PI][side]
  const part=(k,u,h,v,w,t,d,c)=>{
   const [dx,dz]=offset(side,u,v)
   place(k,x+dx,h,z+dz,w,t,d,c,angle)
  }
  const box=(...args)=>part(0,...args)
  const iron=0x323e3f,wood=0xa56535
  if(type==='bench'){
   box(0,.055,0,.272,.019,.084,wood)
   box(0,.089,.042,.271,.044,.014,wood)
   for(const k of [-.099,.099])box(k,-.029,.013,.021,.142,.054,iron)
  }else if(type==='lamp'){
   box(0,-.043,0,.017,.379,.017,iron)
   box(0,.298,0,.057,.083,.057,0xffdd85)
   part(1,0,.38,0,.087,.058,.087,iron)
  }else if(type==='tree'&&tree)tree(x,z)
  else if(type==='tree'){
   box(0,-.082,0,.042,.496,.042,wood)
   part(2,0,.268,0,.383,.513,.383,0x47723b)
   part(5,0,.49,0,.332,.471,.339,0x7f9a38)
  }else if(type==='flowers'){
   box(0,-.029,0,.202,.089,.133,0xbd9571)
   part(5,0,.037,0,.229,.129,.175,0x416b31)
   for(let j=-2;j<=2;j++)part(5,j*.036,.128-.017*Math.abs(j),j%2*.036,.047,.051,.046,[0xed6860,0xffda68,0xffefca][(i+j+3)%3])
  }else if(type==='fountain'){
   // Roman squares get a hexagonal travertine basin, others round granite.
   const stone=roman?0xd8c7a2:0xb8b2a6,water=0x5f9fae
   part(roman?11:6,0,-.02,0,.4,.085,.4,stone)
   part(6,0,-.02,0,.31,.095,.31,water)
   part(6,0,.06,0,.07,.17,.07,stone)
   part(6,0,.22,0,.17,.035,.17,stone)
   part(6,0,.22,0,.13,.042,.13,water)
   part(5,0,.25,0,.045,.06,.045,0xdff2f4)
  }else if(type==='table'){
   part(6,0,.096,0,.129,.014,.129,0xf7d89c)
   box(0,-.022,0,.024,.153,.024,iron)
   for(const k of [-1,1]){
    box(k*.092,.042,0,.055,.017,.066,wood)
    box(k*.118,-.021,0,.012,.135,.065,iron)
    box(k*.073,-.023,0,.014,.079,.056,iron)
   }
   if(dining){
    for(const s of [-1,1]){
     part(6,s*.034,.111,0,.046,.009,.046,0xfff0d3)
     part(5,s*.034,.119,0,.026,.014,.024,s===1?0xb74328:0x87a345)
    }
    box(0,.109,.035,.019,.048,.019,0x477253)
   }
   if(dining?a===0:a<=0){
    box(0,.109,0,.012,.181,.012,iron)
    part(3,0,.275,0,dining?.31:.267,.077,dining?.31:.267,color)
    part(5,0,.349,0,.036,.025,.036,0xffd18b)
   }
  }
 }
}
