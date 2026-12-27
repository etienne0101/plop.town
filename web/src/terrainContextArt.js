// Original shaded paper atlas for the visual-only terrain ring.
// Survey samples are 75 m apart; the additional colour raster is created
// once in memory from those same samples, not from another map service.
import * as T from 'three'
import {N,S} from './land.js'
import {treeline} from './biomes.js'

const palette=[0x9bbd79,0x4f8054,0xb29d7d,0xd3b98b,0x83a99c,
 0x9da86a,0xb3ca85,0xc1c997,0xeef1ea,0x8cbbce].map(c=>new T.Color(c))
const alpine=new T.Color(0xc4bfa3), exposed=new T.Color(0xd9cbb3)
const light=new T.Vector3(-.62,.64,-.45).normalize()
const lerp=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep
const shadeColor=new T.Color()

export function contextArtData(field,latitude){
 const data=new Uint8Array(N*N*4),line=treeline(latitude)
 const {h,water}=field
 const height=(x,y)=>h[Math.max(0,Math.min(N-1,y))*N+Math.max(0,Math.min(N-1,x))]
 for(let i=0;i<N*N;i++){
  const x=i%N,y=(i/N)|0
  // North-west light from the DEM itself reveals valleys and ridges that
  // are smaller than a coarse 3D mesh triangle. No extra elevation requests.
  const dx=(height(x+1,y)-height(x-1,y))/(12*S),dz=(height(x,y+1)-height(x,y-1))/(12*S)
  const normalLength=Math.hypot(dx,1,dz)
  const hill=(-dx*light.x+light.y-dz*light.z)/normalLength
  const cover=field.ground?.[i]??[0,1,2,4][field.cover?.[i]??0]??0
  shadeColor.copy(palette[water[i]?9:cover===9?0:cover]??palette[0])
  // Elevation gradually dries/desaturates vegetation; never infer a
  // glacier from altitude. Only the surveyed ice class is permanent white.
  if(!water[i]&&cover!==8){
   shadeColor.lerp(alpine,smooth(h[i],Math.max(500,line-350),Math.max(1600,line+600))*.76)
   shadeColor.lerp(exposed,smooth(Math.hypot(dx,dz),.3,1.25)*smooth(h[i],500,2200)*.55)
  }
  const at=i*4
  data[at]=Math.round(shadeColor.r*255);data[at+1]=Math.round(shadeColor.g*255);data[at+2]=Math.round(shadeColor.b*255)
  data[at+3]=Math.round(255*(water[i]?.64:lerp(.12,1.0,smooth(hill,-.45,.95))))
 }
 return data
}
export function contextArtTexture(field,latitude){
 const texture=new T.DataTexture(contextArtData(field,latitude),N,N,T.RGBAFormat)
 texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true
 return texture
}
export function terrainContextMaterial(paint,shore,half,outer){
 return new T.ShaderMaterial({transparent:true,depthWrite:true,
  uniforms:{shore:{value:shore},wideShore:paint.wideShore,night:paint.night,
   snow:paint.snow??{value:0},frost:paint.frost??{value:0},contextArt:{value:null}},
  vertexShader:`varying vec3 spot,up;
   void main(){spot=position;up=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 spot,up;
   uniform float night,snow,frost;
   uniform sampler2D shore,wideShore,contextArt;
   void main(){
    vec2 p=spot.xz;
    float radius=max(abs(p.x),abs(p.y));
    vec2 uv=p/870.+.5;
    float edge=smoothstep(${half.toFixed(2)},${(half+18).toFixed(2)},radius);
    float water=smoothstep(.45,.55,mix(texture2D(shore,p/145.+.5).r,texture2D(wideShore,uv).r,edge));
    vec4 art=texture2D(contextArt,uv);
    vec3 n=normalize(up);
    float hill=clamp(.60+.56*dot(n,normalize(vec3(-.62,.64,-.45))),.42,1.10);
    float shade=mix(hill,mix(.26,1.40,art.a),edge*.78);
    vec3 paper=vec3(.91,.90,.82);
    vec3 land=art.rgb;
    // Seasonal snow uses the same climate state as the town. Water stays
    // blue regardless of season; rock and treeline alone are not ice.
    float wintry=clamp(snow*.92+frost*.16,0.,1.);
    land=mix(land,vec3(.88,.92,.93),wintry*smoothstep(.15,.83,n.y));
    land=mix(land*shade,paper,.075);
    // Restrained, anti-aliased contour engraving; never draw it on water.
    float elevation=spot.y*.25;
    float bands=abs(fract(elevation+.5)-.5);
    float width=max(fwidth(elevation),.0001);
    float contour=(1.-smoothstep(.25*width,1.1*width,bands))*smoothstep(.004,.055,width)*(1.-smoothstep(.14,.40,width));
    land=mix(land,vec3(.31,.30,.21),contour*.24);
    // Flat water and a delicate engraved shoreline.
    vec3 blue=mix(vec3(.20,.43,.60),vec3(.38,.62,.71),1.-water);
    vec3 ink=mix(land,blue,water);
    float shoreLine=smoothstep(.15,.44,water)*(1.-smoothstep(.55,.87,water));
    ink=mix(ink,vec3(.24,.37,.40),shoreLine*.15);
    // Fine deterministic paper grain, attenuated in distant views.
    vec2 grainCell=floor(p*3.);
    float grain=fract(sin(dot(grainCell,vec2(127.1,311.7)))*43758.5453)-.5;
    ink+=grain*.026*(1.-smoothstep(.35,1.12,max(fwidth(p.x),fwidth(p.y))*3.));
    // A subdued white veil leaves the geography visible but distinguishes
    // every non-playable tile from the town.
    ink=mix(ink,paper,.075);
    vec2 grid=p/${(2*half).toFixed(2)}+.5;
    vec2 delta=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(1.e-5));
    float line=1.-smoothstep(.10,1.05,min(delta.x,delta.y));
    ink=mix(ink,vec3(.66,.68,.58),line*.19);
    ink=mix(ink,ink*vec3(.28,.39,.52)+vec3(.015,.019,.03),night*.85);
    float alpha=.87*(1.-smoothstep(${(outer-17).toFixed(2)},${outer.toFixed(2)},radius));
    if(alpha<.012)discard;
    gl_FragColor=vec4(ink,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
}
