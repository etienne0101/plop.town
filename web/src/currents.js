import * as T from 'three'
import {M,N,C} from './land.js'
import {CUTS} from './rivers.js'

// Moving water. Long streaks slide down every river, quicker in the narrows
// and on the slopes, where they turn into white water. The town picture is
// cached: only these few triangles are drawn again at each step.
let grainMap
function grains(){
 if(grainMap)return grainMap
 const n=128,data=new Uint8Array(n*n*2)
 let seed=9241
 const next=()=>(seed=Math.imul(seed,16807)>>>0)/4294967296
 const layer=cells=>{const v=Float32Array.from({length:cells*cells},next);return (x,y)=>{
  const u=x*cells/n,w=y*cells/n,i=u|0,j=w|0,a=u-i,b=w-j,s=a*a*(3-2*a),t=b*b*(3-2*b),at=(p,q)=>v[(q%cells)*cells+p%cells]
  return (at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t
 }}
 const a=layer(64),b=layer(32),c=layer(16),d=layer(8)
 for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k++){
  data[2*k]=255*(.62*a(x,y)+.38*b(x,y));data[2*k+1]=255*(.6*c(x,y)+.4*d(x,y))
 }
 grainMap=new T.DataTexture(data,n,n,T.RGFormat)
 grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping
 grainMap.minFilter=T.LinearMipmapLinearFilter;grainMap.magFilter=T.LinearFilter
 grainMap.generateMipmaps=true;grainMap.unpackAlignment=1;grainMap.needsUpdate=true
 return grainMap
}
// Shared by the rivers of the survey and by the waterways a player digs.
export const currentGLSL=`
 uniform sampler2D grains;
 uniform float clock,night;
 // Noise smeared along the stream: a handful of taps up and down the current.
 float streak(vec2 p,vec2 dir,float stretch,float scale){
  float sum=0.;
  for(int k=-3;k<=3;k++)sum+=texture2D(grains,(p+dir*(float(k)*stretch))*scale).r*(1.-abs(float(k))*.2);
  return sum/4.6;
 }
 vec4 current(vec2 p,vec2 flow,float steep,float edge,float px){
  float speed=length(flow);
  vec2 dir=speed>.001?flow/speed:vec2(1.,0.);
  float t=clock*.33,a=fract(t),b=fract(t+.5);
  // Two copies of the pattern take turns, so neither ever stretches.
  float reach=1.9*speed+.25;
  float s0=streak(p-dir*reach*(a-.5),dir,.055+.03*speed,.19),s1=streak(p-dir*reach*(b-.5)+3.7,dir,.055+.03*speed,.19);
  float run=mix(s0,s1,abs(2.*a-1.));
  float broad=mix(texture2D(grains,(p-dir*reach*(a-.5))*.12).g,texture2D(grains,(p-dir*reach*(b-.5))*.12+.31).g,abs(2.*a-1.));
  float fine=1.-smoothstep(.05,.3,px);
  float glint=smoothstep(.535,.68,run+.16*(broad-.5))*smoothstep(.02,.3,speed)*fine;
  float dark=smoothstep(.47,.33,run+.12*(broad-.5))*smoothstep(.02,.3,speed)*fine;
  float white=smoothstep(.03,.22,steep);
  float churn=white*smoothstep(.47-.08*white,.60,run+.3*(broad-.5));
  // A thin lace of foam where fast water brushes the bank.
  float lace=(1.-smoothstep(.0,.16,edge))*smoothstep(.35,.9,speed)*smoothstep(.45,.62,run)*fine;
  float foam=clamp(max(churn,.75*lace),0.,1.);
  vec3 c=mix(vec3(.80,.93,.92),vec3(.96,.99,1.),foam);
  float alpha=max(max(.26*glint,.8*foam),0.);
  c=mix(c,vec3(.02,.12,.14),step(alpha,.26*dark));
  alpha=max(alpha,.26*dark);
  return vec4(c*(1.-.8*night),alpha);
 }
`
export const currentUniforms=dark=>({grains:{value:grains()},clock:{value:0},night:dark})
const fragment=`
 uniform sampler2D shore;
 varying vec3 spot,moving;
 ${currentGLSL}
 void main(){
  float edge=(texture2D(shore,spot.xz/145.+.5).r-.5)*5.;
  if(edge<=0.)discard;
  vec4 c=current(spot.xz,moving.xy,moving.z,edge,length(fwidth(spot.xz)));
  gl_FragColor=vec4(c.rgb,c.a*smoothstep(.0,.1,edge));
  #include <colorspace_fragment>
 }`
export function currents(overlay,grid,sample,paint){
 const {river}=paint
 if(!river?.wet)return
 const position=[],stream=[],index=[],sites=[],seen=new Map()
 const add=(x,z)=>{
  const key=Math.round(x*64)+'/'+Math.round(z*64),old=seen.get(key)
  if(old!=null)return old
  const at=position.length/3,i=C+Math.round(Math.max(-M,Math.min(M,x)))+N*Math.round(Math.max(-M,Math.min(M,z)))
  position.push(x,river.top(x,z)+.016,z);stream.push(river.flow[2*i],river.flow[2*i+1],river.fall[i])
  seen.set(key,at);return at
 }
 for(const l of grid.lots){
  if(l.i>=grid.base)break
  const near=l.corners.map(p=>river.shore(p.x,p.z)),low=Math.min(...near,river.shore(l.x,l.z))
  if(low>.05||Math.abs(l.x)>M||Math.abs(l.z)>M)continue
  const r=l.r,speed=Math.hypot(river.flow[2*r],river.flow[2*r+1])
  if(speed<.03)continue
  sites.push(l)
  // Narrow courses need the finer grid of the bank to stay on the surface.
  const n=Math.max(...near)>-.3?CUTS/2:1,[a,b,c,d]=l.corners,ids=[]
  for(let q=0;q<=n;q++)for(let p=0;p<=n;p++){
   const u=p/n,v=q/n,mix=k=>(a[k]*(1-u)+b[k]*u)*(1-v)+(d[k]*(1-u)+c[k]*u)*v
   ids.push(add(mix('x'),mix('z')))
  }
  for(let q=0;q<n;q++)for(let p=0;p<n;p++){const k=q*(n+1)+p;index.push(ids[k],ids[k+n+1],ids[k+1],ids[k+1],ids[k+n+1],ids[k+n+2])}
 }
 if(!sites.length)return
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
 geo.setAttribute('stream',new T.Float32BufferAttribute(stream,3))
 geo.setIndex(index)
 const uniforms={shore:{value:paint.shore},...currentUniforms(paint.night)}
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,fragmentShader:fragment,
  vertexShader:`attribute vec3 stream;varying vec3 spot,moving;
   void main(){spot=position;moving=stream;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`})
 const mesh=new T.Mesh(geo,mat)
 mesh.name='currents'
 overlay.add(mesh)
 const point=new T.Vector3(),still=matchMedia('(prefers-reduced-motion: reduce)').matches
 return {
  mesh,
  // Seen from high above, the current is finer than a pixel: rest.
  update(camera){
   mesh.visible=camera.isPerspectiveCamera||camera.zoom>.13
   if(!mesh.visible||still)return false
   return sites.some((p,k)=>k%3===0&&(point.set(p.x,river.top(p.x,p.z),p.z).project(camera),Math.abs(point.x)<1.1&&Math.abs(point.y)<1.1))
  },
  step(t){if(!still)uniforms.clock.value=t*.001%3600},
  dispose(){overlay.remove(mesh);geo.dispose();mat.dispose()}
 }
}
