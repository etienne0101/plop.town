import * as T from 'three'

// Rain and snow act on every town material through the same few lines of
// GLSL. `gloss` leaves the scene in the alpha channel of the cached picture,
// where the compositor reads how much each pixel mirrors its surroundings.
export function weatherUniforms(shader,paint){
 for(const key of ['snow','wet','sheen'])shader.uniforms[key]=paint[key]??={value:0}
}
export const weatheredGLSL=`
 uniform float snow,wet,sheen;
 float gloss=0.;
 float fallHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float fallNoise(vec2 p){
  vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
  return mix(mix(fallHash(i),fallHash(i+vec2(1,0)),a.x),mix(fallHash(i+vec2(0,1)),fallHash(i+1.),a.x),a.y);
 }
 // paved: 1 on streets and squares, where water pools and carts pack the snow.
 vec3 weathered(vec3 c,vec3 at,float up,float paved){
  float flatness=smoothstep(.55,.96,up);
  if(wet>0.&&up>-.2){
   float n=.7*fallNoise(at.xz*1.15)+.3*fallNoise(at.xz*3.1);
   float pool=smoothstep(.66-.1*wet,.86-.1*wet,n)*smoothstep(.93,.992,up)*paved;
   float soak=wet*(.4+.6*smoothstep(-.2,.6,up));
   float grey=dot(c,vec3(.3,.55,.15));
   c=mix(c,max(vec3(0.),mix(vec3(grey),c,1.18))*mix(.76,.6,paved),soak);
   c*=1.-.2*pool*wet;
   gloss=wet*flatness*paved*(.2+.42*pool);
  }
  if(snow>0.&&up>.02){
   float n=.6*fallNoise(at.xz*2.1)+.4*fallNoise(at.xz*7.);
   // A dusting starts in hollows. Deep snow closes over everything.
   float cover=smoothstep(.62-1.15*snow,.86-1.02*snow,n)*smoothstep(.03,.3,up);
   float packed=paved*(1.-smoothstep(.55,1.,snow)*.72);
   float tracks=.5+.5*fallNoise(vec2(at.x*1.3+at.z*.4,at.z*1.3-at.x*.4)*3.);
   cover*=1.-packed*(.16+.42*tracks*tracks);
   // The low sun of the game is warm: a bluish base keeps snow white.
   vec3 white=mix(vec3(.86,.95,1.13),vec3(.74,.8,.92),packed*.7);
   white*=.965+.07*fallNoise(at.xz*1.1+3.);
   // Sparse crystals, only where a pixel is smaller than one of them.
   float fine=1.-smoothstep(.003,.012,length(fwidth(at.xz)));
   if(fine>0.)white+=fine*.3*step(.985,fallHash(floor(at.xz*130.)));
   c=mix(c,white,cover*mix(.9,.985,snow));
   gloss*=1.-cover;
  }
  return c;
 }
`
// Water replaces the opaque alpha completely, wet stone only in part.
export const glossOut=`#include <dithering_fragment>
 gl_FragColor.a=mix(gl_FragColor.a,1.-gloss,sheen);`

// Colours used for basins, fountains and tanks. Instances painted with one of
// them carry a flag in their blue channel, so no extra attribute is needed.
export const waters=new Set([0x4aa1a4,0x69b7be,0x53acaf,0x89dcd6,0x5f9fae,0x59acbd,0x81cbd4,0x58adae,0x419594,0x65bfc1,0x68b2bf,0x669f9b])
export const liquidGLSL=`
 float liquid=0.;
 if(diffuseColor.b>4.){diffuseColor.b-=8.;liquid=1.;}
`

// A tile of crossing wavelets, stored as slopes. Its mipmaps flatten the
// water with distance, so far lakes stay calm instead of flickering.
export function waveMap(n=128){
 let seed=771
 const random=()=>(seed=Math.imul(seed,16807)>>>0)/4294967296
 const gx=new Float32Array(n*n),gy=gx.slice()
 for(let k=0;k<34;k++){
  const f=2+Math.floor(k*.5),a=random()*6.2832,u=Math.round(Math.cos(a)*f),v=Math.round(Math.sin(a)*f)
  if(!u&&!v)continue
  const phase=random()*6.2832,amp=1/Math.hypot(u,v)**1.15,w=2*Math.PI/n
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
   const s=Math.cos(w*(u*x+v*y)+phase)*amp
   gx[i]+=u*s;gy[i]+=v*s
  }
 }
 let peak=0
 for(let i=0;i<n*n;i++)peak=Math.max(peak,Math.abs(gx[i]),Math.abs(gy[i]))
 const data=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){
  data[4*i]=127.5+127.5*gx[i]/peak;data[4*i+1]=127.5+127.5*gy[i]/peak
  data[4*i+2]=127;data[4*i+3]=255
 }
 const map=new T.DataTexture(data,n,n,T.RGBAFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 return map
}
