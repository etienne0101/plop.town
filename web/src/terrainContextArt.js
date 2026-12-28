// Original shaded paper atlas for the visual-only terrain ring.
// Survey samples are 75 m apart; the additional colour raster is created
// once in memory from those same samples, not from another map service.
import * as T from 'three'
import {N,S} from './land.js'
import {treeline} from './biomes.js'

const palette=[0xb3c59a,0x72966b,0xc7b59a,0xdcc8a4,0x8baea0,
 0xb8b78a,0xc4cf9f,0xd3d4ad,0xf2f2e9,0x8cbbce].map(c=>new T.Color(c))
const alpine=new T.Color(0xd1c6ad), exposed=new T.Color(0xe8deca)
const light=new T.Vector3(-.62,.64,-.45).normalize()
const lerp=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep
const shadeColor=new T.Color()
const coverAt=(field,i)=>field.ground?.[i]??[0,1,2,4][field.cover?.[i]??0]??0
const landColor=cover=>palette[cover===9?0:cover]??palette[0]
// Elevation spacing in actual metres, independent of the current town datum.
export const CONTOUR_INTERVAL=20,INDEX_INTERVAL=100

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
  // A broader concavity term adds subtle valley occlusion only. The
  // surrounding heights are genuine survey samples, not decorative noise.
  const surrounding=(height(x-2,y)+height(x+2,y)+height(x,y-2)+height(x,y+2))*.25
  const hollow=smooth(surrounding-h[i],0,120)
  const cover=coverAt(field,i)
  shadeColor.copy(water[i]?palette[9]:landColor(cover))
  // Soften coarse atlas cover transitions just once, at the survey scale.
  // Protect ice, coastlines and water so their actual boundaries survive.
  if(!water[i]&&cover!==8){
   let weight=1
   for(let direction=0;direction<4;direction++){
    const j=direction===0?(x>0?i-1:-1):direction===1?(x<N-1?i+1:-1):direction===2?(y>0?i-N:-1):(y<N-1?i+N:-1)
    if(j<0||water[j])continue
    const near=coverAt(field,j)
    if(near===8||near===9)continue
    const c=landColor(near),w=.10
    shadeColor.r+=c.r*w;shadeColor.g+=c.g*w;shadeColor.b+=c.b*w;weight+=w
   }
   shadeColor.multiplyScalar(1/weight)
  }
  // Elevation gradually dries/desaturates vegetation; never infer a
  // glacier from altitude. Only the surveyed ice class is permanent white.
  if(!water[i]&&cover!==8){
   shadeColor.lerp(alpine,smooth(h[i],Math.max(500,line-350),Math.max(1600,line+600))*.76)
   shadeColor.lerp(exposed,smooth(Math.hypot(dx,dz),.3,1.25)*smooth(h[i],500,2200)*.55)
  }
  const at=i*4
  data[at]=Math.round(shadeColor.r*255);data[at+1]=Math.round(shadeColor.g*255);data[at+2]=Math.round(shadeColor.b*255)
  data[at+3]=Math.round(255*(water[i]?.64:lerp(.12,1.0,smooth(hill,-.40,.95))*(1-.22*hollow)))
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
   snow:paint.snow??{value:0},frost:paint.frost??{value:0},contextArt:{value:null},datum:{value:0}},
  vertexShader:`varying vec3 spot,up;
   void main(){spot=position;up=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 spot,up;
   uniform float night,snow,frost,datum;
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
    // Stronger directional embossing, preserved in an oblique view.
    float shade=mix(hill,mix(.12,1.50,art.a),edge*.88);
    vec3 paper=vec3(.94,.92,.83);
    vec3 land=art.rgb;
    // Seasonal snow uses the same climate state as the town. Water stays
    // blue regardless of season; rock and treeline alone are not ice.
    float wintry=clamp(snow*.92+frost*.16,0.,1.);
    land=mix(land,vec3(.88,.92,.93),wintry*smoothstep(.15,.83,n.y));
    land=mix(land*shade,paper,.025);
    // Real metric elevation contours with pronounced 100 m index lines.
    // Suppress marks on flat plateaus and blend out subpixel spacing.
    float elevation=spot.y*${S.toFixed(1)}+datum;
    float minor=elevation/${CONTOUR_INTERVAL.toFixed(1)},major=elevation/${INDEX_INTERVAL.toFixed(1)};
    float mw=max(fwidth(minor),.0001),iw=max(fwidth(major),.0001);
    float slope=1.-n.y;
    float slopeMask=smoothstep(.0004,.009,slope);
    float fine=(1.-smoothstep(.08*mw,.64*mw,abs(fract(minor+.5)-.5)))*(1.-smoothstep(.23,.58,mw));
    float index=(1.-smoothstep(.18*iw,.88*iw,abs(fract(major+.5)-.5)))*(1.-smoothstep(.28,.62,iw));
    land=mix(land,land*vec3(.64,.50,.34),fine*.42*slopeMask);
    land=mix(land,land*vec3(.52,.40,.28),index*.66*slopeMask);
    // Flat water and a delicate engraved shoreline.
    vec3 blue=mix(vec3(.19,.43,.59),vec3(.39,.65,.75),1.-water);
    vec3 ink=mix(land,blue,water);
    float shoreLine=smoothstep(.15,.44,water)*(1.-smoothstep(.55,.87,water));
    ink=mix(ink,vec3(.24,.37,.40),shoreLine*.15);
    // Fine deterministic paper grain, attenuated in distant views.
    vec2 grainCell=floor(p*3.);
    float grain=fract(sin(dot(grainCell,vec2(127.1,311.7)))*43758.5453)-.5;
    ink+=grain*.040*(1.-smoothstep(.35,1.12,max(fwidth(p.x),fwidth(p.y))*3.));
    // A subdued white veil leaves the geography visible but distinguishes
    // every non-playable tile from the town.
    ink=mix(ink,paper,.025);
    vec2 grid=p/${(2*half).toFixed(2)}+.5;
    vec2 delta=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(1.e-5));
    float line=1.-smoothstep(.10,1.05,min(delta.x,delta.y));
    ink=mix(ink,vec3(.66,.68,.58),line*.12);
    ink=mix(ink,ink*vec3(.28,.39,.52)+vec3(.015,.019,.03),night*.85);
    float alpha=.93*(1.-smoothstep(${(outer-17).toFixed(2)},${outer.toFixed(2)},radius));
    if(alpha<.012)discard;
    gl_FragColor=vec4(ink,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
}
