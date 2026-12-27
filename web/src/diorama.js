import * as T from 'three'
import {N,X,Y,ids,CUT_HALF} from './land.js'

// The town stands in a square model of its real surroundings: the whole
// surveyed square is planted and shaded, then cut straight down on four
// sides like a museum relief. The walls show the soil, the bedrock and, by
// the sea or a lake, a clear block of water over its bed.
export const HALF=CUT_HALF
// The slab goes down 125 m below the lowest ground, or below the sea.
export const DEPTH=10
const fract=v=>v-Math.floor(v)
export const beyondSquare=(x,z)=>Math.max(Math.abs(x),Math.abs(z))-HALF
export function slabFloor(source){
 let low=Infinity
 for(const v of source)if(v<low)low=v
 return low-DEPTH
}

// How deep the water gets, in town units, from the distance to dry land.
// Surveys only know the surface: this is scenery, never a rule.
export function seabed(water){
 const d=Float32Array.from(water,w=>w?1e3:0),r=Math.SQRT2
 const relax=(i,x,y,s)=>{
  let v=d[i]
  if(x-s>=0&&x-s<N)v=Math.min(v,d[i-s]+1)
  if(y-s>=0&&y-s<N){
   v=Math.min(v,d[i-s*N]+1)
   if(x>0)v=Math.min(v,d[i-s*N-1]+r)
   if(x<N-1)v=Math.min(v,d[i-s*N+1]+r)
  }
  d[i]=v
 }
 for(let i=0;i<N*N;i++)if(water[i])relax(i,i%N,Math.floor(i/N),1)
 for(let i=N*N-1;i>=0;i--)if(water[i])relax(i,i%N,Math.floor(i/N),-1)
 return d.map(v=>v?Math.min(5.6,.22+.3*Math.min(200,v)**.86):0)
}
const read=(data,x,z)=>{
 const u=Math.max(0,Math.min(N-1.001,x+72)),v=Math.max(0,Math.min(N-1.001,z+72)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*N+i
 return (data[k]*(1-a)+data[k+1]*a)*(1-b)+(data[k+N]*(1-a)+data[k+N+1]*a)*b
}

// Light held back by the hills around each cell, and a touch more on open
// ridges. Baked once into the soil colours: relief stays readable at noon.
export function reliefShade(source){
 const out=new Float32Array(N*N),dirs=Array.from({length:8},(_,k)=>[Math.round(1.42*Math.cos(k*Math.PI/4)),Math.round(1.42*Math.sin(k*Math.PI/4))])
 for(const i of ids){
  const x=i%N,y=Math.floor(i/N)
  let shut=0,mean=0,n=0
  for(const [a,b] of dirs){
   const step=Math.hypot(a,b)
   let rise=0
   for(const s of [1,2,4,7,11]){
    const u=x+a*s,v=y+b*s
    if(u<0||v<0||u>=N||v>=N)break
    const h=source[v*N+u]-source[i]
    rise=Math.max(rise,h/(s*step))
    if(s===2){mean+=h;n++}
   }
   shut+=rise/Math.sqrt(1+rise*rise)
  }
  const ridge=n?Math.max(-1,Math.min(1,-mean/n*1.1)):0
  out[i]=Math.max(.5,1.03-.72*shut/8)+.1*ridge
 }
 return out
}

// Plots follow the slope, so their lattice is turned and may stop short of
// the corners of the square. List the unit cells it leaves open, wholly or in
// part: the ground there is scenery, never a plot.
export function openCorners(lots,base=lots.length){
 const n=2*Math.ceil(HALF+1)+1,half=(n-1)/2,seen=new Uint8Array(4*n*n),w=2*n
 for(let k=0;k<base;k++){
  const l=lots[k]
  if(Math.abs(l.x)<HALF-8&&Math.abs(l.z)<HALF-8)continue
  const c=l.corners,x=c.map(p=>2*(p.x+half)),z=c.map(p=>2*(p.z+half))
  for(let j=Math.max(0,Math.ceil(Math.min(...z)));j<=Math.min(w-1,Math.floor(Math.max(...z)));j++)
   for(let i=Math.max(0,Math.ceil(Math.min(...x)));i<=Math.min(w-1,Math.floor(Math.max(...x)));i++){
    let side=0,inside=true
    for(let q=0;q<4&&inside;q++){
     const r=(q+1)%4,cross=(x[r]-x[q])*(j-z[q])-(z[r]-z[q])*(i-x[q])
     if(Math.abs(cross)<1e-9)continue
     if(side&&side!==Math.sign(cross))inside=false
     side=Math.sign(cross)
    }
    if(inside)seen[j*w+i]=1
   }
 }
 const out=[]
 for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){
  if(Math.max(Math.abs(i+.5-half),Math.abs(j+.5-half))<HALF-8)continue
  let covered=true
  for(let b=0;b<3;b++)for(let a=0;a<3;a++)covered&&=!!seen[(2*j+b)*w+2*i+a]
  if(!covered)out.push([i-half,j-half])
 }
 return out
}

