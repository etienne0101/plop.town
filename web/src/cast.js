// The townspeople. Their models and movements come from people.bin, baked by
// scripts/cast.mjs: every pose of every clip is a row of joint matrices in one
// texture, so a whole crowd walks from a few instanced draws and the CPU only
// says who stands where and how far along the stride they are.
import * as T from 'three'

// One metre of the models, in town units.
export const metre=.105
const royal=new Set(['queen','train'])
export const slots={skin:0,hair:1,top:2,bottom:3,shoes:4,accent:5,eyes:6,white:7}

export function readCast(buffer){
 const size=new DataView(buffer).getUint32(4,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,size))),start=8+size
 const view=(Type,at,n)=>new Type(buffer,start+at,n)
 const parts=head.parts.map(p=>({...p,
  position:view(Int16Array,p.at.p,p.count*4),normal:view(Int8Array,p.at.q,p.count*4),
  joints:view(Uint8Array,p.at.j,p.count*4),weights:view(Uint8Array,p.at.w,p.count*4),
  indices:view(p.count<65536?Uint16Array:Uint32Array,p.at.i,p.index)}))
 return {...head,parts,pixels:view(Uint16Array,head.pixels,head.texels*head.rows*4)}
}
let loading
export const loadCast=()=>loading??=fetch(new URL('./people.bin',import.meta.url)).then(r=>{
 if(!r.ok)throw new Error('people '+r.status)
 return r.arrayBuffer()
}).then(readCast).catch(e=>{loading=null;throw e})

// Where a clip stands in the texture after so many cycles, as a row number.
export function rowOf(data,rig,clip,cycles){
 const [first,n]=data.rigs[rig].clips[clip]??data.rigs[rig].clips.idle
 return first+(cycles-Math.floor(cycles))*n
}
// Feet touch the ground at known moments of the stride. How many heels
// landed between two positions of the walk?
export function steps(data,rig,from,to){
 return data.rigs[rig].beats.reduce((n,b)=>n+Math.max(0,Math.floor(to-b)-Math.floor(from-b)),0)
}

const vertexHead=`
 attribute vec4 castJoint,castWeight,iInk;
 attribute float castSlot,castShade;
 attribute vec3 iPose;
 attribute vec2 iInkB;
 uniform sampler2D poses;
 uniform vec2 poseSize;
 varying vec3 castTint;
 mat4 jointAt(float j,float row){
  float x=j*3.,y=(row+.5)/poseSize.y;
  vec4 a=textureLod(poses,vec2((x+.5)/poseSize.x,y),0.),b=textureLod(poses,vec2((x+1.5)/poseSize.x,y),0.),c=textureLod(poses,vec2((x+2.5)/poseSize.x,y),0.);
  return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);
 }
 mat4 castPose(float row){
  mat4 m=castWeight.x*jointAt(castJoint.x,row);
  if(castWeight.y>.003)m+=castWeight.y*jointAt(castJoint.y,row);
  if(castWeight.z>.003)m+=castWeight.z*jointAt(castJoint.z,row);
  return m;
 }
 vec3 unpackInk(float v){
  vec3 c=vec3(floor(v/65536.),mod(floor(v/256.),256.),mod(v,256.))/255.;
  return c*c*(.32*c+.68);
 }
`
export function castMaterial(texture,texels,rows){
 const material=new T.MeshLambertMaterial()
 material.onBeforeCompile=shader=>{
  shader.uniforms.poses={value:texture};shader.uniforms.poseSize={value:new T.Vector2(texels,rows)}
  shader.vertexShader=vertexHead+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`
    mat4 castM=castPose(iPose.x);
    if(iPose.z>.001)castM=castM*(1.-iPose.z)+castPose(iPose.y)*iPose.z;
    vec3 objectNormal=mat3(castM)*normal;
    castTint=(1.+castShade*.01)*(castSlot<.5?unpackInk(iInk.x):castSlot<1.5?unpackInk(iInk.y):castSlot<2.5?unpackInk(iInk.z):castSlot<3.5?unpackInk(iInk.w):castSlot<4.5?unpackInk(iInkB.x):castSlot<5.5?unpackInk(iInkB.y):castSlot<6.5?vec3(.012,.008,.007):vec3(.82,.79,.73));`)
   .replace('#include <begin_vertex>','vec3 transformed=(castM*vec4(position*2.7306667,1.)).xyz;')
  shader.fragmentShader='varying vec3 castTint;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=castTint;')
 }
 return material
}

