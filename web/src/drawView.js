import {isWaterway} from './waterways.js'
import {plotFrame,plotPlan,beds,luck} from './plotLife.js'
import {weatheredGLSL,weatherUniforms,glossOut} from './weathered.js'
import {paving} from './squarePaving.js'
import {plotBorder} from './plotBorder.js'
import {roadbed,embankment,timberSpan,onFoot,stepped,flight} from './earthworks.js'
import {apronFootprint,waterfront} from './shoreBuilding.js'
import * as T from 'three'
import {box,mix,distance,move,heading,turn,project} from './stroke.js'
import {roundabout} from './roundabouts.js'
import {network,ribbon,kerbShare,clearOf} from './junctions.js'
import {drawJunction,carriage,paveCode,liftOf,capDepth} from './junctionView.js'
import {isStreet} from './streets.js'
import {boreDeck,boreRuns,cuttings,drawBore} from './tunnels.js'
import {monumentSize} from './zones.js'
import {terrace} from './roadside.js'

// Persistent buffers, independent of the town's architectural batches.
export function hints(scene,sample,camp){
 const layers=[],color=new T.Color()
 function layer(line,opacity){
  const geo=new T.BufferGeometry()
  for(const key of ['position','color'])geo.setAttribute(key,new T.BufferAttribute(new Float32Array(3*4096),3).setUsage(T.DynamicDrawUsage))
  const opts={transparent:true,opacity,vertexColors:true,depthTest:false,depthWrite:false,side:T.DoubleSide}
  const mesh=line?new T.LineSegments(geo,new T.LineBasicMaterial(opts)):new T.Mesh(geo,new T.MeshBasicMaterial(opts))
  mesh.frustumCulled=false;mesh.renderOrder=20+layers.length;mesh.visible=false;scene.add(mesh)
  const data={geo,mesh,n:0}
  layers.push(data)
  return (p,y)=>{
   if(data.n===geo.attributes.position.count){
    geo.dispose()
    for(const key of ['position','color']){
     const old=geo.attributes[key],a=new Float32Array(old.array.length*2)
     a.set(old.array);geo.setAttribute(key,new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage))
    }
   }
   geo.attributes.position.setXYZ(data.n,p.x,y,p.z)
   geo.attributes.color.setXYZ(data.n++,color.r,color.g,color.b)
  }
 }
 const face=layer(false,.3),line=layer(true,.9)
 function show(d,id,grid){
  for(const l of layers)l.n=0
  const monument=d.projectPlan?.id==='monument'?monumentSize(d.projectPlan.width,d.projectPlan.depth).height:0
  const flat=d.projectPlan?.kind==='plaza'||isStreet(id)||isWaterway(id)||terrace(id)||['garden','pasture','marina'].includes(id)
  // Streets preview as a ribbon with its two edges; houses as boxes.
  // Problems are a soft red fill, never a mesh of thin red lines.
  function shape(q,tint,ghost=true,outline=true,levels=1,cell,building=false,wallHeight){
   const grade=cell?.graded&&roadbed(q,sample,cell.trestle&&grid.wet)
   const ground=(p,k)=>grade?grade[k===1||k===2?1:0]:sample(p.x,p.z)
   color.setHex(tint)
   let y=-Infinity
   for(const p of q)y=Math.max(y,sample(p.x,p.z))
   const h=flat&&!building||!ghost?0:monument||(id==='wall'?(wallHeight??(d.fortified?.78:.346)):.06+.5*levels)
   if(outline)for(let i=0;i<4;i++){
    const p=q[i],b=q[(i+1)%4],a=ground(p,i)+.035,c=ground(b,(i+1)%4)+.035
    if((flat&&!building||id==='wall'&&!wallHeight)&&(i===1||i===3))continue
    line(p,a);line(b,c)
    if(h){
     line(p,y+h);line(b,y+h)
     if(id!=='wall'||wallHeight){line(p,a);line(p,y+h)}
     face(p,a);face(b,c);face(b,y+h);face(p,a);face(b,y+h);face(p,y+h)
    }
   }
   for(const i of [0,1,2,2,3,0])face(q[i],h?y+h:ground(q[i],i)+.04)
  }
  const tint=d.error&&!d.bad.length?0xff7a5c:d.alternative?0xffcf5a:d.canal?0x7fdcec:0xfff1c4
  if(id==='wall'){
   const post=(p,t=0)=>{
    const size=d.fortified?.34:.21
    shape(box(p,t,size,size),0xffe9b0,true,true,1,false,false,d.fortified?.84:.46)
    color.setHex(0xfff5d2)
    const h=sample(p.x,p.z)+.046
    for(let j=0;j<24;j++){
     line(move(p,j*Math.PI/12,size*.96),h)
     line(move(p,(j+1)*Math.PI/12,size*.96),h)
    }
   }
   if(d.post)post(d.post)
   else if(d.good.length){
    const a=d.good[0],b=d.good.at(-1)
    post(mix(a[0],a[3]),heading(a[0],a[1]))
    post(mix(b[1],b[2]),heading(b[0],b[1]))
   }
  }
  if(d.island){
   const {p,r,island,lanes}=d.island
   const edge=(a,b)=>{line(a,sample(a.x,a.z)+.09);line(b,sample(b.x,b.z)+.09)}
   color.setHex(0xffefb4)
   for(let k=0;k<48;k++){
    const t=k*Math.PI/24,u=(k+1)*Math.PI/24
    const a=move(p,t,r),b=move(p,u,r),c=move(p,u,island),e=move(p,t,island)
    for(const v of [a,b,c,a,c,e])face(v,sample(v.x,v.z)+.08)
    edge(a,b);edge(c,e)
    if(lanes===2&&k%2===0)edge(mix(a,e),mix(b,c))
   }
  }
  if(d.square){
   const o=d.square,y=p=>sample(p.x,p.z)+.06
   color.setHex(0xffedbb)
   for(let j=0;j<36;j++){
    const a=move(o,j*Math.PI/18,o.r+.1),b=move(o,(j+1)*Math.PI/18,o.r+.1)
    face(o,y(o));face(b,y(b));face(a,y(a));line(a,y(a));line(b,y(b))
   }
  }
  for(const {q,h} of d.refit??[])shape(q,0xffedbb,true,true,h,false,true)
  for(const q of d.cursor??[])shape(q,0xfff1c4,true,true)
  const cells=Object.values(d.patch??{})
  const plot=flat&&d.area&&!d.error&&!d.bad.length
  d.good.forEach((q,k)=>shape(q,d.under?.has(q)?0x9b8f80:tint,true,!plot&&!d.error,cells[k]?.h,cells[k]))
  if(plot){
   const {width:w,depth:h}=d.area
   color.setHex(d.snap?0x88ffec:0xffefac)
   d.good.forEach((q,k)=>{
    for(const [j,outer] of [k<w,k%w===w-1,k>=w*(h-1),k%w===0].entries()){
     if(outer)for(const p of [q[j],q[(j+1)%4]])line(p,sample(p.x,p.z)+.055)
    }
   })
  }
  if(d.under){
   const bays=[...d.under],entry=bays[0],exit=bays.at(-1)
   color.setHex(0xffe29d)
   const mark=p=>line(p,sample(p.x,p.z)+.09)
   for(const q of bays){
    const a=mix(q[0],q[3]),b=mix(q[1],q[2])
    mark(mix(a,b,.15));mark(mix(a,b,.85))
   }
   for(const [a,b] of [[entry[0],entry[3]],[exit[1],exit[2]]]){
    const m=mix(a,b),r=distance(a,b)*.64
    for(let k=0;k<24;k++){mark(move(m,k*Math.PI/12,r));mark(move(m,(k+1)*Math.PI/12,r))}
   }
  }
  if(d.place)for(const {strip} of paving(grid,d.good[0]))shape(strip,tint,false,false)
  for(const [k,c] of cells.entries())if(c.apron&&d.good[k]){
   const q=d.good[k],{sides,pier}=waterfront(camp,q,c.apron,grid.space)
   for(const edge of sides)shape(apronFootprint(q,edge),0xffd897,false,true)
   if(pier)shape(box(mix(pier.a,pier.b),heading(pier.a,pier.b),distance(pier.a,pier.b),.255),0xffd897,false,true)
  }
  for(const q of d.context??[])shape(q,0xfff1c4,true,false)
  for(const q of d.bad)shape(q,0xff5a3c,true,false)
  for(const i of d.remove)shape(grid.lots[i].corners,0xeb966e,false,false)
  // A refused stroke with nothing to show is a soft band, never a bare
  // wire.
  if(d.error&&!d.hint&&!d.good.length&&!d.bad.length&&d.path.length>1){
   color.setHex(0xff7a5c)
   for(let i=1;i<d.path.length;i++){
    const a=d.path[i-1],b=d.path[i],t=heading(a,b)+Math.PI/2,o=.18
    const q=[move(a,t,-o),move(b,t,-o),move(b,t,o),move(a,t,o)]
    for(const k of [0,1,2,2,3,0])face(q[k],sample(q[k].x,q[k].z)+.04)
   }
  }else if(!plot&&(!flat||!isStreet(id))){
   color.setHex(d.snap?0x88ffec:0xffefac)
   for(let i=1;i<d.path.length;i++)for(const p of [d.path[i-1],d.path[i]])line(p,sample(p.x,p.z)+.058)
  }
  for(const {geo,mesh,n} of layers){
   mesh.visible=!!n;geo.setDrawRange(0,n)
   for(const attr of Object.values(geo.attributes)){
    attr.clearUpdateRanges();attr.addUpdateRange(0,n*3);attr.needsUpdate=true
   }
  }
 }
 return {show,hide(){for(const l of layers)l.mesh.visible=false},dispose(){for(const l of layers){l.geo.dispose();l.mesh.material.dispose()}}}
}

