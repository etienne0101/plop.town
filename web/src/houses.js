// The houses of the town: every home is an instance of a plate of the
// architecture registry, laid on its plot by the vertex shader. Close to the
// camera the full model is drawn, farther away two lighter ones, so that the
// number of visible triangles stays bounded however large the town grows.
import * as T from 'three'
import {houseMesh} from './houseMesh.js'
import {house,isEnglishTerrace} from './houseModel.js'
import {houseStyles} from './houseStyles.js'
import {softenBuildingShadows} from './paving.js'
import {weatheredGLSL,weatherUniforms,glossOut} from './weathered.js'

export const plated=style=>!style?.custom&&Object.hasOwn(houseStyles,style?.id)
export const plateOf=style=>houseStyles[style.id]
// Floats of one house: four corners of its plot, then level, height scale,
// width and depth of the model, then seed, wall height, tone and lowest ground.
export const FLOATS=16

const vertexGLSL=`
 attribute vec2 measure;attribute vec4 paint4;
 attribute vec4 plotA,plotB,plotC,plotD;
 varying vec4 vTone;varying vec4 vPlate;varying vec4 vMood;varying vec3 vSpot;
 vec3 tenth(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
`
const placeGLSL=`
 vec3 model=position*.001;
 vec2 share=model.xy/plotC.zw;
 vec2 spot=mix(mix(plotA.xy,plotA.zw,share.x),mix(plotB.xy,plotB.zw,share.x),share.y);
 float level=plotC.x+model.z*plotC.y;
 // Walls and steps run down to the lowest ground around the house.
 float sunk=model.z<.03?max(0.,plotC.x-plotD.w):0.;
 vec3 transformed=vec3(spot.x,level-sunk,spot.y);
`
const normalGLSL=`
 vec2 slot=position.xy*.001/plotC.zw;
 vec2 along=mix(plotA.zw-plotA.xy,plotB.zw-plotB.xy,slot.y)/plotC.z,across=mix(plotB.xy-plotA.xy,plotB.zw-plotA.zw,slot.x)/plotC.w;
 float area=along.x*across.y-along.y*across.x;
 vec3 objectNormal=normalize(vec3((normal.x*across.y-normal.y*along.y)/area,normal.z/plotC.y,(normal.y*along.x-normal.x*across.x)/area));
`
const surfaceGLSL=`
 varying vec4 vTone;varying vec4 vPlate;varying vec4 vMood;varying vec3 vSpot;
 uniform float night,frost;
 float bit(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float cloud(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(bit(i),bit(i+vec2(1,0)),a.x),mix(bit(i+vec2(0,1)),bit(i+1.),a.x),a.y);}
 // Rows of uneven stones: x is the joint, y a number for the stone.
 vec2 course(vec2 p,vec2 size,float wander){
  float row=floor(p.y/size.y),f=fract(p.y/size.y);
  float u=p.x/size.x+.5*mod(row,2.)+wander*(bit(vec2(row,3.))+.4*sin(p.x*1.7+row*2.3));
  float cell=floor(u),g=fract(u);
  vec2 e=min(vec2(g,f),1.-vec2(g,f))*size;
  return vec2(min(e.x,e.y),bit(vec2(cell,row)));
 }
 // Relief in metres of the finishes listed in houseMesh.js.
 float relief(vec2 p,int k){
  if(k==2)return .006*cloud(p*2.6)+.003*cloud(p*9.);
  if(k==3){vec2 c=course(p,vec2(.27,.095),0.);return .012*smoothstep(.0,.016,c.x)+.004*c.y;}
  if(k==4){vec2 c=course(p,vec2(1.05,.44),0.);return .014*smoothstep(.0,.025,c.x);}
  if(k==5){vec2 c=course(p+.05*vec2(cloud(p*3.),cloud(p*3.+7.)),vec2(.44,.25),.55);return .035*smoothstep(.0,.07,c.x)+.012*c.y;}
  if(k==6)return -.026*fract(p.y/.19);
  if(k==7){float f=2.*fract(p.y/.31)-1.;return .1*sqrt(max(0.,1.-f*f));}
  if(k==8){float f=fract(p.x/.17);return .012*smoothstep(0.,.1,min(f,1.-f));}
  if(k==9)return .022*fract(p.y/.085);
  if(k==10){float f=fract(p.x/.25);return .075*sqrt(max(0.,1.-pow(2.*f-1.,2.)))-.03*fract(p.y/.4);}
  if(k==11){vec2 c=course(p,vec2(.24,.27),0.);return -.024*fract(p.y/.27)+.007*smoothstep(0.,.02,c.x);}
  if(k==12){float f=abs(fract(p.x/.62)-.5);return .035*smoothstep(.45,.485,f);}
  if(k==13)return .035*cloud(p*vec2(16.,2.4))+.02*cloud(p*vec2(38.,6.))-.05*smoothstep(.86,1.,fract(p.y/1.15));
  if(k==14)return .05*cloud(p*7.)+.02*cloud(p*21.);
  if(k==15)return .008*cloud(p*13.);
  if(k==16)return .06*cloud(p*11.);
  if(k==17){vec2 f=abs(fract(p/.2)-.5);return .004*smoothstep(.5,.46,max(f.x,f.y));}
  return 0.;
 }
`
const colourGLSL=`
 int kind=int(vPlate.w+.5);
 vec2 at=vPlate.xy;
 float grain=length(fwidth(at)),close=1.-smoothstep(.03,.16,grain),near=1.-smoothstep(.1,.42,grain),tight=1.-smoothstep(.03,.085,grain),fair=1.-smoothstep(.06,.17,grain);
 float seed=vMood.x;
 diffuseColor.rgb=vTone.rgb;
 float paneLight=0.;
 if(kind==1){
  // A room behind the pane: dim, with curtains in some windows and the sky
  // mirrored in the upper lights.
  vec2 q=vTone.yz;float lamp=fract(vTone.x*7.13+seed*3.7);
  vec3 c=mix(vec3(.012,.02,.027),vec3(.1,.17,.21),q.y*q.y*.8);
  float veil=lamp>.45?smoothstep(.16+.2*fract(lamp*9.),.1,min(q.x,1.-q.x)):0.;
  c=mix(c,vec3(.46,.42,.35)*(.55+.45*q.y),veil*.75);
  c+=.05*smoothstep(.62,.66,q.x*.5+q.y)*(1.-smoothstep(.74,.78,q.x*.5+q.y));
  diffuseColor.rgb=c;
  paneLight=smoothstep(.25,.76,night)*smoothstep(.42,.5,lamp)*(.35+.65*fract(lamp*13.))*(.62+.38*q.y)*(1.-.35*veil);
 }else if(kind==18||kind==20){
  float f=fract(at.x/(kind==18?.13:.17)),bar=kind==18?.17:.42,h=at.y;
  bool open=f>bar&&h>.09&&(kind==20||h<.74||f>.17);
  if(open&&close>.35)discard;
  if(close<=.35&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)>.5&&h<.82)discard;
 }else if(kind==19){
  float f=2.*fract(at.x/.25)-1.;
  if(close>.2&&at.y<.1-.1*sqrt(max(0.,1.-f*f)))discard;
  diffuseColor.rgb*=.72;
 }else if(kind>0){
  vec3 c=diffuseColor.rgb;
  bool roof=kind>=10&&kind<=15,wall=kind<=7||kind==17;
  float tone=vMood.z-.5;
  if(roof){
   c*=1.+.17*tone;
   float patchy=cloud(at*.55+seed*31.);
   c*=.9+.2*patchy;
   if(kind==11||kind==10){
    vec2 s=kind==10?vec2(.25,.4):vec2(.24,.27);
    float r=bit(vec2(floor(at.x/s.x+.5*(kind==10?0.:mod(floor(at.y/s.y),2.))),floor(at.y/s.y))+seed*17.);
    c*=1.+close*(.24*(r-.5)+.16*smoothstep(.93,1.,r)-.14*smoothstep(.06,.0,r));
   }
   // Moss settles where the slope stays damp.
   float damp=smoothstep(.63,.82,cloud(at*vec2(.9,.6)+seed*57.))*smoothstep(3.2,.2,at.y);
   c=mix(c,vec3(.17,.21,.075),.33*damp);
  }else if(wall){
   c*=1.+.09*tone+vec3(.03,.0,-.03)*sin(seed*40.);
   if(kind==3){float r=course(at,vec2(.27,.095),0.).y;c*=1.+tight*(.42*(r-.5));c=mix(c,mix(c*1.5,vec3(.42,.38,.33),.35),tight*.7*smoothstep(.014,.004,course(at,vec2(.27,.095),0.).x));}
   else if(kind==4){vec2 s=course(at,vec2(1.05,.44),0.);c*=1.+near*.13*(s.y-.5);c*=1.-near*.3*smoothstep(.022,.006,s.x);}
   else if(kind==5){vec2 s=course(at+.05*vec2(cloud(at*3.),cloud(at*3.+7.)),vec2(.44,.25),.55);c*=1.+near*.34*(s.y-.5);c=mix(c,vec3(.6,.55,.46)*.8,near*.55*smoothstep(.05,.015,s.x));}
   else if(kind==6||kind==7){float f=fract(at.y/(kind==6?.19:.31));c*=1.-fair*.36*smoothstep(.13,.0,f)+fair*.09*(cloud(at*vec2(1.4,40.))-.5);}
   else if(kind==17){vec2 t=floor(at/.2),f=fract(at/.2)-.5;float ring=abs(length(f)-.3),star=abs(abs(f.x)+abs(f.y)-.42);c=mix(c,vec3(.03,.12,.3),fair*.7*max(smoothstep(.09,.04,ring),smoothstep(.07,.02,star)));c*=1.+near*.1*(bit(t)-.5);}
   else c*=1.+.11*(cloud(at*vec2(.7,.5)+seed*23.)-.5)+.07*near*(cloud(at*5.)-.5);
   // Rain marks under sills and eaves, splashes above the pavement.
   // Fresh limewash stays bright: it is renewed before the rain can mark it.
   float fresh=kind==2?smoothstep(.62,.8,min(vTone.r,min(vTone.g,vTone.b))):0.;
   c=mix(c,vec3(1.24,1.23,1.19),.6*fresh);
   float streak=cloud(vec2(at.x*3.1+seed*9.,at.y*.22));
   c*=1.-.14*smoothstep(.56,.9,streak)*(kind==2?1.-.65*fresh:.5);
   c*=1.-.2*exp(-max(0.,vPlate.z)*1.9)-.27*exp(-max(0.,vMood.y-vPlate.z)*2.1);
  }else if(kind==8||kind==9){
   c*=1.+.16*(fract(seed*7.7)-.5);
   if(kind==9)c*=1.-tight*.3*smoothstep(.72,1.,fract(at.y/.085));
   else c*=1.-fair*.34*smoothstep(.09,.02,min(fract(at.x/.17),1.-fract(at.x/.17)))+near*.08*(cloud(at*vec2(30.,2.))-.5);
  }else if(kind==16)c*=.72+.62*cloud(at*8.+seed*11.)*(.4+.6*near)+.12*near;
  diffuseColor.rgb=c;
 }else diffuseColor.rgb*=1.+.05*(vMood.z-.5);
`
const bumpGLSL=`
 if(kind>1&&kind<18&&close>.02){
  vec2 du=dFdx(at),dv=dFdy(at);
  float h=relief(at,kind),scale=vMood.w*(kind==3||kind==9||kind==13||kind==17?tight:close);
  vec2 slope=vec2(relief(at+du,kind)-h,relief(at+dv,kind)-h)*scale;
  vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);
  float det=dot(sx,r1);
  normal=normalize(abs(det)*normal-sign(det)*(slope.x*r1+slope.y*r2));
 }
 float skyward=transformDirectionByInverseViewMatrix(normal,viewMatrix).y;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.87,1.),frost*.54*smoothstep(.18,.84,skyward));
 diffuseColor.rgb=weathered(diffuseColor.rgb,vSpot,skyward,.3);
`