const quarter=Math.PI/2,TAU=Math.PI*2
const at=(x,y,z,a=1,b=a,c=a,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(a,b,c))
const ball=(m,slot=2,shade=1)=>[new T.SphereGeometry(1,12,8),m,slot,shade]
const drum=(top,low,h,m,slot=2,shade=1,n=14)=>[new T.CylinderGeometry(top,low,h,n),m,slot,shade]
const block=(m,slot=2,shade=1)=>[new T.BoxGeometry(),m,slot,shade]
// Things people wear or carry, in metres around the joint that holds them.
// Colour 2 is the main tint and 5 the second one.
const things={
 topHat:['head',()=>[drum(.108,.1,.17,at(0,.27,0)),drum(.17,.17,.014,at(0,.185,.005)),drum(.105,.105,.035,at(0,.205,0),5)]],
 cap:['head',()=>[ball(at(0,.17,-.005,.128,.075,.14)),ball(at(0,.165,.09,.095,.016,.085,.12),2,.85),ball(at(0,.243,-.005,.014,.01,.014),2,.8)]],
 straw:['head',()=>[drum(.2,.21,.012,at(0,.165,.005,1,1,1.05),2,1,20),drum(.1,.122,.09,at(0,.21,0)),drum(.123,.126,.03,at(0,.183,0),5)]],
 kepi:['head',()=>[drum(.115,.122,.1,at(0,.21,0,1,1,1.08)),drum(.127,.127,.022,at(0,.175,0,1,1,1.08),5),ball(at(0,.17,.11,.09,.012,.07,.25),6),ball(at(0,.31,.03,.022,.055,.022),5,1.15)]],
 sailor:['head',()=>[drum(.145,.112,.06,at(0,.2,-.01),7),drum(.118,.118,.03,at(0,.168,-.005),2),ball(at(0,.235,-.01,.03,.02,.03),5)]],
 mortar:['head',()=>[drum(.118,.122,.07,at(0,.17,0)),block(at(0,.215,0,.27,.014,.27,0,.78)),drum(.006,.006,.1,at(.13,.165,.02),5),ball(at(.13,.11,.02,.014,.022,.014),5)]],
 beanie:['head',()=>[ball(at(0,.14,-.012,.132,.115,.142)),drum(.137,.137,.045,at(0,.125,-.008,1,1,1.04),5),ball(at(0,.262,-.012,.036),5)]],
 hood:['head',()=>[ball(at(0,.1,-.035,.15,.175,.15)),ball(at(0,-.03,-.02,.17,.07,.15),2,.9)]],
 kerchief:['head',()=>[ball(at(0,.125,-.03,.133,.125,.135)),ball(at(0,.03,-.115,.07,.085,.05),2,.9)]],
 beret:['head',()=>[ball(at(.02,.205,-.01,.155,.045,.155,.0,0,-.16)),drum(.118,.118,.025,at(0,.165,-.005),2,.8),drum(.005,.007,.03,at(.03,.255,-.01))]],
 umbrella:['handR',()=>[
  [new T.ConeGeometry(.58,.2,8,1,true),at(0,.94,0),2,1],[new T.ConeGeometry(.575,.19,8,1,true).scale(-1,1,1),at(0,.935,0),2,.6],
  drum(.009,.009,1.06,at(0,.52,0),6,1,6),drum(.004,.009,.06,at(0,1.07,0),6,1,6),ball(at(0,-.03,0,.018,.045,.018),5)]],
 furled:['handL',()=>[drum(.03,.008,.55,at(0,-.36,0),2,1,8),drum(.008,.008,.8,at(0,-.31,0),6,1,6),drum(.012,.012,.09,at(0,.05,0),5,1,6)]],
 basket:['handL',()=>[drum(.15,.115,.12,at(0,-.25,0,1,1,.75),2,1,16),drum(.158,.158,.02,at(0,-.19,0,1,1,.75),2,.75,16),
  [new T.TorusGeometry(.13,.009,6,16,Math.PI),at(0,-.18,0,1,1.35,1),2,.75],ball(at(-.05,-.17,.02,.05),5),ball(at(.05,-.17,-.02,.052),5,.8),ball(at(0,-.165,.05,.045),5,1.2),drum(.022,.022,.26,at(.03,-.1,-.045,1,1,1,.35,0,.5),2,1.35,8)]],
 bag:['handL',()=>[ball(at(0,-.24,0,.075,.115,.15)),block(at(0,-.17,0,.08,.02,.1),5),[new T.TorusGeometry(.075,.008,6,14,Math.PI),at(0,-.13,0,1,1.45,1,0,quarter),2,.7]]],
 cup:['handR',()=>[drum(.042,.032,.075,at(0,.02,.03)),drum(.036,.036,.004,at(0,.056,.03),5)]],
 book:['handL',()=>[block(at(.02,-.05,.03,.045,.2,.15)),block(at(.024,-.05,.036,.036,.19,.15),7)]],
 pack:['chest',()=>[ball(at(0,-.02,-.2,.16,.2,.1)),ball(at(0,-.1,-.27,.11,.09,.06),5),...[-1,1].map(s=>block(at(s*.09,.02,.03,.032,.3,.31,0,0,0),5,.8))]],
 scarf:['chest',()=>[[new T.TorusGeometry(.085,.036,8,16),at(0,.16,.02,1,1.1,1,quarter+.15),2,1],block(at(.06,.0,.145,.065,.24,.025,-.08,0,.1),2,.92),block(at(.05,-.125,.15,.066,.02,.026,-.08,0,.1),5)]]
}
function thingGeometry(data,name){
 const [anchor,make]=things[name],hat=anchor==='head'?at(0,-.035,0,1.09,1.05,1.09):at(0,0,0),joint=data.joints.length+data.anchors.indexOf(anchor)
 const position=[],normal=[],slot=[],shade=[],index=[],v=new T.Vector3()
 for(const [geo,own,tone,light] of make()){
  const m=hat.clone().multiply(own)
  const p=geo.attributes.position,q=geo.attributes.normal,turn=new T.Matrix3().getNormalMatrix(m),base=slot.length
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m);position.push(v.x/2.7306667,v.y/2.7306667,v.z/2.7306667)
   v.fromBufferAttribute(q,i).applyMatrix3(turn).normalize();normal.push(v.x,v.y,v.z);slot.push(tone);shade.push((light-1)*100)
  }
  for(let i=0;i<geo.index.count;i++)index.push(base+geo.index.getX(i))
  geo.dispose()
 }
 const n=slot.length,g=new T.BufferGeometry(),set=(k,a,s)=>g.setAttribute(k,new T.BufferAttribute(a,s))
 set('position',new Float32Array(position),3);set('normal',new Float32Array(normal),3)
 set('castSlot',new Float32Array(slot),1);set('castShade',new Float32Array(shade),1)
 set('castJoint',new Uint8Array(n*4).map((_,i)=>i%4?0:joint),4)
 g.setAttribute('castWeight',new T.BufferAttribute(new Uint8Array(n*4).map((_,i)=>i%4?0:255),4,true))
 g.setIndex(index);return g
}
function partGeometry(p){
 const g=new T.BufferGeometry()
 const places=new T.InterleavedBuffer(p.position,4),normals=new T.InterleavedBuffer(p.normal,4)
 g.setAttribute('position',new T.InterleavedBufferAttribute(places,3,0,true));g.setAttribute('castSlot',new T.InterleavedBufferAttribute(places,1,3))
 g.setAttribute('normal',new T.InterleavedBufferAttribute(normals,3,0,true));g.setAttribute('castShade',new T.InterleavedBufferAttribute(normals,1,3))
 g.setAttribute('castJoint',new T.BufferAttribute(p.joints,4));g.setAttribute('castWeight',new T.BufferAttribute(p.weights,4,true))
 g.setIndex(new T.BufferAttribute(p.indices,1));return g
}

