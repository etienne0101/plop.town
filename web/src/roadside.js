import {hasEdge} from './lines.js'

export const terrace=id=>id==='woodDeck'||id==='flowerDeck'

// A boulevard rounds its median into a fourth, otherwise empty parcel.
export function boulevardBend(lot,cells){
 return lot?.corners?.some(v=>{
  let arms=0
  for(const e of v.edges??[])if(hasEdge(cells,e,'boulevard')&&++arms===2)return true
  return false
 })
}
export function crossesStreet(lot,cells){
 return boulevardBend(lot,cells)||lot?.neighbors?.some((a,k)=>{
  const b=lot.neighbors[(k+1)%4]
  return cells[a]?.oblique?.includes(b)&&cells[b]?.oblique?.includes(a)
 })
}
export function outlineLot(lot,cells){
 let ring=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
 for(let j=0;j<4;j++){
  const a=lot.neighbors[(j+2)%4],b=lot.neighbors[(j+3)%4]
  if(!cells[a]?.oblique?.includes(b)||!cells[b]?.oblique?.includes(a))continue
  const width=[cells[a].id,cells[b].id].some(id=>['roman','cycleway','avenue'].includes(id))?.48:.25
  const u=j===1||j===2?1:-1,v=j>=2?1:-1
  ring=clip(ring,([x,z])=>1-(width+.022)*Math.SQRT2-u*x-v*z)
 }
 return ring
}
function clip(ring,distance){
 const out=[]
 ring.forEach((a,k)=>{
  const b=ring[(k+1)%ring.length],d=distance(a),e=distance(b)
  if(d>=0)out.push(a)
  if((d>=0)!==(e>=0))out.push(a.map((x,j)=>x+(b[j]-x)*d/(d-e)))
 })
 return out
}
export const centre=ring=>[0,1].map(k=>ring.reduce((s,p)=>s+p[k],0)/ring.length)
export const finishes={
 woodDeck:['Chêne clair','Noyer','Bois grisé'],
 flowerDeck:['Prairie fleurie','Roseraie','Rocaille']
}
const palettes=[
 [0xbcaa90,0xc4b397,0xbba689,0xcab89b],
 [0x816451,0x886c59,0x907360,0x785e4e],
 [0x97948a,0xa4a194,0xa09a8e,0x918e86]
]
const random=n=>Math.abs(Math.sin(n*73.47)*5614)%1
export function terraceGroups(grid,cells){
 const left=new Set(Object.keys(cells).map(Number).filter(i=>terrace(cells[i].id)))
 const groups=[]
 for(const seed of left){
  const {id,finish=0}=cells[seed],lots=[seed]
  left.delete(seed)
  for(const i of lots)for(const j of grid.lots[i].neighbors){
   if(left.has(j)&&cells[j].id===id&&(cells[j].finish??0)===finish){
    lots.push(j);left.delete(j)
   }
  }
  const inside=new Set(lots)
  const parts=lots.map(i=>{
   const ring=outlineLot(grid.lots[i],cells)
   const [x,z]=grid.at(i,...centre(ring))
   const poly=ring.map(v=>grid.at(i,...v))
   const border=[]
   for(const [k,[a,b]] of ring.entries()){
    const [u,v]=ring[(k+1)%ring.length]
    const side=a===u?(a>0?0:2):b===v?(b>0?1:3):-1
    if(side<0||!inside.has(grid.lots[i].neighbors[side]))border.push([poly[k],poly[(k+1)%ring.length]])
   }
   return {i,ring,x,z,poly,border}
  })
  const [x,z]=centre(parts.map(p=>[p.x,p.z]))
  // Keep furniture off the road and out of the void of an L-shaped deck.
  const anchor=parts.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b)
  const contains=(x,z)=>parts.some(({poly})=>{
   return poly.every(([a,b],k)=>{
    const [u,v]=poly[(k+1)%poly.length]
    return (u-a)*(z-b)-(v-b)*(x-a)>=-1e-6
   })
  })
  const safe=[-1,1].every(a=>[-1,1].every(b=>contains(x+a*.255,z+b*.255)))
  groups.push({parts,id,finish,seed,x:safe?x:anchor.x,z:safe?z:anchor.z})
 }
 return groups
}

