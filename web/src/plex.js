// Row houses of Montréal, an artistic interpretation of its duplexes and
// triplexes (Plateau, Rosemont, Villeray) and of the greystone rows around
// Carré Saint-Louis. Street side: a small garden, an outdoor stair to the
// upper homes, stacked balconies, a dentilled cornice or a mansard with
// painted woodwork. Alley side: long galleries and a spiral stair.
import {dirs,N,X,Y} from './land.js'
import {RAILING,CORNICE,DOOR,LINTEL,FLOWERS,CLIMBER,LAUNDRY} from './trims.js'
import {CROWN} from './foliage.js'
import {paints,traits} from './registry.js'
import {plateOf} from './houses.js'
import {plateIndex} from './rows.js'

const hash=(n,k)=>(Math.imul(n+k*7919,0x9e3779b1)>>>16)/65536
const pick=(list,t)=>list[Math.floor(t*list.length)%list.length]
// Orange and brown clay bricks, then buff. Limestone from pale to weathered.
export const bricks=paints.montreal.map(p=>p[0])
export const greystones=paints.plateau.map(p=>p[0])
export const woodwork=[...new Set([...traits.montreal.door,...traits.plateau.door])]
const irons=[0x26282b,0x2c5a49,0x2b5a8c,0x26282b,0x6b6f72,0x7d2f2b]

