// A town has one base style, and any building may keep its own. A cell without
// `style` follows the town, so older saves look exactly as before.
import {styles,options} from './styles.js'
import {designById,designFor} from './designs.js'
import {canArch} from './game.js'
import {isPlex} from './plex.js'

export const localStyle=camp=>options(camp.code,camp.center?.[1],camp.center?.[0])[0]
export const known=id=>!!id&&(Object.hasOwn(styles,id)||!!designById(id))
export const baseStyle=camp=>known(camp.style)?camp.style:localStyle(camp)
export const styleOf=(camp,cell)=>known(cell?.style)?cell.style:baseStyle(camp)
// The palette or workshop design that draws a building.
export function lookFor(camp,cell){
 const own=known(cell?.style)?cell.style:null
 const design=own?designById(own):designFor(camp)
 return {design,standard:styles[own]??styles[camp.style]??styles[localStyle(camp)]}
}
// Montréal plexes stand on narrow, deep plots: their short side faces the
// street and their long party walls run back to the lane.
export function plotSize(camp,id,style){
 const {design,standard}=lookFor(camp,{style})
 return id==='home'&&!design&&isPlex(standard)?{width:.74,depth:1.55}:null
}
export const stylable=cell=>!!cell&&canArch(cell)&&cell.zone==null
// Write a style on a building; the town's own style leaves no trace.
export function setStyle(camp,cell,id){
 const next=!id||id===baseStyle(camp)?undefined:id,before=cell.style
 if(next)cell.style=next
 else delete cell.style
 return before!==next
}
const inside=(p,ring)=>{
 let odd=false
 for(let k=0,j=ring.length-1;k<ring.length;j=k++){
  const a=ring[k],b=ring[j]
  if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)odd=!odd
 }
 return odd
}
// Buildings whose centre lies in any of the drawn outlines.
export function buildingsIn(camp,grid,rings){
 const list=[]
 for(const key in camp.cells){
  const l=grid.lots[key]
  if(l&&!l.empty&&stylable(camp.cells[key])&&rings.some(r=>inside(l,r)))list.push(+key)
 }
 return list
}
