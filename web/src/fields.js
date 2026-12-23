// Crops for the fields a player sows, and wild undergrowth. Every region has
// its usual crops and hedge trees. This is an artistic interpretation. The
// landscape itself never grows a field on its own.
import {GRASS,WHEAT,CORN,FERN,LAVENDER,SUNFLOWER,REEDS,BLOOMS} from './foliage.js'

const hash=n=>{let h=Math.imul(n|0,0x9e3779b1)^0x5bd1e995;h^=h>>>15;h=Math.imul(h,0x85ebca6b);h^=h>>>13;return (h>>>0)/4294967296}
const pick=(pool,t)=>{
 let sum=0
 for(const k in pool)sum+=pool[k]
 t*=sum
 for(const k in pool){if(t<pool[k])return k;t-=pool[k]}
}
// ground: colour of the parcel from afar. du, dv: spacing along and across
// the rows, in town units (one unit is 12.5 m).
export const crops={
 wheat:{shape:WHEAT,ground:0xc29c4c,h:.135,w:.31,du:.235,dv:.2},
 corn:{shape:CORN,ground:0x6d8638,h:.265,w:.33,du:.25,dv:.27},
 sunflower:{shape:SUNFLOWER,ground:0x96913a,h:.2,w:.31,du:.27,dv:.27},
 lavender:{shape:LAVENDER,ground:0x8f7f8e,h:.1,w:.25,du:.17,dv:.31},
 hay:{shape:GRASS,ground:0x9aab56,h:.1,w:.34,du:.25,dv:.22,tint:[0xb6bd62,0xa4b157,0xc5c06e]},
 plough:{ground:0x8a694a}
}
export function farming(id,lon,lat){
 const america=lon>-130&&lon<-60&&lat>24&&lat<56
 if(america)return {pool:id==='steppe'?{wheat:6,corn:2,hay:2}:{corn:8,wheat:2,hay:.7,plough:.4},hedge:'poplar',spacing:1.5,hedged:.18,size:1.55}
 // Cypresses and planes break the mistral and the other northerly winds of
 // the northern Mediterranean.
 const south=id==='mediterranean'&&lat>34||lon>-2&&lon<8&&lat>42.2&&lat<45
 if(south)return {pool:{wheat:5,sunflower:1.5,hay:1,plough:.5,lavender:lon>3.5&&lon<7.6&&lat>42.8?3:0},hedge:'cypress',spacing:.52,hedged:.66,size:.92}
 if(['temperate','montane','boreal','steppe'].includes(id)&&lon>-12&&lon<60)
  return {pool:{wheat:5,hay:2,corn:1,plough:.6,sunflower:lat<48.5?1:0},hedge:id==='boreal'?'downy':'oak',spacing:2.3,hedged:.5,size:1.1}
 const warm={island:'coconut',rainforest:'banana',monsoon:'banana',savanna:'acacia',semiarid:'thorn',subtropical:'camphor',australian:'eucalyptus',cloudforest:'banana'}[id]
 return {pool:warm?{corn:4,hay:2,plough:1}:{wheat:3,hay:2,corn:1,plough:.6},hedge:warm??'poplar',spacing:2,hedged:.4,size:1.1}
}
// Low plants of wild ground: which one, how thick and how tall.
const turf={
 meadow:[GRASS,.62,.105,0x8fa54c],fields:[GRASS,.5,.1,0x9aa650],steppe:[GRASS,.75,.125,0xc0b36a],savanna:[GRASS,.85,.17,0xcdb163],bog:[REEDS,.6,.17,0xe8ecd6],
 oasis:[GRASS,.6,.12,0x86a045],rossa:[GRASS,.42,.09,0xa9a55c],alpine:[GRASS,.42,.07,0x9bb25c],tundra:[GRASS,.36,.065,0xa79b5e],laterite:[GRASS,.5,.15,0xb9a657],
 forestFloor:[FERN,.55,.105,0x7f9c45],needles:[FERN,.4,.1,0x6c8a45],humus:[FERN,.72,.14,0x6d9a3e]
}
export function undergrowth(scape,cell,x,z,patch){
 const soil=scape.soil[cell]
 if(!soil)return
 const near=scape.near[cell],wet=near<=1&&!['dune','beach','snow','salt','scree','basalt'].includes(soil)
 const kind=wet&&hash(cell+scape.seed)<.5?[REEDS,.9,.2,0xf2f4e2]:turf[soil]
 if(!kind)return
 const cover=kind[1]*(wet?1:Math.max(0,Math.min(1,(patch-.3)*2.6)))
 if(hash(cell*13+scape.seed)>cover+.08)return
 return {kind,count:Math.round(1+8*cover*hash(cell*7+scape.seed)),flowers:['meadow','fields','alpine','rossa','oasis'].includes(soil)?.16:0,x,z}
}
// Reeds and tall grass on the banks of a brook or a ditch.
export const margin=(t,x,z,count=6)=>({kind:t<.55?[REEDS,.9,.17,0xf2f4e2]:[GRASS,.9,.16,t<.8?0x9fb457:0xb9b862],count:count+Math.round(t*4),flowers:.12,x,z})
export function tussocks({kind:[shape,,h,color],count,flowers,x,z},cell,emit){
 for(let k=0;k<count;k++){
  const r=n=>hash(cell*97+k*31+n),bloom=r(1)<flowers
  // Tufts gather around a few centres instead of covering a cell evenly.
  const c=k%2,cx=.8*(hash(cell*5+c)-.5),cz=.8*(hash(cell*11+c)-.5)
  const px=x+Math.max(-.49,Math.min(.49,cx+.42*(r(2)-.5))),pz=z+Math.max(-.49,Math.min(.49,cz+.42*(r(3)-.5)))
  const size=h*(.7+.65*r(4))
  emit(bloom?BLOOMS:shape,px,pz,size*(shape===FERN?2.3:2)*(bloom?1.1:1),size*(bloom?1.15:1),bloom?0xfbf7ec:color,r(5)*6)
 }
}
