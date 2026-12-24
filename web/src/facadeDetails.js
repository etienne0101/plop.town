// What each building family adds to a plain wall: shutters, balconies, iron
// grilles, glazed tiles, flowers and climbing plants. These are artistic
// interpretations of common regional features, not surveys. Every property
// draws its own mix, and a style without an entry keeps a sober default.
import {RAILING,CORNICE,LOUVRE,FLOWERS,LACE,TILES,LATTICE,CLIMBER,LINTEL,LAUNDRY,SIGN} from './trims.js'
import {traits as records} from './registry.js'

const hash=(n,k)=>(Math.imul(n*31+k*7919+17,0x9e3779b1)>>>16)/65536
const pick=(list,n,k)=>list[Math.floor(hash(n,k)*list.length)%list.length]
const geraniums=[0xd2353c,0xe0526a,0xf0a3b5]
const iron=0x27292c,terracotta=0xb5694a,cream=0xf0e6d0,oak=0x6b4a30

// Share values are the part of properties, or of façades, that show a
// feature. The registry names the pattern sheets, resolved here once.
const sheets={RAILING,CORNICE,LOUVRE,FLOWERS,LACE,TILES,LATTICE,CLIMBER,LINTEL,LAUNDRY,SIGN}
const traits=Object.fromEntries(Object.entries(records).map(([id,t])=>[id,{...t,
 ...(t.shutter?{shutter:sheets[t.shutter]}:{}),...(t.balcony?{balcony:{...t.balcony,code:sheets[t.balcony.code]}}:{})}]))
const sober={lintel:cream,eave:cream}
export const traitsOf=style=>traits[style.id]??(style.custom?{}:sober)

// Decide first, so that a balcony can open on a tall window.
export function facadePlan(style,i,lead,side,level,height,{door,open,residential}){
 const t=residential?traitsOf(style):sober,b=t.balcony
 const wide=!!b?.wide
 return {t,n:i*4+side,
  balcony:!!b&&open&&level>0&&(wide?level===1||hash(lead,3)<.5:true)&&hash(wide?lead*4+side:i*4+side,level*(wide?1:3)+5)<b.share,
  porch:open&&!level&&!!t.porch&&door&&hash(lead,6)<t.porch
 }
}