export function houseMaterial(warp){
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide}),depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 mat.onBeforeCompile=shader=>{
  softenBuildingShadows(shader);weatherUniforms(shader,warp)
  shader.uniforms.night=warp.dark;shader.uniforms.frost=warp.frost
  shader.vertexShader=vertexGLSL+shader.vertexShader.replace('#include <beginnormal_vertex>',normalGLSL).replace('#include <begin_vertex>',placeGLSL+`
   float finishCode=floor(paint4.a*255.+.5);
   vTone=vec4(finishCode==1.?paint4.rgb:tenth(paint4.rgb),1.);
   vPlate=vec4(measure*.01,model.z,finishCode);
   vMood=vec4(plotD.x,plotD.y,plotD.z,plotC.y);
   vSpot=transformed;
  `)
  shader.fragmentShader=weatheredGLSL+surfaceGLSL+shader.fragmentShader
   .replace('#include <color_fragment>',colourGLSL)
   .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n'+bumpGLSL)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.86,.5,.2)*.95*paneLight;')
   .replace('#include <dithering_fragment>',glossOut)
 }
 mat.customProgramCacheKey=()=>'house'
 // Screens of bars would cast the shadow of a wall: leave them out.
 depth.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 paint4,plotA,plotB,plotC,plotD;\n'+shader.vertexShader.replace('#include <begin_vertex>',placeGLSL+'\n float bars=floor(paint4.a*255.+.5);if(bars==18.||bars==20.)transformed=vec3(0.);')
 }
 depth.customProgramCacheKey=()=>'house-depth'
 return {mat,depth}
}

