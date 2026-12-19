import * as T from 'three'
import {N,X,Y} from './land.js'

// Tileable soft noise shared by all the banks. No frame-by-frame CPU noise.
export function noiseMap(){
 const n=128,data=new Uint8Array(n*n)
 let seed=513
 const smooth=t=>t*t*(3-2*t)
 for(let k=4;k<=32;k*=2){
  const values=Float32Array.from({length:k*k},()=>((seed=Math.imul(seed,16807)>>>0)/4294967296))
  for(let i=0;i<data.length;i++){
   const x=i%n*k/n,y=Math.floor(i/n)*k/n,a=Math.floor(x),b=Math.floor(y)
   const row=j=>T.MathUtils.lerp(values[j*k+a],values[j*k+(a+1)%k],smooth(x-a))
   data[i]+=Math.round(512/k*T.MathUtils.lerp(row(b),row((b+1)%k),smooth(y-b)))
  }
 }
 // Pack three correlated scales, so shading each layer needs one
 // bilinear lookup. Integer harmonics meet at the wrap seam.
 const tile=new Uint8Array(n*n*4)
 for(let i=0;i<data.length;i++){
  const x=i%n,y=Math.floor(i/n)
  const tap=(k,shift)=>data[(x*k+shift)%n+n*((y*k+shift)%n)]
  tile[i*4]=data[i]
  tile[i*4+1]=tap(3,data[i]>>3)
  const bank=data[i],fold=tile[i*4+1],puff=tap(7,fold>>3)-127.5
  const cloud=.64*bank+.36*fold+.16*puff
  tile[i*4+2]=T.MathUtils.clamp(cloud,0,255)
  tile[i*4+3]=T.MathUtils.clamp(326.4-cloud*1.2+.43*puff+.49*(bank-fold),0,255)
 }
 const tex=new T.DataTexture(tile,n,n,T.RGBAFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=tex.minFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

// Only rebuild the density attribute when the town changes.
export function density(grid,cells,positions,out){
 const bins=new Map()
 const key=(x,z)=>x+z*1024
 for(const i in cells){
  const lot=grid.lots[i]
  if(!lot||!cells[i]?.h)continue
  const id=key(Math.floor(lot.x/3),Math.floor(lot.z/3))
  bins.set(id,(bins.get(id)||0)+1)
 }
 if(!bins.size){out.fill(0);return}
 for(let i=0;i<out.length;i++){
  const x=(positions?positions[i*3]:X(i))/3-.5,z=(positions?positions[i*3+2]:Y(i))/3-.5
  let sum=0
  for(let a=Math.floor(x);a<=Math.ceil(x);a++)for(let b=Math.floor(z);b<=Math.ceil(z);b++)
   sum+=(bins.get(key(a,b))||0)*(1-Math.abs(a-x))*(1-Math.abs(b-z))
  out[i]=Math.min(1,sum/3)
 }
}

// Store ground height and the local density correction in two channels.
// Positive over the sea, negative over buildings. Linear filtering makes
// the transition continuous across a shoreline or a street.
export function groundFog(grid,camp,sample,coast){
 const count=N*N,data=new Uint16Array(count*2)
 const urban=new Float32Array(count)
 const map=new T.DataTexture(data,N,N,T.RGFormat,T.HalfFloatType)
 map.magFilter=map.minFilter=T.LinearFilter
 for(let i=0;i<count;i++){
  const x=X(i),z=Y(i)
  data[2*i]=T.DataUtils.toHalfFloat(sample(x,z))
 }
 function update(){
  density(grid,camp.cells,null,urban)
  for(let i=0;i<count;i++)data[2*i+1]=T.DataUtils.toHalfFloat((coast?.[i]===0?1:0)-.67*urban[i])
  map.needsUpdate=true
 }
 update()
 return {map,update,dispose:()=>map.dispose()}
}

export const fogGLSL=`
 uniform sampler2D fogMap,wideShore;
 uniform float bankHeight,bankDensity;
 vec3 groundMist(vec3 rgb,vec3 world,vec3 eye){
  // The end of the view ray is the visible surface, including walls.
  // Sample partway towards the eye too, so a low view catches wisps
  // between the buildings. No hard intersection with a horizontal plane.
  vec2 floorData=texture2D(fogMap,world.xz/145.+.5).rg;
  float outside=smoothstep(70.,92.,max(abs(world.x),abs(world.z)));
  if(outside>0.){
   float sea=texture2D(wideShore,world.xz/870.+.5).r;
   floorData=mix(floorData,vec2(world.y,smoothstep(.38,.62,sea)),outside);
  }
  float h=bankHeight;
  float reach=h*.48/max(.19,eye.y);
  vec3 mid=world+eye*reach;
  float front=eye.y<.5?texture2D(fogMap,mid.xz/145.+.5).r:floorData.r;
  front=mix(front,floorData.r,outside);
  vec2 wind=vec2(-.007,.0023)*skyTime;
  vec2 p=mix(world.xz,mid.xz,.55);
  // A wide, rotated envelope breaks the periodicity of the fine wisps.
  vec3 large=texture2D(vapour,mat2(.0024,-.0019,.0019,.0024)*p+wind*.23).rgb;
  vec3 pattern=texture2D(vapour,p*vec2(.011,.018)+wind+.22*large.rg).rgb;
  float curl=pattern.g;
  float n=dot(pattern,vec3(.36,.16,.08))+dot(large,vec3(.25,.15,0.));
  float marine=max(0.,floorData.g);
  float roof=h*(.46+1.14*curl+.43*marine);
  float veil=1.-smoothstep(-.28,1.19,(world.y-floorData.r)/roof);
  float wisp=1.-smoothstep(-.12,1.42,(mid.y-front)/roof);
  float threshold=mix(.77,.25,bankDensity);
  float bank=smoothstep(threshold-.12,threshold+.16,n+.065*floorData.g);
  float amount=bank*(.55*veil+.29*wisp)*mix(1.12,.89,eye.y)*(.55+.53*bankDensity+.18*marine);
  amount=min(.89,amount)*smoothstep(0.,.17,bankDensity)*(1.-smoothstep(108.,320.,length(p)));
  vec3 colour=mix(vec3(.73,.816,.86),vec3(.092,.15,.242),nightFall);
  return mix(rgb,colour*(.77+.34*curl),amount);
 }
`
