// What each building family adds to a plain wall: shutters, balconies, iron
// grilles, glazed tiles, flowers and climbing plants. These are artistic
// interpretations of common regional features, not surveys. Every property
// draws its own mix, and a style without an entry keeps a sober default.
import {RAILING,CORNICE,LOUVRE,FLOWERS,LACE,TILES,LATTICE,CLIMBER,LINTEL,LAUNDRY,SIGN} from './trims.js'

const hash=(n,k)=>(Math.imul(n*31+k*7919+17,0x9e3779b1)>>>16)/65536
const pick=(list,n,k)=>list[Math.floor(hash(n,k)*list.length)%list.length]
const geraniums=[0xd2353c,0xe0526a,0xf0a3b5],roses=[0xd98a9c,0xb8404e,0xf0dcc8],hydrangeas=[0x7d8fcf,0xb981c4,0xd998b0],bougainvillea=[0xc22f80,0xa8347e,0xd8486a]
const iron=0x27292c,terracotta=0xb5694a,cream=0xf0e6d0,oak=0x6b4a30

// share values are the part of properties, or of facades, that show a feature.
const traits={
 loire:{eave:cream,lintel:cream,vine:[.35,roses],box:[.3,geraniums],door:[0x52675d,0x5b7787,0x7c3b34]},
 breton:{lintel:0xcfc7b6,bed:[.6,hydrangeas],door:[0x235998,0x2f6d4e,0x824937,0x455d60]},
 normand:{cross:.6,box:[.45,geraniums],vine:[.25,roses],door:[0x57382e,0x3f5d4a]},
 alsace:{cross:.75,box:[.85,geraniums],shutter:LOUVRE,door:[0x59352a,0x355f4c]},
 fachwerk:{cross:.8,box:[.6,geraniums],door:[0x48332c,0x2f5a46,0x7a3528]},
 basque:{balcony:{share:.55,code:RAILING,wide:true},box:[.4,geraniums],shutter:LOUVRE,door:[0x842f29,0x2f5a46]},
 provence:{shutter:LOUVRE,eave:terracotta,vine:[.4,bougainvillea],balcony:{share:.3,code:RAILING,color:iron},laundry:.15,box:[.35,geraniums],door:[0x51756b,0x5b7fa0,0x7a4a35]},
 romanTile:{shutter:LOUVRE,eave:terracotta,vine:[.35,roses],box:[.35,geraniums],door:[0x4b6654,0x7a4a35]},
 tuscan:{shutter:LOUVRE,eave:0xcbb48e,lintel:0xd9c6a2,vine:[.3,[0x8fa04a]],box:[.35,geraniums],door:[0x5c3b28,0x385346]},
 ligure:{shutter:LOUVRE,eave:cream,balcony:{share:.45,code:RAILING,color:iron},laundry:.4,box:[.35,geraniums],door:[0x244c42,0x5c3b28]},
 apulia:{lintel:0xe5d6b2,balcony:{share:.35,code:RAILING,color:iron},vine:[.3,bougainvillea],box:[.3,geraniums],door:[0x416779,0x3f7a6a]},
 catalan:{lintel:0xd8c39a,balcony:{share:.35,code:RAILING,color:iron},shutter:LOUVRE,vine:[.25,bougainvillea],door:[0x635439,0x3f5d4a]},
 castile:{grille:.7,eave:0xb98d61,balcony:{share:.4,code:RAILING,color:iron},door:[0x513b31,0x6b3f28],box:[.25,geraniums]},
 south:{grille:.65,tiles:[.55,[0x2f6aa0,0x2f7d6a,0xc08a2c]],balcony:{share:.4,code:RAILING,color:iron},box:[.6,geraniums],vine:[.3,bougainvillea],door:[0x306153,0x5c3b28,0x2f5f8a]},
 greek:{vine:[.4,bougainvillea],balcony:{share:.4,code:RAILING},box:[.35,geraniums],shutter:LOUVRE,door:[0x315e87,0x2e74a8,0x3d8f99]},
 bavaria:{balcony:{share:.7,code:LATTICE,color:oak,wide:true,flowers:geraniums},painted:.6,shutter:LOUVRE,box:[.6,geraniums],door:[0x66412c,0x35523f]},
 alpine:{balcony:{share:.75,code:LATTICE,color:0x7a5236,wide:true,flowers:geraniums},shutter:LOUVRE,box:[.6,geraniums],door:[0x513126,0x7d2f2b]},
 brique:{lintel:0xe8d5a8,eave:0xe8d5a8,box:[.2,geraniums],door:[0x35523f,0x7a3528,0x2c4f6b]},
 flamand:{door:[0x2f5a46,0x6c3326]},
 baltic:{lintel:0x7d3f2f,eave:0xa55036,box:[.25,geraniums],door:[0x31524b,0x2c4f6b,0x7a3528]},
 england:{lintel:0xefe2c2,eave:0xf2e9d6,rail:iron,bed:[.25,roses],box:[.2,geraniums]},
 thatch:{vine:[.7,roses],box:[.55,geraniums]},
 po:{shutter:LOUVRE,eave:0xb0603f,vine:[.4,[0x8fa04a]],door:[0x405646,0x5c3b28]},
 danube:{painted:.55,eave:0xf4ead2,shutter:LOUVRE,box:[.55,geraniums],door:[0x526951,0x6b4a30]},
 red:{bed:[.35,roses],box:[.3,geraniums],eave:'lace',door:[0x3f6b52,0x2c5a7a,0xe0c070]},
 fjord:{eave:'lace',box:[.3,geraniums],door:[0x3f6b52,0x2c5a7a]},
 east:{carved:1,eave:'lace',shutter:LOUVRE,box:[.3,geraniums],door:[0x2d6796,0x3f6b52,0x8a3a2e]},
 quebec:{lintel:0xe0d6c0,shutter:LOUVRE,bed:[.35,roses],door:[0x7b3025,0x2f5a46,0x2d4f7a]},
 montreal:{lintel:0xd8ccb8,eave:0xf1ece0,balcony:{share:.5,code:RAILING,color:iron}},
 plateau:{lintel:0xd4cfc3,eave:0x2d6796,balcony:{share:.4,code:LACE,color:iron}},
 cottage:{porch:.6,eave:'lace',bed:[.5,hydrangeas],shutter:LOUVRE,door:[0x8a3a2e,0x345d58,0x2d4f7a]},
 maritime:{porch:.35,eave:'lace',bed:[.4,[0x8f7cc0,0xd98a9c]],door:[0xd9a531,0xa8433a,0x2f5b7c]},
 prairie:{porch:.7,eave:'lace',bed:[.3,[0xe8b83a,0xd98a9c]],door:[0x664735,0x7a3528]},
 cabin:{balcony:{share:.4,code:LATTICE,color:0x6d4c33,wide:true},box:[.4,geraniums],door:[0x2f5a46,0x7a3528,0x4f3325]},
 westcoast:{bed:[.45,[0x9c86c8,0xd98a9c]],balcony:{share:.35,code:RAILING,color:0x33393c,wide:true},door:[0xc98d55,0x2d6170,0x8a3a2e]},
 adobe:{beams:true,grille:.35,tiles:[.35,[0x2f7d8a,0xc06a2c]],vine:[.3,bougainvillea],door:[0x2b7c84,0x5c3b28,0x3f6fa0]},
 creole:{balcony:{share:.9,code:LACE,color:iron,wide:true,flowers:[0x5f8a3c,0xd0508a]},shutter:LOUVRE,bed:[.3,[0xe06a3a,0xf0c040]],door:[0x306458,0xa8433a,0x3f6fa0]},
 andes:{oriel:.5,lintel:0xd9c4a0,box:[.3,geraniums],door:[0x3f6fa0,0x5c3b28,0x3f6b52]},
 jp:{noren:.45,lantern:.4,lattice:true},
 okinawa:{lantern:.3,bed:[.5,[0xd8344a,0xf0a03a]],lattice:true,door:[0x5f4c3b]},
 hokkaido:{bed:[.3,[0x9c86c8]],door:[0x6b4a3a,0x4f5b63]},
 maghreb:{oriel:.45,tiles:[.75,[0x2f6aa0,0x1f7a6a,0x3c8a8f]],vine:[.25,bougainvillea],door:[0x235767,0x2f7d6a,0x6d3a23]},
 savanna:{tiles:[.6,[0x7a3322,0x3b2a22]]},
 local:{shutter:LOUVRE,lintel:0xd8c6a4,vine:[.3,roses],box:[.3,geraniums],door:[0x56402b,0x3f5d4a]}
}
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
