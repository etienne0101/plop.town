import * as T from 'three'
import {skyGLSL} from './sky.js'
import {cumulusGLSL} from './cumulus.js'
import {waveMap} from './weathered.js'

// Reuse both colour and depth of the town while only its people move. The
// depth copy keeps walkers hidden behind walls and under tree canopies. The
// same two textures also feed everything that needs the finished picture:
// contact shadows, reflections in water and puddles, clouds and rainbow.
const full=`varying vec2 coords;void main(){coords=uv;gl_Position=vec4(position.xy,0.,1.);}`
const placeGLSL=`
 uniform mat4 clipToTown;
 vec3 place(vec2 uv,float d){vec4 p=clipToTown*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
`
export function compositor(renderer,overlay,sky,sheen,breeze){
 const clipToTown=new T.Matrix4(),townToClip=new T.Matrix4()
 const depth=new T.DepthTexture(1,1)
 const cache=new T.WebGLRenderTarget(1,1,{depthTexture:depth,samples:2})
 // Match the display encoding so deep greens survive the cached pass.
 cache.texture.colorSpace=T.SRGBColorSpace
 const small={depthBuffer:false,generateMipmaps:false}
 const contact=new T.WebGLRenderTarget(1,1,{...small,format:T.RGBAFormat}),soft=contact.clone()
 const vault=new T.WebGLRenderTarget(1,1,{...small,type:T.HalfFloatType})
 const lens={value:new T.Vector4(.1,440,0,1)},haze={value:new T.Vector3(1e6,2e6,0)}
 const waves={value:null},still={value:matchMedia('(prefers-reduced-motion: reduce)').matches?0:1}
 const shared={...sky,clipToTown:{value:clipToTown},townToClip:{value:townToClip},town:{value:cache.texture},terrainDepth:{value:depth},
  contact:{value:soft.texture},vault:{value:vault.texture},waves,lens,haze,still}
 // A software renderer keeps the plain picture. Every effect below is
 // decoration and must never cost a playable frame rate.
 const info=renderer.extensions.get('WEBGL_debug_renderer_info')
 const gpu=info?String(renderer.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)):''
 let rich=!/swiftshader|llvmpipe|software|basic render/i.test(gpu)||/[?&]rich\b/.test(location.search)
 const programs=new Map()
 function program(mode,fog,mirror){
  const key=mode+'/'+Number(fog)+mirror+Number(rich)
  if(programs.has(key))return programs.get(key)
  // Compile out unused weather. Clear weather should not evaluate a
  // storm shader on every pixel, especially on a software renderer.
  const material=new T.ShaderMaterial({
   defines:{SKY:mode,GROUND_MIST:Number(fog),MIRROR:mirror,CONTACT:Number(rich),CLOUD_STEPS:1},
   uniforms:shared,
   vertexShader:`varying vec2 coords,cloudUV;
    varying vec4 flash;
    uniform mat4 clipToTown;
    uniform vec3 eye;
    uniform float skyTime;
    void main(){
     coords=uv;
     gl_Position=vec4(position.xy,0.,1.);
     vec3 ray=(clipToTown*gl_Position).xyz;
     cloudUV=(ray.xz+eye.xz*((6.-ray.y)/max(.095,eye.y)))*.012+vec2(-.0024,.0011)*skyTime;
     #if SKY == 2
      // One pulse and direction for the entire bolt, calculated only
      // at the four corners of the background.
      float age=mod(skyTime+8.,9.)-8.85;
      float seed=floor((skyTime+8.)/9.)+.47;
      float angle=(.14+.81*pow(max(0.,eye.y),4.))*sin(seed*43.+1.1);
      flash=vec4(smoothstep(-.09,0.,age)*(1.-smoothstep(0.,.14,age)),seed,cos(angle),sin(angle));
     #endif
    }`,
   fragmentShader:`varying vec2 coords;
    uniform sampler2D town;
    uniform sampler2D terrainDepth;
    uniform sampler2D contact,vault;
    uniform mat4 townToClip;
    uniform vec4 lens;
    uniform vec3 haze,air;
    uniform float still;
    float viewDepth(float d){return lens.z>.5?lens.x*lens.y/(lens.y-(lens.y-lens.x)*d):mix(lens.x,lens.y,d);}
    ${cumulusGLSL}
    ${placeGLSL}
    ${skyGLSL}
    ${mirrorGLSL}
    void main(){
     ivec2 texel=ivec2(gl_FragCoord.xy);
     float depthValue=texelFetch(terrainDepth,texel,0).r;
     gl_FragDepth=depthValue;
     vec4 picture=texelFetch(town,texel,0);
     #if CONTACT == 1
      // Wind only plays with light on standing crops and tall grass. The
      // picture itself never moves, so nothing the player built can bend.
      if(still>0.&&abs(picture.a-.9765)<.004&&depthValue<1.){
       vec3 from=place(coords,depthValue);
       float band=sin(skyTime*.8-from.x*.5-from.z*.36+1.6*sin(from.x*.16-from.z*.24));
       picture.rgb*=1.+(.03+.1*gust)*band*abs(band);
      }
     #endif
     gl_FragColor=vec4(picture.rgb,1.);
     #if CONTACT == 1
      if(depthValue<1.)gl_FragColor.rgb*=mix(vec3(.3,.29,.36),vec3(1.),texture2D(contact,coords).r);
     #endif
     #if MIRROR > 0
      if(depthValue<1.)gl_FragColor.rgb=mirrored(gl_FragColor.rgb,1.-picture.a,coords,depthValue);
     #endif
     bool window=lens.z>.5;
     vec3 ray=window?normalize(place(coords,1.)-place(coords,0.)):-eye;
     if(depthValue>=1.&&window){
      gl_FragColor.rgb=skyMode==3?northernSky(vec2(coords.x,horizon+ray.y*.55)):openSky(ray,air);
     }else if(depthValue>=1.&&horizon<1.){
      if(disc.z>0.)gl_FragColor.rgb=sunlight(gl_FragColor.rgb,coords);
      if(nightFall>.4&&skyMode==0)gl_FragColor.rgb+=starlight(coords.x*pixel.y/pixel.x+heading,coords.y-horizon)*smoothstep(.4,1.,nightFall);
     }
     #if SKY > 0 || GROUND_MIST == 1
      if(!window||depthValue<1.)gl_FragColor.rgb=skyLight(gl_FragColor.rgb,coords,depthValue,depthValue<1.?smoothstep(haze.x,haze.y,viewDepth(depthValue)):1.);
     #endif
     #if SKY == 1 || SKY == 2
      vec4 cloud=texture2D(vault,coords);
      // Banks in the sky stay behind roofs. Those seen from above do not.
      if(depthValue<1.)cloud=vec4(0.);
      gl_FragColor.rgb=gl_FragColor.rgb*(1.-cloud.a)+cloud.rgb;
     #endif
     if(bow>.003)gl_FragColor.rgb=rainbow(gl_FragColor.rgb,coords,depthValue,ray,window);
     #include <colorspace_fragment>
    }`
  })
  programs.set(key,material)
  return material
 }
 const quad=new T.PlaneGeometry(2,2)
 const layer=new T.Mesh(quad,program(0,false,0))
 layer.frustumCulled=false;layer.renderOrder=-100;overlay.add(layer)
 const stage=new T.Scene(),screen=new T.Mesh(quad),flat=new T.Camera()
 screen.frustumCulled=false;stage.add(screen)
 function pass(material,target){
  screen.material=material
  renderer.setRenderTarget(target);renderer.render(stage,flat);renderer.setRenderTarget(null)
 }
 const plain={vertexShader:full,depthTest:false,depthWrite:false}
 // Contact shadows from depth alone: twelve points on a spiral around the
 // surface, in town units, then one depth-aware blur. Both run when the town
 // is redrawn, not on every frame.
 const occlude=new T.ShaderMaterial({...plain,uniforms:{...shared},vertexShader:full.replaceAll('coords','corner'),fragmentShader:`varying vec2 corner;
  uniform sampler2D terrainDepth;
  uniform mat4 townToClip;
  ${placeGLSL}
  void main(){
   // Half a resolution puts every sample on a corner between four texels.
   // Snap to one of them, or its depth belongs to a neighbour.
   vec2 px=1./vec2(textureSize(terrainDepth,0));
   vec2 coords=(floor(corner/px)+.5)*px;
   float d=texture2D(terrainDepth,coords).r;
   gl_FragColor=vec4(1.,d,0.,1.);
   if(d>=1.)return;
   vec3 p=place(coords,d);
   // The nearer of two neighbours on each axis avoids normals that bridge
   // the edge of a roof.
   vec3 r=place(coords+vec2(px.x,0.),texture2D(terrainDepth,coords+vec2(px.x,0.)).r)-p;
   vec3 l=p-place(coords-vec2(px.x,0.),texture2D(terrainDepth,coords-vec2(px.x,0.)).r);
   vec3 u=place(coords+vec2(0.,px.y),texture2D(terrainDepth,coords+vec2(0.,px.y)).r)-p;
   vec3 b=p-place(coords-vec2(0.,px.y),texture2D(terrainDepth,coords-vec2(0.,px.y)).r);
   vec3 n=normalize(cross(dot(r,r)<dot(l,l)?r:l,dot(u,u)<dot(b,b)?u:b));
   vec4 c=townToClip*vec4(p,1.);
   vec4 side=townToClip*vec4(p+vec3(0.,1.,0.),1.);
   float reach=length((side.xy/side.w-c.xy/c.w)*.5/px)*.5;
   vec4 east=townToClip*vec4(p+vec3(.7,0.,.7),1.),west=townToClip*vec4(p+vec3(.7,0.,-.7),1.);
   reach=max(reach,max(length((east.xy/east.w-c.xy/c.w)*.5/px),length((west.xy/west.w-c.xy/c.w)*.5/px))*.55);
   float turn=6.2832*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
   float dark=0.;
   for(int i=0;i<12;i++){
    float f=(float(i)+.5)/12.;
    float a=turn+float(i)*2.39996;
    vec2 q=coords+vec2(cos(a),sin(a))*f*f*min(reach*1.15,130.)*px+vec2(cos(a),sin(a))*px*1.3;
    q=(floor(q/px)+.5)*px;
    vec3 v=place(q,texture2D(terrainDepth,q).r)-p;
    float len=dot(v,v);
    dark+=max(0.,dot(v,n)-.006-.02*f)/(len+.0035)*sqrt(len)*(1.-smoothstep(.35,1.5,len));
   }
   gl_FragColor.r=clamp(1.-dark*.155,0.,1.);
  }`})
 const blur=new T.ShaderMaterial({...plain,uniforms:{raw:{value:contact.texture},lens},fragmentShader:`varying vec2 coords;
  uniform sampler2D raw;
  void main(){
   vec2 px=1./vec2(textureSize(raw,0));
   vec2 mid=texture2D(raw,coords).rg;
   float sum=0.,n=0.;
   for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){
    vec2 s=texture2D(raw,coords+(vec2(i,j)-.5)*px).rg;
    float w=1./(1.+abs(s.g-mid.g)*6000.);
    sum+=s.r*w;n+=w;
   }
   gl_FragColor=vec4(sum/n,0.,0.,1.);
  }`})
 // Clouds are soft: march them at a fraction of the resolution, ten times a
 // second, and stretch the result over the finished picture.
 let clouds,cloudTime=-9
 const cloudy=()=>clouds??=new T.ShaderMaterial({...plain,defines:{CLOUD_STEPS:rich?44:14},uniforms:shared,fragmentShader:`varying vec2 coords;
  uniform vec4 lens;
  uniform vec2 pixel;
  uniform vec3 eye,air;
  uniform float horizon,cloudCover,high,low;
  uniform sampler2D vapour;
  ${cumulusGLSL}
  ${placeGLSL}
  void main(){
   float shift=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
   gl_FragColor=vec4(0.);
   vec3 near=place(coords,0.),far=place(coords,1.);
   vec3 ray=normalize(far-near);
   bool window=lens.z>.5;
   if(window||coords.y>horizon-.02){
    // An orthographic view has no vanishing point. Give its band of sky the
    // same panorama as the sun disc, seen from the middle of the town.
    if(!window){
     float a=(coords.x-.5)*1.9,e=max(.012,(coords.y-horizon)*1.9*pixel.x/pixel.y);
     vec2 f=-normalize(eye.xz);
     ray=normalize(vec3(f.x*cos(a)-f.y*sin(a),e*1.25+.012,f.y*cos(a)+f.x*sin(a)));
     near=vec3(0.,7.4,0.);
    }else near.y+=3.5;
    if(ray.y<.006)return;
    vec4 c=cloudMarch(near,ray,shift,1.,air);
    // Thin ice cloud far above, combed by the wind.
    vec2 q=(near.xz+ray.xz/ray.y*64.)*.0016+vec2(.0009,-.0004)*skyTime;
    float strand=texture2D(vapour,vec2(q.x*.9+q.y*.55,q.y*3.4-q.x*1.2)).r;
    float bank=texture2D(vapour,q*.55+.2*strand).g,puff=texture2D(vapour,q*4.7+.3*strand).b;
    float ice=high*smoothstep(.34,.86,.5*strand+.38*bank+.24*puff)*smoothstep(.02,.15,ray.y);
    vec3 tint=mix(mix(vec3(.98,.99,1.),vec3(1.1,.62,.5),sunset),vec3(.12,.15,.24),nightFall);
    c+=(1.-c.a)*vec4(tint,1.)*ice*.72;
    // A low grey deck closes the sky from the horizon upwards.
    float deck=low*smoothstep(.2-.35*low,.75-.3*low,texture2D(vapour,q*2.6+.12*bank).b+.32*(1.-smoothstep(.0,.5,ray.y)));
    vec3 slate=mix(mix(vec3(.7,.75,.81),vec3(.3,.34,.41),gloom),vec3(.05,.065,.1),nightFall)*(.86+.26*puff);
    slate=mix(air,slate,smoothstep(.0,.3,ray.y));
    c+=(1.-c.a)*vec4(slate,1.)*deck*.94;
    gl_FragColor=c*smoothstep(-.002,.05,ray.y);
    return;
   }
  }`})
 function vaulted(force){
  const mode=sky.skyMode.value
  if(mode!==1&&mode!==2)return
  // Seen from above there is no sky, and no cloud to draw.
  if(!lens.value.z&&sky.horizon.value>=1){if(cloudTime!==-9||force)clearVault();return}
  if(!force&&Math.abs(sky.skyTime.value-cloudTime)<.095)return
  cloudTime=sky.skyTime.value
  pass(cloudy(),vault)
 }
 function clearVault(){
  cloudTime=-9;renderer.getClearColor(kept);const alpha=renderer.getClearAlpha()
  renderer.setRenderTarget(vault);renderer.setClearColor(0,0);renderer.clear(true,false,false)
  renderer.setRenderTarget(null);renderer.setClearColor(kept,alpha)
 }
 const kept=new T.Color()
 let ready=false,gone=false
 return {
  layer,
  get rich(){return rich},
  // Called after a sustained drop in frame rate. The plain look stays for
  // the rest of the visit, so the picture never flips back and forth.
  simplify(){
   if(!rich)return
   rich=false;clouds?.dispose();clouds=undefined;ready=false
  },
  // Compile the looks that rain, clouds or water may bring while nothing
  // else happens. The first shower then starts without a stall.
  async warm(){
   const rest=()=>new Promise(r=>(globalThis.requestIdleCallback??setTimeout)(r,{timeout:900}))
   for(const [mode,mirror] of [[1,2],[0,2],[1,0]]){
    await rest()
    if(gone||!rich)return
    const scene=new T.Scene()
    scene.add(new T.Mesh(quad,program(mode,false,mirror)))
    await renderer.compileAsync(scene,flat)
   }
   await rest()
   if(gone||!rich)return
   const scene=new T.Scene()
   scene.add(new T.Mesh(quad,cloudy()))
   renderer.setRenderTarget(vault)
   const compiled=renderer.compileAsync(scene,flat)
   renderer.setRenderTarget(null)
   await compiled
  },
  capture(scene,camera){
   const {width,height}=renderer.domElement
   const mirror=sky.liquid.value?rich?2:1:0
   if(mirror)waves.value??=waveMap()
   layer.material=program(sky.skyMode.value,sky.bankHeight.value>0,mirror)
   sky.pixel.value.set(1/width,1/height)
   cache.setSize(width,height)
   sheen.value=1
   breeze.value.set(camera.isPerspectiveCamera&&still.value?.25+sky.gust.value:0,sky.skyTime.value)
   renderer.setRenderTarget(cache);renderer.render(scene,camera);renderer.setRenderTarget(null)
   sheen.value=0
   clipToTown.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
   townToClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   lens.value.set(camera.near,camera.far,camera.isPerspectiveCamera?1:0,1)
   const fog=scene.fog
   haze.value.set(fog?.near??1e6,fog?.far??2e6,camera.isOrthographicCamera?camera.zoom*height/(camera.top-camera.bottom):0)
   if(rich){
    contact.setSize(width>>1,height>>1);soft.setSize(width>>1,height>>1)
    pass(occlude,contact);pass(blur,soft)
   }
   const cut=rich?2.4:4
   vault.setSize(Math.ceil(width/cut),Math.ceil(height/cut))
   vaulted(true);ready=true
  },
  // Clouds drift between two redraws of the town.
  drift(){if(ready)vaulted(false)},
  // While the camera moves the cache would be rebuilt every frame. Draw
  // the town, then the figures over its depth buffer, in a single pass.
  direct(scene,overlay,camera){
   renderer.render(scene,camera)
   const clear=renderer.autoClear
   renderer.autoClear=false;layer.visible=false
   renderer.render(overlay,camera)
   renderer.autoClear=clear;layer.visible=true
  },
  dispose(){
   gone=true
   for(const t of [cache,contact,soft,vault])t.dispose()
   for(const m of [...programs.values(),occlude,blur])m.dispose()
   clouds?.dispose();waves.value?.dispose();sky.billows.value?.dispose();quad.dispose()
  }
 }
}

