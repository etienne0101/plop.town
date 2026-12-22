import {paving} from './squarePaving.js'
import {plotBorder} from './plotBorder.js'
import {roadbed,embankment,timberSpan} from './earthworks.js'
import {apronFootprint,waterfront} from './shoreBuilding.js'
import * as T from 'three'
import {box,mix,distance,move,heading,turn,project} from './stroke.js'
import {kerbFillets,squareNodes,roundabout} from './streetNet.js'
import {crossings} from './footprints.js'
import {ringAt} from './roundabouts.js'
import {flares,clearOf} from './flares.js'
import {isStreet} from './streets.js'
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
  const flat=d.projectPlan?.kind==='plaza'||isStreet(id)||terrace(id)||['garden','pasture','marina'].includes(id)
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
  const tint=d.error&&!d.bad.length?0xff7a5c:d.alternative?0xffcf5a:0xfff1c4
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
// carriageway above it. Where streets meet, the upper carriageway covers
// the kerb of the other one and a small arc rounds each corner. A long
// dead end gets a turning circle when there is room for it.
const rank={path:0,cycleway:1,pedestrian:2,roman:3,avenue:4,boulevard:5}
const kerbShare=id=>id==='path'?.04:id==='pedestrian'?0:.17
function carriage(id){return {path:0xcdb18a,cycleway:0xa87560,pedestrian:0xbab3a8,roman:0xa8a094,avenue:0xd1b892}[id]??0x9c9689}
// Stone patterns follow each street: courses run across the carriageway
// and keep their rhythm around bends and from one lot to the next.
const paveCode={path:1,pedestrian:2,roman:3,avenue:4,boulevard:5,cycleway:6}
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
const streetMats=new WeakMap()
export function streetMaterial(base){
 let m=streetMats.get(base)
 if(m)return m
 m=base.clone()
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec3 pave;\nvarying vec3 vPave,vGround;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vPave=pave;vGround=position;')
  shader.fragmentShader=paveGLSL+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=paved(diffuseColor.rgb,vPave);')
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
export function roadSurface(grid,cells,sample,material,parent,added,squares={},timber){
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
 // A tunnel mouth: a stone headwall with a dark arched opening, at each
 // end where the street enters the hill.
 const at3=(x,y,z)=>{vertices.push(x,y,z);colors.push(color.r,color.g,color.b);paves.push(x,z,0)}
 const wall3=(ps,tint)=>{
  color.setHex(tint)
  for(let k=1;k+1<ps.length;k++)for(const p of [ps[0],ps[k],ps[k+1],ps[0],ps[k+1],ps[k]])at3(...p)
 }
 function portal(p,q,out){
  const m=mix(p,q),half=distance(p,q)/2,t=heading(p,q)
  // The ground is triangulated across survey parcels. A convex crease
  // can sit above the sampled toe. Set the sill on the local crossfall.
  const foot=move(m,out,.52),bank=move(m,out,-.52)
  const y=Math.max(sample(m.x,m.z),sample(p.x,p.z),sample(q.x,q.z),
   (sample(foot.x,foot.z)+sample(bank.x,bank.z))*.5)+.045
  const spot=(s,h,f=0)=>{const o=move(move(m,t,s),out,f);return [o.x,y+h,o.z]}
  const open=half*.92,spring=Math.min(.2,half*.45),crown=spring+open
  const ring=(r,f)=>{const o=[];for(let k=0;k<=10;k++){const a=Math.PI*k/10;o.push(spot(Math.cos(a)*r,spring+Math.sin(a)*r,f))}return o}
  // Headwall a little wider and taller than the arch, under a coping.
  const W=half+.22,H=crown+.14
  wall3([spot(-W,-.06),spot(W,-.06),spot(W,H),spot(-W,H)],0x958a78)
  wall3([spot(-W-.03,H,.02),spot(W+.03,H,.02),spot(W+.03,H+.05,.02),spot(-W-.03,H+.05,.02)],0xa79c88)
  // Carry the headwall into the slope. A short flared apron joins the
  // road, including where the terrain triangles cross the threshold.
  const cover=(s,d)=>{
   const [x,,z]=spot(s,0,-d)
   return [x,sample(x,z)+.015,z]
  }
  const end=Math.min(1.2,H*1.8)
  for(const sign of [-1,1]){
   const side=sign*W
   wall3([spot(side,-.16),spot(side,H),cover(side,end),spot(side,-.26,-end)],0x807462)
   const top=spot(side,H+.05,.02)
   wall3([spot(0,H+.05,.02),top,cover(side,end),cover(0,end)],0x849256)
   wall3([spot(side,-.12),spot(side,H*.68),spot(side*1.14,.085,.42),spot(side*1.14,-.12,.42)],0xa79983)
  }
  const lip=(s,f)=>{
   const [x,,z]=spot(s,0,f)
   const [u,,v]=spot(s,0,.88)
   const grade=y+.014+(sample(u,v)+.042-y-.014)*f/.88
   return [x,Math.max(grade,sample(x,z)+.042),z]
  }
  for(let k=0;k<8;k++){
   const a=k*.11,b=a+.11
   wall3([lip(-open,a),lip(open,a),lip(open,b),lip(-open,b)],0xa8977f)
   for(const s of [-open,open]){
    wall3([lip(s,a),lip(s,b),spot(s,-.3,b),spot(s,-.3,a)],0x91836e)
    wall3([lip(s,a),lip(s,b),lip(s*1.13,b),lip(s*1.13,a)],0xd8c6a9)
   }
  }
  // Voussoirs, then the dark mouth.
  const outer=ring(open+.07,.012),inner=ring(open,.012)
  color.setHex(0xc2b49c)
  for(let k=0;k<10;k++)for(const v of [outer[k],inner[k],inner[k+1],outer[k],inner[k+1],outer[k+1],outer[k],inner[k+1],inner[k],outer[k],outer[k+1],inner[k+1]])at3(...v)
  wall3([spot(open,.004,.016),...ring(open,.016),spot(-open,.004,.016)],0x17171b)
 }
 // A street ending against another one slips under its carriageway.
 const yields=l=>l.links?.some(j=>{
  const o=grid.lots[j]
  if(j<grid.base||cells[j].tunnel||cells[j].graded)return
  const a=mix(o.corners[0],o.corners[3]),b=mix(o.corners[1],o.corners[2])
  return [0,2].some(s=>{
   const m=s?mix(l.corners[0],l.corners[3]):mix(l.corners[1],l.corners[2])
   if(l.neighbors[s]>=0||distance(m,project(m,a,b))>.06)return
   return (distance(m,a)>.12||o.neighbors[2]>=0)&&(distance(m,b)>.12||o.neighbors[0]>=0)
  })
 })
 for(const i of roads){
  const l=grid.lots[i],c=cells[i]
  if(c.tunnel){
   const tunnelled=j=>j>=0&&cells[j]?.tunnel
   const [p0,p1,p2,p3]=l.corners
   if(!tunnelled(l.neighbors[2]))portal(p0,p3,heading(mix(p1,p2),mix(p0,p3)))
   if(!tunnelled(l.neighbors[0]))portal(p2,p1,heading(mix(p0,p3),mix(p1,p2)))
   continue
  }
  if(c.plaza){
   color.setHex(carriage(c.id));code=paveCode[c.id]
   const pave=([a,b,c,d])=>{tri(a,b,c,.039);tri(a,c,d,.039)}
   pave(l.corners)
   for(const p of l.paving??[])if(!p.plaza||i<p.i)pave(p.strip)
   code=0
   continue
  }
  const [a,b,d,e]=l.corners
  const lift=yields(l)?.0315:.033+.003*(rank[c.id]??3)
  // Between its two cross sections a lot is drawn along a cubic curve
  // leaving each section square to it, so a bend reads as one smooth
  // ribbon while neighbours still meet exactly on the shared section.
  const m0=mix(a,e),m1=mix(b,d),w0=distance(a,e)/2,w1=distance(b,d)/2,span=distance(m0,m1)
  const n0=heading(a,e),n1=heading(b,d)
  const t0=n0-Math.PI/2,t1=n1-Math.PI/2
  const bent=Math.abs(turn(n1-n0))>.02
  const at=(u,v)=>{
   if(!bent)return mix(mix(a,e,v),mix(b,d,v),u)
   const h00=2*u**3-3*u**2+1,h10=u**3-2*u**2+u,h01=-2*u**3+3*u**2,h11=u**3-u**2
   const x=h00*m0.x+h10*span*Math.cos(t0)+h01*m1.x+h11*span*Math.cos(t1)
   const z=h00*m0.z+h10*span*Math.sin(t0)+h01*m1.z+h11*span*Math.sin(t1)
   const n=n0+turn(n1-n0)*u,w=w0+(w1-w0)*u,o=(v*2-1)*w
   return {x:x+Math.cos(n)*o,z:z+Math.sin(n)*o}
  }
  const {s0,dir}=along.get(i)??{s0:0,dir:1}
  const deck=c.graded&&roadbed(l.corners,sample,c.trestle&&grid.wet)
  const steps=Math.max(1,Math.ceil(span*(bent?6:3)))
  if(c.trestle&&timber)timberSpan(at,deck,grid,l,timber.put,timber.landings.get(i))
  if(deck&&!c.trestle&&!l.links?.length)embankment(at,deck,sample,wall3,steps)
  const strip=(from,to,y,tint,kind=0)=>{
   color.setHex(tint);code=kind
   const put=(u,v)=>emit(at(u,v),y,(v*2-1)*(w0+(w1-w0)*u)*dir,s0+dir*u*span,deck?deck[0]+u*(deck[1]-deck[0]):undefined)
   for(let k=0;k<steps;k++){
    const u=k/steps,u1=(k+1)/steps
    for(const [p,q] of [[u,from],[u,to],[u1,to],[u,from],[u1,to],[u1,from]])put(p,q)
   }
   code=0
  }
  const w=c.trestle?Math.max(.135,kerbShare(c.id)):kerbShare(c.id)
  if(c.trestle)strip(0,1,.026,0xc09362,11)
  else if(w)strip(0,1,.021,c.id==='path'?0xb29b73:0xd1c1a5,c.id==='path'?1:9)
  strip(w,1-w,lift,c.profile===3&&c.id==='pedestrian'?0xc3b59a:carriage(c.id),paveCode[c.id]??3)
  if(w>.1){
   // A thin kerb stone line on each side.
   strip(w-.012,w,.03,0xe9e0cc);strip(1-w,1-w+.012,.03,0xe9e0cc)
  }
  if(c.id==='boulevard')strip(.435,.565,lift+.006,c.profile===2?0xa87560:0x7f995d)
 }
 if(!added){
  const axis=l=>[mix(l.corners[0],l.corners[3]),mix(l.corners[1],l.corners[2])]
  for(const k of kerbFillets(grid,cells,roads,kerbShare,ps=>clearOf(grid.space,ps))){
   color.setHex(carriage(k.id));code=paveCode[k.id]??3
   const lift=.034+.003*(rank[k.id]??3)
   for(let n=1;n<k.arc.length;n++){tri(k.corner,k.arc[n-1],k.arc[n],lift);tri(k.corner,k.arc[n],k.arc[n-1],lift)}
   if(!k.kerb)continue
   color.setHex(0xd1c1a5);code=9
   for(let n=1;n<k.kerb.length;n++){tri(k.corner,k.kerb[n-1],k.kerb[n],.0215);tri(k.corner,k.kerb[n],k.kerb[n-1],.0215)}
  }
  // Two strokes ending at the same point leave a triangular notch on
  // the outside of a bend. Sweep the kerb between the two end sections.
  for(const i of roads){
   const l=grid.lots[i]
   if(!l.links?.length||cells[i].graded||cells[i].tunnel)continue
   const [a,b]=axis(l)
   for(const j of l.links){
    if(j>=i||j<grid.base||cells[j].graded||cells[j].tunnel)continue
    const [c,d]=axis(grid.lots[j])
    for(const [p,q] of [[a,b],[b,a]])for(const [u,v] of [[c,d],[d,c]]){
     if(distance(p,u)>.015)continue
     const t=heading(q,p),delta=turn(heading(u,v)-t)
     if(Math.abs(delta)<.04||Math.abs(delta)>2.35)continue
     const start=t-Math.sign(delta)*Math.PI/2
     const w0=distance(l.corners[0],l.corners[3])/2,w1=distance(...grid.lots[j].corners.slice(1,3))/2
     const id=w0>=w1?cells[i].id:cells[j].id
     for(const inset of [false,true]){
      const r0=w0*(inset?1-2*kerbShare(cells[i].id):1),r1=w1*(inset?1-2*kerbShare(cells[j].id):1)
      color.setHex(inset?carriage(id):0xd1c1a5);code=inset?paveCode[id]??3:9
      let prev=move(p,start,r0)
      for(let k=1;k<=10;k++){
       const next=move(p,start+delta*k/10,r0+(r1-r0)*k/10)
       tri(p,delta>0?prev:next,delta>0?next:prev,inset?.034+.003*(rank[id]??3):.021)
       prev=next
      }
     }
     code=0
    }
   }
  }
  // Squares and roundabouts at crossings.
  for(const node of squareNodes(grid,squares,crossings(grid,cells))){
   const r=node.r
   if(node.arms.length===4&&r<1){
    for(const arm of node.arms){
     if(arm.path)continue
     const t=arm.t,centre=move(node.p,t,Math.max(.73,r+.26))
     color.setHex(0xf4e5cd);code=0
     for(let j=-2;j<=2;j++){
      const mid=move(centre,t+Math.PI/2,j*arm.width*.26)
      const a=move(mid,t,-.098),b=move(mid,t,.098),n=t+Math.PI/2,w=arm.width*.067
      const q=[move(a,n,-w),move(b,n,-w),move(b,n,w),move(a,n,w)]
      tri(q[0],q[1],q[2],.061);tri(q[0],q[2],q[3],.061)
     }
    }
   }
   if(r<.3)continue
   const o=node.p,ring=roundabout(r,node.arms)
   // Use narrow annuli so the paving follows the same surface as the
   // approaching arms. Interrupt the outer kerb at each entrance.
   const band=(lo,hi,tint,y,kind=0,include=null)=>{
    color.setHex(tint);code=kind
    const n=include===kerb?128:64
    for(let k=0;k<n;k++){
     const t=k*2*Math.PI/n,u=t+2*Math.PI/n
     if(include&&!include((t+u)/2,k))continue
     const a=move(o,t,lo),b=move(o,t,hi),c=move(o,u,hi),d=move(o,u,lo)
     tri(a,b,c,y);if(lo)tri(a,c,d,y)
    }
    code=0
   }
   const {patches,kerb}=flares(node,kerbShare,grid.space)
   const paveTint=!ring?0xc4b8a2:ring.cycle?0xb47964:0x9d9485,top=ring?.0595:.0635
   // Facing up, with one lift per corner so a funnel rises to the ring.
   const up=(a,b,c,x,y,z)=>{
    if((b.x-a.x)*(c.z-a.z)<(b.z-a.z)*(c.x-a.x)){[b,c]=[c,b];[y,z]=[z,y]}
    emit(a,x);emit(c,z);emit(b,y)
   }
   for(const f of patches){
    const low=.034+.003*(rank[f.id]??3),n=f.inner.length-1
    const rise=(k,a,b)=>a+(b-a)*(f.join?Math.sin(Math.PI*k/n)*.4:k/n)
    color.setHex(f.join?carriage(f.id):paveTint);code=f.join?paveCode[f.id]??3:ring?ring.cycle?0:3:8
    const [m,a,b]=f.fan,hub=f.join&&!a?low+.006:top
    if(a){up(m,a,f.inner[0],top,top,low);up(m,b,f.inner[n],top,top,low)}
    for(let k=0;k<n;k++)up(m,f.inner[k],f.inner[k+1],hub,rise(k,low,top),rise(k+1,low,top))
    for(const [from,tint,kind,lift] of [[0,0xd9cbb6,9,.0005],[.86,0xffeccf,0,.002]]){
     color.setHex(tint);code=kind
     const edge=k=>from?mix(f.outer[k],f.inner[k],from):f.outer[k]
     for(let k=0;k<n;k++){
      const x=rise(k,low-.005,.066)+lift,y=rise(k+1,low-.005,.066)+lift
      up(edge(k),f.inner[k],f.inner[k+1],x,x,y);up(edge(k),f.inner[k+1],edge(k+1),x,y,y)
     }
    }
    code=0
   }
   if(!ring){
    band(r,r+.11,0xd9cbb6,.066,9,kerb);band(0,r,0xc4b8a2,.064,8)
    continue
   }
   const {island,cycle,lanes,width}=ring
   const tint=cycle?0xb47964:0x9d9485
   band(island-.05,r+.006,tint,.06,cycle?0:3)
   band(r,r+.11,0xd9cbb6,.066,9,kerb)
   band(r-.024,r,0xffeccf,.068,0,kerb)
   if(lanes===2)band(r-width/2-.014,r-width/2+.014,0xfbf4db,.07,0,(_,k)=>k%4<2)
   band(0,island+.02,0xe8daca,.071,9)
   band(0,island-.05,0x87a956,.079)
  }
  // Turning circles at long dead ends.
  for(const i of roads){
   const c=cells[i],l=grid.lots[i]
   if(l.links?.length||c.tunnel||c.plaza||c.trestle)continue
   for(const side of [0,2]){
    if(l.neighbors[side]>=0)continue
    let run=0,j=i,from=-1
    while(j>=0&&run<6){
     run+=distance(...axis(grid.lots[j]))
     const next=grid.lots[j].neighbors.find((k,s)=>(s===0||s===2)&&k>=0&&k!==from&&cells[k]?.id===c.id)
     from=j;j=next??-1
    }
    const turn=run>=4.8
    const [p0,p1]=side===0?[l.corners[1],l.corners[2]]:[l.corners[3],l.corners[0]]
    const m=mix(p0,p1),t=side===0?heading(...axis(l)):heading(axis(l)[1],axis(l)[0]),R=distance(p0,p1)/2*(turn?1.15:.8)
    const o=move(m,t,turn?R*.42:0)
    if(ringAt(grid.space,o,R+.17)||grid.space?.near(o,it=>!it.road&&distance(it.l,o)<R+.55))continue
    if(c.graded){
     // Keep a level turnaround on the same retaining wall as the last bay.
     const level=roadbed(l.corners,sample)[side===0?1:0]
     const w=distance(p0,p1)/2
     const arc=(u,r)=>move(m,t+(u-.5)*Math.PI,r)
     const edge=(u,v)=>v?m:arc(u,w)
     embankment(edge,[level,level],sample,wall3,10,true)
     for(const [r,tint,y,kind] of [[w,0xd1c1a5,.021,9],[w*(1-2*kerbShare(c.id)),carriage(c.id),.033+.003*(rank[c.id]??3),paveCode[c.id]??3]]){
      color.setHex(tint);code=kind
      for(let k=0;k<20;k++)for(const p of [m,arc((k+1)/20,r),arc(k/20,r)])emit(p,y,p.x,p.z,level)
     }
     code=0
     continue
    }
    for(const [rr,tint,y,kind] of [[R+.12,0xd1c1a5,.022,9],[R*(1-2*kerbShare(c.id))+.12,carriage(c.id),.033+.003*(rank[c.id]??3),paveCode[c.id]??3]]){
     color.setHex(tint);code=kind
     for(let k=0;k<24;k++){const a=move(o,k*Math.PI/12,rr),b=move(o,(k+1)*Math.PI/12,rr);tri(o,a,b,y);tri(o,b,a,y)}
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
 const road=new T.Mesh(geo,streetMaterial(material))
 road.receiveShadow=true;parent.add(road)
}

// A first-use illustration never captures a finger or changes the model.
export function demonstrate(root,canvas){
 const store=location.search.includes('essai')?sessionStorage:localStorage
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||store.getItem('plop.firstStroke'))return
 store.setItem('plop.firstStroke','1')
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
 for(const p of yards.plots){
  const shared=p.court==='shared'
  color.setHex(shared?0x96b26a:[0x8cb35f,0x95ba66,0x86ad5b][hash(p.i)%3])
  quad(p.quad,.014)
  color.setHex(0x4f6f34)
  if(!shared){
   wall(p.quad[1],p.quad[2],.07,.035)
   wall(p.quad[3],p.quad[0],.07,.035)
   if(p.court!=='joined')wall(p.quad[2],p.quad[3],.07,.035)
  }
  if(yards.trees!==false&&!shared&&p.depth>.45&&hash(p.i)<40)tree(mix(mix(p.quad[2],p.quad[3]),mix(p.quad[0],p.quad[1]),.35),.09)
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
