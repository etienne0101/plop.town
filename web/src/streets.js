import {isShop} from './commerce.js'
import {N,dirs} from './land.js'
export const roads=['path','pedestrian','roman','avenue','boulevard','cycleway']
export const bikeRoad=cell=>cell?.id==='cycleway'||cell?.id==='boulevard'&&cell.profile===2
export const isStreet=id=>roads.includes(id)||id==='quay'||id==='bridge'
export const footprint=(i,id,vertical)=>id==='boulevard'?[i,i+(vertical?1:N)]:[i]
export const widthLabel=id=>id==='bridge'?'Rive à rive':id==='quay'?'Sur berge':['½ case','½ case','1 case','1 case','2 cases','1 case'][roads.indexOf(id)]
export function links(cells,i){
 const cell=cells[i]
 // East, south, west, north. An isolated segment gets its chosen axis.
 const bits=dirs.reduce((n,d,j)=>n+(isStreet(cells[i+d]?.id)?1<<j:0),0)
 return !bits?(cell.vertical?10:5):bits===1||bits===4?5:bits===2||bits===8?10:bits
}

// Bridge pointer samples with edge-adjacent lots even when painting quickly.
export function strokeLots(a,b){
 const path=[]
 const x=b%N-a%N,y=Math.floor(b/N)-Math.floor(a/N)
 let i=0,j=0,k=a
 while(i<Math.abs(x)||j<Math.abs(y)){
  if((i+.5)*Math.abs(y)<(j+.5)*Math.abs(x)){k+=Math.sign(x);i++}
  else{k+=N*Math.sign(y);j++}
  path.push(k)
 }
 return path
}

// Shared by the façade and the trip planner. Prefer a regular street.
export function streetDoor(grid,cells,i){
 const sides=grid.lots[i].neighbors
 // In a free frontage the first edge is the display window. Keep it
 // facing the original street when a service road arrives behind it.
 if(grid.lots[i].free&&isShop(cells[i]?.id)&&isStreet(cells[sides[3]]?.id)&&cells[sides[3]].id!=='cycleway')return sides[3]
 let track
 for(const j of sides){
  const c=cells[j]
  if(!c)continue
  if(c.porch!=null){
   if(c.porch===grid.lots[j].neighbors.indexOf(i)%2)return j
  }else if(c.id==='cycleway')track??=j
  else if(isStreet(c.id))return j
 }
 return track
}
