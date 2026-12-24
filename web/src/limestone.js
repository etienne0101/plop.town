// Reserve the underlying lots, never the building grid. Editing any one
// of these lots invalidates the owning 12-unit sector in updateForest.
import {N,S} from './land.js'
import {CROWN} from './foliage.js'
import {rock,stones,talus} from './stones.js'
export function limestoneSites(grid,scape,links,anchor,h){
 const sites=new Map(),taken=new Set()
 const {ground,coast,seed}=scape
 for(const lot of grid.lots){
  const {r,i,x,z}=lot
  const edge=coast[r]<=2
  const chance=ground[r]===2?.11:edge?.078:.014
  if(((Math.imul(i+seed,1597334677)>>>0)/4294967296)>chance||
   !scape.soil[r]||[1,4,7,8].includes(ground[r])||taken.has(i)||
   Math.hypot(x-anchor.x,z-anchor.z)<3)continue
  const near=[...new Set(lot.corners.flatMap(c=>c.faces))]
  if(near.some(j=>taken.has(j)||links.has(grid.lots[j].r)))continue
  if(h&&near.some(j=>{
   const k=grid.lots[j].r
   return coast[k]<=1||ground[k]===3||Math.hypot(h[k+1]-h[k-1],h[k+N]-h[k-N])>S*.5
  }))continue
  for(const j of near)taken.add(j)
  sites.set(i,{limestone:true,x,z,seed:r,near})
 }
 return {sites,taken}
}

const chalk=[0xd7caae,0xf4ead9,0xbfb4a3,0xeee6db,0xcdc6b8]
const leaves=[0x70723b,0x53632e,0x8b9051]
// Reuse the same faceted blobs as shrubs and distant trees. The basal
// skirt sinks into the slope and the upper ledges split along one joint.
export function ledges(emit,p,sample,rand,detailed){
 const {seed,x,z}=p
 const r=k=>rand(seed+k*43)
 const angle=r(1)*3.14,cs=Math.cos(angle),sn=Math.sin(angle)
 const size=r(2)>.52?1:.52+.34*r(3)
 const height=.27+.15*r(4)
 // One long scarp of karst, then a staggered fan of detached blocks.
 rock(emit,'scarp',x,sample(x,z)-.12,z,2.5*size,height*1.7+.12,1.05*size,chalk[0],angle)
 if(!detailed)return
 for(let k=0;k<(size===1?4:2);k++){
  const theta=k*2.4+r(18+k)*.64,a=Math.cos(theta)*size*.95,b=Math.sin(theta)*size*.95,u=x+cs*a+sn*b,v=z-sn*a+cs*b,w=(.62+.4*r(31+k))*size
  emit(stones[k%2?'tor':'block'],u,sample(u,v)-.1,v,w,height*(.7+.6*r(21+k))+.1,w*.8,chalk[k],angle+(r(51+k)-.5),0,'near',true)
 }
 talus(emit,x,z,1.5*size,.24*size,7,k=>chalk[k%5],sample,k=>r(90+k))
 for(let k=0;k<3;k++){
  const theta=k*2.4+r(18+k)*.64
  const a=k?Math.cos(theta)*size:.25*size,b=k?Math.sin(theta)*size:-.28*size
  const u=x+cs*a+sn*b,v=z-sn*a+cs*b,s=.26+.32*r(78+k)
  const crown=height*(k?.42+.58*r(21+k):1.09)
  emit(CROWN,u,sample(u,v)+crown*.1,v,s,s*.71,s*.88,leaves[k],angle+k,0,'near')
 }
}