// The four walls. One column every half unit carries the heights of the
// surface and of the bed, and the shader paints everything in between.
export function wallGeometry(source,water,shades,floor,{sample,river}={}){
 const bed=seabed(water),step=river?.wet?.25:.5,n=Math.ceil(2*HALF/step),count=4*(n+1)*2
 const pos=new Float32Array(count*3),normal=new Float32Array(count*3),level=new Float32Array(count*2),color=new Uint8Array(count*3),index=[]
 const sides=[[(t)=>[t,HALF],[0,1]],[t=>[HALF,-t],[1,0]],[t=>[-t,-HALF],[0,-1]],[t=>[-HALF,t],[-1,0]]]
 let k=0
 for(const [at,[nx,nz]] of sides)for(let j=0;j<=n;j++){
  const [x,z]=at(-HALF+2*HALF*j/n),top=sample?.(x,z)??read(source,x,z)
  const cell=Math.round(z+72)*N+Math.round(x+72),away=river?river.shore(x,z):water[cell]?-9:9,wet=away<0
  const deep=wet?Math.min(Math.max(.1,read(bed,x,z)),.06-.75*away):0,c=shades[cell]
  for(const y of [top+.012,floor]){
   pos.set([x,y,z],3*k);normal.set([.62*nx,.78,.62*nz],3*k);level.set([top,top-deep],2*k)
   color.set([c.r,c.g,c.b].map(v=>Math.min(255,255*v)),3*k);k++
  }
  if(j){const a=k-4;index.push(a,a+1,a+2,a+2,a+1,a+3)}
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(pos,3))
 geo.setAttribute('normal',new T.BufferAttribute(normal,3))
 geo.setAttribute('level',new T.BufferAttribute(level,2))
 geo.setAttribute('color',new T.BufferAttribute(color,3,true))
 geo.setIndex(index)
 return geo
}
function wallMaterial(colors){
 const material=new T.MeshLambertMaterial({vertexColors:true})
 material.onBeforeCompile=shader=>{
  for(const key of ['bedrock','lagoon','offshore'])shader.uniforms[key]=colors[key]
  shader.vertexShader='attribute vec2 level;varying vec2 levels;varying vec3 cut;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n levels=level;cut=position;')
  shader.fragmentShader=`uniform float glow;varying vec2 levels;varying vec3 cut;
   uniform vec3 bedrock,lagoon,offshore;
   float seed(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float drift(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
    return mix(mix(seed(i),seed(i+vec2(1,0)),a.x),mix(seed(i+vec2(0,1)),seed(i+1.),a.x),a.y);}
  `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float along=cut.x+cut.z*.93,y=cut.y;
   float px=max(fwidth(y),1.e-4),glass=0.;
   vec3 turf=diffuseColor.rgb;
   if(y>levels.y+.015){
    // A clear block of water: pale at the surface, inky over the bed.
    float d=levels.x-y,t=1.-exp(-d*.62);
    vec3 sea=mix(mix(lagoon,vec3(.72,.95,.93),.25),offshore,t);
    float shaft=drift(vec2(along*.42+y*.35,y*.05));
    sea*=1.+.22*(shaft-.5)*exp(-d*.4);
    sea=mix(sea,vec3(.86,.99,.98),.85*(1.-smoothstep(0.,.07+px,d)));
    // Sand and weed show through just above the bed.
    float foot=y-levels.y;
    sea=mix(sea,offshore*.55,.55*(1.-smoothstep(0.,.5,foot)));
    diffuseColor.rgb=sea;glass=.32;
   }else{
    float d=levels.y-y;
    float wander=drift(vec2(along*.16,2.))*1.5+.5*drift(vec2(along*.7,y*.4));
    // Folded beds of uneven thickness, a few of them split by joints.
    float fold=2.6*drift(vec2(along*.035,7.))+.9*drift(vec2(along*.11,3.));
    float bed=(y+fold+.12*along*.12)*.86+.35*drift(vec2(along*.5,y*1.3));
    float id=floor(bed),f=fract(bed);
    float tone=seed(vec2(id,4.7)),tone2=seed(vec2(id,9.1));
    vec3 rock=bedrock*(.66+.34*tone);
    rock=mix(rock,rock*vec3(1.13,.94,.76),.75*tone2);
    float fine=drift(vec2(along*.9+id*3.1,bed*7.));
    rock*=.9+.2*fine;
    float line=1.-smoothstep(.0,.05+px*1.4,min(f,1.-f));
    rock*=1.-.3*line;
    float offset=floor(along*.55+id*.37),joint=abs(fract(along*.55+id*.37)-.5);
    rock*=1.-.16*(1.-smoothstep(0.,.03+px,.5-joint))*step(.4,seed(vec2(offset,id)));
    vec3 humus=mix(turf*.42,vec3(.115,.075,.045),.6);
    vec3 clay=mix(vec3(.36,.235,.135),bedrock,.35)*(.86+.3*drift(vec2(along*2.1,y*5.)));
    float sandy=levels.x-levels.y>.02?1.:0.;
    humus=mix(humus,vec3(.62,.5,.33),sandy);clay=mix(clay,vec3(.5,.4,.27),sandy);
    vec3 c=mix(humus,clay,smoothstep(.16,.3,d+.1*(wander-1.)));
    // Stones gather where the clay meets the rock.
    float stones=smoothstep(.62,.7,drift(vec2(along*3.3,y*4.1)));
    c=mix(c,bedrock*.8,stones*smoothstep(.3,.8,d));
    c=mix(c,rock,smoothstep(.55,.95,d+.42*(wander-1.)));
    // The grass itself, seen from the side.
    c=mix(turf*1.08,c,smoothstep(.05,.09+px,d+.03*(seed(vec2(floor(along*26.),1.))-.5)));
    c*=1.-.34*smoothstep(3.,14.,d);
    diffuseColor.rgb=c;
   }`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*glass*glow;')
  shader.uniforms.glow=colors.glow
 }
 return material
}

export function diorama({scene,source,water,shades,colors,night,sample,river}){
 const floor=slabFloor(source),group=new T.Group()
 const glow={value:1}
 const wall=wallMaterial({...colors,glow})
 const sides=new T.Mesh(wallGeometry(source,water,shades,floor,{sample,river}),wall)
 sides.name='slice'
 // A low plinth in the tone of the rock carries the model.
 const tone=new T.Color().copy(colors.bedrock.value).lerp(new T.Color(0x2b2a2c),.72)
 const plinth=new T.Mesh(new T.BoxGeometry(2*HALF+2.2,1.1,2*HALF+2.2).translate(0,floor-.55,0),new T.MeshLambertMaterial({color:tone}))
 plinth.name='plinth'
 group.add(sides,plinth);scene.add(group)
 for(const m of [sides,plinth]){m.matrixAutoUpdate=false;m.updateMatrix()}
 return {floor:floor-1.1,
  // Water keeps a glow of daylight. At night it goes dark with the sea.
  update(){glow.value=1-night.value},
  dispose(){scene.remove(group);for(const m of [sides,plinth]){m.geometry.dispose();m.material.dispose()}}
 }
}
export {read as readField,fract}
