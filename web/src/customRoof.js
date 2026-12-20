import {mansard} from './frontages.js'
import {dirs} from './land.js'

// For a single bay roofCell emits two triangles per side. Multi-bay roofs
// already carry an edge ring and a common pitch from roofPlan.
export function customRoof(style,x,z,top,profile,exposed,face,put,flue){
 const {roofType,roof,wall,trim,rise}=style
 const edge=profile.edge??profile.triangles.flatMap((t,k)=>k%2?[]:[t[2],t[1]])
 if(roofType==='mansard'){
  const shape=profile.edge?profile:{...profile,edge,rectangle:true}
  mansard(x,z,top,wall,exposed,face,put,2,shape,style)
 }else if(roofType==='flat'){
  put(0,x,top,z,1.002,.042,1.002,roof)
  for(let k=0;k<4;k++)if(exposed[k]){
   const u=[1,0,-1,0][k],v=[0,1,0,-1][k]
   put(0,x+u*.474,top+.038,z+v*.474,1,.092,.054,wall,Math.atan2(u,v))
   put(0,x+u*.474,top+.13,z+v*.474,1.008,.026,.079,trim,Math.atan2(u,v))
  }
 }else{
  for(const f of profile.triangles)face(f,top+.018,rise,roof)
  for(const f of [...profile.ends,...profile.walls??[]])face(f,top+.018,rise,wall)
  for(const [a,b,c] of profile.ends){
   const u=2*(b[0]-x),v=2*(b[2]-z),pitch=rise*b[1]
   for(const s of [-1,1])put(0,x+.52*u+s*.25*v,top+pitch*.5,z+.52*v-s*.25*u,
    Math.hypot(.5,pitch)+.052,.043,.045,roof,Math.atan2(u,v),-s*Math.atan2(pitch,.5))
  }
  if(style.dormers)for(let k=0;k<dirs.length;k++){
   if(!exposed[k]||edge[2*k+1][1]>0)continue
   const u=[1,0,-1,0][k],v=[0,1,0,-1][k],angle=Math.atan2(u,v)
   for(const side of style.doubleDormers?[-.21,.21]:[0]){
    const part=(s,out,b,w,h,d,c)=>put(s,x+out*u+side*v,top+b,z+out*v-side*u,w,h,d,c,angle)
    const h=Math.max(.155,Math.min(.26,rise*.6))
    part(0,.324,.02,.22,h,.287,wall)
    part(15,.474,.049,.138,h-.052,.025,style.frames)
    part(0,.474,.027,.253,.022,.061,style.lintelColor)
    part(4,.331,h+.02,.279,.106,.351,roof)
   }
  }
 }
 if(flue&&style.chimney){
  const h=roofType==='flat'?.38:rise+.245
  put(0,x-.224,top,z-.13,.132,h,.124,0x955944)
  put(0,x-.224,top+h,z-.13,.16,.045,.156,style.lintelColor)
  for(const a of [-.035,.035])put(11,x-.224+a,top+h+.045,z-.13,.054,.077,.054,0x84412e)
 }
}