export function ornament(plan,{level,height,last,door,open,bays,width,sill,tall,lead,foot,wall,trim,edge,quad,detail,side,frame,wood}){
 const {t,n,balcony}=plan
 const flowers=(a,b,w,color,out)=>{
  detail(a,b,w,.027,.055,terracotta,out-.018)
  quad(FLOWERS,a,b-.004,w,.088,color,out+.011)
 }
 if(!door)for(const a of bays){
  if(t.lintel&&!wood&&!frame)quad(LINTEL,a,sill+tall+.018,width+.075,.052,t.lintel,.531)
  if(t.carved){
   quad(LACE,a,sill+tall+.012,width+.09,.062,edge,.548)
   quad(LACE,a,sill-.075,width+.07,.045,edge,.548)
  }
  if(t.painted&&hash(lead,8)<t.painted)quad(LACE,a,sill+tall+.018,width+.1,.056,0xc99a5a,.512)
  if(t.grille&&!level&&hash(lead,9)<t.grille)quad(LACE,a,sill-.03,width+.035,tall+.05,iron,.562)
  if(t.lattice&&level)quad(LATTICE,a,sill-.02,width+.02,tall*.45,trim,.556)
  if(t.box&&open&&!balcony&&hash(n*5+(a>0?1:0),level+11)<t.box[0])flowers(a,sill-.064,width+.05,pick(t.box[1],lead,12),.565)
  if(frame&&t.cross&&hash(lead,13)<t.cross&&sill>.09)for(const s of [-1,1])
   detail(a,.062,Math.hypot(width+.05,.07),.017,.03,trim,.503,s*Math.atan2(.07,width+.05))
 }
 if(balcony){
  const b=t.balcony,depth=b.wide?.17:.115,color=b.color??trim
  for(const a of b.wide?[0]:bays){
   const w=b.wide?.96:width+.15
   detail(a,-.03,w,.026,depth,b.code===LATTICE?color:edge,.5+depth/2)
   quad(b.code,a,-.004,w,b.wide?.135:.12,color,.5+depth)
   for(const s of [-1,1])side(b.code,a+s*w/2,-.004,depth,b.wide?.135:.12,color,.5+depth/2)
   if(!b.wide)for(const s of [-1,1])detail(a+s*w*.34,-.072,.022,.045,depth*.7,edge,.5+depth*.35)
   if(b.flowers&&hash(n,14)<.75)quad(FLOWERS,a,.075,w*.94,.085,pick(b.flowers,lead,15),.512+depth)
   else if(!b.wide&&hash(n*3+(a>0?1:0),16)<.4)quad(FLOWERS,a,-.002,w*.7,.1,pick(geraniums,n,17),.488+depth)
  }
 }
 if(plan.porch){
  // A front porch on turned posts, with its own steps and fretwork.
  detail(0,foot,1,-foot+.004,.2,edge,.6)
  for(const s of [-1,1]){
   detail(s*.47,0,.03,.43,.03,edge,.68);detail(s*.15,0,.03,.43,.03,edge,.68)
   quad(RAILING,s*.31,.004,.3,.12,edge,.682)
  }
  quad(LACE,0,.36,.96,.06,edge,.684)
  detail(0,.425,1.03,.03,.24,trim,.61)
 }
 if(!level){
  if(t.tiles&&hash(lead,18)<t.tiles[0])quad(TILES,0,.02,1,.112,pick(t.tiles[1],lead,19),.513)
  if(t.rail&&open&&foot>-.3){
   const spans=door?[[-.33,.3],[.33,.3]]:[[0,.96]]
   for(const [a,w] of spans)quad(RAILING,a,foot,w,.13-foot*.4,t.rail,.62)
  }
  if(open&&foot>-.3&&t.bed&&!plan.porch&&hash(n,20)<t.bed[0])
   for(const s of door?[-1,1]:[0])quad(FLOWERS,s*.33,foot,door?.28:.82,.13,pick(t.bed[1],lead,21),.575)
  if(open&&t.vine&&hash(n,22)<t.vine[0]){
   const s=hash(n,23)<.5?-1:1
   quad(CLIMBER,s*.425,foot,.17,Math.min(height*.5-foot-.05,.62+.5*hash(n,24)),pick(t.vine[1],lead,25),.541)
  }
  if(door&&t.noren&&hash(lead,26)<t.noren)quad(SIGN,0,.285,.27,.09,pick([0x27406b,0x7a2f35,0x46603f],lead,27),.6)
  if(door&&t.lantern&&hash(lead,28)<t.lantern){detail(.2,.24,.045,.085,.045,0xd9553a,.57);detail(.2,.322,.05,.01,.05,iron,.57)}
 }else{
  if(open&&t.oriel&&!door&&hash(n,29+level)<t.oriel){
   // A closed wooden balcony whose lattice lets the street be watched unseen.
   const a=bays.length===2?bays[hash(n,31)<.5?0:1]:0,c=t.tiles?0x7a4c2e:trim
   detail(a,.02,.27,.4,.12,c,.56)
   quad(LATTICE,a,.055,.25,.3,c,.623)
   for(const s of [-1,1])side(LATTICE,a+s*.138,.055,.115,.3,c,.56)
   detail(a,.41,.3,.026,.15,edge,.565)
   detail(a,-.02,.2,.045,.08,c,.54)
  }
  if(open&&t.laundry&&hash(n,32+level)<t.laundry)quad(LAUNDRY,0,.02,.78,.15,0xffffff,balcony?.66:.6)
 }
 if(last){
  if(t.eave==='lace')quad(LACE,0,.428,1.02,.062,edge,.562)
  else if(t.eave)quad(CORNICE,0,.4,1,.094,t.eave,.531)
  if(t.beams)for(const a of [-.375,-.125,.125,.375])detail(a,.405,.03,.03,.13,oak,.55)
 }
 // A gutter pipe on the end of some walls.
 if(open&&!wood&&hash(lead*4+(n&3),33)<.4)detail(.487,level?0:foot,.015,level?.5:.5-foot,.018,0x59605f,.536)
}
