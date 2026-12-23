import {wirelandGLSL,wireMaterial} from './wireland.js'
import {extraLots} from './footprints.js'
import {surfaceUniforms,surfaceGLSL} from './surface.js'
import {shoreMap} from './coast.js'
import {riverbed} from './rivers.js'
import {weatheredGLSL,weatherUniforms,liquidGLSL,glossOut} from './weathered.js'
import {square} from './squares.js'
import {ornaments} from './ornaments.js'
import {leafy,leafSheet} from './foliage.js'
import {trimsGLSL} from './trims.js'
import * as T from 'three'
import {roads} from './streets.js'
import {streetMask,hasEdge} from './lines.js'

// The outer quadrant has no boulevard cell of its own. Carry the
// finish of each shared median endpoint into the adjacent terrain.
export function cycleCorners(lot,cells){
 return lot.corners.reduce((bits,v,j)=>{
  const arms=v.edges.filter(e=>hasEdge(cells,e,'boulevard'))
  return arms.length>=2&&arms.every(e=>[e.a,e.b].some(i=>cells[i]?.id==='boulevard'&&cells[i].profile===2))?bits|(1<<j):bits
 },0)
}

// Cuttings of tunnels, as oriented boxes looked up through the survey grid.
const boreGLSL=`
 uniform sampler2D boreCells,boreBoxes;
 uniform int bored;
 uniform sampler2D dug;
 uniform float digging;
 bool carved(vec2 p){
  // Ditches and canals open the ground along their exact outline.
  if(digging>0.&&texture2D(dug,p/145.+.5).r<.5)return true;
  if(bored==0)return false;
  vec2 c=floor(p+72.5);
  if(c.x<0.||c.y<0.||c.x>144.||c.y>144.)return false;
  vec4 hit=floor(texelFetch(boreCells,ivec2(c),0)*255.+.5);
  for(int j=0;j<4;j++){
   int k=int(hit[j]);
   if(k==0)return false;
   vec4 a=texelFetch(boreBoxes,ivec2(k-1,0),0),b=texelFetch(boreBoxes,ivec2(k-1,1),0);
   vec2 d=p-a.xy;
   if(abs(dot(d,a.zw))<b.x&&abs(dot(d,vec2(-a.w,a.z)))<b.y)return true;
  }
  return false;
 }
`
export function paving(camp,material,grid,scape,relief={},shades,river,lend){
 if(relief.ice||relief.rocky)material.defines={...material.defines,ICE_FIELDS:!!relief.ice,ROCK_FACES:relief.rocky}
 const {coast,biome:{water:waterColor}}=scape
 const water=camp.field.water
 river??=riverbed(camp.field,camp.field.h[camp.site.anchor])
 const shore=shoreMap(river,water,coast,camp.field)
 // Continuous soil colours use one small filtered map independent of
 // the construction grid. Water retains the original survey boundary.
 const soil=new Uint8Array(145*145*4)
 for(let i=0;i<shades?.length;i++){
  const c=shades[i]
  soil[i*4]=255*c.r;soil[i*4+1]=255*c.g;soil[i*4+2]=255*c.b
  soil[i*4+3]=['meadow','alpine','fields','steppe','savanna','bog','forestFloor','rossa'].includes(scape.soil[lend?.[i]>=0?lend[i]:i])?255:0
 }
 const earth=new T.DataTexture(soil,145,145)
 earth.magFilter=earth.minFilter=T.LinearFilter;earth.needsUpdate=true
 const rows=Math.ceil((grid.base+extraLots)/256)
 const pixels=new Uint8Array(256*rows*4)
 const texture=new T.DataTexture(pixels,256,rows)
 const hover=new T.Vector4(-1,-1,-1,-1),tint=new T.Color(),cursor=new T.Vector3(0,0,0)
 const saved=new Uint8Array(pixels.length)
 // Kind of the street beyond each arm (one channel per neighbour), so two
 // different streets blend into each other instead of meeting on a hard seam.
 const linkPixels=new Uint8Array(256*rows*4),linkSaved=new Uint8Array(linkPixels.length)
 const links=new T.DataTexture(linkPixels,256,rows)
 const kindOf=(cells,j)=>{const q=cells[j]
  if(q?.id==='bridge'&&q.point){
   const lot=grid.lots[j]
   if(Math.hypot(q.point.x-lot.x,q.point.z-lot.z)>.001)return 0
   const approach=q.prior?.id??lot.neighbors.map(n=>cells[n]?.id).find(id=>roads.includes(id))
   return approach==='cycleway'?7:approach==='path'?1:approach==='pedestrian'?2:3
  }
  return q?.porch!=null?2:q?.id==='cycleway'?7:roads.indexOf(q?.id)+1}
 const counts=new Uint8Array(rows*256)
 const volume=new T.DataTexture(counts,256,rows,T.RedFormat)
 volume.needsUpdate=true
 const thematic={value:false}
 function density(flow,areas,metric){
  thematic.value=!!metric
  counts.fill(0)
  if(metric){
   for(const [i,p] of areas)if(!camp.field.water[grid.lots[i].r]||camp.cells[i])counts[i]=Math.max(1,Math.round(2.55*p[metric]))
  }else if(flow){
   let peak=6
   for(const {foot,carts} of flow.values())peak=Math.max(peak,foot+2*carts)
   for(const [i,{foot,carts}] of flow)counts[i]=Math.round(255*Math.sqrt((foot+2*carts)/peak))
  }
  volume.needsUpdate=true
 }
 // The untouched ground never changes between construction actions.
 const empty=new Uint8Array(pixels.length)
 for(const lot of grid.lots)empty[4*lot.i+3]=lot.open?9:lot.basement||lot.gentle?16:0
 let showing=false
 let groundUse=camp.cells
 function repaint(patch=null,base=groundUse){
  if(!patch)groundUse=base
  const cells=patch?Object.assign(Object.create(groundUse),patch):groundUse
  const junctions=new Set(),affected=new Set()
  if(patch){pixels.set(saved);linkPixels.set(linkSaved)}
  else{pixels.set(empty);linkPixels.fill(0)}
  for(const key of Object.keys(cells)){
   const i=+key
   affected.add(i)
   if(!patch&&(kindOf(cells,i)||cells[i].oblique))for(const j of grid.lots[i].neighbors)if(j>=0&&j!=null)affected.add(j)
   if(cells[i].id!=='boulevard')continue
   for(const v of grid.lots[i].corners){
    if(v.edges.filter(e=>hasEdge(cells,e,'boulevard')).length>=2)junctions.add(v)
    for(const j of v.faces)affected.add(j)
   }
  }
  if(patch)for(const i of [...affected])for(const j of grid.lots[i]?.corners.flatMap(v=>v.faces)??[])if(j!=null&&j>=0)affected.add(j)
  for(const i of affected){
   const lot=grid.lots[i],p=cells[i],k=4*i,type=kindOf(cells,i)
   const bends=lot.corners.reduce((m,v,j)=>m+(junctions.has(v)?1<<j:0),0)
   const curves=!p&&bends?cycleCorners(lot,cells):0
   // The rounding is part of the two built rows, even when the fourth
   // corner falls just beyond the land mask.
   pixels[k]=type||(!p&&bends&&(lot.open||curves)?6:0)
   pixels[k+1]=p?.porch!=null?(p.porch?10:5):type?streetMask(grid,cells,i)+(square(grid,cells,i)?128:0):0
   if(pixels[k]===6)pixels[k+1]=curves
   if(type===5&&p.profile===2)pixels[k+1]|=32
   pixels[k+2]=(p?.edges||0)+16*bends
   for(let a=0;a<4;a++){const j=lot.neighbors[a];linkPixels[k+a]=j!=null&&j>=0?kindOf(cells,j):0}
   if(p?.id==='bridge'&&type)pixels[k+1]=lot.neighbors.reduce((mask,n,j)=>mask|(kindOf(cells,n)&&cells[n].id!=='bridge'?1<<j:0),0)
   // Oblique arms meet at the shared corner. Fill both flanks too.
   if(p?.oblique){
    pixels[k+2]=lot.corners.reduce((bits,v,j)=>bits+(p.oblique.some(n=>v.faces.includes(n)&&cells[n]?.oblique?.includes(i))?1<<j:0),0)
    pixels[k+1]=lot.neighbors.reduce((bits,n,j)=>bits+(kindOf(cells,n)||['quay','bridge'].includes(cells[n]?.id)?1<<j:0),0)
   }
   if((!p||!type&&p.zone==null&&!p.edges)&&!bends)lot.corners.forEach((v,j)=>{
    const a=lot.neighbors[(j+2)%4],b=lot.neighbors[(j+3)%4]
    if(cells[a]?.oblique?.includes(b)&&cells[b]?.oblique?.includes(a)){
     pixels[k]=8
     pixels[k+2]|=1<<j
     linkPixels[k+j]=Math.max(kindOf(cells,a),kindOf(cells,b))
    }
   })
   if((type===3||type===7)&&(p?.profile||paint.areas?.get(i)?.score>51))pixels[k+1]|=64
   // Keep nearby building hints in spare bits of the existing plot texture.
   const hint=p||bends||pixels[k]?0:lot.open?8:lot.basement||lot.gentle?16:0
   pixels[k+3]=hint+Number(lot.open)+(patch&&(patch[i]||pixels[k]!==saved[k])?4:0)

  }
  if(!patch){saved.set(pixels);linkSaved.set(linkPixels)}
  links.needsUpdate=true
  showing=!!patch
  texture.needsUpdate=true
 }
 // Placing a house changes one build hint. Improved streets can also
 // cross a district threshold, but no road topology or junction changes.
 function home(i,base){
  clear()
  groundUse=base
  const k=4*i+3
  saved[k]=pixels[k]=Number(grid.lots[i].open)
  for(const [j,area] of paint.areas){
   const pos=4*j,type=saved[pos]
   if(type!==3&&type!==7)continue
   const profile=base[j]?.profile||area.score>51
   saved[pos+1]=pixels[pos+1]=(saved[pos+1]&191)|(profile?64:0)
  }
  texture.needsUpdate=true
 }
 function mark(lots){
  pixels.set(saved)
  for(const i of lots)pixels[4*i+3]+=2
  showing=texture.needsUpdate=true
 }
 function clear(){
  if(showing){pixels.set(saved);linkPixels.set(linkSaved);links.needsUpdate=texture.needsUpdate=true;showing=false}
 }
 const framed={value:relief.framed??false}
 // Up to four cuttings can touch a square of the survey.
 const cutCells=new Uint8Array(145*145*4),cutBoxes=new Float32Array(255*8),bored={value:0}
 const boreCells=new T.DataTexture(cutCells,145,145),boreBoxes=new T.DataTexture(cutBoxes,255,2,T.RGBAFormat,T.FloatType)
 boreCells.needsUpdate=boreBoxes.needsUpdate=true
 const solid=new T.DataTexture(new Uint8Array(4).fill(255),1,1);solid.needsUpdate=true
 const dug={value:solid},digging={value:0}
 const cutUniforms={boreCells:{value:boreCells},boreBoxes:{value:boreBoxes},bored,dug,digging}
 let cutDepth
 function carve(cuts){
  if(!cuts.length&&!bored.value)return
  cutCells.fill(0)
  cuts.slice(0,255).forEach((b,k)=>{
   cutBoxes.set([b.x,b.z,b.c,b.s],4*k);cutBoxes.set([b.long,b.half,0,0],4*(255+k))
   const reach=Math.hypot(b.long,b.half)
   for(let x=Math.round(b.x-reach);x<=Math.round(b.x+reach);x++)for(let z=Math.round(b.z-reach);z<=Math.round(b.z+reach);z++){
    if(Math.abs(x)>72||Math.abs(z)>72)continue
    const i=4*((z+72)*145+x+72)
    for(let j=0;j<4;j++)if(!cutCells[i+j]){cutCells[i+j]=k+1;break}
   }
  })
  bored.value=Math.min(255,cuts.length)
  boreCells.needsUpdate=boreBoxes.needsUpdate=true
  sunlit()
 }
 function dig(texture){
  dug.value=texture??solid;digging.value=texture?1:0
  sunlit()
 }
 function sunlit(){
  if(!cutDepth&&!bored.value&&!digging.value)return
  // The open part of a tunnel also lets the sun in.
  if(!cutDepth){
   cutDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.FrontSide})
   cutDepth.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,cutUniforms)
    shader.vertexShader='varying vec3 cutPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n cutPoint=position;')
    shader.fragmentShader='varying vec3 cutPoint;\n'+boreGLSL+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if((bored>0||digging>0.)&&carved(cutPoint.xz))discard;')
   }
  }
  paint.onCarve?.(bored.value||digging.value?cutDepth:null)
 }
 const lamps=new Uint8Array(rows*256*2)
 const pools=new T.DataTexture(lamps,256,rows,T.RGFormat)
 pools.needsUpdate=true
 const paint={river,tones:surfaceUniforms(camp,scape),coast,near:scape.near,carve,dig,seaColor:waterColor,cast:{value:new T.Vector3()},shore,wideShore:{value:shore},frost:{value:0},snow:{value:0},wet:{value:0},sheen:{value:0},night:{value:0},
  resetLights(){lamps.fill(0);pools.needsUpdate=true},
  lamp(i,x,z){lamps[2*i]=Math.round(128+240*x);lamps[2*i+1]=Math.round(128+240*z)}
 }
 if(relief.framed)paint.wire=wireMaterial(paint,shore)
 material.onBeforeCompile=shader=>{
  if(relief.rocky)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   // Perturb the shared normals with continuous cuts in the bedrock.
   vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
   vec3 tx=cross(sy,normal),ty=cross(normal,sx);
   float det=dot(sx,tx);
   vec3 gradient=dFdx(rockDepth)*tx+dFdy(rockDepth)*ty;
   normal=normalize(max(abs(det),1.e-10)*normal-sign(det)*gradient);
  `)
  Object.assign(shader.uniforms,paint.tones)
  shader.uniforms.frost=paint.frost
  weatherUniforms(shader,paint)
  shader.uniforms.night=paint.night
  shader.uniforms.pools={value:pools}
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(night>.5 && kind>0){
     vec2 source=texelFetch(pools,ivec2(cellId%256,cellId/256),0).rg;
     if(source.x>0.){
      vec2 delta=p-(source*255.-128.)/240.;
      float glow=(1.-smoothstep(.01,.54,length(delta)))*(1.-smoothstep(.39,.5,edge));
      totalEmissiveRadiance+=vec3(.3,.138,.031)*glow*glow;
     }
    }`)
  shader.uniforms.wideShore=paint.wideShore
  shader.uniforms.framed=framed;Object.assign(shader.uniforms,cutUniforms)
  shader.uniforms.earth={value:earth}
  shader.uniforms.shore={value:shore};shader.uniforms.seaColor={value:new T.Color(waterColor)}
  shader.uniforms.thematic=thematic
  shader.uniforms.volume={value:volume}
  shader.uniforms.lots={value:texture};shader.uniforms.links={value:links};shader.uniforms.hoverLots={value:hover};shader.uniforms.hoverColor={value:tint};shader.uniforms.cursor={value:cursor}
  shader.vertexShader='attribute float lotIndex; varying float plot; varying vec2 parcel; varying vec3 worldPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    plot=lotIndex; parcel=uv-.5; worldPoint=position;`)
  if(relief.ice){
   shader.vertexShader='attribute float iceCover; varying float iceFraction;\n'+shader.vertexShader.replace('plot=lotIndex;', 'iceFraction=lotIndex<0.?0.:iceCover; plot=lotIndex;')
  }
  shader.fragmentShader=`
   #ifdef ICE_FIELDS
    varying float iceFraction;
   #endif
   varying float plot; varying vec2 parcel;
   varying vec3 worldPoint;
   
   uniform float night,frost;
   ${weatheredGLSL}
   uniform sampler2D pools;
   uniform vec3 seaColor;
   uniform sampler2D shore,wideShore,earth;
   uniform sampler2D lots;
   uniform sampler2D links;
   uniform sampler2D volume;
   uniform bool thematic;
   uniform vec4 hoverLots;
   uniform vec3 hoverColor;
   uniform vec3 cursor;
   float hashLot(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   ${surfaceGLSL}
   ${wirelandGLSL}
   ${boreGLSL}
   vec3 pavement(vec2 p,vec2 scale,vec3 base,float fade){
    vec2 s=p*scale;
    s.x+=.5*mod(floor(s.y),2.);
    float stone=hashLot(floor(s));
    vec2 edge=abs(fract(s)-.5);
    float mortar=smoothstep(.421,.492,max(edge.x,edge.y));
    return base*(1.+fade*((stone-.5)*.23-.26*mortar+.08*(fract(s.y)-.5)));
   }
   // Kinds 1–4: dirt path, pedestrian street, Roman road, tree-lined avenue.
   float roadWidth(int kind){return kind<=2?.25:.48;}
   vec3 road(int kind,vec2 p,float d,float nearView,float grain,float course){
    vec3 col;
    if(kind==7){
     vec3 walk=pavement(p,vec2(6.,6.),vec3(.46,.43,.39),nearView);
     // Distance along the closest arm, in slabs. Four per straight
     // and six per diagonal, including the two flanks of a crossing.
     float joint=1.-smoothstep(.012,.049,abs(fract(course+.5)-.5));
     float shade=hashLot(vec2(floor(course+.5),0.));
     vec3 slabs=vec3(.63,.435,.394)*(1.+nearView*((shade-.5)*.067-.16*joint));
     slabs=mix(slabs,vec3(.98,.832,.773),.77*nearView*(1.-smoothstep(.007,.017,d)));
     col=mix(slabs,walk,smoothstep(.25,.27,d));
     col*=1.-.14*(1.-smoothstep(.002,.014,abs(d-.26)));
    }else if(kind==1){
     d+=grain*.022+.009*sin(p.x*23.+p.y*17.);
     col=vec3(.49,.304,.148)*(1.+grain*.24);
     col*=.89+.17*smoothstep(.012,.036,abs(d-.129));
     col=mix(col,vec3(.28,.206,.084),smoothstep(.18,.27,d));
    }else if(kind==2){
     // Light grey herringbone, same stone as the Roman road but paler.
     vec2 brick=mat2(.707,.707,-.707,.707)*p;
     col=pavement(brick,vec2(10.,20.),vec3(.5,.457,.392),nearView);
     if(d>.197)col=pavement(p,vec2(9.),vec3(.6,.56,.49),nearView);
    }else if(kind==3){
     col=pavement(p,vec2(6.,9.),vec3(.39,.35,.29),nearView);
     if(d>.329){
      vec3 walk=pavement(p,vec2(8.),vec3(.66,.56,.415),nearView);
      col=mix(col,walk,smoothstep(.339,.361,d));
      col*=.69+.31*smoothstep(.004,.018,abs(d-.344));
      col=mix(col,vec3(.78,.69,.53),1.-smoothstep(.004,.013,abs(d-.368)));
     }
    }else{
     col=pavement(p,vec2(11.,16.),vec3(.63,.48,.282),nearView*.46);
     if(d>.296)col=vec3(.205,.294,.08);
     if(abs(d-.296)<.023||d>.441)col=vec3(.57,.465,.30);
    }
    return col;
   }
   float arm(vec2 p,int mask){
    float d=length(p);
    if((mask & 1)!=0 && p.x>0.)d=min(d,abs(p.y));
    if((mask & 2)!=0 && p.y>0.)d=min(d,abs(p.x));
    if((mask & 4)!=0 && p.x<0.)d=min(d,abs(p.y));
    if((mask & 8)!=0 && p.y<0.)d=min(d,abs(p.x));
    return d;
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 p=parcel;
    bool slice=parcel.x<-4.;
    int cellId=max(0,int(plot+.5));
    ivec4 dataLot=ivec4(texelFetch(lots,ivec2(cellId%256,cellId/256),0)*255.+.5);
    if(plot<0.)dataLot=ivec4(0);
    int siteHint=dataLot.w>>3;
    dataLot.w=dataLot.w&7;
    float nearView=1.-smoothstep(.022,.092,length(fwidth(parcel)));
    float grain=(hashLot(floor(worldPoint.xz*52.))-.5)*(1.-smoothstep(.005,.024,length(fwidth(worldPoint.xz))));
    float edge=max(abs(p.x),abs(p.y));
    if(plot>=0.&&dataLot.w==1)grain*=.82;
    vec2 coastRG=texture2D(shore,worldPoint.xz/145.+.5).rg;
    if(plot<0.){
     float radius=max(abs(worldPoint.x),abs(worldPoint.z));
     // Break up the coarser survey along the distant shoreline.
     vec2 q=worldPoint.xz;
     float region=smoothstep(71.,98.,radius);
     vec2 offset=vec2(fieldNoise(q*.098),fieldNoise(q*.145+17.))-.5;
     coastRG=mix(coastRG,texture2D(wideShore,(q+offset*4.)/870.+.5).rg,region);
     diffuseColor.rgb*=1.+region*(.36*offset.x+.22*offset.y-.11);
     nearView=0.;
    }
    float shoreWet=coastRG.r;
    diffuseColor.rgb=landscapeColor(diffuseColor.rgb,worldPoint,parcel.x>14.?vec2(0):coastRG,grain,nearView,(slice?0.:parcel.x>4.?.12:1.)*length(transformDirectionByInverseViewMatrix(normalize(vNormal),viewMatrix).xz));
    // Loose sand: pale crests, warm slip faces turned away from the sun.
    if(parcel.x>4.&&parcel.x<14.){
     vec3 up=transformDirectionByInverseViewMatrix(normalize(vNormal),viewMatrix);
     diffuseColor.rgb*=(.95+.17*smoothstep(.0,1.6,parcel.y))*(1.+.62*dot(up.xz,vec2(-.72,.62)));
    }
    // Fine blades and dry patches appear only within a few metres of a window.
    if(!isOrthographic && shoreWet<.43){
     float focusDetail=1.-smoothstep(.002,.012,length(fwidth(worldPoint.xz)));
     vec2 tuft=worldPoint.xz*vec2(137.,64.);
     float seed=hashLot(floor(tuft));
     float blade=1.-smoothstep(.03,.29,abs(fract(tuft.x)-.5+(fract(tuft.y)-.5)*(seed-.5)));
     diffuseColor.rgb*=1.+focusDetail*(.21*(seed-.5)*blade+.17*(fieldNoise(worldPoint.xz*14.)-.5));
    }
    if(frost>0. && shoreWet<.43){
     float rime=smoothstep(.24,.8,fieldNoise(worldPoint.xz*1.3)+grain*.44);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.90,1.),.19+.45*rime);
    }
    vec3 naturalGround=diffuseColor.rgb;
    int kind=dataLot.x;
    if(kind>0){
     float d=arm(p,dataLot.y);
     float w=kind<=2?.25:.48;
     vec3 col;
     if(kind==8){
      d=2.; col=vec3(0.);
      ivec4 flank=ivec4(texelFetch(links,ivec2(cellId%256,cellId/256),0)*255.+.5);
      for(int j=0;j<4;j++){
       vec2 dir=vec2(j==1||j==2?1.:-1.,j>=2?1.:-1.);
       float gap=(1.-dot(dir,p))*.707107;
       if((dataLot.z&(1<<j))!=0&&gap<d){
        d=gap; w=roadWidth(flank[j]); col=road(flank[j],p,d,nearView,grain,3.*abs(p.x*dir.y-p.y*dir.x));
       }
      }
     }else if((dataLot.y&128)!=0){
      d=0.;
      if(kind==2)col=pavement(mat2(.707,.707,-.707,.707)*parcel,vec2(10.,20.),vec3(.5,.457,.392),nearView);
      else if(kind==3)col=pavement(parcel,vec2(6.,9.),vec3(.39,.35,.29),nearView);
      else col=pavement(parcel,vec2(11.,16.),vec3(.63,.48,.282),nearView*.55);
     }else if(kind<=4||kind==7){
      float course=4.*sqrt(max(0.,dot(p,p)-d*d));
      if((dataLot.z&15)!=0){
       float diag=2.;
       for(int j=0;j<4;j++)if((dataLot.z&(1<<j))!=0){
        vec2 dir=vec2(j==1||j==2?1.:-1.,j>=2?1.:-1.);
        diag=min(diag,length(p-dir*max(0.,dot(p,dir)*.5)));
       }
       if(diag<=d){d=diag;course=4.242641*sqrt(max(0.,dot(p,p)-d*d));}
      }
      col=road(kind,p,d,nearView,grain,course);
      // Along an arm that runs into another kind of street, ease width and
      // paving halfway towards it: both lots meet on the same blend.
      ivec4 next=ivec4(texelFetch(links,ivec2(cellId%256,cellId/256),0)*255.+.5);
      vec4 along=vec4(p.x,p.y,-p.x,-p.y);
      for(int a=0;a<4;a++){
       int n=next[a];
       if((dataLot.y&(1<<a))==0||n<1||(n>4&&n!=7)||n==kind)continue;
       float t=.5*smoothstep(.04,.5,along[a]);
       if(t<=0.)continue;
       col=mix(col,road(n,p,d,nearView,grain,course),t);
       w=mix(w,roadWidth(n),t);
      }
     }else{
      float lane=2.;
      int sides=dataLot.z & 15;
      if((sides&1)!=0)lane=min(lane,.5-p.x);
      if((sides&2)!=0)lane=min(lane,.5-p.y);
      if((sides&4)!=0)lane=min(lane,.5+p.x);
      if((sides&8)!=0)lane=min(lane,.5+p.y);
      // Round the inside kerb without changing either exit cross-section.
      if(kind==5&&(sides==3||sides==6||sides==12||sides==9)){
       vec2 dist=vec2((sides&1)!=0?.5-p.x:.5+p.x,(sides&2)!=0?.5-p.y:.5+p.y);
       float radius=.26;
       float t=max(0.,radius-abs(dist.x-dist.y));
       lane-=.25*t*t/radius;
      }
      int corner=0;
      float bend=2.;
      for(int j=0;j<4;j++){
       if((dataLot.z&(16<<j))==0)continue;
       vec2 dir=vec2(j==1||j==2?1.:-1.,j>=2?1.:-1.);
       float radius=length(p-dir*.5);
       if(radius<bend){bend=radius;corner=1<<j;}
      }
      lane=min(lane,bend);
      if(kind==6){d=lane;w=.97;}else d=0.;

      col=pavement(parcel,vec2(9.,14.),vec3(.32,.286,.237),nearView);
      if(lane<.157)col=vec3(.24,.334,.098);
      if(lane>.728)col=pavement(parcel,vec2(6.),vec3(.665,.522,.359),nearView);
      if(abs(lane-.16)<.028||abs(lane-.723)<.023)col=vec3(.775,.676,.475);
      bool cycling=kind==5?(dataLot.y&32)!=0:(dataLot.y&corner)!=0;
      if(cycling&&lane>.18&&lane<.704){
       col=mix(vec3(.55,.255,.17),vec3(.71,.37,.245),smoothstep(.185,.30,lane));
       float stripe=min(abs(lane-.635),abs(lane-.244));
       float aa=clamp(fwidth(lane)*.52,.001,.012);
       col=mix(col,vec3(.97,.844,.644),1.-smoothstep(.012-aa,.012+aa,stripe));
      }
      // Only open the outer sidewalk at a real junction. Match the
      // incoming pavement at the seam and taper it into the carriageway.
      if(kind==5){
       ivec4 next=ivec4(texelFetch(links,ivec2(cellId%256,cellId/256),0)*255.+.5);
       bool horizontal=abs(p.x)>abs(p.y);
       int inlet=next[horizontal?(p.x>0.?0:2):(p.y>0.?1:3)];
       float along=max(abs(p.x),abs(p.y));
       if(inlet>0&&inlet!=5&&along>.14){
        float edge=min(abs(p.y),abs(p.x));
        float t=smoothstep(.14,.5,along);
        float mouth=roadWidth(inlet)+.13*(1.-t);
        col=mix(col,road(inlet,p,edge,nearView,grain,along*4.),t*(1.-smoothstep(mouth-.012,mouth+.012,edge)));
       }
      }

     }
     if((kind==3||kind==7)&&(dataLot.y&64)!=0&&d>.36){
      float trim=1.-smoothstep(.004,.015,abs(d-.408));
      col=mix(col,vec3(.81,.706,.523),nearView*(.18+.55*trim));
     }
     float load=texelFetch(volume,ivec2(cellId%256,cellId/256),0).r;
     if(!thematic&&load>0.){
      vec3 ramp=mix(vec3(.03,.61,.58),vec3(1.,.63,.07),smoothstep(.15,.62,load));
      col=mix(col,mix(ramp,vec3(.90,.065,.024),smoothstep(.62,1.,load)),.8);
     }
     diffuseColor.rgb=mix(diffuseColor.rgb,col*(1.+grain*.088*nearView),1.-smoothstep(w-.012,w+.012,d));
    }
    if(shoreWet<.5){
     float up=transformDirectionByInverseViewMatrix(normalize(vNormal),viewMatrix).y;
     bool street=kind>0&&kind!=8;
     // Wet sand along the waterline is already dark: leave it to the tide.
     diffuseColor.rgb=mix(diffuseColor.rgb,weathered(diffuseColor.rgb,worldPoint,up,street?1.:0.),1.-smoothstep(.36,.5,shoreWet));
    }
    gloss=max(gloss*(1.-lakeMask),lakeMask);
    // The cut through the sea keeps the deep tone seen from above.
    if(slice){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.24,.32),lakeMask);gloss=0.;}
    if(thematic&&plot>=0.){
     float score=texelFetch(volume,ivec2(cellId%256,cellId/256),0).r;
     if(score>0.){
      vec3 hue=mix(vec3(.67,.133,.078),vec3(.96,.71,.28),smoothstep(.03,.52,score));
      hue=mix(hue,vec3(.026,.57,.44),smoothstep(.52,.96,score));
      diffuseColor.rgb=mix(diffuseColor.rgb,hue,.71);
     }
    }
    if(dataLot.w>=4)diffuseColor.rgb=mix(naturalGround,mix(diffuseColor.rgb,hoverColor,.18),.73);
    else if(dataLot.w>=2)diffuseColor.rgb=mix(diffuseColor.rgb,hoverColor,.39+.33*smoothstep(.455,.5,edge));
    // Grid lines around the pointer: about 64 parcels, fading to nothing.
    if(cursor.z>0.){
     float reach=1.-smoothstep(2.3,4.7,length(worldPoint.xz-cursor.xy));
     float px=max(fwidth(edge),1e-4);
     float line=1.-smoothstep(px*.6,px*1.8,.5-edge);
     if(cursor.z<1.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.95,.8),.62*reach*line*cursor.z);
     else if(siteHint>0){
      vec3 hint=siteHint==1?vec3(.09,.77,.37):vec3(.12,.58,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,hint,reach*(.39+.4*line));
     }
    }
    if(any(lessThan(abs(vec4(plot)-hoverLots),vec4(.25))))
      diffuseColor.rgb=mix(diffuseColor.rgb,hoverColor,.38+.52*smoothstep(.46,.49,edge));
  `)
   .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if((bored>0||digging>0.)&&carved(worldPoint.xz)||framed&&beyond(worldPoint.xz))discard;')
   .replace('#include <dithering_fragment>',glossOut)
 }
 return Object.assign(paint,{texture,hover,tint,cursor,repaint,home,clear,mark,density,dispose(){earth.dispose();paint.wire?.dispose();solid.dispose();boreCells.dispose();boreBoxes.dispose();cutDepth?.dispose();pools.dispose();shore.dispose();texture.dispose();volume.dispose();links.dispose()}})
}