export function terraceFloor(grid,group,ground){
 const {parts,id,finish}=group
 for(const {i,ring} of parts){
  const l=grid.lots[i]
  if(id==='flowerDeck'){
   ground(i,ring,[0x849861,0x788954,0xafaa8b][finish])
   continue
  }
  const colors=palettes[finish],joined=parts.length>1
  // Narrow boards. Neighbouring bays reverse the bias of the grain.
  const stripe=([x,z])=>{
   for(let k=0;k<(l.rotation??0);k++) [x,z]=[-z,x]
   return joined?z+(l.col%2?x:-x):z
  }
  const n=18,limit=joined?n:n/2
  for(let k=-limit;k<limit;k++){
   const strip=clip(clip(ring,p=>stripe(p)-k/n),p=>(k+1)/n-stripe(p))
   if(strip.length<3)continue
   const seam=clip(strip,p=>(k+.06)/n-stripe(p))
   const board=clip(strip,p=>stripe(p)-(k+.06)/n)
   if(seam.length>=3)ground(i,seam,0x65594b)
   if(board.length>=3)ground(i,board,colors[Math.floor(random(i*53+k)*colors.length)])
  }
 }
}

export function furnishTerrace(group,place,contact){
 const {parts,id,finish,seed,x,z}=group
 const turn=seed%2*Math.PI/2
 const part=(k,a,h,b,w,t,d,c)=>place(k,x+a*Math.cos(turn)+b*Math.sin(turn),h,z+b*Math.cos(turn)-a*Math.sin(turn),w,t,d,c,turn)
 if(id==='woodDeck'){
  const wood=palettes[finish][2],length=parts.length>=4?.4:.24
  part(6,0,0,0,.045,.135,.045,0x514539)
  part(length>.3?0:6,0,.13,0,.24,.022,length,0xe3d5b9)
  for(const s of [-1,1])for(const v of length>.3?[-.11,.11]:[0]){
   part(0,.19*s,.06,v,.088,.019,.11,wood)
   part(0,.224*s,0,v,.02,.14,.11,wood)
   part(0,.16*s,0,v,.018,.07,.09,wood)
  }
  part(6,0,.15,0,.045,.053,.045,0x975c42)
  part(5,0,.197,0,.072,.065,.072,0x518347)
  for(const p of parts){
   if(parts.length<3||Math.hypot(p.x-x,p.z-z)<.65||random(p.i)<.65)continue
   place(6,p.x,0,p.z,.18,.13,.18,0x966851)
   place(5,p.x,.11,p.z,.19,.19,.19,0x557c42)
   place(5,p.x,.26,p.z,.095,.078,.092,0xffdc9b)
  }
  return
 }
 const blooms=[[0xffcf75,0xf3ebd0,0xb49cd5],[0xd26877,0xf3acac,0xffebe2],[0xcabc86,0xd7d1af,0x939b74]][finish]
 if(finish===2){
  part(5,0,0,0,.36,.23,.28,0x938e81)
  part(5,.11,0,.1,.18,.11,.19,0xb5aea1)
 }else if(parts.length>1){
  part(6,0,.002,0,.41,.017,.41,0xb7ac8b)
  part(6,0,.019,0,.33,.01,.33,0xd6c8a8)
 }
 // Plant the perimeter of the whole plot. Shared edges stay open.
 for(const p of parts)for(const [[a,b],[u,v]] of p.border){
  const d=Math.hypot(u-a,v-b),n=Math.round(d/.15)
  const hedge=contact?.({x:a,z:b},{x:u,z:v})
  for(let k=0;k<n;k++){
   const seed=p.i*61+k+a*37+b*13,t=(k+.5)/n
   if(hedge&&Math.abs(t-.5)*d<.24)continue
   const inset=(hedge?.236:.105)+.09*random(seed)
   const xx=a+(u-a)*t-(v-b)*inset/d,zz=b+(v-b)*t+(u-a)*inset/d
   const h=.078+random(seed+19)*(finish===1?.21:.115)
   const stone=finish===2&&random(seed+43)<.4
   place(5,xx,0,zz,.183,h,.17,stone?0x989486:random(seed+4)<.5?0x547442:0x77974b)
   if(!stone)place(5,xx,h*.81,zz,.079,.065,.071,blooms[Math.floor(3*random(seed+21))])
  }
 }
}
