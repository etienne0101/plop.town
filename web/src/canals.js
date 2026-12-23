import * as T from 'three'
import {distance,heading,mix,move} from './stroke.js'
import {weatheredGLSL,weatherUniforms,glossOut} from './weathered.js'
import {currentGLSL,currentUniforms} from './currents.js'
import {margin,tussocks} from './fields.js'
import {recycle} from './batches.js'
import {archway,reachOf,step,waterBridges,waterTable,waterways,waterworks} from './waterways.js'

// The works of every ditch and canal: the ground opens along the water, then
// masonry, verges, water, bridges and locks fill the opening. Everything is
// rebuilt together, only when a waterway or a street over one changes.
const W=1160,span=145
const noise=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)}
// Paving codes shared with the shader below.
const FLAGS=1,COPING=2,ASHLAR=3,GRASS=4,EARTH=5,BRICK=6,OVER=10
const brickCountries=new Set('NL BE GB DK IE'.split(' '))

const worksGLSL=`
 uniform sampler2D dug;
 varying vec3 pave,spot;
 float grit(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float drift(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
  return mix(mix(grit(i),grit(i+vec2(1,0)),a.x),mix(grit(i+vec2(0,1)),grit(i+1.),a.x),a.y);}
 // Courses of stone or brick: x along, y across or up, in blocks.
 vec3 courses(vec3 c,vec2 p,vec2 size,float shift,float joint,float vary){
  vec2 s=p/size;s.x+=shift*mod(floor(s.y),2.)+.21*grit(vec2(floor(s.y),7.));
  vec2 id=floor(s),e=abs(fract(s)-.5);
  float fade=1.-smoothstep(.28,.8,max(fwidth(s.x),fwidth(s.y)));
  float stone=grit(id);
  vec2 d=(.5-e)*size;
  float line=1.-smoothstep(joint*.4,joint,min(d.x,d.y));
  c*=1.+fade*vary*(stone-.5);
  c=mix(c,c*vec3(1.05,1.,.92),fade*step(.72,grit(id+3.)));
  return mix(c,c*vec3(.5,.49,.47),line*fade*.8);
 }
 vec3 works(vec3 c){
  int code=int(floor(mod(pave.z,10.)+.5));
  float worn=drift(spot.xz*2.3)*.6+drift(spot.xz*9.)*.4;
  if(code==1){c=courses(c,pave.xy,vec2(.17,.105),.5,.007,.2);c*=.92+.16*worn;}
  else if(code==2){c=courses(c,pave.xy,vec2(.31,9.),0.,.007,.12);c*=.95+.1*worn;}
  else if(code==3||code==6){
   c=code==3?courses(c,pave.xy,vec2(.2,.066),.5,.006,.26):courses(c,pave.xy,vec2(.062,.021),.5,.0035,.3);
   // Damp stone and weed just above the waterline.
   float damp=1.-smoothstep(.0,.055+.03*worn,pave.y);
   c=mix(c*(.86+.2*worn),vec3(.055,.085,.042),damp*.78);
  }else if(code==4){
   float blade=grit(floor(spot.xz*vec2(70.,52.)+drift(spot.xz*7.)*3.));
   c*=.8+.32*worn+.2*(blade-.5)*(1.-smoothstep(.006,.03,length(fwidth(spot.xz))));
  }else if(code==5){
   float damp=1.-smoothstep(.0,.05+.03*worn,pave.y);
   c=mix(c*(.82+.36*worn),vec3(.062,.05,.03),damp*.8);
  }
  return c;
 }
`
// Masonry stops where another waterway opens into this one.
const mouthGLSL=`
 vec2 opening=texture2D(dug,spot.xz/${span}.+.5).rg;
 // Bridges, coded ten higher, stand over the water.
 if(pave.z<9.&&opening.g<.462)discard;`

function barge(tone,roof){
 // A narrow river boat, pointed at both ends: it never has to turn round.
 const p=[],c=[],color=new T.Color(),light=new T.Vector3(-.45,.8,.4).normalize(),n=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3()
 const tri=(a,b,d,hex)=>{
  u.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);v.set(d[0]-a[0],d[1]-a[1],d[2]-a[2]);n.crossVectors(u,v).normalize()
  color.setHex(hex).multiplyScalar(.52+.62*Math.max(0,n.dot(light))+.12*Math.max(0,n.y))
  for(const q of [a,b,d]){p.push(...q);c.push(color.r,color.g,color.b)}
 }
 const quad=(a,b,d,e,hex)=>{tri(a,b,d,hex);tri(a,d,e,hex)}
 const box=(x,y,z,w,h,d,hex,top=hex)=>{
  const a=x-w/2,b=x+w/2,e=z-d/2,f=z+d/2,g=y+h
  quad([a,g,f],[b,g,f],[b,g,e],[a,g,e],top)
  quad([a,y,f],[b,y,f],[b,g,f],[a,g,f],hex);quad([b,y,e],[a,y,e],[a,g,e],[b,g,e],hex)
  quad([b,y,f],[b,y,e],[b,g,e],[b,g,f],hex);quad([a,y,e],[a,y,f],[a,g,f],[a,g,e],hex)
 }
 const L=.62,B=.135,m=14,hw=t=>B*Math.pow(Math.max(0,1-Math.pow(Math.abs(t),3.4)),.62),deck=t=>.062+.05*Math.pow(Math.abs(t),3)
 for(let k=0;k<m;k++){
  const s=-1+2*k/m,t=s+2/m,a=hw(s),b=hw(t),x=s*L,y=t*L
  for(const g of [1,-1]){
   const f=(...q)=>g>0?quad(...q):quad(q[1],q[0],q[3],q[2],q[4])
   f([x,-.05,g*a*.82],[y,-.05,g*b*.82],[y,deck(t)-.018,g*b],[x,deck(s)-.018,g*a],tone)
   f([x,deck(s)-.018,g*a],[y,deck(t)-.018,g*b],[y,deck(t)+.012,g*b],[x,deck(s)+.012,g*a],0xf0e6d2)
  }
  quad([x,deck(s),a*.93],[y,deck(t),b*.93],[y,deck(t),-b*.93],[x,deck(s),-a*.93],0x9d7347)
 }
 box(-.13,.06,0,.5,.075,.19,0xefe3c8,roof);box(-.13,.133,0,.53,.014,.215,roof)
 for(let k=0;k<4;k++)for(const g of [1,-1])box(-.31+.12*k,.085,g*.096,.05,.034,.004,0x35505a)
 box(.235,.06,0,.12,.115,.16,tone,roof);box(.235,.173,0,.15,.014,.19,0xefe3c8)
 for(const g of [1,-1])box(.235,.11,g*.081,.07,.045,.004,0x35505a)
 box(-.3,.147,.05,.09,.03,.05,0x8a5a3a,0x5f8a3c);box(-.17,.147,-.05,.07,.03,.05,0x8a5a3a,0xd9694a);box(.01,.147,.045,.022,.06,.022,0x3b3a38)
 box(.44,.075,0,.05,.03,.05,0x54483c)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
 return geo
}