// Water, puddles and wet stone. The reflected ray first looks for the town in
// the cached picture, then falls back to the sky and its clouds.
const mirrorGLSL=`
 uniform sampler2D waves;
 uniform float falling;
 vec2 slope(vec2 p,float t){
  vec2 a=texture2D(waves,p*.117+vec2(.013,.006)*t).rg+texture2D(waves,mat2(.8,.6,-.6,.8)*p*.271+vec2(-.017,.021)*t).rg;
  vec2 b=texture2D(waves,mat2(.42,-.91,.91,.42)*p*.83+vec2(.05,-.034)*t).rg;
  return (a-1.)*.62+(b-.5)*.75;
 }
 // Expanding rings where drops land.
 vec3 drops(vec2 p,float t,float px){
  vec3 sum=vec3(0.);
  float shown=falling*(1.-smoothstep(.006,.03,px));
  if(shown<=0.)return sum;
  for(int k=0;k<3;k++){
   vec2 q=p*(5.2+2.3*float(k))+float(k)*17.3;
   vec2 cell=floor(q);
   float h=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
   float clock=t*(1.25+.35*h)+h*7.;
   float turn=floor(clock),age=fract(clock);
   vec2 at=vec2(fract(h*91.7+turn*.618),fract(h*57.3+turn*.381))*.5+.25;
   if(fract(h*13.1+turn*.27)>.35+.65*falling)continue;
   vec2 v=fract(q)-at;
   float r=length(v),ring=age*.27;
   float wave=sin((r-ring)*52.)*exp(-abs(r-ring)*24.)*(1.-age);
   sum.xy+=v/max(r,.001)*wave;
   sum.z+=(1.-smoothstep(.0,.045,r))*(1.-smoothstep(.0,.16,age));
  }
  return sum*shown;
 }
 vec3 skyBeyond(vec3 r,vec3 from){
  float up=clamp(r.y,0.,1.);
  vec3 zenith=mix(mix(vec3(.2,.46,.76),vec3(.24,.2,.36),sunset),vec3(.012,.022,.052),nightFall);
  zenith=mix(zenith,vec3(.42,.48,.56),max(low*.8,gloom));
  vec3 c=mix(air*vec3(.86,.95,1.04),zenith,smoothstep(.0,.55,up));
  #if SKY == 1 || SKY == 2
   if(r.y>.05){
    float t=(12.5-from.y)/r.y;
    float h=smoothstep(-.02,.5,cloudTop(from.xz+r.xz*t,3.))*smoothstep(.05,.3,r.y);
    c=mix(c,mix(mix(vec3(1.05),vec3(.4,.43,.49),gloom),vec3(.09,.12,.19),nightFall),h*.85);
   }
  #endif
  return c;
 }
 vec4 townBeyond(vec3 p,vec3 r){
  float t=lens.z>.5?.02:.05,s=lens.z>.5?.02:.045,grow=lens.z>.5?1.2:1.14;
  for(int i=0;i<26;i++){
   vec3 q=p+r*t;
   vec4 c=townToClip*vec4(q,1.);
   vec3 v=c.xyz/c.w*.5+.5;
   if(v.x<0.||v.y<0.||v.x>1.||v.y>1.||v.z>=1.)break;
   float d=texture2D(terrainDepth,v.xy).r;
   if(d<v.z){
    float gap=distance(place(v.xy,d),q);
    if(gap<.16+s*2.4){
     float a=t-s,b=t;
     for(int k=0;k<4;k++){
      float m=.5*(a+b);
      c=townToClip*vec4(p+r*m,1.);v=c.xyz/c.w*.5+.5;
      if(texture2D(terrainDepth,v.xy).r<v.z)b=m;else a=m;
     }
     vec4 seen=texture2D(town,v.xy);
     vec2 rim=smoothstep(vec2(0.),vec2(.05),v.xy)*smoothstep(vec2(0.),vec2(.05),1.-v.xy);
     // Another stretch of water would only repeat its own colour.
     return vec4(seen.rgb,rim.x*rim.y*(1.-smoothstep(5.,9.,t))*smoothstep(.25,.5,seen.a));
    }
   }
   t+=s;s*=grow;
  }
  return vec4(0.);
 }
 vec3 mirrored(vec3 rgb,float amount,vec2 uv,float d){
  if(amount<.02&&falling<=0.)return rgb;
  vec3 p=place(uv,d);
  float px=length(vec2(dFdx(p.x),dFdy(p.z)))+length(vec2(dFdx(p.z),dFdy(p.x)));
  float t=skyTime*still;
  vec3 rain=falling>0.?drops(p.xz,t,px):vec3(0.);
  // On dry-looking surfaces a drop only leaves a brief bright speck.
  rgb+=rain.z*.2*(1.-.6*nightFall);
  if(amount<.02)return rgb;
  float liquid=smoothstep(.7,.96,amount);
  vec3 ray=lens.z>.5?normalize(p-place(uv,0.)):-eye;
  float wind=.075+.1*gust;
  vec2 g=slope(p.xz,t)*wind*liquid*(1.-smoothstep(.015,.16,px))+rain.xy*mix(.05,.5,liquid);
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  float facing=clamp(dot(-ray,n),0.,1.);
  float fresnel=pow(1.-facing,3.2);
  float strength=mix(amount*(.13+.75*fresnel),.2+.8*fresnel,liquid);
  vec3 r=reflect(ray,n);r.y=max(r.y,.03);r=normalize(r);
  // The sky is read through a calmer surface than the sparks, or clouds
  // would break into noise on distant water.
  vec3 calm3=normalize(vec3(-g.x*.3,1.,-g.y*.3)),up3=reflect(ray,calm3);
  up3.y=max(up3.y,.03);
  vec3 seen=skyBeyond(normalize(up3),p);
  // Wet stone keeps its own colour: it only brightens a little under the
  // sky, and shows the lamps, walls and trees that stand over it.
  seen=mix(rgb*(1.04+.5*dot(seen,vec3(.3,.55,.15))),seen,liquid);
  float veil=smoothstep(haze.x,haze.y,viewDepth(d));
  #if MIRROR == 2
   vec4 other=veil<.9?townBeyond(p+vec3(0.,.012,0.),r):vec4(0.);
   seen=mix(seen,other.rgb,other.a);
   // A clear reflection also darkens the water it covers.
   strength=mix(strength,min(1.,strength*1.35+.12*liquid),other.a);
  #endif
  // The sun breaks into sparks on small waves.
  float sun=max(0.,dot(r,normalize(vec3(sunward.x,max(.05,sunward.y),sunward.z))));
  float spark=pow(sun,mix(60.,190.,liquid))*(1.-gloom)*(1.-low*.85)*smoothstep(-.02,.06,sunward.y);
  vec3 out3=mix(rgb,seen,strength*(1.-veil));
  // Light scattered through the thin crest of each wave.
  out3+=liquid*(1.-nightFall)*.05*clamp(g.x*sunward.x+g.y*sunward.z,-.5,1.)*vec3(.5,1.,.92)*(1.-veil);
  return out3+spark*mix(vec3(1.,.95,.8),vec3(1.,.62,.3),sunset)*mix(.35,1.15,liquid)*(1.-veil);
 }
`
