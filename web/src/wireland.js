import * as T from 'three'
import {HALF} from './diorama.js'

// The centre remains the exact playable model. The eight adjacent squares
// are one visual-only ring, with a single shared edge between each pair.
export const CONTEXT_HALF=3*HALF, CONTEXT_STEPS=24
// At the overview limit, even a portrait viewport can fit the whole ring.
export const contextMinZoom=(width,height)=>Math.min(.036,8*Math.min(1,width/height)/(2*CONTEXT_HALF+12))
export const wirelandGLSL=`
 uniform bool framed;
 bool beyond(vec2 p){return max(abs(p.x),abs(p.y))>${HALF.toFixed(2)};}
`
// The original 145-cell survey and the existing wide survey (6× the
// spacing) meet at the model edge. Blend only outside the playable square;
// do not flatten the surveyed relief or shift its vertical datum.
export function contextHeight(local,wide){
 return (x,z)=>{
  const r=Math.max(Math.abs(x),Math.abs(z))
  const edge=local(T.MathUtils.clamp(x,-HALF,HALF),T.MathUtils.clamp(z,-HALF,HALF))
  return T.MathUtils.lerp(edge,wide(x,z),T.MathUtils.smoothstep(r,HALF,HALF+18))
 }
}
export function wireGeometry(height,claimed=[]){
 const total=3*CONTEXT_STEPS,w=total+1
 const axis=Array.from({length:w},(_,i)=>i===CONTEXT_STEPS?-HALF:i===2*CONTEXT_STEPS?HALF:(i/CONTEXT_STEPS-1.5)*2*HALF)
 const pos=[],indices=[],used=new Map()
 function vertex(i,j){
  const k=j*w+i
  if(!used.has(k)){
   const x=axis[i],z=axis[j]
   used.set(k,pos.length/3)
   pos.push(x,height(x,z),z)
  }
  return used.get(k)
 }
 for(let j=0;j<total;j++)for(let i=0;i<total;i++){
  // No centre triangles, even at oblique camera angles.
  if(i>=CONTEXT_STEPS&&i<2*CONTEXT_STEPS&&j>=CONTEXT_STEPS&&j<2*CONTEXT_STEPS)continue
  if(claimed.some(t=>t.x===Math.floor(i/CONTEXT_STEPS)-1&&t.y===Math.floor(j/CONTEXT_STEPS)-1))continue
  const a=vertex(i,j),b=vertex(i,j+1),c=vertex(i+1,j+1),d=vertex(i+1,j)
  indices.push(a,b,c,a,c,d)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}
export function wireMaterial(paint,shore){
 // Draw over the existing sky as a translucent survey. Writing depth
 // keeps the town compositor's clouds and sky behind the relief.
 return new T.ShaderMaterial({transparent:true,depthWrite:true,uniforms:{shore:{value:shore},wideShore:paint.wideShore,night:paint.night},
 vertexShader:`varying vec3 spot,up;
  void main(){spot=position;up=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 spot,up;
  uniform float night;
  uniform sampler2D shore,wideShore;
  void main(){
   vec2 p=spot.xz;
   float radius=max(abs(p.x),abs(p.y));
   vec3 n=normalize(up);
   // Use the same two coastline surveys as the central terrain. Fade
   // from the exact local shoreline to the lower-resolution atlas.
   float water=smoothstep(.45,.55,mix(texture2D(shore,p/145.+.5).r,texture2D(wideShore,p/870.+.5).r,smoothstep(${HALF.toFixed(2)},${(HALF+18).toFixed(2)},radius)));
   float shade=clamp(.86+.3*dot(n,normalize(vec3(-.5,.8,.4))),.46,1.12);
   // A fine guide on the eight square boundaries, not a build grid.
   vec2 grid=p/${(2*HALF).toFixed(2)}+.5;
   vec2 delta=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(1.e-5));
   float line=1.-smoothstep(.1,1.25,min(delta.x,delta.y));
   vec3 land=mix(vec3(.57,.65,.46),vec3(.43,.62,.69),water)*shade;
   vec3 dark=mix(vec3(.14,.18,.13),vec3(.09,.18,.24),water)*shade;
   vec3 color=mix(land,dark,night);
   color=mix(color,mix(vec3(.39,.44,.35),vec3(.52,.61,.65),night),line*.34);
   float alpha=.52*(1.-smoothstep(${(CONTEXT_HALF-16).toFixed(2)},${CONTEXT_HALF.toFixed(2)},radius));
   if(alpha<.012)discard;
   gl_FragColor=vec4(color,alpha);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})
}