// Meshes are created the first time somebody of that kind comes into view.
export function crowd(scene,data,capacity=190){
 const texture=new T.DataTexture(data.pixels,data.texels,data.rows,T.RGBAFormat,T.HalfFloatType)
 texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true
 const material=castMaterial(texture,data.texels,data.rows),meshes=new Map()
 const rigOf=Object.fromEntries(data.parts.map(p=>[p.name,p.rig]))
 function meshFor(key,geometry,size){
  let m=meshes.get(key)
  if(!m){
   const geo=geometry()
   m=new T.InstancedMesh(geo,material,size);m.frustumCulled=false;m.count=0
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   for(const [name,n] of [['iPose',3],['iInk',4],['iInkB',2]]){
    const a=new T.InstancedBufferAttribute(new Float32Array(size*n),n);a.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,a)
   }
   scene.add(m);meshes.set(key,m)
  }
  return m
 }
 // A soft pool of shade under each pair of feet.
 const pool=new T.CircleGeometry(1,16).rotateX(-Math.PI/2),dark=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})
 pool.setAttribute('color',new T.BufferAttribute(new Float32Array(Array.from({length:18},(_,i)=>[.05,.04,.07,i?0:.62]).flat()),4))
 const pools=new T.InstancedMesh(pool,dark,capacity*2);pools.frustumCulled=false;pools.count=0;scene.add(pools)
 const last={m:new Float32Array(16),row:0,other:0,mix:0,rig:0}
 function write(m,a,b,c,d,e,f){
  if(m.count>=m.instanceMatrix.count)return
  const k=m.count++,g=m.geometry.attributes
  m.instanceMatrix.array.set(last.m,16*k)
  g.iPose.array[3*k]=last.row;g.iPose.array[3*k+1]=last.other;g.iPose.array[3*k+2]=last.mix
  g.iInk.array[4*k]=a;g.iInk.array[4*k+1]=b;g.iInk.array[4*k+2]=c;g.iInk.array[4*k+3]=d
  g.iInkB.array[2*k]=e;g.iInkB.array[2*k+1]=f
 }
 return {
  data,rigOf,
  begin(){pools.count=0;for(const m of meshes.values())m.count=0},
  shade(x,y,z,r){
   if(pools.count>=capacity*2)return
   const a=pools.instanceMatrix.array,k=16*pools.count++
   a.fill(0,k,k+16);a[k]=a[k+10]=r;a[k+5]=a[k+15]=1;a[k+12]=x;a[k+13]=y+.003;a[k+14]=z
  },
  // Two clips can be blended, so that a walker comes to rest smoothly.
  put(name,near,x,y,z,yaw,size,clip,cycles,other,turns,mix,ink){
   const level=(near&&!(meshes.get(name+'near')?.count>=48))||royal.has(name)?'near':'far',rig=rigOf[name],s=metre*size,c=Math.cos(yaw)*s,d=Math.sin(yaw)*s,m=last.m
   m[0]=c;m[2]=-d;m[5]=s;m[8]=d;m[10]=c;m[12]=x;m[13]=y;m[14]=z;m[15]=1
   last.rig=rig;last.row=rowOf(data,rig,clip,cycles);last.mix=other?mix:0;last.other=other?rowOf(data,rig,other,turns):last.row
   write(meshFor(name+level,()=>partGeometry(data.parts.find(p=>p.name===name&&p.level===level)),level==='near'?royal.has(name)?6:48:capacity),...ink)
  },
  // Hung on the person placed just before.
  wear(name,main,second=main){write(meshFor(name,()=>thingGeometry(data,name),capacity),0,0,main,main,main,second)},
  finish(){
   pools.visible=!!pools.count;pools.instanceMatrix.clearUpdateRanges();pools.instanceMatrix.addUpdateRange(0,pools.count*16);pools.instanceMatrix.needsUpdate=true
   for(const m of meshes.values()){
    m.visible=!!m.count
    if(!m.count)continue
    const g=m.geometry.attributes
    for(const a of [m.instanceMatrix,g.iPose,g.iInk,g.iInkB]){a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize);a.needsUpdate=true}
   }
  },
  dispose(){for(const m of meshes.values()){scene.remove(m);m.geometry.dispose();m.dispose()}meshes.clear();scene.remove(pools);pools.dispose();pool.dispose();dark.dispose();texture.dispose();material.dispose()}
 }
}