// Two RGBA texels describe the four shared corners of each plot.
// Keep ground shadows at full contrast. Only attenuate the shadow map
// contribution on opaque architecture, preserving the sun's direction.
export function softenBuildingShadows(shader){
 const lights=T.ShaderChunk.lights_fragment_begin.replaceAll('directionalLightShadow.shadowIntensity','(directionalLightShadow.shadowIntensity * .38)')
 shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lights)
}
// Apply the same bilinear map to details, walls and their shadow casters.
export function warpInstances(mat,depth,grid,ghost,lots){
 const rows=Math.ceil((grid.base+extraLots)/256)
 const corners=new Float32Array(rows*256*8)
 for(const l of grid.lots)l.corners.forEach((v,j)=>{
  corners[8*l.i+2*j]=v.x;corners[8*l.i+2*j+1]=v.z
 })
 const warp={dark:{value:0},frost:{value:0},snow:{value:0},wet:{value:0},sheen:{value:0}}
 const masonry=mat.clone(),glazing=mat.clone(),leaves=mat.clone(),stone=mat.clone()
 stone.vertexColors=true
 leaves.side=glazing.side=T.DoubleSide
 let sheet,sprigs
 const delta=new T.DataTexture(corners,512,rows,T.RGBAFormat,T.FloatType)
 delta.needsUpdate=true
 for(const m of [mat,depth,ghost,masonry,glazing,leaves,stone])m.onBeforeCompile=shader=>{
  if(m!==depth&&m!==ghost)softenBuildingShadows(shader)
  shader.uniforms.warpMap={value:delta}
  shader.uniforms.landUse={value:lots}
  if(m!==depth)shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+liquidGLSL)
  if(m===leaves)leafy(shader,warp,sprigs??=leafSheet(256,()=>warp.onLeaves?.()))
  if(m===mat||m===masonry||m===stone){
   weatherUniforms(shader,warp)
   shader.vertexShader='uniform float snow; varying vec2 cap; varying vec3 standing;\n'+shader.vertexShader
   shader.fragmentShader=weatheredGLSL+'varying vec2 cap; varying vec3 standing;\n'+shader.fragmentShader.replace('#include <dithering_fragment>',glossOut)
  }
  shader.vertexShader='uniform sampler2D landUse; uniform sampler2D warpMap; attribute float lotIndex;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   // Negative indices below -1 refer to vegetation in world space.
   if(lotIndex < -1.5 && lotIndex > -50000.){
    int treeLot=int(-lotIndex-1.5);
    // Only hide plants in a preview. Bits 3 and 4 are terrain hints.
    int flags=int(texelFetch(landUse,ivec2(treeLot%256,treeLot/256),0).a*255.+.5);
    if((flags&6)!=0)transformed=vec3(0.);
   }
   if(lotIndex>=0.){
    int iLot=int(lotIndex+.5);
    ivec2 keyLot=ivec2(2*(iLot%256),iLot/256);
    vec4 ab=texelFetch(warpMap,keyLot,0);
    vec4 cd=texelFetch(warpMap,keyLot+ivec2(1,0),0);
    vec2 p=(instanceMatrix*vec4(transformed,1.)).xz;
    vec2 f=p+.5;
    vec2 shift=mix(mix(ab.xy,ab.zw,f.x),mix(cd.zw,cd.xy,f.x),f.y)-p;
    transformed+=inverse(mat3(instanceMatrix))*vec3(shift.x,0.,shift.y);
   }
   ${m===mat||m===masonry||m===stone?`
   // Snow has thickness: ledges, rails, benches and awnings carry a cap in
   // proportion to their size. Whole storeys keep their height.
   vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   cap=vec2(0.,2.);standing=(instanceMatrix*vec4(transformed,1.)).xyz;
   if(snow>.12&&instanceMatrix[1].y>.8*span.y&&min(span.x,span.z)<.5){
    float lift=(snow-.12)*min(.05,.36*min(span.x,span.z));
    if(position.y>0.){transformed.y+=lift/span.y;cap.x=1.;}
    cap.y=span.y/(span.y+lift);
   }`:''}
  `)
  if(m===mat||m===masonry||m===stone){
   shader.uniforms.frost=warp.frost
   shader.fragmentShader='uniform float frost;\n'+shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
    float exposureY=transformDirectionByInverseViewMatrix(normal,viewMatrix).y;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.87,1.),frost*.54*smoothstep(.18,.84,exposureY));
    if(liquid>.5)gloss=smoothstep(.6,.95,exposureY)*(1.-smoothstep(.3,.7,snow));
    else{
     diffuseColor.rgb=weathered(diffuseColor.rgb,standing,exposureY,.35);
     if(cap.x>cap.y)diffuseColor.rgb=vec3(.86,.95,1.13);
    }
   `)
  }
  if(m===mat||m===glazing){
   shader.uniforms.night=warp.dark
   shader.fragmentShader='uniform float night;\n'+shader.fragmentShader
  }
  if(m===mat){
   shader.vertexShader='varying vec4 strata;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    strata=vec4(0.);
    if(lotIndex < -1.5){
     float tag=fract(-lotIndex);
     if(tag==.25)strata=instanceMatrix*vec4(position,1.);
     if(tag==.375&&position.y>0.){
      transformed.xz*=.085;
      transformed.x+=.5;
     }
    }
   `)
   shader.fragmentShader='varying vec4 strata;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    if(strata.w>.5){
     vec3 b=strata.xyz;
     float band=dot(b,vec3(1.21,8.,.73))+.17*sin(13.*b.x+9.*b.z);
     float groove=1.-smoothstep(.015,.145,abs(fract(band)-.5));
     vec3 n=fract(floor(b*49.)*.1031);
     n+=dot(n,n.yzx+33.33);
     float grit=fract((n.x+n.y)*n.z)-.5;
     float joint=abs(fract(1.6*b.x+.68*b.z+.041*sin(21.*b.z))-.5);
     float fade=1.-smoothstep(.015,.064,length(fwidth(b)));
     diffuseColor.rgb*=.96+.25*grit*fade-.18*groove*(1.-smoothstep(.14,.62,fwidth(band)))-.32*fade*(1.-smoothstep(.004,.023,joint));
    }
   `)
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(night>.5 && diffuseColor.r>.995 && (abs(diffuseColor.g-.715)<.012 && abs(diffuseColor.b-.25)<.025 || abs(diffuseColor.g-.684)<.03 && abs(diffuseColor.b-.18)<.016))
     totalEmissiveRadiance+=vec3(1.,.59,.17);
   `)
  }
  // The plane's unused depth selects traditional glazing (.025),
  // clear lights (.125) or sliding windows (.25), also at night.
  if(m===glazing){
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(night>.25 && finish<.5){
     vec2 pane=abs(sash-.5);
     float light=(1.-smoothstep(.36,.41,pane.x))*(1.-smoothstep(.39,.43,pane.y));
     if(finish<.08)light*=.29+.71*smoothstep(.013,.035,pane.x)*smoothstep(.01,.026,abs(pane.y-.14));
     else if(finish>.2)light*=.29+.71*smoothstep(.01,.027,pane.x);
     totalEmissiveRadiance+=vec3(.78,.41+.12*warmth,.18)*light*smoothstep(.25,.76,night)*(.54+.4*sash.y)*smoothstep(.4,.49,warmth)*(.22+.57*smoothstep(.48,.98,warmth));
    }
   `)
   shader.vertexShader='varying vec2 sash,span; varying float finish,warmth;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sash=uv; warmth=fract(dot(instanceMatrix[3].xyz,vec3(7.31,3.17,11.13))+lotIndex*.618); finish=length(instanceMatrix[2].xyz); span=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));')
   shader.fragmentShader='varying vec2 sash,span; varying float finish,warmth;\n'+trimsGLSL+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 fw=max(fwidth(sash),vec2(.001));
    if(finish>5.5){
     float cover;
     diffuseColor.rgb=trim(diffuseColor.rgb,sash,span,int(finish+.5),warmth,cover);
     // Thin iron dissolves into a fine screen before it starts to shimmer.
     if(cover<.5&&cover<=.25+.5*mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.))discard;
    }else if(finish>.5){
     vec2 scale=finish>4.5?vec2(15.,19.):vec2(finish>3.5?4.:7.,finish<1.5?5.:7.);
     vec2 row=sash*scale;
     row.x+=.5*mod(floor(row.y),2.);
     vec2 edge=abs(fract(row)-.5);
     vec2 pixel=fw*scale;
     vec2 grout=smoothstep(vec2(.462)-pixel*.5,vec2(.5)+pixel*.5,edge);
     float seam=max(grout.y,finish>2.5?grout.x:0.);
     float fleck=fract(dot(floor(row),vec2(finish>2.5?.71:0.,.347)));
     diffuseColor.rgb*=1.+(1.-smoothstep(.12,.56,pixel.y))*(abs(finish-floor(finish+.5))>.2?.32:1.)*(.078*(fleck-.5)-.32*seam);
    }else{
    vec2 q=abs(sash-.5);
    float rim=max(smoothstep(.39-fw.x*.5,.39+fw.x*.5,q.x),smoothstep(.422-fw.y*.5,.422+fw.y*.5,q.y));
    float bars=1.-smoothstep(.025-fw.x*.5,.025+fw.x*.5,q.x);
    if(finish<.08)bars=max(bars,1.-smoothstep(.017-fw.y*.5,.017+fw.y*.5,abs(q.y-.14)));
    else if(finish<.2)bars=0.;
    vec3 glass=mix(vec3(.019,.044,.056),vec3(.138,.26,.308),sash.y*sash.y);
    glass+=.046*smoothstep(.66,.69,sash.x*.56+sash.y)*(1.-smoothstep(.74,.76,sash.x*.56+sash.y));
    if(!isOrthographic){
     float closePane=1.-smoothstep(.012,.06,fw.y);
     float streak=smoothstep(.965,1.,sin(37.*sash.x+16.*sash.y));
     glass+=closePane*(.045*streak+.08*pow(sash.y,5.));
     glass*=1.-.3*closePane*smoothstep(.27,.4,max(q.x,q.y));
    }
    diffuseColor.rgb=mix(glass,diffuseColor.rgb,max(rim,bars*.77*(1.-smoothstep(.09,.26,fw.x))));
    }
   `)
   return
  }
  if(m!==masonry)return
  sheet??=ornaments()
  shader.uniforms.ornament={value:sheet}
  // Only the large faces of stone buildings need masonry. UVs are
  // derived from the instance dimensions, with no extra draw calls.
  shader.vertexShader='varying vec3 ashlar;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   ashlar=vec3(0.);
   if(lotIndex <= -50000.){
    float tile=-lotIndex-50000.;
    vec2 side=abs(normal.x)>.8?position.zy:position.xy;
    vec2 local=normal.y>.8?position.xz:side;
    ashlar=vec3((vec2(mod(tile,4.),2.-floor(tile*.25))+.5+local*.91)/vec2(4.,3.),tile==1.?3.:2.);
   }else if(lotIndex == -1.375){
    vec3 pt=(instanceMatrix*vec4(position,1.)).xyz;
    // Follow the ridge in local coordinates, even for rotated façades.
    float along=abs(normal.z)>.75?position.x*length(instanceMatrix[0].xyz):position.z*length(instanceMatrix[2].xyz);
    ashlar=vec3(along,pt.y,-1.);
   }else if(lotIndex == -1.25){
    vec3 local=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    ashlar=vec3(abs(normal.y)>.8?local.xz:(abs(normal.x)>.8?local.zy:local.xy),1.);
   }`)
  shader.fragmentShader='uniform sampler2D ornament; varying vec3 ashlar;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(ashlar.z<-.5){
    vec2 slates=ashlar.xy*vec2(6.,10.);
    float pixel=length(fwidth(slates));
    float fade=1.-smoothstep(.12,.39,pixel);
    slates.x+=floor(slates.y)*.5;
    vec2 joint=abs(fract(slates)-.5);
    float lip=smoothstep(.38-.5*pixel,.49+.5*pixel,joint.y);
    float variation=fract(dot(floor(slates),vec2(.437,.817)));
    diffuseColor.rgb*=1.+fade*.12*(variation-.5);
    diffuseColor.rgb*=1.+fade*(.17*fract(slates.y)-.24*lip-.11*smoothstep(.39,.5,joint.x));
   }else if(ashlar.z>1.5){
    vec2 px=fwidth(ashlar.xy)*vec2(512.,384.);
    vec3 panel=texture2D(ornament,ashlar.xy).rgb;
    if(ashlar.z>2.5 && length(ashlar.xy*vec2(4.,3.)-vec2(1.5,2.5))>.451)discard;
    diffuseColor.rgb=mix(panel,diffuseColor.rgb,smoothstep(9.,31.,max(px.x,px.y)));
   }else if(ashlar.z>.5){
    vec2 stoneUV=ashlar.xy*vec2(6.,13.);
    float pixel=length(fwidth(stoneUV));
    float fade=1.-smoothstep(.08,.32,pixel);
    stoneUV.x+=.5*mod(floor(stoneUV.y),2.);
    vec2 joints=abs(fract(stoneUV)-.5);
    float line=smoothstep(.435-pixel*.46,.50+pixel*.46,max(joints.x,joints.y));
    float fleck=fract(dot(floor(stoneUV),vec2(.731,.297)));
    diffuseColor.rgb*=1.+fade*(.108*(fleck-.5)-.19*line+.05*fract(stoneUV.y));
   }`)
 }
 masonry.customProgramCacheKey=()=>'monument'
 glazing.customProgramCacheKey=()=>'sash'
 leaves.customProgramCacheKey=()=>'leaves'
 stone.customProgramCacheKey=()=>'stone'
 function reshape(l){
  l.corners.forEach((v,j)=>{corners[8*l.i+2*j]=v.x;corners[8*l.i+2*j+1]=v.z})
  delta.needsUpdate=true
 }
 return Object.assign(warp,{masonry,glazing,leaves,stone,reshape,dispose(){delta.dispose();leaves.dispose();stone.dispose();sprigs?.dispose();glazing.dispose();sheet?.dispose();masonry.dispose()}})
}
