import {customRoof} from './customRoof.js'
import {partStyle} from './designs.js'
import {customFacade} from './customFacade.js'
import {frontage,mansard,steppedGable} from './frontages.js'
import {isStreet} from './streets.js'
import {outlineLot,centre} from './roadside.js'
import {streetDoor} from './streets.js'
import {university} from './university.js'
import {foundation,lowerFacade,groundProfile} from './foundations.js'
import {venues,venueLift,venueCrown,venueFront} from './venues.js'
import {turret,bartizan} from './estates.js'
import {clearance,shops,isResidence,shopFacade,prestigeFacade,manner} from './commerce.js'
import * as T from 'three'
import {dirs,N,X,Y} from './land.js'
import {bilinear} from './mesh.js'
import {buildings,roofPlan,roofCell,deck,terraces,stairwells} from './roof.js'
import {arcadeFamily} from './styles.js'
import {lookFor} from './localStyles.js'
import {plex,isPlex} from './plex.js'
import {facadePlan,ornament,traitsOf} from './facadeDetails.js'
import {DOOR,SIGN,TILES} from './trims.js'
import {lodgeKind,lodgeGable,atticLight} from './lodge.js'

// Painted Nordic wooden houses: Falun red stays the most common, beside
// yellow ochre, whitewashed boards with a few red tile roofs, grey-blue and
// fir green. Wall, trim and an optional roof, one choice per property.
export const nordicPaints=[
 [0x973e2f,0xf9ecd2],[0x8c3729,0xf6ead0],[0xa2452f,0xf3e4c6],[0x93402e,0xfbf1dc],
 [0x9b3b2c,0xf9ecd2],[0x86352a,0xefe2c7],[0x9f4632,0xf7e9cd],
 [0xcd9c4b,0xf7ecd6],[0xd6ac5c,0xfaf2de],
 [0xefe9dc,0x55676b],[0xf3ecdf,0x7a4a35,0x9a4a33],
 [0x7c909b,0xf4efe4],[0x4f6b58,0xf2ead6]
]
export const nordicPaint=lead=>nordicPaints[(Math.imul(lead+53,0x9e3779b1)>>>16)%nordicPaints.length]
// Other painted homes, one choice per property. Ligurian facades in ochre,
// salmon, terracotta and pale yellow behind green shutters. Maritime
// shingles weathered grey or cedar beside red, mustard, blue and green
// clapboard with white trim. Greek whitewash with shutters mostly blue, then
// turquoise, green and oxblood, and a few ochre or pink island facades.
export const facadePaints={
 ligure:[[0xdc916b,0x244c42],[0xe7a96b,0x2f5a46],[0xe9c27a,0x244c42],[0xd77a5c,0x2a4f40],
  [0xefb69a,0x355b4c],[0xc9654a,0x24463c],[0xf0d6a8,0x3a5a52],[0xe58f58,0x234b40]],
 maritime:[[0x648396,0xffedcb],[0x8a8a83,0xf5f1e6],[0x9c7a5c,0xf4ecda],[0xa8433a,0xf6eedc],
  [0xe3b640,0xf8f2e2],[0x2f5b7c,0xf6f0e2],[0x4f7a5a,0xf3ecd9],[0xeee8da,0x2f3b46]],
 // Cedar left warm, stained or silvered by the rain, under charcoal and
 // moss green metal or cedar shakes. Wall, woodwork and roof.
 westcoast:[[0xb5774a,0x4a3527,0x39434a],[0x8a5636,0x2f2a26,0x46584c],[0xa39482,0xe9e0cf,0x3c4247],[0x5f6f62,0xd9b587,0x6b4b34],
  [0x3d4b54,0xc98d55,0x2f363b],[0xc48d58,0x5b3a28,0x745741],[0x7d4233,0xeadcc0,0x3f474b],[0xbb8250,0x34423b,0x3f5247]],
 cabin:[[0x9a613d,0x583727,0x54463b],[0xb07a4c,0x4f3325,0x4a5250],[0x7c4c33,0xd9b587,0x5f4836],[0x8d8272,0xeadcc0,0x4c5348],[0xa9683d,0x3b332d,0x5a3f33]],
 alsace:[[0xf2c68a,0x59352a],[0xe9b06a,0x5a3524],[0xd98f78,0x4f2f26],[0x9fb6c0,0x4a3428],[0xf3e6cb,0x5b382b],[0xa9b98a,0x4d3527],[0xc9705a,0x46291f],[0xe8d28c,0x56362a]],
 fachwerk:[[0xf4e8cd,0x48332c],[0xf0dcb2,0x54342a],[0xf7efdf,0x3b2f2b],[0xe9c9a0,0x4c3027],[0xdfe0cf,0x43352e],[0xefd3bb,0x5a3327]],
 basque:[[0xfff3dc,0x842f29],[0xffedcf,0x2f5a46],[0xfdf4e4,0x9a3a2e],[0xfaf0dc,0x2c4f6b]],
 danube:[[0xf0d3a1,0x526951],[0xf3e0a6,0x6b5138],[0xd9e0c0,0x59664a],[0xf0c9b4,0x5b6a55],[0xcfdde0,0x546270],[0xf6ecd4,0x6b4a35]],
 provence:[[0xeac187,0x51756b],[0xe2a873,0x6f8f8a],[0xf0d3a4,0x7d9aa8],[0xd99a78,0x5c7a64],[0xecc9a0,0x8b7f9c],[0xf3e2c4,0x5b7fa0]],
 south:[[0xfff5e3,0x306153],[0xfff8ea,0x2f5f8a],[0xfdf3df,0x5c3b28],[0xf6dfae,0x306153],[0xfff5e3,0x8a3a2e]],
 creole:[[0xf1c989,0x306458],[0xe79a80,0xf4ecd8],[0x8fc0b4,0xf6eedb],[0xf0dc9a,0x3f6fa0],[0xe9b7b0,0x4a6a5a],[0xa9c4d8,0xf4ecd8],[0xf4ead4,0x8a3a2e]],
 adobe:[[0xd5a277,0x684034],[0xc98a63,0x2b7c84],[0xe0b78c,0x5c3b28],[0xe8a27c,0x3f6fa0],[0xf0d2a0,0x7a3f2c],[0xd98a72,0x3b5a52]],
 andes:[[0xc4a27b,0x3f6fa0],[0xf4ead2,0x3f6fa0],[0xf2e6cc,0x3f6b52],[0xd9b48a,0x795738]],
 cottage:[[0xe8d6a9,0x345d58],[0xf0e9da,0x3a4a55],[0xb9c8c0,0xf6efe0],[0xd9b79a,0xf4ecdc],[0x9fb0bd,0xf6f0e4],[0xe9dcc0,0x7a3528]],
 greek:[[0xfff7ea,0x315e87],[0xfdf6e8,0x2b5a86],[0xfbf4e6,0x2e74a8],[0xfff7ea,0x3d8f99],
  [0xfaf2e4,0x4f7a4c],[0xfdf6ea,0x8e3b2f],[0xf1d9a8,0x3f5d4a],[0xf2c8b3,0x315e87]]
}
const terraced=new Set(['alsace','fachwerk','ligure','creole','danube','provence','adobe'])
export const facadePaint=(style,lead)=>{const p=facadePaints[style];return p?.[(Math.imul(lead+97,0x9e3779b1)>>>16)%p.length]}
// Painted tin roofs of Hokkaido houses: mostly blue, then red, green, brown
// and slate. One colour per property.
export const hokkaidoRoofs=[0x3d6d8a,0x35607c,0x46789a,0xa4423a,0x93392f,0x4f7a5c,0x6b4a3a,0x5b6f7d]
export const hokkaidoRoof=lead=>hokkaidoRoofs[(Math.imul(lead+71,0x9e3779b1)>>>16)%hokkaidoRoofs.length]
// Turf roofs on some wooden homes in Norway and the Faroe Islands, an
// artistic interpretation of torvtak: a lower pitch, grass that thins and
// browns towards the eaves, a dark retaining board under the turf. More
// common in the Faroes. Returns [eaves, ridge] or null, one per property.
export const sodRoofs=[[0x4f6234,0x7a9446],[0x566a36,0x86a04c],[0x5a6233,0x8f9a4e],[0x4a5f38,0x6f8f4a],[0x61683a,0x9aa458]]
// Gassho-zukuri farmhouses of Shirakawa-go and Gokayama, an artistic
// interpretation: a very steep thatched gable, grey at the eaves and golden
// near the ridge, no chimney. Common in the Hida mountains, rarer in other
// Japanese mountain towns. Returns [eaves, ridge] or null, one per property.
export const gasshoRoofs=[[0x66563c,0x9c8452],[0x6e5a3a,0xa88c56],[0x5c5140,0x8f7c58],[0x75613f,0xb0935c]]
export function gasshoRoof(camp={},lead=0){
 const [lon,lat]=camp.center??[],h=camp.field?.h?.[camp.site?.anchor??(N*N>>1)]??0
 const share=String(camp.code??'').split('-')[0]!=='JP'?0:lat>35.6&&lat<36.8&&lon>136.3&&lon<137.6?.5:h>=350?.2:0
 const r=(Math.imul(lead+191,0x9e3779b1)>>>16)/65536
 return r<share?gasshoRoofs[Math.floor(r/share*gasshoRoofs.length)]:null
}
// Painted front doors on Irish homes and Georgian brick terraces, an
// artistic interpretation of Dublin doors and Irish village cottages:
// pillar box red, royal blue, bottle green, yellow, plum, teal, orange,
// and black. Most Irish doors are painted, about half of Georgian ones.
// One colour per property, or null for natural wood.
export const doorPaints=[0xa8302c,0x2c4f8c,0x2f5e3f,0xd9a531,0x5b3a6e,0x2b7578,0xc2562a,0x23262b]
export function doorPaint(style,lead=0){
 const share=style==='thatch'?.78:style==='england'?.5:0
 const r=(Math.imul(lead+157,0x9e3779b1)>>>16)/65536
 return r<share?doorPaints[Math.floor(r/share*doorPaints.length)]:null
}
export function sodRoof(code='',lead=0){
 const country=String(code??'').split('-')[0],share=country==='FO'?.55:country==='NO'?.32:0
 const r=(Math.imul(lead+113,0x9e3779b1)>>>16)/65536
 return r<share?sodRoofs[Math.floor(r/share*sodRoofs.length)]:null
}