// Models are shared by all scenes: a plate is only built once per session.
const models=new Map()
const sharedEnglish=(spec,level)=>level>0&&isEnglishTerrace(spec.style.id)
const distantEnglish=(spec,level)=>level===2&&sharedEnglish(spec,level)
// At medium and roof height the new terraces share models across party-wall
// visibility combinations. Medium walls keep their own simple windows;
// hidden ones are occluded by the adjoining building. At roof height the
// shell is plain. All dimensions, roof, facade and steps stay identical to
// the detailed model, so every LOD fits the exact same plot.
export function modelKey(spec,level){
 if(!sharedEnglish(spec,level))return spec.key+'/'+level
 const o=spec.options,v=o.variant??plateOf(spec.style).variants[spec.k]
 return ['english-shared',spec.style.id,spec.k,o.width,o.depth,o.reach,o.storeys,+o.villa,v.bays,o.form??v.form,v.steps,v.ground,v.door,o.awning??''].join()+'/'+level
}
export function modelOptions(spec,level){
 return sharedEnglish(spec,level)?{...spec.options,sides:[level===1,level===1],rear:level===1}:spec.options
}
// The town asks the distant model for its placement metrics before choosing
// a visible LOD. Do not triangulate hundreds of unused roof-height meshes for
// this metadata read. The first bucket that actually needs the buffers builds
// them once. Enumerable accessors preserve the model's existing interface.
function lazyEnglishModel(spec,options){
 const plate=plateOf(spec.style),k=spec.k,h=house(plate,k,{fine:-1,...options})
 const metrics={w:h.wide,D:h.D,H:h.H,R:h.R}
 let built
 for(const name of ['position','normal','color','uv','index'])Object.defineProperty(metrics,name,{enumerable:true,get(){
  built??=houseMesh(plate,k,options,2)
  return built[name]
 }})
 return metrics
}
export function modelFor(spec,level){
 const key=modelKey(spec,level)
 let m=models.get(key)
 if(m){models.delete(key);models.set(key,m);return m}
 const options=modelOptions(spec,level)
 m=distantEnglish(spec,level)?lazyEnglishModel(spec,options):houseMesh(plateOf(spec.style),spec.k,options,level)
 models.set(key,m)
 if(models.size>420)models.delete(models.keys().next().value)
 return m
}

