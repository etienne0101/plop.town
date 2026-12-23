// What grows in a back garden. Artistic interpretation of ordinary town
// gardens: vegetable beds, terraces, lawns with a tree, and most often two of
// them on one plot. Everything follows from the number of the house, so a
// garden is the same on every visit and nothing is stored in the save.
import {heading,mix} from './stroke.js'

export const luck=(i,k=0)=>{
 let h=Math.imul(i+1,2654435761)^Math.imul(k+11,1597334677)
 h=Math.imul(h^h>>>15,2246822519);h^=h>>>13
 return (h>>>0)/4294967296
}
// Zones run from the house (0) to the lane (1).
export function plotPlan(i,depth,trees=true){
 const r=luck(i,1),k=luck(i,2),cut=.4+.2*luck(i,3)
 const green=trees?'lawn':'terrace'
 if(depth<.4)return [{kind:r<.4?'terrace':r<.7?'potager':green,from:0,to:1}]
 if(r<.36)return [{kind:k<.3?'potager':k<.55?'terrace':green,from:0,to:1}]
 const [near,far]=k<.46?['terrace',green]:k<.76?['terrace','potager']:[green,'potager']
 return near===far?[{kind:near,from:0,to:1}]:[{kind:near,from:0,to:cut},{kind:far,from:cut,to:1}]
}
// The plot as a frame: u runs along the back of the house, v towards the lane.
export function plotFrame({quad:[b0,b1,g1,g0]}){
 const at=(u,v)=>mix(mix(b0,b1,u),mix(g0,g1,u),v)
 return {at,W:Math.hypot(b1.x-b0.x,b1.z-b0.z)||1,D:Math.hypot((g0.x+g1.x-b0.x-b1.x)/2,(g0.z+g1.z-b0.z-b1.z)/2)||1,
  along:heading(b0,b1),out:heading(mix(b0,b1),mix(g0,g1))}
}
// Raised beds of a kitchen garden, in shares of the plot.
export function beds(frame,zone){
 const {W,D}=frame,deep=(zone.to-zone.from)*D,list=[]
 const cols=W>.62?2:1,rows=Math.max(1,Math.min(3,Math.floor((deep-.04)/.19)))
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const u0=.1+c*.8/cols+(c?.045:0),u1=.1+(c+1)*.8/cols-(c<cols-1?.045:0)
  const v0=zone.from+(zone.to-zone.from)*(r+.16)/rows,v1=zone.from+(zone.to-zone.from)*(r+.8)/rows
  list.push({u0,u1,v0,v1,n:r*cols+c})
 }
 return list
}

