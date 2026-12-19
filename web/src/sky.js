import * as T from 'three'
import {fogGLSL} from './groundFog.js'

export const skyModes={clouds:1,storm:2,aurora:3,rain:1,snow:1}

// Keep one real summit per small neighbourhood. Collect once on entering
// a storm or editing the town, never by reading back the GPU depth buffer.
export function summits(objects,grid,ground,water){
 const peaks=new Map()
 function keep(x,y,z){
  const key=Math.floor(x/2)+512*Math.floor(z/2)
  if((peaks.get(key)?.y??-Infinity)<y)peaks.set(key,new T.Vector3(x,y,z))
 }
 for(const lot of grid.lots)if(!water[lot.r])keep(lot.x,ground[lot.i],lot.z)
 objects.traverse(m=>{
  if(!m.isMesh||m.userData.detail) return
  const {position,lotIndex}=m.geometry.attributes
  if(!m.isInstancedMesh){
   for(let j=0;j<position.count;j++)keep(position.getX(j),position.getY(j),position.getZ(j))
   return
  }
  const a=m.instanceMatrix.array
  for(let j=0;j<m.count;j++){
   const k=16*j,i=lotIndex.getX(j)
   if(i< -1||a[k+5]<.13)continue
   const [x,z]=i===-1?[a[k+12],a[k+14]]:grid.at(i,a[k+12],a[k+14])
   keep(x,a[k+13]+.5*a[k+5],z)
  }
 })
 return [...peaks.values()].sort((a,b)=>b.y-a.y)
}

export function strikeTarget(peaks,camera,turn){
 const q=new T.Vector3()
 let pick=null,n=0
 for(const p of peaks){
  q.copy(p).project(camera)
  if(Math.abs(q.x)>.88||q.y<-.78||q.y>.65||Math.abs(q.z)>=1)continue
  if(!pick)pick=p
  if(p.y<pick.y-.42)break
  if(n++===turn%3)return p
 }
 return pick
}

