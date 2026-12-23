// Rocks and cliff faces from real scans (Poly Haven, CC0), reduced ahead of
// time by 3d-models-registries/scripts/carve.mjs. Each rock has a fine copy
// and a light one for the distance.
import * as T from 'three'
import {boulders} from './boulders.js'
import {GROWN,forms} from './foliage.js'

export const STONES=GROWN+4*Object.keys(forms).length
export const stones=Object.fromEntries(Object.keys(boulders).map((id,k)=>[id,STONES+2*k]))
export const isStone=k=>k>=STONES&&k<STONES+2*Object.keys(boulders).length
export const sizeOf=id=>boulders[id].near.size
const decode=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0))

function carved({data,vertices:n}){
 const bytes=decode(data),view=new DataView(bytes.buffer),count=(bytes.length-12*n)/2
 const p=new Float32Array(3*n),v=new Float32Array(3*n),c=new Float32Array(3*n),index=new Uint16Array(count)
 let dx=0,dz=0
 for(let i=0;i<3*n;i++){p[i]=view.getUint16(2*i,true)/65535-.5;v[i]=view.getInt8(6*n+i)/127}
 for(let i=0;i<count;i++)index[i]=view.getUint16(12*n+2*i,true)
 for(let i=0;i<n;i++){
  dx+=v[3*i];dz+=v[3*i+2]
  // The photographed shade, sharpened, with less light near the ground.
  const foot=.66+.42*Math.min(1,(p[3*i+1]+.5)*2.4)
  // Mostly its brightness: the hue of a rock belongs to the region.
  const [r,g,b]=[0,1,2].map(j=>bytes[9*n+3*i+j]/150),light=(r+g+b)/3
  for(let j=0;j<3;j++)c[3*i+j]=Math.min(1.16,Math.pow(.72*light+.28*[r,g,b][j],1.25))*foot*.9
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(p,3))
 geo.setAttribute('normal',new T.BufferAttribute(v,3))
 geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*n),2))
 geo.setAttribute('color',new T.BufferAttribute(c,3))
 geo.setIndex(new T.BufferAttribute(index,1))
 // Scanned faces are open at the back. Their front looks along +z.
 if(Math.hypot(dx,dz)>.2*n){
  geo.rotateY(-Math.atan2(dx,dz));geo.computeBoundingBox()
  const b=geo.boundingBox,s=b.getSize(new T.Vector3()),m=b.getCenter(new T.Vector3())
  geo.translate(-m.x,-m.y,-m.z).scale(1/s.x,1/s.y,1/s.z)
 }
 return geo
}
export const stoneShapes=()=>Object.values(boulders).flatMap(b=>[carved(b.near),carved(b.far)])

const loose=['boulder','block','shard'],faces=['crag','buttress','scarp','face'],massive=['tor','stack','tor']
const pick=(list,t)=>list[Math.min(list.length-1,Math.floor(t*list.length))]
// One rock at every distance: the light copy replaces the fine one far away.
export function rock(emit,id,x,y,z,w,h,d,color,angle,roll=0){
 emit(stones[id],x,y,z,w,h,d,color,angle,roll,'near',true)
 emit(stones[id]+1,x,y,z,w,h,d,color,angle,roll,'far',true)
}
// A fan of fallen stones, largest first.
export function talus(emit,x,z,reach,size,count,color,ground,random,near=true){
 for(let k=0;k<count;k++){
  const a=k*2.4+random(k*3)*1.3,r=reach*Math.sqrt((k+.4)/count),w=size*(1-.72*k/count)*(.7+.6*random(k*3+1)),u=x+r*Math.cos(a),v=z+r*Math.sin(a)
  const id=pick(loose,random(k*3+2)),shape=stones[id]
  if(k<2&&w>.3)rock(emit,id,u,ground(u,v)-w*.16,v,w,w*.62,w*.86,color(k),a*3)
  else if(near)emit(w<.2?shape+1:shape,u,ground(u,v)-w*.16,v,w,w*.6,w*.84,color(k),a*3,0,'near',true)
 }
}
// Outcrops of the open country: a tor or a stack, then its fallen blocks.
export function outcrop(emit,x,z,size,color,ground,random,angle=random(9)*6.283){
 const id=pick(massive,random(1)),w=size*(1+.35*random(2)),h=size*(id==='stack'?.42:.62)*(.8+.5*random(3))
 rock(emit,id,x,ground(x,z)-h*.2,z,w,h,w*(id==='stack'?.7:.88),color(0),angle)
 talus(emit,x,z,size*.95,size*.4,3+Math.floor(4*random(4)),color,ground,k=>random(20+k))
}
// A cliff face leans on the slope and looks downhill along (sin, cos).
export function cliffFace(emit,x,z,angle,w,h,color,ground,random){
 const id=pick(faces,random(1)),u=Math.sin(angle),v=Math.cos(angle),foot=ground(x+.34*w*u,z+.34*w*v)
 rock(emit,id,x,foot-h*.12,z,w,h*1.12,w*(id==='scarp'?.46:.64),color(0),angle+(random(2)-.5)*.35)
 talus(emit,x+.52*w*u,z+.52*w*v,w*.42,w*.2,4+Math.floor(4*random(4)),color,ground,k=>random(30+k))
}