export const isPlex=style=>!style.custom&&(style.id==='montreal'||style.id==='plateau')
export function plex(group,cells,base,terrain,grid,put,select,face,style,clipped,cornerBay,streetDoor,house=null,sample=null){
 const stone=style.id==='plateau',mix=stone?greystones:bricks
 const same=(j,h)=>cells[j]?.id==='home'&&cells[j].style===cells[group[0]].style&&cells[j].h>=h
 for(const i of group){
  select(i)
  const {h,porch}=cells[i],x=X(i),z=Y(i),ground=terrain.get(i),top=base+h*.5
  const near=k=>grid?grid.lots[i].neighbors[k]:i+dirs[k]
  const wall=pick(mix,hash(group[0],1)*.72+.28*hash(i,2)),paint=pick(woodwork,hash(i,3)),iron=pick(irons,hash(i,4))
  const white=stone?0xe8e4da:0xf1ece0,sill=stone?0xd4cfc3:0xcfc6b4,slate=[0x4b535d,0x565b66,0x43505a][Math.floor(hash(i,5)*3)]
  if(clipped.has(i)){cornerBay(i,top,.06,slate,wall,white);continue}
  const street=grid?streetDoor(grid,cells,i):null
  let k=street!=null?grid.lots[i].neighbors.indexOf(street):-1
  if(k<0)k=[1,0,2,3].find(n=>!cells[near(n)])??1
  const dx=[1,0,-1,0][k],dz=[0,1,0,-1][k],angle=Math.atan2(dx,dz),side=hash(i,6)<.5?-1:1
  put(-1,x,ground.low-.1,z,.98,top-ground.low+.1,.98,wall)
  // Real width and depth of the plot. Along the facade, a is a share of the
  // width; b runs towards the street in town units, so stairs, galleries and
  // the garden keep their size however deep the house is.
  const at=(a,b)=>grid?grid.at(i,dx*b+a*dz,dz*b-a*dx):null
  const span=(p,q)=>p?Math.hypot(p[0]-q[0],p[1]-q[1])||1:1
  const W=span(at(-.5,0),at(.5,0)),D=span(at(0,-.5),at(0,.5)),E=D/2
  // The depth of a picture (shape 15) is its pattern, not a length.
  const P=(shape,a,y,b,w,t,d,color,turn=0,roll=0)=>{
   if(turn||roll){
    // Turned pieces are measured in town units and corrected for the plot.
    const c=Math.cos(turn),s=Math.sin(turn),back=c<-.999
    if(!back){
     const L=Math.hypot(c/W,s/D),run=w*Math.cos(roll)*L,rise=w*Math.sin(roll)
     if(shape!==15)d*=Math.hypot(s/W,c/D)
     turn=Math.atan2(s/D,c/W);w=Math.hypot(run,rise);roll=roll?Math.atan2(rise,run):0
    }else if(shape!==15)d/=D
   }else if(shape!==15)d/=D
   b/=D
   put(shape,x+dx*b+a*dz,y,z+dz*b-a*dx,w,t,d,color,angle+turn,roll)
  }
  // The same, entirely in town units.
  const M=(shape,a,y,b,w,t,d,color,turn=0,roll=0)=>P(shape,a/W,y,b,turn||roll?w:w/W,t,d,color,turn,roll)
  const quad=(code,a,y,b,w,t,color,turn=0)=>P(15,a,y,b,w,t,code,color,turn)
  const free=n=>!cells[near((k+n)%4)],alley=free(2)||cells[near((k+2)%4)]?.id!=='home'
  const arch=porch!=null
  const F=arch?E-.03:D>1.15?E-.3:.2*D,B=arch||!alley?-E:D>1.15?-E+.15:-.36*D,deep=F-B,mid=(F+B)/2,low=ground.low-.16
  if(house&&!arch){
   // The house itself is the plate of the registry, set back behind its garden.
   const plate=plateOf(style),v=plate.variants[plateIndex(i,grid,cells)],p=plate.variants.indexOf(v)
   const E1=D>1.15?E-.34:E-.3,B1=alley?(D>1.15?-E+.26:-E+.2):-E,feet=[at(-.5,E1/D),at(.5,E1/D),at(-.5,B1/D),at(.5,B1/D)]
   const curb=sample(...at(0,.5)),tall=top-curb,bays=W<.88?2:Math.min(3,v.bays),size=Math.round(Math.max(4.9,Math.min(7,W*6.1))*2)/2,depth=Math.max(4,Math.round((E1-B1)*6.4))
   const storeys=Math.max(h,Math.min(9,Math.round((tall/.163-3.5)/2.86)+1)),open=n=>!same(near((k+n)%4),h),run=Math.round((E-E1)*61)/10+.35
   const steps=storeys>4||storeys<2?'step':v.steps,form=h>4||h<2&&v.form==='tower'?'flat':v.form
   const options={variant:{...v,bays,ground:'door',steps},width:size,depth,reach:Math.min(9,Math.max(7,depth)),storeys,sides:[open(1),open(3)],rear:alley,run,...(form!==v.form?{form}:{})}
   house({i,x:grid.lots[i].x,z:grid.lots[i].z,style:{id:plate.id},k:p,options,quad:feet,level:curb+.012,low:ground.low-.03,top,seed:hash(i,11),tone:hash(i,17),
    key:[plate.id,p,size,depth,storeys,+options.sides[0],+options.sides[1],+alley,run,bays,form,steps].join()})
   // Garden, path, fence and the yard on the alley.
   const door=(p%bays+.5)/bays-.5,soil=ground.low-.16,tip=curb+.018,lawn=(E1/D*D+E)/2
   P(0,0,soil,lawn,1,tip-soil,E-E1,hash(i,11)<.8?0x7d9c4b:0x9b968a)
   P(0,door,tip-.004,lawn,.2,.012,E-E1,0xbdb6a6)
   const edge=door>0?-.49:.49,gate=door+Math.sign(edge)*.13
   quad(RAILING,(gate+edge)/2,tip,E-.013,Math.abs(edge-gate),.1,iron)
   for(const a of [.3,.62])if(hash(i,21+a*10)<.75)P(CROWN,gate+(edge-gate)*a,tip-.01,E-.09,.15,.12+.08*hash(i,12),.13,[0x55793a,0x6b8a3f,0x4a6d3c][Math.floor(hash(i,23+a)*3)])
   if(hash(i,24)<.5)quad(FLOWERS,(gate+edge)/2,tip,E-.05,.2,.08,[0xd23f49,0xe9b7c4,0xf0d25a][i%3])
   if(alley)P(0,0,soil,(B1-E)/2,1,Math.max(.02,sample(...at(0,-.5))+.012-soil),E+B1,hash(i,19)<.6?0x86934f:0x9a9486)
   continue
  }
  // Floors share the height left by a half basement.
  const plinth=arch?0:.085,step=(top-base-plinth)/h,floor=j=>base+plinth+j*step
  const from=arch?base+Math.max(1,h-1)*.5-(h>1?0:.02):low
  P(0,0,from,mid,1,top-from,deep,wall)
  const ends=[1,3].filter(n=>!same(near((k+n)%4),h))
  const front=F+.004,back=B-.004,first=arch?Math.max(1,h-1):0
  const bay=stone&&h>1&&!arch,doorA=side*-.3,winA=bay?side*.18:side*.17
  if(bay){
   // A canted bay rises from the half basement to the eaves.
   P(11,winA,low,F-.02,.43,top-low-.012,.31,wall)
   for(let j=0;j<=h;j++)P(11,winA,Math.min(top-.05,floor(j)-.028),F-.02,.455,.03,.335,sill)
  }
  for(let j=first;j<h;j++){
   const y=floor(j),upper=j>0
   if(!stone)quad(5,0,y,front,1,step-.012,wall)
   else for(const a of [-.27,.27])quad(4.3,a,y,front,.46,step-.012,wall)
   P(0,0,y+step-.03,F,1,.022,.03,stone?sill:wall)
   if(!stone)for(const s of [-1,1])for(let n=0;n<3;n++)P(9,s*.468,y+.02+n*(step/3),F+.008+.001*n,n%2?.05:.072,step/3-.012,.02,sill)
   const opening=(a,w,t,out=front,turn=0)=>{
    P(15,a,y+.115,out+.006,w,t,.025,white,turn)
    P(0,a,y+.094,out+.012,w+.045,.021,.04,sill,turn)
   }
   if(bay){
    opening(winA,.155,.27,F+.136)
    const s=.135
    for(const e of [-1,1])P(15,winA+e*.163,y+.115,F+.062,.1*W,.27,.025,white,e*1.047)
    if(j===1&&hash(i,8)<.5)quad(FLOWERS,winA,y+.07,F+.172,.18,.085,[0xd23f49,0xe9b7c4,0xf0d25a][i%3])
   }else for(const a of h>1&&hash(i,9)<.45?[winA]:[winA-.12,winA+.12]){
    const w=a===winA?.27:.15
    opening(a,w,.265)
    quad(LINTEL,a,y+.38,front+.008,w+.05,.05,stone?sill:wall)
   }
   // Two doors share a landing: one per home.
   const doors=j===0&&h>1&&!stone?[doorA]:j===1&&h>2&&!stone?[doorA-.075,doorA+.075]:!upper||!stone?[doorA]:[]
   for(const a of doors){
    P(0,a,y,F+.004,.17,.415,.022,white)
    quad(DOOR,a,y+.004,F+.018,.128,.395,stone?paint:pick([0x5a3626,paint,0x27465e,0x3b2a22],hash(i,10+j)))
   }
   if(stone&&upper)for(const a of [doorA]){opening(a,.17,.275);quad(LINTEL,a,y+.39,front+.008,.22,.05,sill)}
  }
  if(!arch){
   // Garden, path and fence between the sidewalk and the house.
   P(0,0,low,(F+E)/2,1,base-low-.03,E-F,hash(i,11)<.8?0x7d9c4b:0x9b968a)
   P(0,doorA,base-.03,(F+E)/2,.17,.012,E-F,0xbdb6a6)
   for(const a of bay?[winA]:[winA-.12,winA+.13]){
    P(15,a,base-.02,F+(bay?.14:.006),.13,.075,.025,white)
    if(!bay)P(CROWN,a,base-.045,F+.1,.17,.13+.07*hash(i,12),.13,0x55793a)
   }
   const gate=doorA+side*.1,edge=side*.49
   quad(RAILING,(gate+edge)/2,base-.025,E-.013,Math.abs(edge-gate),.1,iron)
   if(hash(i,13)<.35)quad(CLIMBER,-doorA*1.42,base-.02,front+.014,.14,.42+.3*hash(i,14),0x9f4a3a)
  }
  const railings=(y,a,w,out,depth,open=0)=>{
   P(0,a,y-.024,out-depth/2,w,.024,depth,stone?paint:white)
   if(open!==2)quad(RAILING,a,y,out-.006,w,.105,iron)
   for(const e of [-1,1])if(e!==open)P(15,a+e*(w/2-.005),y,out-depth/2,depth,.105,RAILING,iron,Math.PI/2)
  }
  const stairs=!arch&&h>1&&h<=4,reach=.105
  if(stairs){
   const height=floor(1)-(base-.02),A=doorA
   railings(floor(1),A,.35,F+reach,reach,side)
   // Straight along the garden, a quarter turn, or a half turn that starts
   // parallel to the sidewalk. p goes from the ground to the landing.
   // Everything below is measured in town units from the axis of the plot.
   const type=Math.floor(hash(i,15)*3),land=A*W+side*.15
   const path=type===0?t=>[land+side*Math.min(.42,.94*W/2+Math.abs(A*W)-.15)*(1-t),F+.075]:
    type===1?t=>{const q=(1-t)*Math.PI/2;return [land+side*(.31*(1-Math.cos(q))+.04*(1-t))*1,F+.07+.27*Math.sin(q)]}:
    t=>{const q=(1-t)*Math.PI;return [land+side*(.03+.22*Math.sin(q)),F+.17-.1*Math.cos(q)]}
   const at=t=>{
    const [a,b]=path(t),[c,d]=path(Math.min(1,t+.02)),[e,f]=path(Math.max(0,t-.02)),l=Math.hypot(c-e,d-f)
    return {a,b,y:base-.02+height*t,u:(c-e)/l,v:(d-f)/l}
   }
   const n=9
   for(let s=0;s<n;s++){
    const p=at((s+.5)/n),turn=Math.atan2(-p.v,p.u)
    M(0,p.a,p.y+height*.5/n-.012,p.b,.066,.013,.13,0x8d7a63,turn)
    if(s%2===0)for(const e of [-1,1])M(0,p.a-p.v*e*.062,p.y,p.b+p.u*e*.062,.007,.13,.007,iron,turn)
   }
   for(let s=0;s<4;s++){
    const p=at(s/4),q=at((s+1)/4)
    for(const e of [-1,1]){
     const a1=p.a-p.v*e*.064,b1=p.b+p.u*e*.064,a2=q.a-q.v*e*.064,b2=q.b+q.u*e*.064
     const run=Math.hypot(a2-a1,b2-b1),turn=Math.atan2(-(b2-b1),a2-a1),roll=Math.atan2(q.y-p.y,run),len=Math.hypot(run,q.y-p.y)+.006
     M(0,(a1+a2)/2,(p.y+q.y)/2-.012,(b1+b2)/2,len,.03,.01,iron,turn,roll)
     M(0,(a1+a2)/2,(p.y+q.y)/2+.118,(b1+b2)/2,len,.011,.012,iron,turn,roll)
    }
   }
   for(let j=2;j<h;j++){
    if(!stone||j===2)railings(floor(j),A,.35,F+reach,reach)
    for(const e of [-1,1])P(0,A+e*.165,floor(j-1),F+reach-.01,.016,step-.02,.016,stone?paint:white)
   }
   if(!stone){
    // The last balcony has its own little roof.
    P(0,A,top-.045,F+reach/2+.01,.4,.024,reach+.035,white)
    for(const e of [-1,1])P(0,A+e*.165,floor(h-1),F+reach-.01,.016,top-.045-floor(h-1),.016,white)
   }
  }else if(!arch){
   for(let j=0;j<3;j++)P(0,doorA,low,F+.03+.045*(2-j),.19,base-low-.03+plinth*(j+1)/3,.05,sill)
   for(let j=1;j<h;j++)railings(floor(j),h>4?0:doorA,h>4?.62:.34,F+reach,reach)
  }
  // Roofline.
  const flat=(a1,b1,a2,b2,y,color)=>{
   const c=(a,b)=>[x+dx*b/D+a*dz,0,z+dz*b/D-a*dx],[p,q,r,s]=[c(a1,b1),c(a2,b1),c(a2,b2),c(a1,b2)]
   face([p,q,r],y,1,color);face([p,r,s],y,1,color)
  }
  if(stone){
   const rise=.33,set=.1
   P(0,0,top,mid-set/2,1,rise-.01,deep-set,wall)
   const c=(a,b,t)=>[x+dx*b/D+a*dz,t,z+dz*b/D-a*dx]
   const p=c(-.5,F+.022,0),q=c(.5,F+.022,0),r=c(.5,F-set,1),s=c(-.5,F-set,1)
   face([p,q,r],top,rise,slate);face([p,r,s],top,rise,slate)
   for(const e of [-1,1])face([c(e*.5,F-set,0),c(e*.5,F+.022,0),c(e*.5,F-set,1)],top,rise,wall)
   flat(-.5,F-set,.5,B,top+rise,0x6d6c69)
   P(0,0,top+rise-.012,F-set+.01,1.01,.035,.05,paint)
   P(0,0,top-.05,F+.03,1.01,.055,.075,paint);quad(CORNICE,0,top-.075,F+.069,1,.082,paint)
   // Dormers, or a turret above the bay, in the colour of the house.
   const crown=Math.floor(hash(i,16)*3)
   const dormer=(a,w)=>{
    P(0,a,top+.012,F-.045,w,.25,.13,white)
    P(15,a,top+.045,F+.022,w-.055,.185,.025,paint)
    P(4,a,top+.258,F-.04,w+.055,.115,.165,paint)
    P(5,a,top+.29,F+.034,.05,.05,.02,white)
   }
   dormer(doorA,.19)
   if(crown===0){
    P(11,winA,top-.012,F-.02,.41,.23,.3,white)
    P(15,winA,top+.02,F+.112,.13,.17,.025,paint)
    for(const e of [-1,1])P(15,winA+e*.15,top+.02,F+.046,.09*W,.17,.025,paint,e*1.047)
    P(6,winA,top+.215,F-.02,.45,.03,.34,paint)
    P(10,winA,top+.243,F-.02,.45,.4,.34,slate);P(5,winA,top+.63,F-.02,.035,.08,.035,paint)
   }else if(crown===1)dormer(winA,.25)
   else{dormer(winA-.11,.16);dormer(winA+.11,.16)}
  }else{
   P(0,0,top,mid,1,.05,deep,wall)
   flat(-.5,F,.5,B,top+.052,0x74716b)
   for(const [a,b,w,d] of [[0,F-.012,1,.024],[0,B+.012,1,.024]])P(0,a,top+.05,b,w,.05,d,wall)
   for(const n of ends)P(0,n===1?-.488:.488,top+.05,mid,.024,.05,deep,wall)
   const crown=Math.floor(hash(i,17)*4),tone=hash(i,18)<.7?white:paint
   P(0,0,top+.075,F+.03,1.012,.04,.085,tone)
   quad(CORNICE,0,top-.028,F+.055,1,.115,tone);P(0,0,top-.02,F+.022,.99,.1,.06,tone)
   if(crown===0){P(4,0,top+.112,F+.03,.36,.11,.05,tone);P(5,0,top+.125,F+.058,.055,.055,.015,paint)}
   else if(crown===1){P(18,0,top+.112,F+.05,.34,.15,.05,tone);P(0,0,top+.11,F+.02,.33,.05,.05,tone)}
   else if(crown===2)for(const e of [-1,0,1])P(0,e*.44,top+.112,F+.03,.075,.07,.07,tone)
   if(crown!==1)for(const e of [-1,1]){P(0,e*.468,top+.1,F+.03,.06,.075,.075,tone);P(5,e*.468,top+.17,F+.03,.05,.055,.05,tone)}
  }
  const roof=top+(stone?.33:.05)
  P(0,-side*.35,roof,B+.12,.1,.17,.13,wall);P(11,-side*.35,roof+.165,B+.12,.045,.06,.045,0x9a5a3e)
  P(0,side*.12,roof,mid-.04,.15,.075,.13,0xb9b6ae)
  // A skylight over the shared stairwell of a deep house.
  if(deep>.8){P(0,-side*.12,roof,mid+.24,.2,.045,.22,white);P(0,-side*.12,roof+.045,mid+.24,.16,.012,.18,0x8fb3c4)}
  // End walls of a row: brick, a few plain windows, sometimes ivy.
  for(const n of ends){
   const s=n===1?-1:1
   if(!free(n))continue
   for(let j=first;j<h;j++){
    P(15,s*.504,floor(j),mid,deep,step-.012,stone?4.3:5,wall,s*Math.PI/2)
    for(const v of deep>.8?[-.3,.02,.32]:[.09])if(hash(i,20+j*3+n+Math.round(v*50))<.55){P(15,s*.508,floor(j)+.12,mid+v*Math.max(1,deep),.13,.25,.025,white,s*Math.PI/2);P(0,s*.51,floor(j)+.1,mid+v*Math.max(1,deep),.034,.02,.17,sill)}
   }
   if(hash(i,30+n)<.4)P(15,s*.514,base-.02,mid-(.5-hash(i,32))*deep*.5,Math.min(.46,deep*.62),Math.min(top-base,.75+.4*hash(i,31)),CLIMBER,0x7a8c3a,s*Math.PI/2)
  }
  if(arch||!alley)continue
  // The alley: galleries the full width of the house, washing, a spiral
  // stair at one end and a small yard.
  const S=side*.375,out=B-.115,behind=Math.PI
  P(0,0,low,(B-E)/2,1,base-low-.035,E+B,hash(i,19)<.6?0x86934f:0x9a9486)
  for(let j=0;j<h;j++){
   const y=floor(j)
   if(!stone||j===0)P(15,0,y,back,1,step-.012,5,stone?0x9c5a41:wall,behind)
   P(0,-side*.02,y,B,.155,.385,.022,white);P(15,-side*.02,y+.004,B-.014,.12,.37,DOOR,pick([0x54708a,0x6d3f2c,0xd8d2c4],hash(i,33+j)),behind)
   for(const a of [-side*.27,side*.2]){P(15,a,y+.13,B-.008,.15,.23,.025,white,behind);P(0,a,y+.108,B-.012,.19,.02,.035,sill)}
   if(!j)continue
   P(0,-side*.06,y-.022,B-.062,.86,.022,.124,0x8a7056)
   P(15,-side*.06,y,B-.12,.86,.105,RAILING,iron,behind)
   P(15,-side*.488,y,B-.062,.12,.105,RAILING,iron,Math.PI/2)
   for(const a of [-side*.48,side*.13])P(0,a,y-step+.02,B-.116,.014,step-.02,.014,j%2?0x8a7056:iron)
   if(hash(i,40+j)<.42)P(15,-side*.16,y+.2,B-.09,.5,.15,LAUNDRY,0xffffff,behind)
  }
  if(h>1&&h<=5){
   const climb=floor(h-1)-base+.03,count=Math.round(climb/.05)
   M(11,S*W,base-.03,B-.075,.02,climb+.13,.02,iron)
   for(let s=0;s<count;s++){
    const q=s*.54+side*1.2,y=base-.03+climb*(s+1)/count
    M(0,S*W+.05*Math.cos(q),y-.012,B-.075+.05*Math.sin(q),.1,.011,.045,iron,-q)
    if(s%2)M(0,S*W+.098*Math.cos(q),y,B-.075+.098*Math.sin(q),.006,.1,.006,iron,-q)
   }
   for(let s=0;s<count;s+=2){
    const q=(s+1)*.54+side*1.2,p=q-.54,r=q+.54,dy=2*climb/count
    M(0,S*W+.1*Math.cos(q)*.93,base-.03+climb*(s+1.5)/count+.09,B-.075+.1*Math.sin(q)*.93,.112,.009,.009,iron,-q-Math.PI/2,Math.atan2(dy,.104))
   }
  }
 }
}