// The sky is only visible through the cleared depth buffer. Orthographic
// depth is linear, so cloud banks and bolts can stay anchored in town space.
export const skyGLSL=`
 const int skyMode=SKY;
 uniform float skyTime,nightFall,cloudCover,horizon,heading,sunset;
 uniform mat4 clipToTown;
 uniform vec3 eye,impact,disc;
 uniform vec2 pixel;
 uniform sampler2D vapour;
 varying vec2 cloudUV;
 varying vec4 flash;
 ${fogGLSL}
 float mistNoise(vec2 p){return texture2D(vapour,p).r;}
 vec3 starlight(float x,float h){
  vec2 star=vec2(x,h)*235.;
  float light=fract(sin(dot(floor(star),vec2(31.7,87.1)))*7133.1);
  return vec3(.48,.64,.86)*smoothstep(.978,1.,light)*(1.-smoothstep(.02,.26,length(fract(star)-.5)))*smoothstep(.02,.2,h);
 }
 vec3 northernSky(vec2 uv){
  float h=uv.y-horizon;
  float x=uv.x*pixel.y/pixel.x+heading;
  float t=.087*skyTime;
  vec3 sky=mix(vec3(.027,.079,.114),vec3(.003,.008,.032),smoothstep(-.02,.29,h));
  sky+=starlight(x,h);
  float drift=x+.052*sin(4.7*x+t)+.023*cos(13.*x-.73*t);
  float arc=.095+.039*cos(drift*5.+t)+.026*sin(drift*11.-t)+.014*sin(32.*drift+t);
  float y=h-arc,fold=drift+y*(.14+.15*sin(x*6.+t));
  float rays=mistNoise(vec2(4.25*fold,t*.15+y*.13));
  float lace=mistNoise(vec2(16.*fold+.13*rays,y*.43-.04*t));
  float curtain=smoothstep(-.019,.012,y)*exp(-max(y,0.)*(12.-6.*rays));
  float echo=exp(-39.*abs(y+.052+.021*sin(x*8.+t)));
  float glow=(.34+.82*rays*rays)*(.52+.65*lace);
  vec3 silk=mix(vec3(.015,.75,.41),vec3(.31,.12,.72),smoothstep(.01,.16,y+.054*(lace-.5)));
  return sky+glow*(silk*curtain+vec3(.012,.107,.088)*echo)*smoothstep(0.,.05,h);
 }
 float fracture(float f,float seed){
  vec2 q=vec2(f,seed);
  return .067*(mistNoise(q*2.)-.5)+.024*(mistNoise(q*7.)-.5)+.009*(mistNoise(q*23.)-.5);
 }
 vec3 lightning(vec3 rgb,vec2 uv,float depth){
  float pulse=flash.x,seed=flash.y;
  vec2 d=uv-impact.xy;
  d.x*=pixel.y/pixel.x;
  float base=length(d);
  // Project a rising channel, with a lateral component for overhead views.
  d=mat2(flash.z,flash.w,-flash.w,flash.z)*d;
  float y=d.y;
  float lit=exp(-base*5.);
  rgb+=pulse*(.08+.34*lit)*vec3(.46,.64,1.)*(.22+rgb);
  rgb+=vec3(.66,.82,1.)*1.2*exp(-base*55.)*pulse;
  if(y<0.||y>.8||abs(d.x)>.33||depth<impact.z-y*eye.y*pixel.x/pixel.y*.24-.0002)return rgb;
  float core=d.x-(fracture(y,seed)-fracture(0.,seed))-.065*y;
  float dist=abs(core),width=max(.00062,pixel.y*.88);
  float bolt=1.-smoothstep(width*.18,width*1.65,dist);
  for(int k=0;k<3;k++){
   float root=.085+.154*float(k);
   float len=root-y;
   if(len<0.||len>.115)continue;
   float branch=d.x-fracture(root,seed)+fracture(0.,seed)-.065*root;
   branch+=len*(k==1?-.57:.63)+.51*(fracture(y,seed+1.)-fracture(root,seed+1.));
   bolt+=.54*(1.-smoothstep(0.,.115,len))*(1.-smoothstep(0.,width,abs(branch)));
  }
  float corona=exp(-dist*142.)*.47+exp(-dist*22.)*.16;
  return rgb+vec3(.66,.82,1.)*(2.3*bolt+corona*smoothstep(0.,.022,y))*pulse*(1.-smoothstep(.4,.8,y));
 }
 vec3 sunlight(vec3 rgb,vec2 uv){
  vec2 offset=(uv-disc.xy)*vec2(pixel.y/pixel.x,1.);
  float r=length(offset);
  float radius=min(.026,(1.-horizon)*.14);
  float disk=1.-smoothstep(radius-pixel.y,radius+pixel.y,r);
  float glow=.58*exp(-r*13.)+.38*exp(-r*34.);
  float altitude=smoothstep(horizon,1.,uv.y);
  vec3 zenith=mix(vec3(.17,.46,.78),vec3(.17,.12,.26),sunset);
  vec3 sky=mix(rgb,zenith,altitude*.77*disc.z);
  sky=mix(sky,vec3(1.,.56,.18),glow*disc.z);
  return mix(sky,vec3(1.,.98,.79),disk*disc.z);
 }
 vec3 skyLight(vec3 rgb,vec2 uv,float depth){
  bool emptySky=depth>=1.;
  if(skyMode==3&&emptySky&&horizon<1.&&uv.y>=horizon-.03)return northernSky(uv);
  #if GROUND_MIST == 1
  vec3 world=(clipToTown*vec4(uv*2.-1.,depth*2.-1.,1.)).xyz;
  if(!emptySky)rgb=groundMist(rgb,world,eye);
  #endif
  if(skyMode==0||skyMode==3)return rgb;
  bool storm=skyMode==2;
  // Use a common cloud plane, including above the far edge of the terrain.
  vec2 broad=texture2D(vapour,mat2(.241,.153,-.153,.241)*cloudUV).rg;
  vec2 weather=texture2D(vapour,cloudUV+.29*broad).ba;
  weather=mix(weather,vec2(broad.x,1.-broad.x),.37);
  float cloud=weather.x;
  if(!emptySky){
   float shade=smoothstep(.32,.64,cloud);
   rgb*=storm?mix(vec3(.559,.652,.818),vec3(.286,.397,.6),shade):
              mix(vec3(1.035),vec3(.53,.63,.76),shade);
  }
  float cover=emptySky?1.:cloudCover*(storm?.81:.68);
  if(cover>0.){
   float face=weather.y;
   vec3 stratus=storm?mix(vec3(.028,.044,.081),vec3(.32,.4,.54),face):
    mix(vec3(.25,.34,.42),vec3(.94,.98,1.),face)*(1.-.82*nightFall);
   float opacity=smoothstep(.24,.63,cloud+.13*cover);
   rgb=mix(rgb,stratus,cover*opacity);
  }
  if(storm&&flash.x>0.&&impact.z>=0.)return lightning(rgb,uv,depth);
  return rgb;
 }
`
