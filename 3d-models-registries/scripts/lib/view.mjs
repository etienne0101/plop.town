// Cameras. Every plate looks at the same model of the house: lengths are in
// metres, x runs along the street, y towards the back yard, z upwards.
import {mix,ink,paper} from './sheet.mjs'
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export class View{
 // from: a direction for parallel views, or an eye for perspective ones.
 constructor(sheet,{from,eye,target=[0,0,0],scale,cx,cy}){
  this.sheet=sheet;this.eye=eye;this.scale=scale;this.c=[cx,cy];this.target=target
  this.f=unit(eye?sub(target,eye):from.map(v=>-v))
  this.r=unit(cross(this.f,Math.abs(this.f[2])>.999?[0,1,0]:[0,0,1]));this.u=cross(this.r,this.f)
  const flat=unit([-this.f[0],-this.f[1],0].map((v,k)=>Math.abs(this.f[2])>.98?[0,-1,0][k]:v))
  this.sun=unit([0,1,2].map(k=>-.62*this.r[k]+.55*flat[k]+(k===2?.78:0)))
  this.place=p=>p;this.pixel=eye?scale/Math.hypot(...sub(target,eye)):scale
 }
 depth(p){return dot(sub(p,this.eye??this.target),this.f)}
 project(p){
  const d=sub(p,this.eye??this.target),k=this.eye?this.scale/dot(d,this.f):this.scale
  return [this.c[0]+dot(d,this.r)*k,this.c[1]-dot(d,this.u)*k]
 }
 clip(points,close){
  if(!this.eye)return points
  const out=[],near=1.2,n=points.length
  for(let i=0;i<(close?n:n-1);i++){
   const a=points[i],b=points[(i+1)%n],da=this.depth(a)-near,db=this.depth(b)-near
   if(da>=0)out.push(a)
   if(da<0!==db<0){const t=da/(da-db);out.push(a.map((v,k)=>v+(b[k]-v)*t))}
  }
  if(!close&&this.depth(points[n-1])>=near)out.push(points[n-1])
  return out
 }
 poly(points,o){const p=this.clip(points.map(this.place),true);if(p.length>2)this.sheet.poly(p.map(q=>this.project(q)),o)}
 line(points,o){const p=this.clip(points.map(this.place),false);if(p.length>1)this.sheet.line(p.map(q=>this.project(q)),o)}
 // Does a plane through these local points turn its front to the camera?
 faces(points){
  const [a,b,c]=points.map(this.place),n=cross(sub(b,a),sub(c,a)),l=Math.hypot(...n)
  return dot(n,this.eye?sub(this.eye,a):this.f.map(v=>-v))>1e-3*l
 }
 // How much light a plane receives: the sun stands high, behind the left
 // shoulder of whoever looks, as on a drafted elevation.
 shade(points){
  const [a,b,c]=points.map(this.place),n=unit(cross(sub(b,a),sub(c,a)))
  return .5+.5*dot(n,this.sun)
 }
}
export const tint=(color,light=1,wash=.12)=>mix(mix(color,ink,Math.max(0,.34*(1-light))),paper,wash)