export function canalView({objects,paint,grid,camp,river,ground,put,real,plant,tree}){
 const group=new T.Group(),furniture=new T.Group();group.name='waterworks'
 const code=camp.code?.split('-')[0],brick=brickCountries.has(code)
 const pixels=new Uint8Array(4).fill(255)
 let dug=new T.DataTexture(pixels,1,1,T.RGFormat);dug.needsUpdate=true
 const field={value:dug},night={value:0},sea={value:new T.Color(paint.seaColor)}
 const stone=new T.MeshLambertMaterial({vertexColors:true}),water=new T.MeshLambertMaterial()
 stone.onBeforeCompile=shader=>{
  weatherUniforms(shader,paint);shader.uniforms.dug=field
  shader.vertexShader='attribute vec3 course;varying vec3 pave,spot;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pave=course;spot=position;')
  shader.fragmentShader=weatheredGLSL+worksGLSL+shader.fragmentShader
   .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+mouthGLSL+`
    // The lip of a verge frays into the meadow around it.
    if(pave.z>3.5&&pave.z<4.5&&opening.r>.5+.02+.13*drift(spot.xz*14.))discard;`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb=works(diffuseColor.rgb);
    diffuseColor.rgb=weathered(diffuseColor.rgb,spot,normalize(inverseTransformDirection(normalize(vNormal),viewMatrix)).y,mod(pave.z,10.)<2.5?1.:.2);`)
   .replace('#include <dithering_fragment>',glossOut)
 }
 water.onBeforeCompile=shader=>{
  weatherUniforms(shader,paint);Object.assign(shader.uniforms,{seaColor:sea})
  shader.vertexShader='attribute vec3 body;varying vec3 basin,spot;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n basin=body;spot=position;')
  shader.fragmentShader=weatheredGLSL+'uniform vec3 seaColor;varying vec3 basin,spot;\n'+shader.fragmentShader
   .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    if(basin.z<fallNoise(spot.xz*11.)*.8+.1)discard;`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    // The same water as the rivers: clear at the edge, deeper in the middle.
    float depth=basin.y*smoothstep(-.02,.3+.25*basin.y,basin.x);
    vec3 deep=mix(vec3(.168,.459,.405),seaColor,.75*depth);
    vec3 bed=mix(vec3(.23,.24,.14),vec3(.15,.23,.17),basin.y);
    diffuseColor.rgb=mix(bed,deep,smoothstep(.0,.55,depth+.18*basin.y))*(.97+.06*fallNoise(spot.xz*1.7));
    gloss=1.;`)
   .replace('#include <dithering_fragment>',glossOut)
 }
 const flow=currentUniforms(night)
 const streams=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:flow,
  vertexShader:'attribute vec4 stream;varying vec4 moving;varying vec3 spot;void main(){spot=position;moving=stream;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec4 moving;varying vec3 spot;${currentGLSL}
   void main(){vec4 c=current(spot.xz,moving.xy,moving.z,moving.w,length(fwidth(spot.xz)));
    gl_FragColor=vec4(c.rgb,c.a*smoothstep(-.01,.05,moving.w));
    #include <colorspace_fragment>
   }`})
 const paintwork=new T.ShaderMaterial({uniforms:{night},vertexShader:'attribute vec3 color;varying vec3 tint;void main(){tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float night;varying vec3 tint;void main(){gl_FragColor=vec4(tint*mix(vec3(1.),vec3(.13,.15,.22),night),1.);\n#include <colorspace_fragment>\n}'})
 const moored=new T.MeshLambertMaterial({vertexColors:true})
 let hulls,overlay=null,stream=null,fleet=[],closed=[],runs=[],bridges=[],signature='',known=null,arch=null,sites=[]
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches

 function clearGroup(){
  for(const mesh of [...group.children])if(mesh!==furniture){group.remove(mesh);mesh.geometry.dispose()}
  if(stream){overlay?.remove(stream);stream.geometry.dispose();stream=null}
  for(const boat of fleet)overlay?.remove(boat.mesh)
  fleet=[]
 }
 // Signed distances to the edge of the works and to the water itself.
 function open(){
  if(!runs.length){paint.dig?.(null);field.value=dug;return}
  if(dug.image.width===1){
   dug.dispose();dug=new T.DataTexture(new Uint8Array(W*W*2),W,W,T.RGFormat)
   dug.minFilter=dug.magFilter=T.LinearFilter;dug.unpackAlignment=1;field.value=dug
  }
  const data=dug.image.data.fill(255),cell=span/W
  for(const run of runs){
   const ps=run.points,{half}=run.spec,r=reachOf(run.k),lip=run.spec.boats?r:r-.02,far=r+.55
   // The works stop square where they open into other water.
   const mouths=[[run.from!=='spring',ps[0],ps[1]],[!!run.to,ps.at(-1),ps.at(-2)]].filter(m=>m[0]).map(([,p,q])=>({p,x:p.x-q.x,z:p.z-q.z}))
   for(let i=1;i<ps.length;i++){
    const a=ps[i-1],b=ps[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz
    const ends=mouths.filter(m=>distance(m.p,a)<far*1.5)
    const at=v=>(v+span/2)/cell-.5
    for(let q=Math.max(0,Math.floor(at(Math.min(a.z,b.z)-far)));q<=Math.min(W-1,Math.ceil(at(Math.max(a.z,b.z)+far)));q++)
     for(let p=Math.max(0,Math.floor(at(Math.min(a.x,b.x)-far)));p<=Math.min(W-1,Math.ceil(at(Math.max(a.x,b.x)+far)));p++){
      const x=(p+.5)*cell-span/2,z=(q+.5)*cell-span/2,t=((x-a.x)*dx+(z-a.z)*dz)/l2
      if(ends.some(m=>(x-m.p.x)*m.x+(z-m.p.z)*m.z>0))continue
      const u=Math.max(0,Math.min(1,t)),d=Math.hypot(x-a.x-u*dx,z-a.z-u*dz),k=2*(q*W+p)
      const e=Math.max(0,Math.min(255,Math.round(255*(.5+d-lip)))),g=Math.max(0,Math.min(255,Math.round(255*(.5+d-half))))
      if(e<data[k])data[k]=e
      if(g<data[k+1])data[k+1]=g
     }
   }
  }
  dug.needsUpdate=true;paint.dig?.(dug)
 }

 function mesh(){
  const p=[],n=[],c=[],s=[],color=new T.Color(),a=new T.Vector3(),b=new T.Vector3(),m=new T.Vector3(),o=new T.Vector3()
  // Winding follows the way each face should look.
  function face(ps,normals,tints,courses){
   a.set(ps[1][0]-ps[0][0],ps[1][1]-ps[0][1],ps[1][2]-ps[0][2]);b.set(ps[2][0]-ps[0][0],ps[2][1]-ps[0][1],ps[2][2]-ps[0][2]);m.crossVectors(a,b)
   if(m.lengthSq()<1e-12)return
   const order=m.dot(o.fromArray(normals[0]))<0?[0,2,1]:[0,1,2]
   for(const k of order){p.push(...ps[k]);n.push(...normals[k]);c.push(...tints[k]);s.push(...courses[k])}
  }
  const tone=hex=>{color.setHex(hex);return [color.r,color.g,color.b]}
  return {tone,
   quad(ps,ns,ts,cs){
    const pick=(l,ids)=>ids.map(i=>l[i])
    for(const ids of [[0,1,2],[0,2,3]])face(pick(ps,ids),pick(ns,ids),pick(ts,ids),pick(cs,ids))
   },
   build(){
    if(!p.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(n,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setAttribute('course',new T.Float32BufferAttribute(s,3))
    const out=new T.Mesh(geo,stone);out.castShadow=out.receiveShadow=true;return out
   }}
 }
 // Cross sections of one bank, from upstream to downstream. A free end turns
 // the corner in a half circle, so both banks meet behind the basin.
 function banksOf(run,side){
  const {points:ps,s,level,brink,spec}=run,r=reachOf(run.k),out=[],n=ps.length
  const dir=i=>heading(ps[Math.max(0,i-1)],ps[Math.min(n-1,i+1)])
  const add=(p,a,L,Tq,along,i,cap=false)=>{
   const nx=Math.cos(a),nz=Math.sin(a),at=d=>({x:p.x+nx*d,z:p.z+nz*d}),e=at(r)
   out.push({p,nx,nz,at,L,T:Tq,s:along,i,cap,go:ground(e.x,e.z),
    road:bridges.some(b=>b.run===run&&distance(b,p)<3.5&&Math.abs((e.z-b.z)*Math.cos(b.angle)-(e.x-b.x)*Math.sin(b.angle))<b.width/2+.06)})
  }
  const turnAt=(i,from,to,L,Tq,base)=>{for(let k=0;k<7;k++){const a=from+(to-from)*k/7;add(ps[i],a,L,Tq,base+(k-7)*.12,i,true)}}
  const first=dir(0),last=dir(n-1)
  if(run.from==='spring')turnAt(0,first+Math.PI,first+side*Math.PI/2+(side<0?2*Math.PI:0),level[0],brink[0],0)
  for(let i=0;i<n;i++)add(ps[i],dir(i)+side*Math.PI/2,level[i],brink[i],s[i],i)
  if(!run.to)for(let k=1;k<=7;k++)add(ps[n-1],last+side*Math.PI/2*(1-k/7),level[n-1],brink[n-1],s[n-1]+k*.12,n-1,true)
  return out
 }
 const pale=brick?0xd6cfc0:0xdfd9cc,paved=brick?0x9b6a55:0xaca69a,walls=brick?0x8c4f3b:0xa39b8b,wallCode=brick?BRICK:ASHLAR
 function banks(run,pen){
  const {spec}=run,{half,side}=spec,r=half+side,{tone,quad}=pen,up=[0,1,0]
  const T1=tone(pale),T2=tone(paved),T3=tone(walls),grass=tone(0x8a9b45),lush=tone(0x6f8a37),soil=tone(0x7a6243)
  for(const g of [1,-1]){
   const list=banksOf(run,g)
   for(let k=1;k<list.length;k++){
    const a=list[k-1],b=list[k],inward=q=>[-q.nx,0,-q.nz],outward=q=>[q.nx,0,q.nz]
    const strip=(o0,y0,o1,y1,normal,t0,t1,c0,c1)=>{
     const at=(q,o,y)=>{const e=q.at(o);return [e.x,y(q),e.z]}
     quad([at(a,o0,y0),at(b,o0,y0),at(b,o1,y1),at(a,o1,y1)],[normal(a),normal(b),normal(b),normal(a)],[t0,t0,t1,t1],[c0(a),c0(b),c1(b),c1(a)])
    }
    const top=()=>up
    if(spec.boats){
     const low=q=>q.L-.12,rim=q=>q.T,out=q=>Math.max(q.T,q.go+.028),sunk=a.go>a.T+.02||b.go>b.T+.02
     strip(half,low,half,rim,inward,T3,T3,q=>[q.s,-.12,wallCode],q=>[q.s,q.T-q.L,wallCode])
     // A rounded coping stone overhangs the wall.
     strip(half-.018,q=>q.T-.012,half-.018,q=>q.T+.014,inward,T1,T1,q=>[q.s,0,COPING],q=>[q.s,0,COPING])
     strip(half-.018,q=>q.T+.014,half+.068,q=>q.T+.014,top,T1,T1,q=>[q.s,0,COPING],q=>[q.s,0,COPING])
     strip(half+.068,q=>q.T+.014,half+.068,rim,outward,T1,T1,q=>[q.s,0,COPING],q=>[q.s,0,COPING])
     strip(half+.068,rim,r-.03,rim,top,T2,T2,q=>[q.s,half+.068,FLAGS],q=>[q.s,r-.03,FLAGS])
     if(!(a.road&&b.road)){
      if(sunk)strip(r-.03,q=>q.T-.01,r-.03,out,inward,T3,T3,q=>[q.s,.06,wallCode],q=>[q.s,.06+Math.max(0,out(q)-q.T),wallCode])
      else strip(r-.03,rim,r-.03,q=>q.T+.022,inward,T1,T1,q=>[q.s,0,COPING],q=>[q.s,0,COPING])
      const cap=q=>sunk?out(q)+.012:q.T+.022
      strip(r-.03,cap,r+.045,cap,top,T1,T1,q=>[q.s,0,COPING],q=>[q.s,0,COPING])
      strip(r+.045,cap,r+.045,q=>q.go-.06,outward,T3,T3,q=>[q.s,.09+Math.max(0,cap(q)-q.go),wallCode],q=>[q.s,.06,wallCode])
     }
    }else if(run.k==='leat'){
     const lip=q=>q.T
     strip(half,q=>q.L-.05,half,lip,inward,T3,T3,q=>[q.s,-.05,wallCode],q=>[q.s,q.T-q.L,wallCode])
     strip(half,lip,half+.045,lip,top,T1,T1,q=>[q.s,0,COPING],q=>[q.s,0,COPING])
     strip(half+.045,q=>q.T-.004,r+.12,q=>q.go+.011,top,lush,grass,q=>[q.s,.3,GRASS],q=>[q.s,.3,GRASS])
    }else{
     const mid=q=>q.L+(Math.max(q.T,q.L+.03)-q.L)*.45
     strip(half-.02,q=>q.L-.03,half+.05,mid,q=>[-q.nx*.6,.8,-q.nz*.6],soil,soil,()=>[0,-.02,EARTH],q=>[0,mid(q)-q.L,EARTH])
     strip(half+.05,mid,r*.8,q=>Math.max(q.T,mid(q))*.4+(q.go+.012)*.6,q=>[-q.nx*.35,.94,-q.nz*.35],lush,lush,()=>[0,.3,GRASS],()=>[0,.3,GRASS])
     strip(r*.8,q=>Math.max(q.T,mid(q))*.4+(q.go+.012)*.6,r+.12,q=>q.go+.011,top,lush,grass,()=>[0,.3,GRASS],()=>[0,.3,GRASS])
    }
   }
   // The nose of a quay standing in the river.
   for(const [q,open,way] of [[list[0],run.from!=='spring',-1],[list.at(-1),!!run.to,1]]){
    if(!open||!spec.boats)continue
    const e=q.at(half-.018),f=q.at(r+.045),n=[way*g*q.nz,0,-way*g*q.nx],y=q.T+.014
    quad([[e.x,q.L-.12,e.z],[f.x,q.L-.12,f.z],[f.x,y+.008,f.z],[e.x,y,e.z]],[n,n,n,n],[T3,T3,T3,T3],[[0,-.12,wallCode],[side,-.12,wallCode],[side,q.T-q.L,wallCode],[0,q.T-q.L,wallCode]])
   }
  }
 }
 function basin(list){
  const position=[],body=[],normal=[],index=[],moving=[],lift=[]
  runs.forEach((run,order)=>{
   const {points:ps,level,s,spec}=run,n=ps.length,half=spec.half,sink=.002*(order%9)
   const locks=new Set(run.locks.map(l=>l.i+1))
   for(const g of [1,-1]){
    const all=banksOf(run,g)
    // The surface runs a little past an open mouth and dissolves there.
    for(const [open,at,way] of [[run.from!=='spring',0,-1],[!!run.to,all.length-1,1]])if(open){
     const q=all[at],c={x:q.p.x+way*g*q.nz*.24,z:q.p.z-way*g*q.nx*.24},e={...q,p:c,at:d=>({x:c.x+q.nx*d,z:c.z+q.nz*d}),fade:0}
     if(at)all.push(e);else all.unshift(e)
    }
    for(let k=1;k<all.length;k++){
     const a=all[k-1],b=all[k],drop=!b.cap&&!a.cap&&locks.has(b.i)&&a.i===b.i-1,La=a.L,Lb=drop?a.L:b.L
     const slope=spec.boats?0:Math.max(0,a.L-b.L)/Math.max(.05,Math.abs(b.s-a.s)),after=run.locks.some(l=>b.i>l.i&&b.i<l.i+4)
     const base=position.length/3
     for(const [q,L] of [[a,La],[b,Lb]])for(const o of [0,half*.5,half+.012]){
      const e=q.at(o),i=q.i,t=heading(ps[Math.max(0,i-1)],ps[Math.min(n-1,i+1)]),v=q.cap?0:spec.pace*(1-.35*(o/half)**2)*(1+Math.min(1.4,slope*5))
      position.push(e.x,L-sink,e.z);normal.push(0,1,0);body.push(half-o,spec.depth,q.fade??1)
      moving.push(v*Math.cos(t),v*Math.sin(t),after?.2*(1-Math.abs(o/half)*.4):slope,(half-o)*(q.fade??1)+(q.fade===0?-.01:0));lift.push(e.x,L+.009,e.z)
     }
     for(const [i,j] of [[0,1],[1,2]])index.push(...g>0?[base+i,base+j,base+3+i,base+3+i,base+j,base+3+j]:[base+i,base+3+i,base+j,base+j,base+3+i,base+3+j])
    }
   }
  })
  if(!index.length)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));geo.setAttribute('body',new T.Float32BufferAttribute(body,3));geo.setIndex(index)
  // Winding depends on the side: make every face look up.
  const p=geo.attributes.position,ix=geo.index.array
  for(let k=0;k<ix.length;k+=3){
   const [a,b,c]=[ix[k],ix[k+1],ix[k+2]]
   if((p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))<0){ix[k+1]=c;ix[k+2]=b}
  }
  const surface=new T.Mesh(geo,water);surface.receiveShadow=true;group.add(surface)
  const over=new T.BufferGeometry()
  over.setAttribute('position',new T.Float32BufferAttribute(lift,3));over.setAttribute('stream',new T.Float32BufferAttribute(moving,4));over.setIndex(geo.index.clone())
  stream=new T.Mesh(over,streams);stream.name='canal currents';stream.frustumCulled=false;overlay?.add(stream)
 }
 // Two walls with an arch, a parapet that follows the hump, and the vault.
 function bridge(b,{quad,tone}){
  const c=Math.cos(b.angle),s=Math.sin(b.angle),w=b.width/2+.012,R=b.reach-.02,at=(u,v)=>({x:b.x+c*u-s*v,z:b.z+s*u+c*v})
  const deck=u=>{const p=at(u,0);return ground(p.x,p.z)+(arch?.(p.x,p.z)??0)},spring=b.level+.03,crown=Math.max(spring+.03,deck(0)-.035),a=b.half+.01
  const vault=u=>spring+(crown-spring)*Math.sqrt(Math.max(0,1-(u/a)**2))
  const foot=u=>{const p=at(u,0);return Math.abs(u)<b.bank?Math.min(b.brink-.02,deck(u)):ground(p.x,p.z)-.05}
  const plain=b.run.k==='ditch',T1=tone(pale),T3=tone(walls),dark=tone(0x4a4238),n=Math.max(8,Math.ceil(R/.05)),cuts=[-a,a]
  const us=[...Array.from({length:2*n+1},(_,k)=>-R+R*k/n),...cuts].sort((x,y)=>x-y)
  const P=(u,v,y)=>{const p=at(u,v);return [p.x,y,p.z]},tall=u=>plain?.028:.085*Math.min(1,(R-Math.abs(u))/.12+.45)
  for(let k=1;k<us.length;k++){
   const u=us[k-1],t=us[k];if(t-u<1e-4)continue
   const mid=(u+t)/2,under=Math.abs(mid)<a,lo=x=>under?vault(x):foot(x)
   for(const g of [1,-1]){
    const out=[-s*g,0,c*g],inn=[s*g,0,-c*g],up=[0,1,0],rows=(x,y)=>[x+9,y-b.level,OVER+wallCode]
    const top=x=>deck(x)+.03+tall(x)
    quad([P(u,g*w,lo(u)),P(t,g*w,lo(t)),P(t,g*w,top(t)),P(u,g*w,top(u))],[out,out,out,out],[T3,T3,T3,T3],[rows(u,lo(u)),rows(t,lo(t)),rows(t,top(t)),rows(u,top(u))])
    const e=w-.045
    quad([P(u,g*e,deck(u)),P(t,g*e,deck(t)),P(t,g*e,top(t)),P(u,g*e,top(u))],[inn,inn,inn,inn],[T3,T3,T3,T3],[[u+9,.09,OVER+wallCode],[t+9,.09,OVER+wallCode],[t+9,.2,OVER+wallCode],[u+9,.2,OVER+wallCode]])
    quad([P(u,g*(w+.012),top(u)+.008),P(t,g*(w+.012),top(t)+.008),P(t,g*(e-.012),top(t)+.008),P(u,g*(e-.012),top(u)+.008)],[up,up,up,up],[T1,T1,T1,T1],[[u,0,OVER+COPING],[t,0,OVER+COPING],[t,0,OVER+COPING],[u,0,OVER+COPING]])
    // The ring of dressed stones around the arch.
    if(under)quad([P(u,g*(w+.008),vault(u)),P(t,g*(w+.008),vault(t)),P(t,g*(w+.008),Math.min(top(t),vault(t)+.045)),P(u,g*(w+.008),Math.min(top(u),vault(u)+.045))],[out,out,out,out],[T1,T1,T1,T1],[[u*3,0,OVER+COPING],[t*3,0,OVER+COPING],[t*3,0,OVER+COPING],[u*3,0,OVER+COPING]])
   }
   if(under)quad([P(u,-w,vault(u)),P(t,-w,vault(t)),P(t,w,vault(t)),P(u,w,vault(u))],[[0,-1,0],[0,-1,0],[0,-1,0],[0,-1,0]],[dark,dark,dark,dark],[[u,.3,OVER+ASHLAR],[t,.3,OVER+ASHLAR],[t,.6,OVER+ASHLAR],[u,.6,OVER+ASHLAR]])
  }
 }

 // Benches, lamps, bollards, plane trees, gates and boats, spaced along the
 // water and kept clear of bridges, mouths and locks.
 function furnish(){
  const table=waterTable(camp),ships=[]
  hulls??=[[0x2f4f63,0xb5523c],[0x3f6b4a,0xe0c98f],[0x7a3530,0x55606a]].map(t=>barge(...t))
  let plants=0,lamps=0
  const total=runs.reduce((n,r)=>n+r.s.at(-1),0),gap=Math.max(1,total/420)
  runs.forEach((run,seed)=>{
   const {points:ps,s,spec,level,brink}=run,n=ps.length,r=reachOf(run.k),end=s[n-1]
   const dir=i=>heading(ps[Math.max(0,i-1)],ps[Math.min(n-1,i+1)])
   const free=(p,room=.1)=>(table.near(p.x,p.z,run.key)?.water??9)>room&&river.shore(p.x,p.z)>.06
   const dry=(i,room)=>!bridges.some(b=>b.run===run&&distance(b,ps[i])<room+b.width/2+.1)&&!run.locks.some(l=>s[i]>s[l.i]-room*.6&&s[i]<s[l.i]+l.length+.5)
   const each=(gap,shift,visit)=>{for(let d=shift;d<end-.12;d+=gap){let i=Math.round(d/end*(n-1));i=Math.max(0,Math.min(n-1,i));visit(i,Math.round(d/gap))}}
   if(spec.boats){
    for(const g of [1,-1]){
     const on=(i,o)=>move(ps[i],dir(i)+g*Math.PI/2,o)
     each(1.05,.5,i=>{const p=on(i,spec.half+.05);if(dry(i,.1)&&free(p)){put(11,p.x,brink[i]+.012,p.z,.034,.044,.034,0x39393b);put(11,p.x,brink[i]+.05,p.z,.046,.014,.046,0x39393b)}})
     each(3.2,1.1+(g>0?0:1.6),i=>{
      const p=on(i,r-.1);if(!dry(i,.25)||!free(p)||lamps++>150)return
      const y=brink[i]
      put(6,p.x,y,p.z,.05,.04,.05,0x3a3631);put(0,p.x,y,p.z,.018,.4,.018,0x3a3631);put(0,p.x,y+.36,p.z,.062,.012,.062,0x3a3631);put(0,p.x,y+.372,p.z,.048,.07,.048,0xffdb8d);put(1,p.x,y+.44,p.z,.074,.036,.074,0x3a3631)
      const q=on(i,r-.122),a=-dir(i)
      if((i+seed)%3===0)put(7,q.x,y+.17,q.z,.075,.075,.075,0xe35d3f,a)
     })
     if(spec.side>.3)each(3.2,2.2+(g>0?0:1.6),(i,k)=>{
      const p=on(i,r-.12),a=-dir(i);if(!dry(i,.4)||!free(p))return
      const y=brink[i]
      if(k%2){
       // A bench looks at the boats, between two trees.
       put(0,p.x,y+.045,p.z,.21,.014,.062,0x9a6a40,a);const back=on(i,r-.088);put(0,back.x,y+.075,back.z,.21,.045,.012,0x9a6a40,a)
       for(const u of [-.08,.08]){const q=move(p,dir(i),u);put(0,q.x,y,q.z,.014,.046,.055,0x3c3a37,a)}
      }else{
       put(0,p.x,y+.002,p.z,.15,.012,.15,0x5d4b36,a)
       tree(p.x,y,p.z,run.k==='grandCanal'?.95:.72,i+seed)
      }
     })
     // An iron ladder down to the water, now and then.
     each(6.4,3.1,i=>{const p=on(i,spec.half-.024);if(!dry(i,.2)||!free(p))return;const a=-dir(i),h=brink[i]-level[i]
      for(const u of [-.026,.026]){const q=move(p,dir(i),u);put(0,q.x,level[i]-.04,q.z,.007,h+.07,.007,0x4b4a48,a)}
      for(let y=0;y<h+.03;y+=.03)put(0,p.x,level[i]+y,p.z,.052,.006,.006,0x4b4a48,a)})
     // Boats tied along the quay.
     each(3.4,1.9+(g>0?0:1.9),(i,k)=>{
      if(ships.length>=16||noise(k,seed+g)<.42||spec.half<.3||!dry(i,.9)||s[i]<.9||s[i]>end-.9||Math.abs(level[Math.max(0,i-4)]-level[Math.min(n-1,i+4)])>.01)return
      const size=run.k==='smallCanal'?.8:run.k==='canal'?1:1.2,p=on(i,spec.half-.165*size)
      if(free(p))ships.push({p,y:level[i],a:-dir(i)+(noise(k,7)<.5?Math.PI:0),size,look:Math.floor(noise(k,seed+3)*3)})
     })
    }
    for(const l of run.locks){
     // Two pairs of timber gates hold the chamber.
     const j=Math.min(n-1,Math.max(l.i+1,Math.round((s[l.i]+l.length)/end*(n-1))))
     for(const [i,shift] of [[l.i+1,-.03],[j,0]]){
      const p=move(ps[i],dir(i),shift),a=dir(i),h=l.from-l.to+.17,y=l.to-.1
      for(const g of [1,-1]){
       const c=move(move(p,a+g*Math.PI/2,spec.half/2),a,-.03)
       put(0,c.x,y,c.z,spec.half+.01,h,.036,0x4f3c2a,-a-g*Math.PI/2+g*.09)
       for(const u of [.3,.7]){const q=move(p,a+g*Math.PI/2,spec.half*u);put(0,q.x,y+h-.004,q.z,.05,.02,.05,0xe9e2d2,-a)}
       const beam=move(p,a+g*Math.PI/2,spec.half+.1);put(0,beam.x,y+h+.03,beam.z,.34,.034,.036,0xefe7d6,-a-g*Math.PI/2)
      }
      put(0,p.x,y+h,p.z,.05,.012,2*spec.half,0x8c6a45,-a)
     }
    }
    if(run.from==='spring'){
     // The spring runs out of a small stone gatehouse.
     const p=move(ps[0],dir(0),-spec.half-.07),a=-dir(0),y=brink[0]
     put(0,p.x,y,p.z,.13,.2,.34,walls,a);put(4,p.x,y+.2,p.z,.17,.1,.38,0xa5573f,a);const m=move(p,dir(0),.066);put(0,m.x,level[0]-.02,m.z,.012,y-level[0]+.1,.13,0x2b2723,a)
    }
   }else{
    const ditch=run.k==='ditch'
    for(const g of [1,-1])each((ditch?.27:.42)*gap,.1+(g>0?0:.13),(i,k)=>{
     if(plants>2600)return
     const o=(ditch?spec.half+.05:spec.half+.1)+noise(k,g+seed)*(spec.side-.02),p=move(move(ps[i],dir(i)+g*Math.PI/2,o),dir(i),.2*(noise(k,5)-.5))
     if(!free(p,.02)||bridges.some(b=>b.run===run&&distance(b,p)<b.width/2+.16))return
     const y=ground(p.x,p.z)*.6+brink[i]*.4,t=noise(k,g*3+seed)
     // The clump keeps to its bank: draw it narrower than in a meadow.
     tussocks(margin(ditch?t:.55+.45*t,0,0,ditch?3:2),k*7+(g>0?0:3)+seed*131,(shape,x,z,w,h,color,angle)=>{
      plants++;plant(shape,p.x+x*.22,y-.012,p.z+z*.22,w*.8,h*(ditch?.86:.62),color,angle)
     })
    })
    // Boards slide in a timber frame where the water is let in.
    if(run.from!=='spring')for(const i of [Math.min(n-1,4)]){
     const a=-dir(i),y=level[i]-.05,h=brink[i]-level[i]+.2
     for(const g of [1,-1]){const p=move(ps[i],dir(i)+g*Math.PI/2,spec.half+.02);put(0,p.x,y,p.z,.03,h,.03,0x6b4d31,a)}
     put(0,ps[i].x,y+h-.03,ps[i].z,.03,.024,2*spec.half+.1,0x6b4d31,a);put(0,ps[i].x,brink[i]+.02,ps[i].z,.012,.1,2*spec.half,0x8d6a45,a);put(6,ps[i].x,y+h,ps[i].z,.05,.016,.05,0x46433f)
    }else{
     const p=ps[0],y=brink[0]
     for(let k=0;k<7;k++){const a=dir(0)+Math.PI+(k-3)*.42,q=move(p,a,spec.half+.05+.03*noise(k)),d=.07+.05*noise(k,2);put(5,q.x,y-.03,q.z,d,d*.8,d*.9,k%2?0x9c968a:0x837d72,k)}
    }
    // A plank to step across.
    each(6.5,3.4,i=>{if(!dry(i,.4)||!free(ps[i]))return;const a=-dir(i)
     for(const u of [-.03,.03]){const q=move(ps[i],dir(i),u);put(0,q.x,brink[i]+.012,q.z,.052,.014,2*r-.06,u<0?0x9b7347:0x8a6540,a)}})
   }
  })
  real.flush(furniture)
  if(ships.length){
   const look=[[],[],[]];for(const b of ships)look[b.look].push(b)
   const m=new T.Matrix4(),q=new T.Quaternion(),y=new T.Vector3(0,1,0)
   look.forEach((list,k)=>{
    if(!list.length)return
    const mesh=new T.InstancedMesh(hulls[k].clone(),moored,list.length)
    mesh.geometry.computeVertexNormals()
    list.forEach((b,i)=>mesh.setMatrixAt(i,m.compose(new T.Vector3(b.p.x,b.y,b.p.z),q.setFromAxisAngle(y,b.a),new T.Vector3(b.size,b.size,b.size))))
    mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh)
   })
  }
  // At most three boats travel, each on a long level reach.
  const reaches=[]
  for(const run of runs)if(run.spec.boats){
   let from=0
   for(let i=1;i<=run.points.length;i++)if(i===run.points.length||Math.abs(run.level[i]-run.level[i-1])>1e-4){
    const low=bridges.some(b=>b.run===run&&b.i>from&&b.i<i&&b.rise+ground(b.x,b.z)-b.level<.2)
    if(run.s[i-1]-run.s[from]>5&&!low)reaches.push({run,a:run.s[from]+.8,b:run.s[i-1]-.8})
    from=i
   }
  }
  reaches.sort((p,q)=>q.b-q.a-p.b+p.a)
  for(const [k,reach] of reaches.slice(0,3).entries()){
   const mesh=new T.Mesh(hulls[(k+1)%3],paintwork);mesh.scale.setScalar(reach.run.k==='smallCanal'?.72:reach.run.k==='canal'?.95:1.15)
   mesh.frustumCulled=false
   fleet.push({mesh,...reach,shift:noise(k,4)*200});overlay?.add(mesh);sail(fleet.at(-1),0)
  }
 }
 function sail(boat,t){
  const {run,a,b}=boat,long=b-a,go=long/.22,rest=9,turn=2*(go+rest)
  let u=((t*.001+boat.shift)%turn)
  const back=u>go+rest;if(back)u-=go+rest
  const e=Math.min(1,u/go),d=a+long*(back?1-e:e),k=run.s.findIndex(v=>v>=d),i=Math.max(1,k<0?run.points.length-1:k)
  const f=(d-run.s[i-1])/Math.max(1e-6,run.s[i]-run.s[i-1]),p=mix(run.points[i-1],run.points[i],f)
  const j=Math.min(run.points.length-1,i+1),h=heading(run.points[Math.max(0,i-2)],run.points[j])
  boat.mesh.position.set(p.x,run.level[i]+.004*Math.sin(t*.0017+boat.shift),p.z);boat.mesh.rotation.y=-h+(back?Math.PI:0)
 }

 const signOf=list=>list.map(b=>[b.x,b.z,b.angle,b.width].map(v=>v.toFixed(2))).join('|')
 function refresh(cells){
  const same=known===camp.canals
  if(same&&!runs.length)return null
  const next=same?runs:waterworks(camp,{ground,shore:river.shore,top:river.top}),over=waterBridges(grid,cells,next),sign=signOf(over)
  if(same&&sign===signature)return null
  const before=[...runs.flatMap(r=>r.points),...bridges]
  runs=next;bridges=over;signature=sign;known=camp.canals
  arch=archway(bridges,ground)
  clearGroup()
  if(!same){
   open()
   // Old square plots under the works are no longer building land.
   for(const l of closed)l.open=true
   closed=[]
   const table=waterTable(camp)
   if(table?.runs.length)for(const l of grid.lots){if(l.i>=grid.base)break;if(l.open&&table.on(l.x,l.z,.42)){l.open=false;closed.push(l)}}
  }
  sites=runs.flatMap(r=>r.points.filter((_,i)=>i%6===0).map((p,i)=>({...p,y:r.level[Math.min(r.level.length-1,6*i)]})))
  if(runs.length){
   if(!group.parent){group.add(furniture);objects.add(group)}
   const pen=mesh()
   for(const run of runs)banks(run,pen)
   for(const b of bridges)bridge(b,pen)
   const built=pen.build();if(built)group.add(built)
   basin()
  }
  recycle(furniture)
  if(runs.length)furnish();else real.flush(furniture)
  return {near:[...before,...runs.flatMap(r=>r.points)]}
 }
 const point=new T.Vector3()
 return {
  refresh,group,
  get runs(){return runs},
  get bridges(){return bridges},
  lift:(x,z)=>arch?arch(x,z):0,
  at:(x,z)=>{const n=waterTable(camp)?.near(x,z);return n&&n.edge<.04?n.run.key:null},
  covers:(x,z,room=0)=>!!waterTable(camp)?.runs.length&&waterTable(camp).on(x,z,room),
  attach(layer,dark){overlay=layer;flow.night=dark;streams.uniforms.night=dark;paintwork.uniforms.night=dark;if(stream)overlay.add(stream);for(const b of fleet)overlay.add(b.mesh)},
  update(camera){
   if(!stream)return false
   const seen=camera.isPerspectiveCamera||camera.zoom>.2
   stream.visible=seen;for(const b of fleet)b.mesh.visible=seen
   return seen&&!still&&sites.some(p=>(point.set(p.x,p.y,p.z).project(camera),Math.abs(point.x)<1.1&&Math.abs(point.y)<1.1))
  },
  step(t){if(still)return;flow.clock.value=t*.001%3600;for(const b of fleet)sail(b,t)},
  dispose(){clearGroup();overlay=null;for(const o of [stone,water,streams,paintwork,moored,dug])o.dispose();for(const h of hulls??[])h.dispose()}
 }
}