// Free streets as continuous ribbons: a pavement band, then the
// carriageway above it. Each one stops at the outline of its junctions.
const paveGLSL=`
varying vec3 vPave,vGround;
float paveHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 setts(vec2 p,vec2 scale,vec3 base,float depth){
 vec2 s=p*scale;
 s.x+=.5*mod(floor(s.y),2.);
 float fade=depth*(1.-smoothstep(.3,.85,max(fwidth(s.x),fwidth(s.y))));
 float stone=paveHash(floor(s));
 vec2 e=abs(fract(s)-.5);
 float mortar=smoothstep(.421,.492,max(e.x,e.y));
 return base*(1.+fade*((stone-.5)*.23-.26*mortar+.08*(fract(s.y)-.5)));
}
// Pocket gardens carry the distance to their edge in v.x and a palette
// seed in v.y: a flower bed, a stone edging, then lawn, setts or gravel.
vec3 bed(vec2 p,float seed,float near){
 vec2 s=p*17.,cell=floor(s);
 float h=paveHash(cell),k=fract(h*7.3+seed);
 vec3 leaf=mix(vec3(.10,.17,.045),vec3(.21,.31,.085),h);
 vec3 a=k<.34?vec3(.80,.16,.24):k<.67?vec3(.93,.62,.13):vec3(.86,.80,.72);
 a=mix(a,vec3(.47,.25,.66),step(.5,fract(seed*3.7))*step(k,.34));
 float dot2=1.-smoothstep(.22,.4,length(fract(s)-.5-(vec2(h,k)-.5)*.3));
 return mix(leaf,mix(mix(leaf,a,.42),mix(leaf,a,dot2),near),step(.36,h));
}
vec3 planted(vec3 c,vec3 v,int kind){
 vec2 p=vGround.xz;
 float near=1.-smoothstep(.3,.9,max(fwidth(p.x),fwidth(p.y))*17.);
 float e=v.x+.012*sin(p.x*7.+p.y*5.)*step(.04,v.x),w=max(fwidth(v.x),.002);
 float grain=paveHash(floor(p*60.))-.5,patch2=sin(p.x*2.1+sin(p.y*1.7))*sin(p.y*2.3);
 if(kind==13){
  vec3 s=setts(mat2(.8,.6,-.6,.8)*p,vec2(13.,13.),c,.9);
  return mix(setts(vec2(p.x+p.y,e)*vec2(1.,1.),vec2(9.,14.),c*1.13,.9),s,smoothstep(.085-w,.085+w,e));
 }
 vec3 ground=c*(1.+.07*patch2+.12*grain*near);
 if(kind==15)ground=c*(1.+.05*sin((e+.02*patch2)*150.)*near+.2*grain*near);
 float wild=step(kind==14?.87:.965,paveHash(floor(p*11.)))*(1.-smoothstep(.12,.24,length(fract(p*11.)-.5)));
 vec3 bloom=paveHash(floor(p*11.)+3.)<.5?vec3(.9,.86,.74):vec3(.86,.56,.2);
 if(kind!=15)ground=mix(ground,bloom,wild*near);
 if(kind==14)return mix(ground*.8,ground,smoothstep(0.,.12,e));
 vec3 edge=setts(vec2(p.x+p.y,0.)+.5,vec2(11.,1.),vec3(.52,.47,.39),.7);
 vec3 col=mix(bed(p,v.y,near),edge,smoothstep(.115-w,.115+w,e));
 return mix(col,ground,smoothstep(.142-w,.142+w,e));
}
vec3 paved(vec3 c,vec3 v){
 int kind=int(v.z+.5);
 if(kind>=12)return planted(c,v,kind);
 vec2 p=v.xy;
 if(kind==1){
  float g=paveHash(floor(p*36.));
  float fade=1.-smoothstep(.3,.85,fwidth(p.x*36.));
  return c*(1.+fade*(.1*(g-.5)+.05*sin(p.x*23.+p.y*17.)));
 }
 if(kind==2)return setts(mat2(.707,.707,-.707,.707)*p,vec2(10.,20.),c,1.);
 if(kind==3||kind==5)return setts(p,vec2(6.,9.),c,1.);
 if(kind==4)return setts(p,vec2(11.,16.),c,.46);
 if(kind==6)return setts(p,vec2(4.,4.),c,.6);
 if(kind==8)return setts(p,vec2(9.,9.),c,.9);
 if(kind==10)return setts(p,vec2(24.,32.),c,.92);
 if(kind==11){
  vec2 board=p*vec2(3.,32.);
  float fade=1.-smoothstep(.3,.95,fwidth(board.y));
  float grain=sin(board.y*29.+sin(board.x*2.5)+paveHash(floor(board))*5.);
  return setts(p,vec2(3.,32.),c,1.1)*(1.+.035*grain*fade);
 }
 if(kind==9)return setts(p,vec2(8.,8.),c,.8);
 return c;
}
`
// Rain and snow on a drawn surface. `at` names its world position varying.
export function exposed(shader,paint,at,paved='0.'){
 weatherUniforms(shader,paint)
 shader.fragmentShader=weatheredGLSL+shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
  diffuseColor.rgb=weathered(diffuseColor.rgb,${at},abs(transformDirectionByInverseViewMatrix(normal,viewMatrix).y),${paved});
 `).replace('#include <dithering_fragment>',glossOut)
}
const streetMats=new WeakMap()
export function streetMaterial(base){
 let m=streetMats.get(base)
 if(m)return m
 m=base.clone()
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec3 pave;\nvarying vec3 vPave,vGround;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vPave=pave;vGround=position;')
  shader.fragmentShader=paveGLSL+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=paved(diffuseColor.rgb,vPave);')
  if(base.paint)exposed(shader,base.paint,'vGround','vPave.z>11.5&&vPave.z<12.5||vPave.z>13.5?0.:1.')
 }
 m.customProgramCacheKey=()=>'street-paving'
 base.addEventListener('dispose',()=>m.dispose())
 streetMats.set(base,m)
 return m
}
// Distance along each chain of street lots, so paving runs on without a
// seam where two lots meet, whichever way each one was drawn.
function chainLength(grid,cells,roads){
 const ends=new Map(),out=new Map(),key=p=>Math.round(p.x*200)+','+Math.round(p.z*200)
 const mids=i=>{const c=grid.lots[i].corners;return [mix(c[0],c[3]),mix(c[1],c[2])]}
 for(const i of roads)mids(i).forEach((p,end)=>{const k=key(p);if(!ends.has(k))ends.set(k,[]);ends.get(k).push([i,end])})
 const step=(from,p,skip)=>(ends.get(key(p))??[]).find(([j])=>j!==from&&!skip.has(j)&&cells[j].id===cells[from].id)
 for(const i of roads){
  if(out.has(i))continue
  let cur=i,end=0
  const seen=new Set([i])
  for(let g=0;g<4096;g++){
   const next=step(cur,mids(cur)[end],seen)
   if(!next)break
   seen.add(next[0]);cur=next[0];end=1-next[1]
  }
  let s=0
  for(let g=0;g<4096&&cur!=null;g++){
   const m=mids(cur),span=distance(m[0],m[1])
   out.set(cur,end===0?{s0:s,dir:1}:{s0:s+span,dir:-1})
   s+=span
   const next=step(cur,m[1-end],out)
   if(!next)break
   cur=next[0];end=next[1]
  }
 }
 return out
}
// The surface of a whole town takes two steps, so that a large one spreads
// them over two frames. The former mesh stays until the new one is ready.
export function roadSurface(...args){
 const steps=roadSteps(...args)
 while(!steps.next().done);
}
export function* roadSteps(grid,cells,sample,material,parent,added,squares,timber){
 const vertices=[],colors=[],paves=[],color=new T.Color()
 let code=0
 // Without street coordinates a vertex carries its world position, so
 // squares and corners keep a stone pattern too.
 const emit=(p,lift,ps=p.x,pt=p.z,base=sample(p.x,p.z))=>{vertices.push(p.x,base+lift,p.z);colors.push(color.r,color.g,color.b);paves.push(ps,pt,code)}
 const tri=(a,b,c,lift)=>{emit(a,lift);emit(c,lift);emit(b,lift)}
 const count=added?added.length:grid.lots.length-grid.base
 const roads=[]
 for(let k=0;k<count;k++){
  const i=added?added[k]:grid.base+k
  const l=grid.lots[i],c=cells[i]
  if(c&&isStreet(c.id)&&l?.free)roads.push(i)
 }
 const along=chainLength(grid,cells,roads)
 const at3=(x,y,z)=>{vertices.push(x,y,z);colors.push(color.r,color.g,color.b);paves.push(x,z,0)}
 const wall3=(ps,tint)=>{
  color.setHex(tint)
  for(let k=1;k+1<ps.length;k++)for(const p of [ps[0],ps[k],ps[k+1],ps[0],ps[k+1],ps[k]])at3(...p)
 }
 // Fresh plots are first laid as they are. The full pass a moment later
 // fits their ends to the streets around.
 const plan=added?null:network(grid,cells,squares),level=[],beams=[]
 for(const i of roads){
  const l=grid.lots[i],c=cells[i]
  if(c.plaza){
   color.setHex(carriage(c.id));code=paveCode[c.id]
   const pave=([a,b,c,d])=>{tri(a,b,c,.039);tri(a,c,d,.039)}
   pave(l.corners)
   for(const p of l.paving??[])if(!p.plaza||i<p.i)pave(p.strip)
   code=0
   continue
  }
  const [a,b,d,e]=l.corners
  // Two streets of one kind lying side by side never share a level.
  const lift=liftOf(c.id)+(i%5)*.00035,{at,span,bent,w0,w1}=ribbon(l)
  const {s0,dir}=along.get(i)??{s0:0,dir:1}
  const deck=c.tunnel?boreDeck(grid,cells,i,sample):c.graded&&roadbed(l.corners,sample,c.trestle&&grid.wet)
  // The parts of this plot outside the junctions.
  const open=[]
  let from=0
  for(const [u,v] of plan?.cover.get(i)??[]){if(u-from>1e-3)open.push([from,u]);from=v}
  if(1-from>1e-3)open.push([from,1])
  if(c.trestle&&timber)beams.push(()=>timberSpan(at,deck,grid,l,timber.put,timber.landings.get(i),timber.quays))
  if(deck&&!c.trestle&&!c.tunnel&&(plan||!l.links?.length))for(const [u0,u1] of open)
   embankment((u,v)=>at(u0+(u1-u0)*u,v),[u0,u1].map(u=>deck[0]+(deck[1]-deck[0])*u),sample,wall3,Math.max(1,Math.ceil((u1-u0)*span*(bent?6:3))))
  const strip=(a,b,y,tint,kind=0,short=0)=>{
   color.setHex(tint);code=kind
   const put=(u,v)=>emit(at(u,v),y,(v*2-1)*(w0+(w1-w0)*u)*dir,s0+dir*u*span,deck?deck[0]+u*(deck[1]-deck[0]):undefined)
   for(const [lo,hi] of open){
    const u0=short&&lo>0?lo+short/span:lo,u1=short&&hi<1?hi-short/span:hi
    if(u1-u0<1e-3||short&&(lo>0||hi<1)&&(u1-u0)*span<.45)continue
    const steps=Math.max(1,Math.ceil((u1-u0)*span*(bent?6:3)))
    for(let k=0;k<steps;k++){
     const u=u0+(u1-u0)*k/steps,v=u0+(u1-u0)*(k+1)/steps
     for(const [p,q] of [[u,a],[u,b],[v,b],[u,a],[v,b],[v,a]])put(p,q)
    }
   }
   code=0
  }
  if(deck&&onFoot(c.id)&&!c.trestle&&stepped(deck,l.corners,.17)){
   const tread=([a,b,d,e],y,tint)=>{color.setHex(tint);code=0;for(const p of [a,d,b,a,e,d])at3(p.x,y,p.z)}
   for(const range of open)flight(at,deck,range,{tread,wall:wall3,colors:c.id==='path'?[0xc9a677,0xc09b6b,0x8a6a45]:[0xcdc3b1,0xc4b9a6,0x9d917d]})
   continue
  }
  const w=c.trestle?Math.max(.135,kerbShare(c.id)):kerbShare(c.id)
  if(c.trestle)strip(0,1,.026,0xc09362,11)
  else if(w)strip(0,1,.021,c.id==='path'?0xb29b73:0xd1c1a5,c.id==='path'?1:9)
  strip(w,1-w,lift,c.profile===3&&c.id==='pedestrian'?0xc3b59a:carriage(c.id),paveCode[c.id]??3)
  if(w>.1){
   // A thin kerb stone line on each side.
   strip(w-.012,w,.03,0xe9e0cc);strip(1-w,1-w+.012,.03,0xe9e0cc)
  }
  // The planted median leaves an island where people cross.
  if(c.id==='boulevard')strip(.435,.565,lift+.006,c.profile===2?0xa87560:0x7f995d,0,c.profile===2?0:.3)
 }
 // The hill opens over the cuttings of every tunnel, then their walls,
 // arches and vaults join the mesh of the street.
 const bores=added&&!added.some(i=>cells[i]?.tunnel)?null:boreRuns(grid,cells,sample)
 if(bores){
  code=0
  for(const run of bores)drawBore(run,sample,wall3)
  material.paint?.carve?.(cuttings(bores,sample))
 }
 if(plan)yield
 for(const lay of beams)lay()
 if(plan){
  const pen={ink:(tint,kind)=>{color.setHex(tint);code=kind},vertex:emit,wall:wall3,
   even:on=>{if(on)level.push([vertices.length/3,0]);else if(level.at(-1)?.[1]===0)level.at(-1)[1]=vertices.length/3}}
  for(const node of plan.nodes)drawJunction(node,{pen,sample,grid,along})
  code=0
  // The paving of squares and roundabouts lies on top.
  for(const node of plan.rings){
   const joint=plan.nodes.find(n=>n.square===node),ring=roundabout(node.r,node.arms)
   const r=joint&&!ring?Math.min(node.r,joint.clear-.015):node.r
   if(r<.3)continue
   const o=node.p
   const band=(lo,hi,tint,y,kind=0,include=null)=>{
    color.setHex(tint);code=kind
    for(let k=0;k<64;k++){
     if(include&&!include(k))continue
     const t=k*Math.PI/32,u=t+Math.PI/32
     const a=move(o,t,lo),b=move(o,t,hi),c=move(o,u,hi),d=move(o,u,lo)
     tri(a,b,c,y);if(lo)tri(a,c,d,y)
    }
    code=0
   }
   if(!ring){band(r-.05,r,0xd9cbb6,.0555,9);band(0,r-.05,0xc4b8a2,.055,8);continue}
   const {island,cycle,lanes,width}=ring
   band(island-.05,r,cycle?0xb47964:0x9d9485,.06,cycle?0:3)
   if(lanes===2)band(r-width/2-.014,r-width/2+.014,0xfbf4db,.07,0,k=>k%4<2)
   band(0,island+.02,0xe8daca,.071,9)
   band(0,island-.05,0x87a956,.079)
  }
  ends()
 }
 // A dead end closes with a kerb as wide as its street.
 function ends(){
  for(const i of roads){
   const c=cells[i],l=grid.lots[i]
   if(c.tunnel||c.plaza||c.trestle)continue
   const hidden=plan.cover.get(i),{at,w0,w1}=ribbon(l),share=1-2*kerbShare(c.id)
   for(const side of [0,2]){
    if(l.neighbors[side]>=0&&isStreet(cells[l.neighbors[side]]?.id))continue
    if(hidden?.some(([u,v])=>side?u<.02:v>.98))continue
    const u=side?0:1,m=at(u,.5),w=side?w0:w1,t=heading(at(u?0:1,.5),m),k=w*(1-share)
    const touching=p=>grid.space.near(p,o=>o.road&&o.l!==l&&!o.cell.tunnel&&o.q.every((a,j)=>{const b=o.q[(j+1)%4];return (b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)>-.02*distance(a,b)}))
    if(touching(m))continue
    const edge=at(u,1),normal=heading(at(u,.5),edge)
    const depth=capDepth(m,t,w,k,ps=>clearOf(grid.space,ps)&&!ps.some(p=>grid.wet?.(p.x,p.z)||touching(p)||touching(move(p,t,.32))))
    if(!depth)continue
    const arc=(w,d)=>Array.from({length:17},(_,j)=>{const a=-Math.PI/2+j*Math.PI/16;return move(move(m,normal,w*Math.sin(a)),t,d*Math.cos(a))})
    const outer=arc(w,depth),inner=arc(w*share,Math.max(.001,depth-k))
    const level=c.graded?roadbed(l.corners,sample)[side===0?1:0]:undefined
    if(level!=null)embankment((s,v)=>v?m:outer[Math.round(s*16)],[level,level],sample,wall3,8,true)
    for(const [ps,tint,y,kind] of [[outer,c.id==='path'?0xb29b73:0xd1c1a5,.021,c.id==='path'?1:9],[inner,carriage(c.id),liftOf(c.id),paveCode[c.id]??3]]){
     color.setHex(tint);code=kind
     for(let j=1;j<ps.length;j++){
      const [p,q]=(ps[j-1].x-m.x)*(ps[j].z-m.z)>(ps[j-1].z-m.z)*(ps[j].x-m.x)?[ps[j-1],ps[j]]:[ps[j],ps[j-1]]
      for(const v of [m,q,p])emit(v,y,v.x,v.z,level)
     }
    }
    code=0
   }
  }
 }
 if(!vertices.length)return
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('pave',new T.Float32BufferAttribute(paves,3))
 geo.computeVertexNormals()
 // A sloping junction catches the light as one surface, without facets.
 for(const [from,to] of level)for(let k=from;k<to;k++)geo.attributes.normal.setXYZ(k,0,1,0)
 const road=new T.Mesh(geo,streetMaterial(material))
 road.receiveShadow=true;parent.add(road)
}

// A first-use illustration never captures a finger or changes the model.
export function demonstrate(root,canvas,browser=globalThis){
 if(browser.matchMedia('(prefers-reduced-motion: reduce)').matches)return
 try{
  const store=browser.location.search.includes('essai')?browser.sessionStorage:browser.localStorage
  if(store.getItem('plop.firstStroke'))return
  store.setItem('plop.firstStroke','1')
 }catch{return} // A full store must not prevent opening a town.
 const demo=document.createElement('div')
 demo.className='stroke-demo'
 demo.setAttribute('aria-hidden','true')
 demo.innerHTML='<svg width="184" height="86" viewBox="0 0 184 86"><path d="M10 52 Q80 -5 166 36" stroke-dasharray="180" stroke-width="5" fill="none" stroke="currentColor"/><path d="M3 25V4q3-5 6 0v11q3-4 6 0 4-2 6 2 6-2 6 4v10l-5 9H7L-4 25Q-4 19 3 25Z" stroke="currentColor" stroke-width="2" fill="#255649"/></svg>'
 root.append(demo)
 const done=()=>{demo.remove();canvas.removeEventListener('pointerdown',done)}
 canvas.addEventListener('pointerdown',done)
 demo.onanimationend=done
 return done
}

// Gardens behind and in front of free houses: lawn, low hedges along
// their sides, and here and there a small tree. A shared court is one
// lawn with a tree in the middle and no hedge across it.
export function yardSurface(yards,sample,material,parent){
 const vertices=[],colors=[],color=new T.Color()
 const emit=(x,y,z)=>{vertices.push(x,y,z);colors.push(color.r,color.g,color.b)}
 const ground=p=>sample(p.x,p.z)
 const quad=(q,lift)=>{for(const k of [0,2,1,0,3,2])emit(q[k].x,ground(q[k])+lift,q[k].z)}
 const wall=(a,b,h,w)=>{
  const t=heading(a,b)+Math.PI/2,o={x:Math.cos(t)*w/2,z:Math.sin(t)*w/2}
  const ya=ground(a),yb=ground(b)
  const A={x:a.x-o.x,z:a.z-o.z},B={x:b.x-o.x,z:b.z-o.z},C={x:b.x+o.x,z:b.z+o.z},D={x:a.x+o.x,z:a.z+o.z}
  for(const [p,q,yp,yq] of [[A,B,ya,yb],[C,D,yb,ya],[B,C,yb,yb],[D,A,ya,ya]]){
   emit(p.x,yp+.01,p.z);emit(q.x,yq+.01,q.z);emit(q.x,yq+h,q.z)
   emit(p.x,yp+.01,p.z);emit(q.x,yq+h,q.z);emit(p.x,yp+h,p.z)
  }
  for(const [p,q,r] of [[A,B,C],[A,C,D]])for(const v of [p,r,q])emit(v.x,(v===A||v===D?ya:yb)+h,v.z)
 }
 const tree=(p,r)=>{
  const y=ground(p)
  color.setHex(0x6b5034);wall(move(p,0,-.012),move(p,0,.012),r*1.4,.024)
  color.setHex(0x557a3a)
  const top=y+r*2.4,mid=y+r*1.5,low=y+r*.75
  const ring=[0,1,2,3,4,5].map(k=>({x:p.x+Math.cos(k*Math.PI/3)*r,z:p.z+Math.sin(k*Math.PI/3)*r}))
  for(let k=0;k<6;k++){
   const a=ring[k],b=ring[(k+1)%6]
   emit(p.x,top,p.z);emit(b.x,mid,b.z);emit(a.x,mid,a.z)
   emit(p.x,low,p.z);emit(a.x,mid,a.z);emit(b.x,mid,b.z)
  }
 }
 const hash=i=>((i*2654435761)>>>0)%97
 // Use the street shader for small setts or planks without one mesh
 // per stone. Project in facade coordinates so the pattern keeps its scale.
 const paving=[]
 for(const {quad:q} of yards.paving??[]){
  const wood=yards.material==='wood',t=heading(q[0],q[1])
  const x=Math.cos(t),z=Math.sin(t)
  color.setHex(wood?0xb68a61:0xbab1a3)
  for(const k of [0,2,1,0,3,2]){
   const v=q[k]
   emit(v.x,ground(v)+.014,v.z)
   paving.push(v.x*x+v.z*z,v.z*x-v.x*z,wood?11:10)
  }
 }
 // Back lanes: worn concrete behind a plex, some with a planted middle, and a
 // plain gravel path between ordinary gardens.
 const surface=(q,lift,kind,tint)=>{
  const t=heading(q[0],q[1]),x=Math.cos(t),z=Math.sin(t)
  color.setHex(tint)
  for(const k of [0,2,1,0,3,2]){
   const v=q[k]
   emit(v.x,ground(v)+lift,v.z)
   paving.push(v.x*x+v.z*z,v.z*x-v.x*z,kind)
  }
 }
 for(const {quad:[a,b,c,d],alley,facing} of yards.lanes??[]){
  surface([a,b,c,d],.013,1,alley?0x9b9890:0xbfae8c)
  if(!alley||hash(Math.round((a.z+d.z)*2)+7)>58)continue
  const [u,v]=facing?[.72,1]:[.4,.6]
  surface([mix(a,d,u),mix(b,c,u),mix(b,c,v),mix(a,d,v)],.018,0,0x809c52)
 }
 // What each garden is made of, zone by zone.
 for(const p of yards.plots){
  if(p.court==='shared')continue
  const f=plotFrame(p)
  for(const z of plotPlan(p.i,p.depth??f.D,yards.trees!==false)){
   const strip=(u0,u1,v0,v1)=>[f.at(u0,v0),f.at(u1,v0),f.at(u1,v1),f.at(u0,v1)]
   if(z.kind==='terrace'){
    const deck=luck(p.i,40)<.5
    surface(strip(.03,.97,z.from,z.to-(z.to<1?0:.03)),.019,deck?11:10,deck?[0xb08a60,0x9d7b58,0xc09a6c][p.i%3]:[0xbdb4a5,0xa9a49b,0xc5ab8e][p.i%3])
   }else if(z.kind==='potager')surface(strip(.04,.96,z.from+.02,z.to-.03),.017,1,0xb59f78)
  }
 }
 for(const p of yards.plots){
  const shared=p.court==='shared'
  color.setHex(shared?0x96b26a:[0x8cb35f,0x95ba66,0x86ad5b][hash(p.i)%3])
  quad(p.quad,.014)
  color.setHex(0x4f6f34)
  if(!shared){
   const [b0,b1,g1,g0]=p.quad
   if(p.alley){
    // Board fences, with a gate to the lane.
    const boards=[0x8d6c4a,0x9c8464,0x74695c,0x7c8a78],gate=.3+.4*luck(p.i,41)
    color.setHex(boards[Math.floor(luck(p.i,42)*4)])
    wall(b1,g1,.12,.014)
    if(p.court!=='joined'){
     wall(g1,mix(g1,g0,gate-.08),.13,.014);wall(mix(g1,g0,gate+.08),g0,.13,.014)
     color.setHex([0x6b3a2c,0x33525c,0x4e5b3a,0x5a4634][p.i%4]);wall(mix(g1,g0,gate-.075),mix(g1,g0,gate+.075),.115,.01)
    }
   }else{
    wall(b1,g1,.07,.035)
    wall(g0,b0,.07,.035)
    if(p.court!=='joined')wall(g1,g0,.07,.035)
   }
   const f=plotFrame(p)
   for(const z of plotPlan(p.i,p.depth??f.D,yards.trees!==false))if(z.kind==='potager')for(const b of beds(f,z)){
    const q=[f.at(b.u0,b.v0),f.at(b.u1,b.v0),f.at(b.u1,b.v1),f.at(b.u0,b.v1)]
    color.setHex(0x5b412c);quad(q,.032)
    color.setHex(0x9a7650);for(let k=0;k<4;k++)wall(q[k],q[(k+1)%4],.04,.012)
   }
  }
 }
 // A stone forecourt with a raised two-tier basin. The surround and
 // paths follow the terrain. Each water surface stays horizontal.
 for(const c of yards.courts){
  if(c.kind!=='shared'||c.clear===false)continue
  if(!c.lots){if(yards.trees!==false)tree(c,.16);continue}
  const y=ground(c),r=c.radius,n=24
  const slab=(radius,low,high,tint,follow=false)=>{
   color.setHex(tint)
   for(let j=0;j<n;j++){
    const a=move(c,2*Math.PI*j/n,radius),b=move(c,2*Math.PI*(j+1)/n,radius)
    const ya=follow?ground(a):y,yb=follow?ground(b):y
    emit(c.x,y+high,c.z);emit(b.x,yb+high,b.z);emit(a.x,ya+high,a.z)
    if(high===low)continue
    for(const [p,h] of [[a,ya+low],[a,ya+high],[b,yb+high],[a,ya+low],[b,yb+high],[b,yb+low]])emit(p.x,h,p.z)
   }
  }
  const inner=Math.min(r*.58,1.05)
  color.setHex(0xd8c9aa)
  for(const f of c.entries){
   const t=heading(c,f)
   quad([move(c,t-1.571,.085),move(f,t-1.571,.085),move(f,t+1.571,.085),move(c,t+1.571,.085)],.021)
  }
  slab(inner,.024,.024,0xa99c82,true)
  slab(inner*.92,.027,.027,0xe0d2b6,true)
  if(r<.78||Math.abs(ground(move(c,0,.4))-ground(move(c,0,-.4)))>.12)continue
  const w=Math.min(.32,inner*.55)
  slab(w+.04,-.045,.06,0xb7a589)
  slab(w,.06,.123,0xf1dfbc)
  slab(w-.035,.124,.129,0x59acbd)
  slab(.045,.13,.26,0xe5d0ac)
  slab(.13,.26,.29,0xc2a783)
  slab(.11,.29,.297,0x81cbd4)
  slab(.022,.297,.37,0xb6e4ef)
  if(yards.trees!==false&&r>1.25)for(let i=0;i<4;i++)tree(move(c,heading(c,c.entries[0])+(i+.5)*Math.PI/2,r*.8),.15)
 }
 // Front gardens: a paved path to the door, low box hedges along the
 // pavement with a gap for the path, flower beds under the windows and,
 // now and then, a small wooden terrace.
 const flowers=[0xe0546b,0xf2c14e,0xf6f1e7,0xc77dd1,0xff8a5b,0xe9a0b8]
 for(const f of yards.fronts){
  const [K1,K0,F0,F1]=f.quad
  const at=(u,v)=>mix(mix(K0,K1,u),mix(F0,F1,u),v)
  const patch=(u0,u1,v0,v1,lift)=>quad([at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)],lift)
  const h=hash(f.i)
  color.setHex(0x86ad5b);quad(f.quad,.014)
  color.setHex(0xcbbfa8);patch(.42,.58,0,1,.02)
  color.setHex(0x4f6f34)
  wall(at(.01,.03),at(.4,.03),.05,.03);wall(at(.6,.03),at(.99,.03),.05,.03)
  wall(at(.01,.03),at(.01,.97),.05,.03)
  const deck=h%4===0
  const beds=deck?[[.06,.36]]:[[.06,.36],[.64,.94]]
  for(const [u0,u1] of beds){
   color.setHex(0x6b4a32);patch(u0,u1,.6,.93,.018)
   color.setHex(0x557a3a)
   wall(at(u0,.6),at(u1,.6),.03,.02)
   for(let k=0;k<6;k++){
    color.setHex(flowers[(h+k*7)%flowers.length])
    const p=at(u0+(u1-u0)*(k+.5)/6,.72+.1*((k+h)%2))
    wall(p,move(p,heading(K0,K1),.03),.045,.035)
   }
  }
  if(deck){
   color.setHex(0x9a6b43);patch(.62,.95,.52,.97,.03)
   color.setHex(0x7d5434)
   for(let k=1;k<4;k++)patch(.62,.95,.52+k*.1125-.006,.52+k*.1125+.006,.032)
  }
 }
 for(const edge of yards.borders??[])plotBorder(edge,sample,color,emit)
 if(!vertices.length)return
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 if(paving.length){
  const attr=new Float32Array(vertices.length)
  attr.set(paving)
  geo.setAttribute('pave',new T.BufferAttribute(attr,3))
 }
 const mesh=new T.Mesh(geo,paving.length?streetMaterial(material):material)
 mesh.receiveShadow=true;mesh.castShadow=true
 parent.add(mesh)
 return mesh
}