export function houses(scene,warp){
 const {mat,depth}=houseMaterial(warp),root=new T.Group(),buckets=new Map()
 root.name='houses';scene.add(root)
 let list=[],extra=[],dirty=true,last=null,lowest=0,highest=0
 function bucket(spec,level){
  const key=modelKey(spec,level)
  let b=buckets.get(key)
  if(b)return b
  const m=modelFor(spec,level),geo=new T.InstancedBufferGeometry()
  geo.setIndex(new T.BufferAttribute(m.index,1))
  geo.setAttribute('position',new T.BufferAttribute(m.position,4));geo.setAttribute('normal',new T.BufferAttribute(m.normal,4,true))
  geo.setAttribute('paint4',new T.BufferAttribute(m.color,4,true));geo.setAttribute('measure',new T.BufferAttribute(m.uv,2))
  const mesh=new T.Mesh(geo,mat)
  mesh.customDepthMaterial=depth;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
  b={mesh,geo,near:[],off:[],room:0,shown:0,all:0}
  // Homes outside the view still throw their shadows into it.
  mesh.onBeforeShadow=()=>{geo.instanceCount=b.all}
  mesh.onBeforeRender=()=>{geo.instanceCount=b.shown}
  buckets.set(key,b);root.add(mesh)
  return b
 }
 function fill(b){
  const n=b.near.length+b.off.length
  b.shown=b.near.length;b.all=n;b.mesh.visible=n>0
  if(!n)return
  if(n>b.room){
   b.room=Math.ceil(n*1.4)+2
   b.data=new T.InstancedInterleavedBuffer(new Float32Array(b.room*FLOATS),FLOATS,1)
   b.data.setUsage(T.DynamicDrawUsage)
   for(const [k,name] of ['plotA','plotB','plotC','plotD'].entries())b.geo.setAttribute(name,new T.InterleavedBufferAttribute(b.data,4,k*4))
  }
  let k=0
  for(const half of [b.near,b.off])for(const h of half){b.data.array.set(h.data,k);if(h.drop)b.data.array[k+8]+=h.drop;k+=FLOATS}
  b.data.clearUpdateRanges?.();b.data.addUpdateRange?.(0,k)
  b.data.needsUpdate=true;b.geo.instanceCount=n
 }
 // Does a box view show something at (x,z) between two heights, `half` wide?
 function shows(v,x,z,foot,roof,half){
  const dx=x-v.x,dz=z-v.z,across=Math.abs(dx*v.cz-dz*v.cx),toward=dx*v.cx+dz*v.cz
  return across-half<v.right&&(roof-v.y)*v.sin-(toward-half)*v.cos>v.bottom&&(foot-v.y)*v.sin-(toward+half)*v.cos<v.top&&-(toward+half)*v.sin-(roof-v.y)*v.cos<v.deep
 }
 // Every corner of the box between the lowest and the highest point of the town.
 // Ground too low to show in front of the haze does not count, and the haze can
 // meet the upper edge of the picture in between.
 function holds(outer,v){
  const floor=Math.max(lowest,v.y+v.bottom*v.sin-v.deep*v.cos),meet=v.y+v.top*v.sin-v.deep*v.cos
  if(floor>highest)return true
  for(const h of [floor,Math.max(floor,Math.min(highest,meet)),highest])for(const edge of [v.bottom,v.top])for(const side of [-v.right,v.right]){
   const up=h-v.y,toward=Math.max((up*v.sin-edge)/v.cos,-(v.deep+up*v.cos)/v.sin)
   if(!shows(outer,v.x+v.cx*toward+v.cz*side,v.z+v.cz*toward-v.cx*side,h,h,1e-6))return false
  }
  return true
 }
 // view: the target {x,z,y}, the detail level, walk for a walk in the street,
 // the horizontal way {cx,cz} to the camera and its box (see framing in
 // mist.js). Returns true when shadows changed level.
 function look(view){
  const {x,z,level,walk}=view={y:0,cx:0,cz:1,sin:0,cos:1,deep:1e6,...view}
  // The lists still hold while the picture stays inside the wider box they were
  // drawn up for, or when they hold the whole town. A closer view trims them.
  if(!dirty&&last&&last.level===level&&!!last.walk===!!walk
   &&(walk?Math.hypot(last.x-x,last.z-z)<1.2:view.right>last.shown*.55&&(last.whole||holds(last,view))))return false
  const changed=!last||last.level!==level||dirty
  if(dirty){
   lowest=Infinity;highest=-Infinity
   for(const part of [list,extra])for(const {data} of part){lowest=Math.min(lowest,data[8]);highest=Math.max(highest,data[8]+data[9]*data[13])}
  }
  // A margin lets the camera drift before the lists are drawn up again.
  const margin=.8+.2*view.right,rise=margin*Math.max(.35,view.cos)
  last={...view,shown:view.right,right:view.right+margin,bottom:view.bottom-rise,top:view.top+rise,deep:view.deep+margin};dirty=false
  for(const b of buckets.values())b.near.length=b.off.length=0
  for(const part of [list,extra])for(const h of part){
   if(walk){const d=Math.hypot(h.x-x,h.z-z);bucket(h,d<11?0:d<34?1:2).near.push(h);continue}
   // Roofs and chimneys rise above the walls, and a house reaches about
   // one unit from the middle of its plot.
   if(shows(last,h.x,h.z,h.data[8],h.data[8]+h.data[9]*h.data[13]+1,1.2))bucket(h,level).near.push(h)
   else bucket(h,2).off.push(h)
  }
  last.whole=!walk
  for(const [key,b] of buckets){
   if(b.off.length)last.whole=false
   fill(b)
   if(!b.all&&(b.idle=(b.idle??0)+1)>6){root.remove(b.mesh);b.geo.dispose();buckets.delete(key)}
   else if(b.all)b.idle=0
  }
  return changed
 }
 return {look,
  set(next){list=next;extra=[];dirty=true},
  append(next){
   extra=extra.concat(next);dirty=true
   return {lift(y){for(const h of next)h.drop=y;dirty=true}}
  },
  get count(){return list.length+extra.length},
  dispose(){for(const b of buckets.values())b.geo.dispose();buckets.clear();mat.dispose();depth.dispose();root.removeFromParent()}
 }
}
