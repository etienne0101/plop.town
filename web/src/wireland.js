import * as T from 'three'
import {HALF} from './diorama.js'

// Outside the square model only the frame of the terrain carries on: a grid
// over the surveyed heights, flattened so that it never hides the town. It
// is black on white by day, white on black at night, softer with distance.
export const wirelandGLSL=`
 uniform bool framed;
 bool beyond(vec2 p){return max(abs(p.x),abs(p.y))>${HALF.toFixed(2)};}
`
// Heights come in town units. The ground is level beside the plinth.
export function wireGeometry(height,floor){
 const axis=[0]
 for(let r=8;r<=560;r+=r<64?8:r<160?2:r<260?4:10)axis.push(r)
 axis.unshift(...axis.slice(1).reverse().map(x=>-x))
 const w=axis.length,pos=new Float32Array(w*w*3),index=[]
 let low=Infinity
 for(const z of axis)for(const x of axis)if(Math.max(Math.abs(x),Math.abs(z))<430)low=Math.min(low,height(x,z))
 for(let j=0,k=0;j<w;j++)for(let i=0;i<w;i++,k++){
  const x=axis[i],z=axis[j],r=Math.max(Math.abs(x),Math.abs(z))
  const rise=T.MathUtils.smoothstep(r,HALF+6,HALF+95)
  pos[3*k]=x;pos[3*k+1]=floor+(r<HALF?-.6:0)+rise*.34*(height(x,z)-low);pos[3*k+2]=z
  if(i&&j&&r>=64&&Math.max(Math.abs(axis[i-1]),Math.abs(axis[j-1]),r)>HALF)index.push(k-w-1,k-1,k,k-w-1,k,k-w)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(index);geo.computeVertexNormals()
 return geo
}
export function wireMaterial(paint,shore){
 return new T.ShaderMaterial({uniforms:{shore:{value:shore},wideShore:paint.wideShore,night:paint.night,thrown:paint.cast},
 vertexShader:`varying vec3 spot,up;
  void main(){spot=position;up=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 spot,up;
  uniform float night;
  uniform vec3 thrown;
  uniform sampler2D shore,wideShore;
  float box(vec2 p,float r){vec2 q=abs(p)-r;return length(max(q,0.))+min(max(q.x,q.y),0.);}
  float inkLine(vec2 q,float w,float soft){
   vec2 u=max(fwidth(q),1.e-5),g=abs(fract(q-.5)-.5)/u;
   float s=.5+2.4*soft;
   return (1.-.42*soft)*(1.-smoothstep(max(0.,w-s),w+s,min(g.x,g.y)))*(1.-smoothstep(.22,.55,max(u.x,u.y)));
  }
  void main(){
   vec2 p=spot.xz;
   float d=box(p,${(HALF+1.1).toFixed(2)});
   vec3 n=normalize(up);
   float radius=max(abs(p.x),abs(p.y));
   float water=smoothstep(.45,.55,mix(texture2D(shore,p/145.+.5).r,texture2D(wideShore,p/870.+.5).r,smoothstep(72.,98.,radius)));
   // Crisp beside the model, a little out of focus towards the far ends.
   float soft=smoothstep(16.,95.,d);
   float ink=max(.3*inkLine(p,.55,soft),max(.55*inkLine(p/5.,.7,soft),.8*inkLine(p/25.,.95,soft)));
   float shade=clamp(.95-.7*(1.-n.y)+.5*dot(n.xz,vec2(-.62,.5)),.34,1.);
   float w=max(fwidth(p.y*2.5),1.e-5);
   float wave=(1.-smoothstep(.0,1.,abs(fract(p.y*2.5)-.5)/w))*(1.-smoothstep(.22,.55,w));
   ink=mix(ink,.34*wave,water*smoothstep(4.,18.,d));shade=mix(shade,.86,water);
   // The plinth rests on the sheet, and the whole model throws a shadow.
   shade*=1.-.5*exp(-max(0.,d)/1.6)-.16*exp(-max(0.,d)/9.);
   float dark=1.-smoothstep(-6.,9.,box(p-thrown.xy*.5,${HALF.toFixed(1)}));
   shade*=1.-.3*thrown.z*dark;
   ink*=1.-smoothstep(260.,520.,d);
   shade=mix(shade,.86,smoothstep(260.,520.,d));
   gl_FragColor=vec4(mix(mix(vec3(shade),vec3(.045),ink),mix(vec3(.012,.013,.017)+.03*shade,vec3(.6),ink),night),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})
}
