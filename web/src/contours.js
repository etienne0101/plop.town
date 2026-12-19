import {M,N,X,Y} from './land.js'

// Measure terrain directions modulo 90 degrees. A river's opposite banks
// then reinforce each other, as do contours running along either grid axis.
const side=45,step=5,mid=(side-1)/2
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const index=(x,z)=>clamp(Math.round(z)+M,0,N-1)*N+clamp(Math.round(x)+M,0,N-1)
function blur(a,r){
 const b=new Float32Array(a.length)
 for(const stride of [1,N]){
  const line=stride===1?N:1
  for(let j=0;j<N;j++){
   const base=j*line
   let sum=0
   for(let k=-r;k<r;k++)sum+=a[base+Math.max(0,k)*stride]
   for(let i=0;i<N;i++){
    sum+=a[base+Math.min(N-1,i+r)*stride]
    b[base+i*stride]=sum/(2*r+1)
    sum-=a[base+Math.max(0,i-r)*stride]
   }
  }
  a.set(b)
 }
 return a
}
export function contourGrid(camp){
 const {water,h}=camp.field
 // Use export precision so reloading never changes the parcel boundaries.
 const height=blur(Float32Array.from(h,v=>Math.round(v*10)/10),3)
 const wet=blur(Float32Array.from(water),2)
 const real=new Float32Array(h.length),imag=new Float32Array(h.length)
 let sumX=0,sumY=0
 for(let j=2;j<N-2;j++)for(let i=2;i<N-2;i++){
  const k=j*N+i
  let gx=wet[k+2]-wet[k-2],gz=wet[k+2*N]-wet[k-2*N]
  let weight=Math.min(8,Math.hypot(gx,gz)*15)
  if(weight<.1){
   if(water[k])continue
   gx=height[k+2]-height[k-2];gz=height[k+2*N]-height[k-2*N]
   weight=Math.min(1,Math.hypot(gx,gz)/7)
  }
  const angle=4*Math.atan2(gz,gx)
  real[k]=weight*Math.cos(angle);imag[k]=weight*Math.sin(angle)
  const focus=1/(1+(X(k)**2+Y(k)**2)/850)
  sumX+=real[k]*focus;sumY+=imag[k]*focus
 }
 for(const a of [real,imag])blur(blur(a,5),4)
 const angle=camp.meshAngle??=(Math.hypot(sumX,sumY)>12?Math.atan2(sumY,sumX)/4:0)
 const c=Math.cos(angle),s=Math.sin(angle),ca=Math.cos(4*angle),sa=Math.sin(4*angle)
 const plane=()=>new Float32Array(side*side)
 const turns=plane(),u=plane(),v=plane()
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const x=(i-mid)*step,z=(j-mid)*step
  const k=index(c*x-s*z,s*x+c*z)
  const across=imag[k]*ca-real[k]*sa,along=real[k]*ca+imag[k]*sa
  // Attenuate conflicting bearings at headlands and narrow meanders.
  turns[j*side+i]=.32*Math.tanh(across/(.22+Math.abs(along)*.64))
 }
 // Least-squares integration of the preferred rotation field, on a coarse
 // net only. Neighbouring rows share their displacement, avoiding kinks.
 for(let pass=0;pass<36;pass++)for(let j=1;j<side-1;j++)for(let i=1;i<side-1;i++){
  const k=j*side+i
  u[k]=(u[k-1]+u[k+1]+u[k-side]+u[k+side]+step*(turns[k+side]-turns[k-side])*.75)/4.09
  v[k]=(v[k-1]+v[k+1]+v[k-side]+v[k+side]+step*(turns[k-1]-turns[k+1])*.75)/4.09
 }
 // A cubic B-spline's derivative is a convex combination of control
 // differences. Bound shear and stretch before evaluating the fine mesh.
 let peak=.195
 for(let j=1;j<side-1;j++)for(let i=1;i<side-1;i++){
  const k=j*side+i
  for(const a of [-1,1])for(const b of [-side,side]){
   const du=(u[k+a]-u[k])/a,dv=(v[k+b]-v[k])*Math.sign(b)
   const shear=(v[k+a]-v[k])/a+(u[k+b]-u[k])*Math.sign(b)
   peak=Math.max(peak,Math.abs(du)/step,Math.abs(dv)/step,Math.abs(shear)/step)
  }
 }
 const gain=.195/peak
 const weights=(t,k)=>{
  t-=Math.floor(t)
  return k===0?(1-t)**3/6:k===1?(4-6*t*t+3*t**3)/6:k===2?(1+3*t+3*t*t-3*t**3)/6:t**3/6
 }
 return (p,x,z)=>{
  const a=x/step+mid,b=z/step+mid,origin=(Math.floor(b)-1)*side+Math.floor(a)-1
  let dx=0,dz=0
  for(let j=0;j<4;j++){
   const w=weights(b,j)
   for(let i=0;i<4;i++){
    const k=origin+j*side+i,f=w*weights(a,i)
    dx+=u[k]*f;dz+=v[k]*f
   }
  }
  x+=dx*gain;z+=dz*gain
  p.x=c*x-s*z;p.z=s*x+c*z
 }
}