// each(group,generate,positions,colors), when given, decides for every
// connected building whether to generate it or to reuse a cached copy.
// Split one face of a lot into facade modules of about one cell each.
// Returns null for a face close to one cell, the usual case. Otherwise
// each module gives its start and span in lot coordinates (-.5 to .5);
// a half module takes the remainder and the middle whole module the door.
export function facadeModules(corners,dx,dz){
 if(!corners)return null
 const end=k=>bilinear(corners,(dx+dz*k)/2,(dz-dx*k)/2)
 const [p,q]=[end(-1),end(1)],length=Math.hypot(p[0]-q[0],p[1]-q[1])
 if(!(length>=1.35))return null
 const units=Math.max(1.5,Math.round(length*2)/2)
 const whole=Math.floor(units),widths=[...Array(whole).fill(1),...(units>whole?[.5]:[])]
 const door=Math.floor((whole-1)/2)
 let from=-.5
 return widths.map((w,k)=>{
  const mod={from,span:w/units,half:w<1,door:k===door,first:k===0,last:k===widths.length-1}
  from+=w/units
  return mod
 })
}
export function architecture(camp,height,put,box,grid,setLot=()=>{},each=null,sample=null,bases=new Map(),urban=null){
 const {cells}=camp
 let active
 const positions=[],colors=[]
 const shade=new T.Color()
 // An optional crest colour blends towards the ridge.
 function face(points,y,rise,color,crest){
  const c=new T.Color(color),k=crest==null?null:new T.Color(crest)
  for(const [x,h,z] of points){
   const [u,v]=grid?grid.at(active,x-X(active),z-Y(active)):[x,z]
   const t=k?shade.copy(c).lerp(k,Math.min(1,Math.max(0,h))):c
   positions.push(u,y+rise*h,v);colors.push(t.r,t.g,t.b)
  }
 }
 function generate(group){
  const lead=group[0],id=cells[lead].id,{design,standard}=lookFor(camp,cells[lead]),family=arcadeFamily(camp,design?null:standard)
  const style=design?partStyle(design,id,lead,camp.draftDesign?undefined:urban?.areas.get(lead)?.renown):standard
  const terrain=new Map(group.map(i=>[i,groundProfile(i,height,grid,sample)]))
  const base=Math.max(...group.map(i=>{
   const g=terrain.get(i)
   return Math.max(g.centre+.065,g.high+(cells[i].gap===0?.46:.018))
  }))
  for(const i of group)bases.set(i,base)
  const clipped=new Map()
  if(grid)for(const i of group)if(cells[i].porch==null){
   const ring=outlineLot(grid.lots[i],cells)
   if(ring.length!==4||Math.abs(ring[0][0])<.4999||Math.abs(ring[0][1])<.4999)clipped.set(i,ring)
  }
  function cornerBay(i,top,rise,tiles,wall,trim,profile,crest){
    const footprint=clipped.get(i),ground=terrain.get(i),x=X(i),z=Y(i),h=cells[i].h
    const [cx,cz]=centre(footprint)
    let entrance=false
    for(let k=0;k<footprint.length;k++){
     const [a,b]=footprint[k],[u,v]=footprint[(k+1)%footprint.length]
     const dx=u-a,dz=v-b,len=Math.hypot(dx,dz),angle=Math.atan2(-dz,dx)
     if(len<.001)continue
     const at=(shape,along,y,w,t,d,c,out)=>put(shape,x+(a+u)/2+(dx*along+dz*(out-.5))/len,y,z+(b+v)/2+(dz*along-dx*(out-.5))/len,w,t,d,c,angle)
     const panel=(a,out,y,w,t,d,c)=>at(0,a,y,w,t,d,c,.5+out)
     panel(0,-.025,ground.low-.18,len,top-ground.low+.18,.05,wall)
     panel(0,0,top-.047,len,.047,.044,trim)
     const diagonal=Math.abs(dx*dz)>.001
     if(len>.42){
      const grade=sample?sample(...grid.at(i,(a+u)/2,(b+v)/2)):height[i]
      const lower=lowerFacade(at,base,grade,trim,wall,diagonal,len)
      for(let j=0;j<h;j++){
       const door=diagonal&&!entrance&&!j&&!lower
       if(door)entrance=true
       for(const s of len>.8?[-.25,.25]:[0]){
        const entry=door&&s<.1
        panel(s,.005,base+j*.5+(entry?0:.14),entry?.17:.132,entry?.34:.21,.02,trim)
        panel(s,.019,base+j*.5+(entry?0:.155),entry?.135:.104,entry?.317:.18,.012,entry?0x663f2c:0x35495a)
       }
      }
     }
     const peak=profile?.peak??[x+cx,1,z+cz]
     const edge=(a,b)=>profile?.edge.find(([px,,pz])=>px===x+a&&pz===z+b)??[x+a,0,z+b]
     const middle=edge((a+u)/2,(b+v)/2)
     const y=profile?top+.018:top
     if(middle[1]){
      face([edge(a,b),peak,middle,middle,peak,edge(u,v)],y,rise,tiles,crest)
     }else face([edge(a,b),peak,edge(u,v)],y,rise,tiles,crest)
    }
  }
  if(id==='college')return university(group,cells,base,terrain,grid,put,i=>{active=i;setLot(i)},face,style,clipped,cornerBay,family)
  if(id==='home'&&isPlex(style)){
   return plex(group,cells,base,terrain,grid,put,i=>{active=i;setLot(i)},face,style,clipped,cornerBay,streetDoor)
  }
  const shop=shops[id],hall=id==='market',size=group.length
  const venue=venues.has(id),lift=venueLift(id,size)
  const academic=['library','school'].includes(id),works=['paper','saw','kiln','iron'].includes(id)
  const fort=id==='fortress',manor=id==='manor',castle=id==='castle',noble=castle||manor||fort
  const seed=((Math.imul(lead,2654435761)>>>0)%101)/101
  const tone=(color,k)=>new T.Color(color).multiplyScalar(k).getHex()
  // One family of eaves, dormers and tower caps per property.
  const tallest=Math.max(...group.map(i=>cells[i].h))
  const form=(size===1?0:size<=3?1:size<=6?2:3)+(style.gable?0:style.rise<.34?2:1)
  const glazedHall=hall&&['paris','flamand','brique','england','quebec','local'].includes(style.id)&&size>=2
  const paris=style.id==='paris'&&!noble&&!works
  const flemish=style.id==='flamand'&&!noble&&!works
  const breton=id==='home'&&style.id==='breton'
  const north=style.id==='hokkaido'&&!works&&!noble
  const west=style.id==='westcoast'&&!works&&!noble
  const lodge=!style.custom&&style.gable&&style.kind==='log'&&!works&&!noble?lodgeKind(lead):null
  const paint=style.custom||id!=='home'?null:style.id==='red'?nordicPaint(lead):facadePaint(style.id,lead)??null
  const tin=id==='home'&&north?hokkaidoRoof(lead):null
  const sod=id==='home'&&!style.custom&&['red','fjord'].includes(style.id)?sodRoof(camp.code,lead):null
  const gassho=id==='home'&&!style.custom&&style.id==='jp'?gasshoRoof(camp,lead):null
  const thatch=sod??gassho
  const painted=id==='home'&&!style.custom?doorPaint(style.id,lead):null
  // Interpret the same kit as steeper cottages and lower shop roofs.
  const profileSeed=north?(Math.imul(lead^(lead>>>3),0x85ebca6b)>>>30):0
  // Machiya: straight posts without braces, wooden lattices on ground floor windows.
  const machiya=style.id==='jp'&&!noble&&!works
  // Pick one finish for the whole longère, including adjoining wings.
  const cottage=(Math.imul(lead+31,0x9e3779b1)>>>16)%4
  const granite=[0xa49c8d,0xa59b8a,0xc6c0b3,0xb6a795][cottage]
  const prestige=shops[id]?.prestige,gothic=prestige&&manner(style.id)==='gothic'
  const kind=style.custom?style.kind:noble||prestige&&!gothic?'ashlar':works?'log':style.kind
  const baseTrim=style.custom?style.trim:works?0x58331f:style.trim
  const baseWall=fort?tone(style.wall,.78):castle||manor?style.wall:prestige&&!gothic?0xeed9b3:works?0xb68053:tone(style.wall,.925+.145*seed)
  const tiles=thatch?tone(thatch[0],.95+.1*seed):style.custom?style.roof:paris||flemish?style.roof:breton?[0x374451,0x434a57,0x414d5d,0x363e4b][cottage]:paint?.[2]?tone(paint[2],.94+.12*seed):tin?tone(tin,.95+.1*seed):noble?style.roof:hall?tone(style.roof,.91+.18*seed):academic&&family?style.roof:({school:0x88503d,library:0x416463,iron:0x4f4140})[id]||tone(style.roof,.875+.21*seed)
  const crest=thatch?tone(thatch[1],.95+.1*seed):null
  // The prow of a corner building carries a low, even roof.
  const slim=size<4&&group.some(i=>{
   const q=grid?.lots?.[i]?.free&&grid.lots[i].corners
   if(!q)return false
   const side=k=>Math.hypot(q[k].x-q[(k+1)%4].x,q[k].z-q[(k+1)%4].z)
   return Math.min(side(0)/side(2),side(2)/side(0),side(1)/side(3),side(3)/side(1))<.5
  })
  const rise=(sod?.29+.06*seed:gassho?.98+.14*seed:style.custom?style.rise:north?(tin?[.32,.51,.41,.56][profileSeed]:hall?.29:academic?.38:.25):breton?[.535,.48,.494,.56][cottage]:style.rise*(noble?1.14:hall?1.05+lift*.28:academic?1.04:1)*(id==='home'||noble||hall?.87+.05*form:1))*(slim?.5:1),stone=0x998a7b,ivory=0xefdbb8
  const courts=new Map()
  const decks=castle||fort?new Set():grid?terraces(cells,grid,group,courts):new Set(group.filter(i=>deck(cells,i)))
  if(venue||manor)for(const i of decks)if(!courts.has(i))decks.delete(i)
  const stairs=stairwells(cells,grid,decks)
  const same=(j,h)=>cells[j]?.id===id&&cells[j].style===cells[lead].style&&cells[j].h>=h
  const adj=(i,d)=>grid?grid.lots[i].neighbors[dirs.indexOf(d)]:i+d
  const doors=new Map(),streetFront=[]
  for(const i of group){
   const j=grid?streetDoor(grid,cells,i):null
   if(j!=null){
    doors.set(i,dirs[grid.lots[i].neighbors.indexOf(j)])
    if(cells[i].porch==null&&!clipped.has(i))streetFront.push(i)
   }
  }
  const front=group.filter(i=>!same(adj(i,N),1)).sort((a,b)=>grid?grid.lots[b].z-grid.lots[a].z:Y(b)-Y(a)||X(a)-X(b))
  let entrance=front[Math.floor(front.length/2)]??lead
  if(venue||manor||castle){
   const candidates=streetFront.length?streetFront:front.filter(i=>!clipped.has(i)&&!cells[adj(i,N)])
   const x=i=>grid?grid.lots[i].x:X(i),z=i=>grid?grid.lots[i].z:Y(i)
   const cx=group.reduce((a,i)=>a+x(i),0)/size,cz=group.reduce((a,i)=>a+z(i),0)/size
   const score=i=>(x(i)-cx)**2+(z(i)-cz)**2
   entrance=candidates.sort((a,b)=>score(a)-score(b))[0]??entrance
  }
  const towers=new Set(group.filter(i=>!paris&&!flemish&&!breton&&!tin&&!style.custom&&isResidence(id)&&cells[i].h>=3&&(id!=='home'||!['log','board'].includes(kind)&&(Math.imul(i+29,0x9e3779b1)>>>16)%5<2)&&dirs.every(d=>!same(adj(i,d),cells[i].h))))
  const {plans,main}=fort?{plans:new Map()}:roofPlan(group,cells,grid,new Set([...decks,...towers]),works&&!style.custom||style.gable||glazedHall,clipped)
  // Related tints, shared vertically and across pairs of neighbouring bays.
  const lime=['stone','brick','ashlar','quebec'].includes(kind)
  const wood=['log','board'].includes(kind)
  const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).getHex()
  const finishes=[[baseWall,baseTrim],[mix(baseWall,wood?0xcb955f:0xfff2d9,wood?.115:.38),mix(baseTrim,0x455b52,.22)],
   [mix(baseWall,wood?0x562e23:0xb56341,wood?.23:.30),mix(baseTrim,0x573f34,.24)]]
  for(const i of group){
   const l=grid?.lots[i]
   const key=l?.col!=null?Math.floor(l.col/2)+Math.floor(l.row/2)*131:i
   // Terraced towns change colour from one narrow house to the next.
   const house=paint&&size>2&&terraced.has(style.id)?facadePaint(style.id,lead+key*13):paint
   const variant=id==='home'?(Math.imul(key+17,0x9e3779b1)>>>16)%3:0
   const rich=(urban?.areas.get(i)?.score??0)>=50
   const [wall,trim]=style.custom?[style.wall,style.trim]:paris?[tone(style.wall,.97+seed*.065),baseTrim]:flemish?[[0x934f38,0xb76341,0x8d4232][variant],baseTrim]:breton?[[0xeee9d9,0x455d60],[0xbcaa8e,0x546451],[0xf8f4e9,0x235998],[0xb1a99c,0x824937]][cottage]:house?[tone(house[0],.97+.06*seed),house[1]]:finishes[variant]
   active=i;setLot(i)
   const near=d=>adj(i,d)
   const {h}=cells[i],x=X(i),z=Y(i),top=base+h*.5+lift
   const ground=terrain.get(i)
   if(clipped.has(i)&&!fort){
    cornerBay(i,top,rise,tiles,wall,trim,plans.get(i),crest)
    continue
   }
   const joined=j=>cells[j]?.id===id&&cells[j].style===cells[lead].style&&cells[j].h===h&&!decks.has(j)&&(!fort||cells[j].parts?.[h-1]===3)
   const profile=plans.get(i)
   const roofEnds=profile?.ends??[]
   const span=d=>{
    let n=0,k=i,j=near(d)
    while(n<3&&same(j,1)){
     n++
     const next=grid?grid.lots[j].neighbors[(grid.lots[j].neighbors.indexOf(k)+2)%4]:j+d
     k=j;j=next
    }
    return n
   }
   const mass=group.length>=4
   const porch=cells[i].porch
   const module=cells[i].parts?.[h-1]??0
   const peak=dirs.every(d=>!same(near(d),h))
   const tower=fort?module===1||module===0&&h>=3&&peak:towers.has(i)
   foundation(put,i,cells[i],base,ground,k=>cells[near(dirs[k])],wall,stone,ivory,trim,family)
   const cut=clearance(cells[i])*.5
   const side=stairs.get(i),access=side!=null
   if(!access)box(x,base+cut,z,1,h*.5+lift-cut,1,wall)
   else{
    // Leave the last storey and the slab open along the stair flight.
    const u=[1,0,-1,0][side],v=[0,1,0,-1][side],angle=Math.atan2(u,v)
    const slab=(a,b,y,w,t,d,color)=>put(0,x+a*v+b*u,y,z-a*u+b*v,w,t,d,color,angle)
    if(h>1+cut*2)box(x,base+cut,z,1,(h-1)*.5-cut,1,wall)
    for(const sign of [-1,1]){
     slab(sign*.357,0,top-.5,.286,.5,1,wall)
     slab(sign*.357,0,top,.286,.052,1,0xe2be8e)
     slab(sign*.214,.075,top+.05,.034,.115,.85,trim)
    }
    slab(0,-.425,top-.5,.428,.552,.15,0xe2be8e)
    for(let j=0;j<10;j++){
     const t=(j+1)*.0552
     slab(0,.4575-j*.085,top-.5,.428,t,.085,stone)
     slab(0,.4575-j*.085,top-.51+t,.428,.015,.09,ivory)
    }
   }
   const streetSide=doors.get(i)
   const doorSide=(venue||manor||castle)&&i!==entrance?null:streetSide!=null?streetSide
    :i===entrance?[N,...dirs].find(d=>!cells[near(d)]):null
   for(const d of dirs){
    const dx=Math.abs(d)===1?d:0,dz=(d-dx)/N,along=dz-dx*N
    const grade=ground.edge(dirs.indexOf(d))
    const at=(shape,a,y,w,t,depth,color,out)=>put(shape,x+dx*out+a*dz,y,z+dz*out-a*dx,w,t,depth,color,Math.atan2(dx,dz))
    const edgeColor=kind==='frame'||kind==='log'?trim:ivory
    const lower=porch==null&&!same(near(d),1)&&lowerFacade(at,base,grade,edgeColor,wall,
     d===doorSide||!cells[near(d)]&&dz===1,1,kind==='brick'?3:lime?4:kind==='log'?1:kind==='board'?2:0)
    const len=1+span(along)+span(-along)
    const streetFacing=isStreet(cells[near(d)]?.id)
    const corner=streetFacing?(isStreet(cells[near(along)]?.id)?1:isStreet(cells[near(-along)]?.id)?-1:0):0
    // A long lot would stretch its facade in the shader. Draw the face as
    // modules of real width instead, so openings and textures keep their
    // size and spacing, with a half module where a whole one does not fit.
    // Shops, venues, monuments, manors, forts, workshop designs and town frontages
    // compose a whole face at once, so they keep a single module for now.
    const composed=shop||venue||prestige||academic||manor||fort||style.custom||paris||flemish||corner
    const place=put,face=Math.atan2(dx,dz)
    for(const mod of (!composed&&facadeModules(grid?.lots[i]?.corners,dx,dz))||[null]){
    const put=!mod?place:(shape,px,py,pz,w,t,depth,color,angle,roll)=>{
     const a=(px-x)*dz-(pz-z)*dx,out=(px-x)*dx+(pz-z)*dz
     // Corner posts, quoins and angled corner pieces stay at the two ends.
     if(Math.abs(a)>.4&&(w<.15||angle!==face)&&(a<0?!mod.first:!mod.last))return
     const b=mod.from+(a+.5)*mod.span
     // Openings keep their real width in a half module too.
     const scale=mod.span*(mod.half&&w<.5?2:1)
     place(shape,x+dx*out+b*dz,py,z+dz*out-b*dx,angle===face?w*scale:w,t,depth,color,angle,roll)
    }
    const at=(shape,a,y,w,t,depth,color,out)=>put(shape,x+dx*out+a*dz,y,z+dz*out-a*dx,w,t,depth,color,face)
    const doorHere=!mod||mod.door,half=!!mod?.half
    for(let j=0;j<h;j++){
     if(j<cut*2||same(near(d),j+1)||access&&j===h-1&&d===dirs[side])continue
     const y=base+j*.5+(j?lift:0)
     function detail(a,b,w,t,depth,color,out=.5,roll=0){
      // Thin facade inlays are single, outward-facing panels. Retain
      // volume on cornices, ledges, awnings and exposed frames.
      const flat=depth<=.032&&out>=.5&&!roll
      if(flat)out+=depth*.5
      put(flat?9:0,x+dx*out+a*dz,y+b,z+dz*out-a*dx,w,t,depth,color,Math.atan2(dx,dz),roll)
     }
     function pane(a,b,w,t,color,out=.524){
      put(15,x+dx*out+a*dz,y+b,z+dz*out-a*dx,w,t,north||west?(w>.35?.25:.125):.025,color,Math.atan2(dx,dz))
     }
     // Ornaments drawn by the glazing shader, facing out or across a facade.
     const quad=(code,a,b,w,t,color,out=.53)=>put(15,x+dx*out+a*dz,y+b,z+dz*out-a*dx,w,t,code,color,face)
     const across=(code,a,b,w,t,color,out)=>put(15,x+dx*out+a*dz,y+b,z+dz*out-a*dx,w,t,code,color,face+Math.PI/2)
     if(family&&!j&&!lower&&porch==null&&(academic||hall||!style.custom&&shop&&!venue&&d===doorSide)){
      const shape=family==='maghreb'?17:18
      const door=d===doorSide,accent=shop?.color??trim
      const cap=.5+lift
      for(const a of door?[0]:[-.212,.212]){
       const w=door?.427:.302,sill=door?0:.064
       at(shape,a,y+sill,w+.074,cap-sill-.047,.02,trim,.539)
       at(shape,a,y+sill,w+.037,cap-sill-.065,.02,ivory,.546)
       at(shape,a,y+sill,w,cap-sill-.09,.02,door?style.door??0x65402c:0x20384a,.553)
       if(door){
        detail(0,.012,.012,cap-.137,.034,trim,.556)
        for(const s of [-1,1])detail(s*.043,.151,.016,.04,.024,0xeab858,.568)
       }else pane(a,.084,.18,.197,trim,.56)
      }
      detail(0,cap-.049,1,.049,.136,accent,.542)
      if(door){
       for(const s of [-1,1]){
        detail(s*.364,ground.low-y,.072,y-ground.low+cap-.074,.079,ivory,.662)
        detail(s*.364,cap-.119,.113,.062,.128,trim,.662)
       }
       detail(0,cap-.057,.958,.06,.32,tiles,.612)
       if(shop)for(let k=-3;k<=3;k++)detail(.123*k,cap-.044,.119,.049,.025,k%2?ivory:accent,.779)
      }
      continue
     }
     if(style.custom&&!(fort&&porch!=null)){
      const surface=(shape,a,b,w,t,depth,c,out,roll=0)=>put(shape,x+dx*out+a*dz,y+b,z+dz*out-a*dx,w,t,depth,c,Math.atan2(dx,dz),roll)
      customFacade(style,surface,!j&&d===doorSide&&!lower&&porch==null,shop)
      if(j===h-1&&!decks.has(i)&&!joined(near(d)))detail(0,.49+(!j?lift:0),1.038,.04,.11,tiles)
      continue
     }
     if(fort){
      const role=cells[i].parts?.[j]??0
      const gate=porch===dirs.indexOf(d)%2&&j===cut*2
      const door=!j&&d===doorSide&&porch==null&&!lower
      detail(0,.44,1,.06,.095,ivory)
      if(gate||door){
       detail(0,.027,.49,.37,.073,trim)
       if(gate){
        detail(0,.045,.36,.336,.04,0xa03438,.55)
        detail(0,.097,.055,.235,.025,0xe9bd62,.58)
        detail(0,.195,.21,.054,.025,0xe9bd62,.58)
       }else for(const s of [-1,1])detail(s*.11,.015,.205,.336,.052,0x623d2a,.542)
       for(const s of [-1,1])detail(s*.293,.006,.062,.432,.13,ivory)
      }else for(const a of role===3?[-.32,0,.32]:[-.235,.235]){
       const w=[.108,.072,.153,.222][role],b=role===2?.056:.126
       detail(a,b-.03,w+.058,.407-b,.045,ivory)
       pane(a,b,w,.35-b,role===2?0x396690:0x283338)
       if(role>=2){
        detail(a,b,.019,.352-b,.024,0xe5ca94,.55)
        detail(a,.237,w,.02,.024,0xe5ca94,.55)
       }
      }
      continue
     }
     if(corner===1&&j>0&&(paris||flemish)){
      // One projecting bay per street corner, shared by its two facades.
      const bay=(b,w,t,depth,color,out)=>{
       const s=out*Math.SQRT1_2
       put(0,x+(dx+dz)*s,y+b,z+(dz-dx)*s,w,t,depth,color,Math.atan2(dx,dz)+Math.PI/4)
      }
      bay(0,.236,.5,.224,wall,.655)
      bay(.071,.174,.316,.032,0x364854,.772)
      bay(.063,.017,.338,.036,ivory,.788)
      bay(.24,.174,.02,.036,ivory,.788)
      bay(.405,.279,.068,.26,ivory,.67)
      if(j===h-1)bay(.473,.269,.035,.248,0x495362,.67)
     }
     // Only the public elevation gets awnings and display counters.
     // On the back use the region's wall and trim, with one service door.
     if(shop&&!j&&!hall&&!lower&&porch==null&&d!==doorSide&&
        (!streetFacing||d===-streetSide)&&
        d!==(streetSide??doors.get(entrance)??N)&&!['parish','abbey','playhouse','brewery','cellar','distillery'].includes(id)){
      const service=i===entrance&&d===-(doorSide??N)
      detail(0,0,1,.06,.064,stone,.507)
      detail(0,.443+lift,1,.037,.09,edgeColor,.513)
      for(const sign of [-1,1]){
       const u=sign*(service?.316:.231)
       detail(u,.137,.222,.211,.042,edgeColor,.513)
       pane(u,.153,.186,.176,trim,.541)
       detail(u,.15,.015,.185,.018,trim,.552)
       detail(u,.248,.188,.014,.018,trim,.552)
       detail(u,.128,.247,.025,.087,edgeColor,.537)
       if(!service&&(i%2||size===2))for(const s of [-1,1]){
        detail(u+s*.139,.144,.072,.185,.036,trim,.54)
        detail(u+s*.139,.181,.077,.014,.02,edgeColor,.568)
       }
      }
      if(service){
       detail(0,.02,.232,.318,.044,edgeColor,.518)
       detail(0,.022,.192,.289,.021,trim,.548)
       detail(0,.191,.136,.091,.017,0x40545b,.567)
       detail(.062,.141,.023,.018,.024,0xdba960,.571)
       detail(0,.011,.269,.034,.14,stone,.559)
       detail(0,.352,.29,.031,.127,tiles,.554)
       detail(.152,.254,.034,.061,.048,0xf4ce89,.537)
       detail(.152,.315,.048,.014,.056,trim,.537)
      }
      continue
     }
     if(venue&&!hall&&porch==null&&(!j||j<h-(cells[i].homes??0))){
      venueFront(id,detail,pane,shop.color,style,wall,!j&&!lower&&i===entrance&&d===doorSide,j?.5:.5+lift,j>0,streetFacing||d===(doors.get(entrance)??N))
      continue
     }
     if((paris||flemish||corner)&&frontage(detail,pane,paris,flemish,j,h,wall,rich&&streetFacing,corner,quad,across,!((cells[near(d)]?.h??0)>j),i))continue
     if(rich&&streetFacing&&j===0&&!lower&&porch==null){
      detail(-.37,.267,.025,.124,.112,0x39372d,.576)
      detail(-.37,.251,.073,.091,.056,0xffdd85,.64)
      detail(-.37,.337,.088,.018,.078,0x283336,.64)
      if(shop){
       detail(.334,.047,.181,.071,.128,0x9e6443,.639)
       detail(.334,.112,.192,.055,.129,0x597b43,.643)
       for(const s of [-1,1])detail(.334+s*.044,.158,.043,.039,.056,0xf3a989,.663)
      }
     }
     if(prestige&&(!lower||j)&&j<h-(cells[i].homes??0)&&!(!j&&porch!=null)){
      prestigeFacade(id,j,detail,pane,d===N,style.id,j===h-1)
      continue
     }
     if(shop&&j&&j<h-(cells[i].homes??0)){
      shopFacade(id,j,detail,pane,d===N)
      continue
     }
     if(shop&&!j&&!lower&&porch==null){
      const accent=hall?trim:paris?0x24483f:flemish?0x6c3326:shop.color,head=.5+lift,wood=0x503121
      const band=(a,b,w,t,c,out=.535)=>detail(a,b,w,t,.03,c,out)
      const street=cells[near(d)]?.id
      const awning=!street||['avenue','path','roman','cycleway','boulevard','pedestrian','monument','garden'].includes(street)
      band(0,.014,.996,head-.029,accent,.507)
      band(0,.04,.86,head-.153,hall?0x173838:0x284457)
      for(const k of [-1,1]){
       band(k*.459,0,.079,head,hall?ivory:stone,.548)
       if(shop.terrace)put(15,x+dx*.56+dz*k*.27,y+.115,z+dz*.56-dx*k*.27,.314,.173,.025,0x64818a,Math.atan2(dx,dz))
       else band(k*.27,.115,.314,.173,0x64818a,.553)
       for(let n=-1;n<=1;n++)band(k*.27+n*.093,.115,.014,.178,wood,.57)
       band(k*.27,.096,.34,.023,ivory,.569)
       if(hall){
        band(k*.454,head-.134,.132,.069,ivory,.574)
        band(k*.454,.01,.135,.09,stone,.572)
       }
      }
      band(0,.01,.178,.323,wood,.556)
      band(0,.154,.132,.145,0x50818a,.572)
      if(hall){
       band(0,.407,.809,lift-.028,0x427382,.558)
       for(let k=-4;k<=4;k++)band(k*.094,.4,.017,lift,accent,.58)
       for(const sign of [-1,1])detail(sign*.16,.405+lift*.45,.383,.025,.021,ivory,.591,-sign*.51)
       band(0,head-.099,1.03,.042,ivory,.569)
      }
      if(hall&&!glazedHall){
       const timber=kind==='frame'||kind==='log'||kind==='board'
       const post=timber?trim:wall
       for(const s of [-1,1]){
        detail(s*.437,0,.094,head,.116,post,.648)
        detail(s*.437,0,.134,.083,.144,stone,.648)
        if(timber)detail(s*.333,head-.134,.327,.048,.071,trim,.647,-s*.77)
        else for(let k=0;k<4;k++)band(s*(.37-.051*k),head-.242+.04*k,.078,.118,post,.654)
       }
       detail(0,head-.08,1.022,.08,.24,post,.592)
      }
      if(awning&&!hall){
       for(let k=-3;k<=3;k++)detail(k*.118,.333,.118,.053,.212,k%2?accent:ivory,.651)
       if(!shop.terrace)for(const k of [-1,1]){
        detail(k*.274,.017,.292,.073,.092,wood,.61)
        for(let j=-1;j<=1;j++)detail(k*.274+j*.087,.09,.076,.048,.083,id==='bakery'?0xe0a958:[0xc44624,0x95ad42,0xedaf32][j+1],.61)
       }
      }
      band(0,head-.05,1,.05,ivory,.52)
      quad(SIGN,0,head-.113,hall?.8:.64,.064,accent,.575)
      if(!hall&&(lead+i)%3){
       // A painted board on an iron arm, seen from along the street.
       const s=i%2?1:-1
       detail(s*.43,.405,.012,.012,.17,0x27292c,.61)
       across(SIGN,s*.43,.3,.13,.1,accent,.625)
      }
      continue
     }
     const beam=(a,b,w,t,color)=>detail(a,b,w,t,.046,color)
     const edge=breton?granite:kind==='frame'||kind==='log'?trim:ivory
     if(!breton||j<h-1)beam(0,.455,1,.045,edge)
     beam(0,0,1,.034,j?edge:stone)
     // One plane per storey instead of a separate instance per joint.
     // Plane depth is unused, so it carries the pattern selector.
     const finish=breton&&cottage%2===0?0:lime&&variant===1&&j>0?0:kind==='log'?1:kind==='board'?2:kind==='brick'?3:['stone','quebec','ashlar'].includes(kind)?4:0
     if(west&&!j&&!lower)at(15,0,y+.03,1,.115,4,0x969085,.522)
     if(finish)put(15,x+dx*.511,y+.032,z+dz*.511,1,.426,lime&&variant===1?finish+.375:finish,wall,Math.atan2(dx,dz))
     for(const sign of [-1,1]){
      if(kind==='frame'){
       beam(sign*.459,.02,.046,.44,trim)
       if(!machiya)detail(sign*.40,.18,.29,.03,.052,trim,.501,sign*1.13)
      }else if(breton?cottage===2:variant===1&&!wood||kind==='board'||west){
       if(!same(near(sign*along),j+1))beam(sign*.469,.025,.062,.43,edge)
      }else if(!same(near(sign*along),j+1)){
       for(let k=0;k<5;k++)beam(sign*.464,k*.09,k%2?.072:.106,.079,edge)
      }
     }
     const door=d===doorSide&&doorHere&&!j&&!lower&&porch==null
     if(style.id==='savanna'&&id==='home'){
      if(!j&&porch==null){
       for(const s of [-1,1])detail(s*.415,ground.low-y,.046,y-ground.low+.48,.048,trim,.665)
       detail(0,.419,1.04,.073,.38,tiles,.62)
      }
      detail(0,.366,1,.026,.029,trim,.516)
      // Painted geometric bands, after the walls of Kassena houses.
      if(!j&&(Math.imul(lead+11,0x9e3779b1)>>>16)%5)quad(TILES,0,.03,1,.112,lead%2?0x7a3322:0x3b2a22,.513)
      if(!j&&door)quad(DOOR,0,.004,.2,.33,0x7a4a2a,.537)
      for(const a of door?[0]:[-.24,.24]){
       if(door)detail(a,0,.244,.35,.024,trim,.522)
       else pane(a,.136,.133,.161,trim)
       detail(a,door?.336:.308,.298,.037,.074,trim,.535)
      }
      continue
     }
     const open=!((cells[near(d)]?.h??0)>j)
     const plan=facadePlan(style,i,lead,dirs.indexOf(d),j,h,{door,open,residential:!noble&&!works&&!academic})
     const bays=door||half?[0]:tin&&profileSeed%2===0?[0]:castle?[-.22,.22]:academic||manor||len>=4&&seed>.63?[-.31,0,.31]:[-.224,.224]
     const w=west&&bays.length<3?.31:tin&&bays.length===1?.46:castle?.092:bays.length===3?.142:works?.232:.161+.023*seed+.009*variant
     for(const a of bays){
      if(family==='maghreb'&&(id==='home'||academic||manor)){
       const width=door?.36:w+.052,sill=door?0:.092,t=door?.426:.315
       const arch=(out,width,h,color)=>put(17,x+dx*out+a*dz,y+sill,z+dz*out-a*dx,width,h,.02,color,Math.atan2(dx,dz))
       arch(.535,width+.075,t+.034,trim)
       arch(.542,width+.037,t+.016,ivory)
       arch(.549,width,t,door?0x6d3a23:0x223940)
       if(!door)pane(a,sill+.035,width*.59,t*.55,trim,.557)
       detail(a,sill,width+.084,.028,.114,tiles,.548)
       if(door)for(const s of [-1,1])detail(s*.034,.14,.016,.069,.024,0xe9b856,.564)
       continue
      }
      if(door){
       const width=works?.61:mass?.32:.235
       detail(a,0,width+.07,.404,.066,edge)
       const doors=traitsOf(style).door
       quad(DOOR,a,.002,width,.362,painted??doors?.[(Math.imul(lead+59,0x9e3779b1)>>>16)%doors.length]??0x643b26,.546)
       if(painted)detail(a,.205,.034,.03,.02,0xd8b25a,.566)
       const foot=ground.low-y-.1
       const steps=Math.min(4,Math.floor((y-grade)/.046))
       for(let k=1;k<=steps;k++){
        const level=-(y-grade)*k/(steps+1)
        detail(0,foot,width+.14,level-foot,.054,edge,.68+(k-1)*.05)
       }
       detail(0,foot,width+.14,.014-foot,.16,wall,.57)
       detail(0,-.018,width+.14,.032,.17,edge,.57)
       detail(0,.395,width+.18,.04,.22,tiles,.58)
       continue
      }
      const french=plan.balcony
      const sill=noble?.083:french?.014:.107,wh=noble?.291:french?.353:.26
      // One shaded pane carries the reveal, glazing bars and reflections.
      pane(a,sill-.023,w+.053,wh+.05,north?trim:castle?stone:edge)
      detail(a,sill-.035,w+.082,.028,.106,edge,.541)
      if(manor||academic)detail(a,sill+wh+.02,w+.09,.031,.092,ivory,.537)
      if(machiya&&!j)for(let k=-2;k<=2;k++)detail(a+k*w*.2,sill-.02,.013,wh+.04,.02,trim,.538)
      if(!north&&!west&&!noble&&!works&&bays.length===2&&kind!=='frame'&&(breton?cottage>=2:seed>.19))
       for(const s of [-1,1])traitsOf(style).shutter?quad(8,a+s*(w/2+.063),sill-.01,.06,wh+.02,trim,.533):detail(a+s*(w/2+.063),sill-.01,.06,wh+.02,.026,trim,.517)
     }
     if(!works&&!machiya||style.id==='jp')ornament(plan,{level:j,height:h,last:j===h-1&&!decks.has(i)&&!joined(near(d))&&!breton,door,open:open&&porch==null,bays,width:w,sill:plan.balcony?.014:.107,tall:plan.balcony?.353:.26,lead,foot:Math.max(-.5,grade-y),wall,trim,edge,quad,detail,side:across,frame:kind==='frame',wood})
     if(manor&&door){
      for(const s of [-1,1])detail(s*.266,.012,.056,.388,.081,ivory,.638)
      detail(0,.409,.684,.04,.289,ivory,.604)
      put(4,x,y+.447,z+.602,.691,.121,.278,tiles)
     }
     if(!plan.porch&&!plan.balcony&&!paris&&!flemish&&!breton&&!noble&&!tower&&(mass&&i===entrance||kind==='balcony'||kind==='quebec'||kind==='log')&&dz===1&&(j===1||!j&&['quebec','balcony'].includes(kind))){
      detail(0,-.027,1,.052,.24,trim,.617)
      for(const s of [-1,1])detail(s*.455,0,.035,.47,.035,trim,.71)
      if(!door){
       for(let k=-4;k<=4;k++)detail(k*.1,0,.016,.152,.018,trim,.705)
       detail(0,.143,1,.026,.035,trim,.705)
      }
      detail(0,.435,1,.035,.31,tiles,.62)
     }

     if(j===h-1&&!decks.has(i)&&!joined(near(d))){
      if(!breton||!roofEnds.some(t=>t[1][0]===x+dx*.5&&t[1][2]===z+dz*.5))detail(0,.49,1.042,.047,.115,sod?0x4e3d30:tiles)
      if(kind==='quebec')detail(0,.47,1.04,.035,.17,tiles)
     }
    }
    }
   }
   if(noble&&!tower&&porch==null)for(const u of [-1,1])for(const v of [-1,1]){
    if(!same(near(u),1)&&!same(near(v*N),1)&&(castle||fort||mass))
     bartizan(put,x+u*.401,z+v*.401,base,top-base,tiles,wall,castle?trim:ivory,form,style.rise)
   }
   if(tower&&!decks.has(i)){
    // Keep the same crown on all towers, with a collar on a raised keep.
    const crown=fort?0:id==='home'?[0,3,2,0][form]:castle?[0,1,0,2,4,1][form]:form
    const parapet=fort&&(style.rise<.42||module===1&&h>=4)||castle&&crown===4
    turret(put,x,z,top,tiles,wall,noble?trim:ivory,parapet,seed,crown,style.rise,noble&&h===tallest&&h>3)
    continue
   }
   if(fort&&porch!=null){
    for(const s of [-1,1])for(const v of [-1,1]){
     const a=.405*s,b=.415*v
     if(!same(near(porch?v*N:s),1))bartizan(put,x+a,z+b,base+cut,top-base-cut,tiles,wall,ivory)
    }
   }
   if(fort&&module===2){
    const r=.28+style.rise*.55
    put(1,x,top,z,1.08,r,1.08,tiles)
    put(6,x,top+r-.08,z,.285,.298,.285,wall)
    put(10,x,top+r+.218,z,.399,.42,.399,tiles)
    put(5,x,top+r+.631,z,.063,.071,.063,0xe3ba51)
    continue
   }
   if(fort&&module===0){
    box(x,top,z,1,.04,1,tiles)
    for(let j=0;j<4;j++)if(!same(near(dirs[j]),h)){
     const u=[1,0,-1,0][j],v=[0,1,0,-1][j]
     box(x+u*.45,top,z+v*.45,u?.1:1,.139,u?1:.1,wall)
     for(const a of [-.375,-.125,.125,.375])
      box(x+u*.45+v*a,top+.137,z+v*.45-u*a,.123,.119,.123,wall)
    }
    continue
   }
   if(decks.has(i)){
    if(!access)box(x,top,z,1,.052,1,courts.has(i)?0xdccdb2:0xe2be8e)
    for(const d of dirs)if(!same(near(d),h)&&d!==dirs[side]){
     const u=Math.abs(d)===1?d:0,v=(d-u)/N
     box(x+u*.46,top+.04,z+v*.46,u?.08:1,.117,u?1:.08,stone)
    }
    const court=courts.get(i)
    if(court){
     if(!access){
      for(const s of [-1,1]){
       box(x+s*.415,top+.052,z,.045,.009,.87,0x927e66)
       box(x,top+.052,z+s*.415,.79,.009,.045,0x927e66)
      }
      if(i!==court.centre)box(x,top+.052,z,.255,.009,.255,0x74908a,Math.PI/4)
     }
     const sides=court.perimeter.get(i)||0
     const corner=[0,1,2,3].find(k=>(sides&(1<<k))&&(sides&(1<<((k+1)%4))))
     if(corner!=null){
      const a=[1,-1,-1,1][corner],b=[1,1,-1,-1][corner]
      const p=[x+a*.5,top+.476,z+b*.5],q=[x-a*.38,top+.421,z+b*.5],r=[x+a*.5,top+.416,z-b*.38]
      const m=[x+a*.06,top+.362,z+b*.06]
      const hem=[x-a*.25,top+.331,z-b*.25]
      face([p,q,m],0,1,0xf7ebce)
      face([q,hem,m],0,1,0xf7ebce)
      face([m,hem,r],0,1,0xe8b26b)
      face([p,m,r],0,1,[0xefd69d,0xd97351,0x61908b][i%3])
     }
     if(!access){
      if(i===court.centre||stairs.has(court.centre)&&i===court.lots.find(j=>!stairs.has(j))){
       put(6,x,top+.052,z,.405,.083,.405,ivory)
       put(6,x,top+.135,z,.335,.009,.335,0x58adae)
       put(6,x,top+.144,z,.047,.13,.047,stone)
       put(6,x,top+.274,z,.18,.025,.18,ivory)
      }
      for(const a of [-1,1])for(const b of [-1,1]){
       if(!(sides&(a===1?1:4))&&!(sides&(b===1?2:8)))continue
       box(x+a*.308,top+.052,z+b*.308,.245,.075,.245,0xb57050)
       put(5,x+a*.308,top+.127,z+b*.308,.232,.16,.232,0x648440)
      }
     }
    }
    continue
   }
   if(castle&&porch!=null)for(const s of [-1,1]){
    const dx=porch?0:s,dz=porch?s:0
    if(same(near(dx+dz*N),1))continue
    put(0,x+dx*.578,base+cut,z+dz*.578,.77,.055,.235,ivory,Math.atan2(dx,dz))
    for(let j=-3;j<=3;j++)put(0,x+dx*.671+dz*j*.115,base+cut+.05,z+dz*.671-dx*j*.115,.03,.131,.03,trim)
    put(0,x+dx*.671,base+cut+.177,z+dz*.671,.77,.025,.044,trim,Math.atan2(dx,dz))
   }
   if(manor&&i===entrance&&doorSide===N){
    for(const s of [-1,1]){
     box(x+s*.448,base,z+.539,.076,h*.5,.101,ivory)
     box(x+s*.448,top-.083,z+.551,.12,.083,.117,ivory)
    }
    box(x,top,z+.53,1.075,.081,.193,ivory)
    put(4,x,top+.074,z+.427,1.07,.359,.39,wall)
    for(const s of [-1,1])put(0,x+s*.262,top+.242,z+.637,.675,.048,.068,ivory,0,-s*.591)
    put(7,x,top+.122,z+.633,.184,.184,.203,trim)
    put(5,x,top+.148,z+.621,.125,.125,.072,0xb9883e)
   }
   if(id==='playhouse'&&i===entrance&&doorSide!=null&&porch==null){
    const u=Math.abs(doorSide)===1?doorSide:0,v=(doorSide-u)/N
    const angle=Math.atan2(u,v),peak=.176+Math.min(4,size)*.027
    const pediment=(shape,offset,y,w,h,d,c,roll=0)=>put(shape,x+u*.555+v*offset,top+y,z+v*.555-u*offset,w,h,d,c,angle,roll)
    pediment(0,0,-.059,1.04,.078,.186,ivory)
    pediment(4,0,.013,.945,peak,.153,wall)
    for(const s of [-1,1])pediment(0,s*.238,.014+peak*.5,Math.hypot(.478,peak)+.051,.036,.191,ivory,-s*Math.atan2(peak,.478))
    put(7,x+u*.644,top+.041,z+v*.644,.119,.119,.069,0xb88740,angle)
    put(5,x+u*.644,top+.052,z+v*.644,.093,.091,.067,shop.color,angle)
   }
   const zinc=paris&&!hall&&profile&&!clipped.size
   if(venue&&main?.i===i){
    const y=zinc?top+.335:top
    venueCrown(id,put,x+main.u,z+main.v,y,main,style,tiles,wall,rise,zinc)
   }
   if(zinc){
    mansard(x,z,top,wall,dirs.map(d=>!joined(near(d))),face,put,form,profile)
    if(venue)continue
    if(i===lead||i%4===0){
     box(x+.18,top+.34,z-.117,.186,.286,.15,0xb58c69)
     for(const a of [-.045,.045])put(11,x+.18+a,top+.62,z-.117,.058,.086,.058,0x97583f)
    }
    continue
   }
   if(style.custom){
    customRoof(style,x,z,top,profile??roofCell(i,joined,style.gable,grid),dirs.map(d=>!joined(near(d))),face,put,!venue&&i===lead)
    continue
   }
   const {triangles,ends,walls=[]}=profile??roofCell(i,joined,style.gable,grid)
   for(const t of walls)face(t,top+.018,rise,wall)
   for(const t of triangles)face(t,top+.018,rise,tiles,crest)
   const flue=breton&&ends.find(t=>{
    const d=2*(t[1][0]-x)+2*N*(t[1][2]-z)
    return !same(near(d),1)&&doorSide!==d&&porch==null
   })
   for(const t of ends){
    if(flemish){
     const d=2*(t[1][0]-x)+2*N*(t[1][2]-z)
     steppedGable(x,z,top,dirs.indexOf(d),wall,put,form)
     continue
    }
    face(t,top+.018,rise,wall)
    const u=2*(t[1][0]-x),v=2*(t[1][2]-z)
    const pitch=rise*t[1][1]
    const cornice=(a,b,w,h,c,out=.517,roll=0)=>put(0,x+out*u+a*v,top+b,z+out*v-a*u,w,h,.047,c,Math.atan2(u,v),roll)
    for(const sign of [-1,1]){
     cornice(sign*.25,pitch*.5,Math.hypot(.5,pitch)+.065,breton?.066:sod?.072:gassho?.09:.044,breton?cottage===2?wall:granite:sod?crest:tiles,.518,-sign*Math.atan2(pitch,.5))
     if(kind==='frame')cornice(sign*.22,.01,.03,pitch*.51,trim)
    }
    if(lodge!=null){
     lodgeGable(put,x,z,top,u,v,pitch,lodge===3&&same(near(u+v*N),1)?1:lodge,wall,trim,tiles)
     continue
    }
    if(style.id==='fjord'){
     for(const sign of [-1,1])cornice(sign*.14,pitch*.78,Math.hypot(.5,pitch)+.24,.038,trim,.551,-sign*Math.atan2(pitch,.5))
    }
    if(breton&&(t===flue||cottage===1&&doorSide!==u+v*N&&!same(near(u+v*N),1))){
     const pale=cottage===2
     const color=pale?wall:granite
     const foot=cottage===0?base-top:pitch*.56
     const crown=pitch+.203
     cornice(0,foot,.202,crown-foot,color,.528)
     put(0,x+u*.461,top+pitch*.55,z+v*.461,.202,crown-pitch*.55,.208,color,Math.atan2(u,v))
     if(cottage===0)for(let k=0;k<6;k++)cornice((k%2-.5)*.054,foot+k*(crown-foot)/6,.13,.054,k%2?0xbfa98b:0x918b80,.556)
     put(0,x+u*.46,top+crown,z+v*.46,.235,.045,.231,tiles,Math.atan2(u,v))
     continue
    }
    if(north){
     // Plain gables, louvres or a narrow attic light, never a cross.
     if(tin&&profileSeed===1){
      cornice(0,.07,.21,.16,trim)
      cornice(0,.09,.17,.12,0x365568,.537)
     }else if(tin&&profileSeed===3){
      for(let k=0;k<3;k++)cornice(0,.10+k*.045,.21-k*.035,.023,trim)
     }
    }else if(pitch>.2)atticLight(put,x,z,top,u,v,pitch,lead,trim,ivory)
   }
   // Match the spacing of the surgery windows. On a short wing the
   // canopy remains the only accent. Never put a dormer on a gable end.
   if(id==='doctor'&&size>=3&&i!==entrance&&rise>.3&&h===tallest){
    const d=streetSide??doors.get(entrance)??N
    const k=dirs.indexOf(d)
    if(!same(near(d),h)&&!profile.edge[2*k+1][1]&&
       (!same(near(dirs[(k+1)%4]),h)||!same(near(dirs[(k+3)%4]),h))){
     const u=Math.abs(d)===1?d:0,v=(d-u)/N,r=Math.atan2(u,v)
     const part=(shape,b,y,w,t,depth,c)=>put(shape,x+b*u,top+y,z+b*v,w,t,depth,c,r)
     part(0,.303,.045,.232,.21,.28,wall)
     part(15,.448,.099,.145,.134,.025,trim)
     part(0,.452,.079,.241,.025,.061,ivory)
     part(4,.308,.253,.293,rise*.241,.353,tiles)
    }
   }
   if(venue)continue
   if(academic&&i===entrance){
    if(family){
     const moor=family==='maghreb'
     box(x,top,z,.382,.497,.382,wall)
     for(const s of [-1,1])put(moor?17:18,x,top+.244,z+.193*s,.17,.223,.02,trim,s<0?Math.PI:0)
     box(x,top+.49,z,.444,.047,.444,trim)
     if(moor)put(2,x,top+.482,z,.379,.276,.379,tiles)
     else put(1,x,top+.535,z,.518,.214,.518,tiles)
     continue
    }
    box(x,top+.15,z,.35,.645,.35,wall)
    for(const a of [-1,1])box(x,top+.56,z+a*.178,.134,.173,.026,0x302e26)
    put(1,x,top+.795,z,.47,.456,.47,tiles)
   }else if(!['maghreb','savanna'].includes(style.id)&&style.chimney!==false&&!hall&&!breton&&!gassho&&lodge!==3&&(!north||tin&&profileSeed%2)&&(i===lead||id==='kiln'||id==='iron')){
    const chimney=top+rise+(works?.51:.24)
    if(lodge!=null)box(x-.24,top,z-.13,.17,chimney-top,.17,0x8b877f)
    else box(x-.24,top,z-.13,.122,chimney-top,.124,0x884e39)
    box(x-.24,chimney,z-.13,lodge!=null?.2:.155,.05,lodge!=null?.2:.157,stone)
    if(id==='home'&&form%2)for(const u of [-.038,.038])put(11,x-.24+u,chimney+.05,z-.13,.056,.08,.056,sod?0x884e39:tiles)
   }
   // The cheeks and ridge stop where they meet the slope behind them.
   const dormer=(a,sill)=>{
    const ridge=Math.min(.35,rise*.78),back=.485*(1-ridge/rise),depth=.462-back,eave=ridge-.115
    box(x+a,top+.02,z+back+depth/2,.226,eave,depth,wall)
    put(15,x+a,top+.064,z+.47,.15,eave-.07,.025,trim)
    box(x+a,top+.044,z+.466,.18,.018,.05,sill)
    put(4,x+a,top+eave+.012,z+back+depth/2+.022,.28,.115,depth+.05,tiles)
   }
   if(breton&&cottage!==2&&ends.length&&!joined(near(N))&&!ends.some(t=>t[1][2]>z)){
    for(const a of cottage===1?[-.219,.219]:[0])dormer(a,granite)
   }
   if(tin&&profileSeed===2&&i===entrance&&!joined(near(N))&&!ends.some(t=>t[1][2]>z)){
    // A broad shed dormer shared by the pair of sliding lights.
    box(x,top+.025,z+.32,.46,.19,.29,wall)
    for(const a of [-.098,.098])box(x+a,top+.061,z+.47,.17,.119,.021,0x365568)
    box(x,top+.215,z+.316,.51,.033,.36,tiles)
   }
   if(style.id!=='savanna'&&(!north||tin&&profileSeed===1&&i===entrance)&&!breton&&!(manor&&i===entrance)&&!joined(near(N))&&!ends.some(t=>t[1][2]>z)&&rise>.32&&(mass||kind==='quebec'||id==='home'&&form===2)&&!academic&&!hall){
    dormer(0,ivory)
   }
  }
 }
 for(const group of buildings(cells,grid)){
  if(each)each(group,()=>generate(group),positions,colors)
  else generate(group)
 }
 if(!positions.length)return null
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 return geo
}