const paints=[0xb23a36,0x2f6f73,0xd9b44a,0x466a9b,0xe9e2d2,0x7a9a62]
const cloth=[0xd9534a,0xf0e6cf,0x3f7f8f,0xe7a93c,0x7d9b5c,0xe6e0d6]
const petals=[0xe0546b,0xf2c14e,0xf6f1e7,0xc77dd1,0xff8a5b,0xe9a0b8]
const wood=0x94663d,dark=0x5d4129,iron=0x2f3538
// put(shape,x,y,z,w,t,d,color,angle), y at the base of the piece.
export function furnishPlot(plot,sample,put,tree,{lane=false,trees=true}={}){
 const i=plot.i,f=plotFrame(plot),{at,W,D,along,out}=f
 const yaw=Math.PI/2-out
 let count=0
 // Local pieces: a along the house, b outwards, both in town units.
 const local=(o,turn=0)=>{
  const g=sample(o.x,o.z),A=yaw+turn,c=Math.cos(A),s=Math.sin(A)
  return (shape,a,y,b,w,t,d,color,spin=0)=>{put(shape,o.x+a*c+b*s,g+y,o.z-a*s+b*c,w,t,d,color,A+spin);count++}
 }
 const zones=plotPlan(i,plot.depth??D,trees)
 for(const [n,z] of zones.entries()){
  const deep=(z.to-z.from)*D,mid=(z.from+z.to)/2,seed=n*20+30
  if(z.kind==='potager'){
   for(const b of beds(f,z)){
    const kind=Math.floor(luck(i,seed+b.n)*5),wide=(b.u1-b.u0)*W,plants=Math.max(2,Math.min(5,Math.round(wide/.085)))
    for(let k=0;k<plants;k++){
     const p=local(at(b.u0+(b.u1-b.u0)*(k+.5)/plants,(b.v0+b.v1)/2)),h=luck(i,seed+b.n*7+k)
     if(kind===0){p(5,0,.018,0,.056,.044,.056,h<.5?0x8fb65a:0x78a24c,h*6)}
     else if(kind===1){p(0,0,.01,0,.006,.15,.006,wood);p(5,0,.03,0,.05,.1,.05,0x4f7a38,h*6);p(5,.018,.07+.03*h,.016,.02,.02,.02,0xc93b2b)}
     else if(kind===2){p(5,0,.016,0,.066,.03,.05,0x5d8540,h*6);if(h<.5)p(5,.012,.016,.022,.034,.03,.034,0xdc8427)}
     else if(kind===3){p(10,0,.014,0,.03,.085,.03,0x6f9d47,h*6)}
     else {p(5,0,.018,0,.058,.05,.058,0x6c8a5a,h*6);p(5,0,.052,0,.03,.026,.03,petals[Math.floor(h*6)],h*9)}
    }
   }
   if(luck(i,seed+15)<.5&&W>.5){
    // Beans climb a wigwam of canes.
    const p=local(at(.5,z.from+(z.to-z.from)*.93))
    for(const s of [0,1,2])p(0,.022*Math.cos(s*2.1),.01,.022*Math.sin(s*2.1),.005,.2,.005,wood)
    p(10,0,.02,0,.09,.15,.09,0x567f3b)
   }
  }else if(z.kind==='terrace'){
   const x=local(at(.5,mid),(luck(i,seed)-.5)*.5),col=cloth[Math.floor(luck(i,seed+1)*6)],set=paints[Math.floor(luck(i,seed+2)*6)]
   if(deep>.2&&W>.4){
    x(11,0,.07,0,.12,.009,.12,0xe4dccb);x(0,0,.012,0,.012,.06,.012,iron)
    for(let k=0;k<4;k++){
     const t=k*Math.PI/2+.4,a=.105*Math.cos(t),b=.105*Math.sin(t)
     if(k===3&&luck(i,seed+3)<.5)continue
     x(0,a,.036,b,.042,.007,.042,set);x(0,a*1.2,.043,b*1.2,.04,.045,.007,set,Math.PI/2-t)
     for(const s of [-1,1])x(0,a+s*.015,.01,b,.006,.028,.034,set)
    }
    if(luck(i,seed+4)<.6){x(0,0,.075,0,.008,.15,.008,0xd8cfbd);x(10,0,.205,0,.27,.055,.27,col);x(10,0,.203,0,.275,.02,.275,0xf0e9da)}
   }
   for(let k=0;k<3;k++)if(luck(i,seed+5+k)<.62){
    const p=local(at(k<2?.09+.82*k:.09,z.from+(z.to-z.from)*(k<2?.16:.84)))
    p(3,0,.01,0,.05,.05,.05,0xad5d3b);p(5,0,.046,0,.07,.075,.07,0x567d3d,k);p(5,.01,.092,.008,.04,.034,.04,petals[(i+k*2)%6],k)
   }
   if(luck(i,seed+9)<.3&&W>.55){const p=local(at(.88,mid));p(0,0,.045,0,.055,.05,.1,0x25292b);p(0,0,.01,.03,.04,.035,.008,iron);p(0,0,.01,-.03,.04,.035,.008,iron)}
  }else{
   const planted=deep>.26&&W>.45
   if(planted){const u=luck(i,seed)<.5?.27:.73,o=at(u,z.from+(z.to-z.from)*.6);tree(o.x,o.z,.42+.2*luck(i,seed+1),luck(i,seed+2))}
   // Shrubs and flowers along one hedge.
   for(let k=0;k<4;k++){
    const u=luck(i,seed)<.5?.9:.1,p=local(at(u,z.from+(z.to-z.from)*(k+.6)/4.4)),h=luck(i,seed+3+k)
    if(h<.24)continue
    p(5,0,.004,0,.085+.04*h,.07+.04*h,.085,h<.6?0x4f7538:0x648742,h*6)
    if(h>.5)p(5,.012,.06+.03*h,.01,.045,.034,.045,petals[Math.floor(h*37)%6],h*9)
   }
   const extra=luck(i,seed+8),free=local(at(luck(i,seed)<.5?.64:.36,mid),(luck(i,seed+9)-.5)*.6)
   if(deep>.3&&W>.55&&extra<.2){
    // A swing for the children.
    for(const s of [-1,1]){free(0,s*.1,.01,-.035,.01,.16,.01,wood);free(0,s*.1,.01,.035,.01,.16,.01,wood);free(0,s*.1,.158,0,.01,.012,.085,wood)}
    free(0,0,.164,0,.22,.01,.01,wood)
    for(const s of [-.045,.045]){for(const e of [-.013,.013])free(0,s+e,.055,0,.003,.11,.003,0x55595b);free(0,s,.05,0,.034,.006,.018,col0(i))}
   }else if(extra<.42&&deep>.24){
    free(6,0,.008,0,.18,.032,.18,0xdfe9ec);free(6,0,.041,0,.16,.003,.16,0x58b3cc)
   }else if(extra<.62){
    // Two garden chairs in the sun.
    for(const s of [-1,1]){free(0,s*.055,.03,0,.05,.008,.075,cloth[(i+2)%6]);free(0,s*.055,.036,-.042,.05,.065,.008,cloth[(i+2)%6]);for(const e of [-.022,.022])free(0,s*.055+e,.01,0,.006,.024,.07,wood)}
   }
  }
 }
 // A shed or a stack of firewood stands against the lane.
 const back=zones.at(-1).kind
 if(D>.55&&W>.55&&luck(i,5)<(lane?.55:.3)){
  const s=luck(i,6)<.5?.2:.8,p=local(at(s,1-.11/D)),paint=[0x8a6a4a,0x6f7f86,0x99503c,0xb7a98d][Math.floor(luck(i,7)*4)]
  p(0,0,0,0,.2,.15,.14,paint);p(4,0,.15,0,.17,.06,.23,0x4c4a48,Math.PI/2)
  p(0,0,.004,-.073,.055,.115,.008,dark);p(0,.065,.07,-.073,.035,.035,.006,0x324650)
 }else if(back!=='potager'&&luck(i,8)<.3){
  const p=local(at(.82,1-.06/D))
  for(let k=0;k<2;k++)p(0,0,.01+k*.032,0,.15-.02*k,.03,.05,k?0xa87b4f:0x8d6238)
 }
 // Washing dries across the plot.
 if(D>.5&&luck(i,9)<.26){
  const A=local(at(.06,.62)),B=local(at(.94,.62)),m=local(at(.5,.62))
  A(0,0,0,0,.012,.2,.012,wood);B(0,0,0,0,.012,.2,.012,wood)
  m(0,0,.192,0,.88*W,.003,.003,0xd8d4c8)
  for(let k=0;k<5;k++)m(0,(k-2)*.13*W,.125+.012*(k%2),0,.075*W+.01,.066-.012*(k%2),.004,cloth[(i+k)%6])
 }
 return count
}
const col0=i=>paints[(i*3+1)%6]
// The back lane itself: poles and wires, bins by the gates, and the net of an
// unfinished hockey game.
export function furnishLane(lanes,sample,put){
 for(const l of lanes){
  if(!l.alley)continue
  const [a,b,c,d]=l.quad,out=heading(mix(a,b),mix(c,d)),yaw=Math.PI/2-out,i=l.i
  const spot=(u,v)=>mix(mix(a,b,u),mix(d,c,u),v)
  const bin=spot(.24,.12)
  if(luck(i,60)<.55){const y=sample(bin.x,bin.z);put(0,bin.x,y+.012,bin.z,.045,.07,.045,luck(i,61)<.5?0x3f6f8e:0x4d6b45,yaw);put(0,bin.x,y+.082,bin.z,.05,.008,.05,0x2f3436,yaw)}
  if(l.pole){
   const p=spot(.02,.1),y=sample(p.x,p.z)
   put(11,p.x,y,p.z,.026,.72,.026,0x6b5442,yaw);put(0,p.x,y+.64,p.z,.03,.012,.22,0x6b5442,yaw)
   if(luck(i,62)<.5)put(11,p.x+.03*Math.cos(out),y+.5,p.z+.03*Math.sin(out),.05,.09,.05,0x9aa0a2,yaw)
  }
  if(luck(i,63)<.07){
   const p=spot(.5,l.facing?.8:.5),y=sample(p.x,p.z)+.012,t=yaw+Math.PI/2,x=Math.cos(t),z=-Math.sin(t)
   for(const s of [-1,1])put(0,p.x+s*.06*x,y,p.z+s*.06*z,.008,.085,.008,0xc23a33,t)
   put(0,p.x,y+.08,p.z,.128,.008,.008,0xc23a33,t)
   put(0,p.x-.03*Math.sin(t),y,p.z-.03*Math.cos(t),.12,.05,.004,0xe8e6e0,t)
  }
 }
}
