import * as T from 'three'
import {weatheredGLSL,weatherUniforms} from './weathered.js'
import {grown} from './grown.js'

// Leaves without modelling leaves. A crown is a small dark core wrapped in
// overlapping sprigs cut out of one shared sheet. The normals follow the
// crown, not the cards, so sun and shade stay soft and round. One material
// and four shapes serve every hedge, street tree, garden and forest.
export const CROWN=20,BOUGH=21,FROND=22,CLUMP=23
// Three crossed cards each: grasses, crops and flowers that stand upright.
export const GRASS=24,WHEAT=25,CORN=26,FERN=27,LAVENDER=28,SUNFLOWER=29,REEDS=30,BLOOMS=31
// Bit 24 of a colour marks leaves that turn with the seasons.
export const deciduous=0x1000000

// Whole trees grown ahead of time from real branching: leaves for close and
// middle distances, then the wood, then a silhouette. Four shapes per form.
export const GROWN=32
export const forms=Object.fromEntries(Object.keys(grown).map((id,k)=>[id,GROWN+4*k]))
export const LEAVES=0,LIGHT=1,WOOD=2,FAR=3
export const isWood=k=>k>=GROWN&&(k-GROWN)%4===WOOD
const sheets={oak:12,ash:13,aspen:14,pine:15,needle:15}

const cell=(k,u,v)=>[(k%4+.012+.976*u)/4,1-(Math.floor(k/4)+.012+.976*(1-v))/4]
const mesh=()=>({p:[],n:[],u:[],i:[],t:[]})
function finish({p,n,u,i,t}){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(n,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(u,2))
 if(t.length)geo.setAttribute('tuft',new T.Float32BufferAttribute(t,1))
 geo.setIndex(i)
 return geo
}
function solid(out,geo,normal){
 const base=out.p.length/3,a=geo.attributes.position,v=new T.Vector3()
 for(let k=0;k<a.count;k++){
  v.fromBufferAttribute(a,k);out.p.push(v.x,v.y,v.z)
  normal(v).normalize();out.n.push(v.x,v.y,v.z);out.u.push(-1,0)
 }
 for(let k=0;k<(geo.index?.count??a.count);k++)out.i.push(base+(geo.index?.getX(k)??k))
 geo.dispose()
}
// Share the corners of a polyhedron: twelve vertices are enough for a core.
function blob(radius,detail=0){
 const geo=new T.IcosahedronGeometry(radius,detail),a=geo.attributes.position,seen=new Map(),p=[],index=[]
 for(let k=0;k<a.count;k++){
  const key=[a.getX(k),a.getY(k),a.getZ(k)].map(v=>Math.round(v*1e4)).join()
  if(!seen.has(key)){seen.set(key,p.length/3);p.push(a.getX(k),a.getY(k),a.getZ(k))}
  index.push(seen.get(key))
 }
 geo.dispose()
 const out=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3))
 out.setIndex(index)
 return out
}
function crown(count=26){
 const out=mesh()
 solid(out,blob(.36),v=>v)
 const d=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),q=new T.Quaternion(),v=new T.Vector3()
 for(let k=0;k<count;k++){
  const y=1-2*(k+.5)/count,r=Math.sqrt(1-y*y),a=k*2.39996
  d.set(r*Math.cos(a),y,r*Math.sin(a))
  side.set(Math.abs(y)>.9?1:0,Math.abs(y)>.9?0:1,0).cross(d).normalize();up.crossVectors(d,side)
  // Tip each sprig out of the surface, in a different direction every time.
  q.setFromAxisAngle(side,.55*Math.sin(k*4.7));up.applyQuaternion(q)
  q.setFromAxisAngle(up,.6*Math.cos(k*7.3));side.applyQuaternion(q)
  const size=.235+.05*Math.sin(k*3.1),turn=k*1.7,base=out.p.length/3
  for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const m=s*Math.cos(turn)-t*Math.sin(turn),n=s*Math.sin(turn)+t*Math.cos(turn)
   v.copy(d).multiplyScalar(.375).addScaledVector(side,m*size).addScaledVector(up,n*size)
   out.p.push(v.x,v.y,v.z)
   v.multiplyScalar(.55).addScaledVector(d,.45);v.y+=.12;v.normalize()
   out.n.push(v.x,v.y,v.z);out.u.push(...cell(0,(s+1)/2,(t+1)/2))
  }
  out.i.push(base,base+1,base+2,base,base+2,base+3)
 }
 return finish(out)
}
// One whorl of a conifer: a dark cone and two rings of sagging boughs.
function bough(){
 const out=mesh()
 solid(out,new T.ConeGeometry(.3,.86,6,1,true).translate(0,.03,0),v=>{v.y=.3;return v})
 for(const [n,reach,top,low,width,shift] of [[9,.53,.36,-.46,.2,0],[6,.33,.5,-.02,.15,.4]])for(let k=0;k<n;k++){
  const a=shift+k*2*Math.PI/n,c=Math.cos(a),s=Math.sin(a),base=out.p.length/3,sag=.05*(k%3)
  for(const [t,w] of [[0,.5],[.55,1],[1,.75]])for(const e of [-1,1]){
   const r=.02+reach*t,y=top+(low-top)*(t*.72+.28*t*t)-sag*t-.05*Math.abs(e)*t
   out.p.push(c*r-s*e*w*width,y,s*r+c*e*w*width)
   const nx=c*.72-s*e*.3,nz=s*.72+c*e*.3,l=Math.hypot(nx,.62,nz)
   out.n.push(nx/l,.62/l,nz/l);out.u.push(...cell(1,t,(e+1)/2))
  }
  out.i.push(base,base+1,base+3,base,base+3,base+2,base+2,base+3,base+5,base+2,base+5,base+4)
 }
 return finish(out)
}
// A folded leaf along x that rises, then bows under its own weight.
function frond(){
 const out=mesh(),steps=5
 for(let k=0;k<=steps;k++){
  const t=k/steps,y=1.36*t*(1-t)*1.6-.9*t*t+.4,fold=.17*Math.sin(Math.PI*Math.min(1,t+.12))
  for(const e of [-1,0,1]){
   out.p.push(t-.5,y-(e?fold:0),e*.5)
   const l=Math.hypot(.3*(t-.4),1,.45*e)
   out.n.push(.3*(t-.4)/l,1/l,.45*e/l);out.u.push(...cell(2,t,(e+1)/2))
  }
  if(k)for(const j of [0,1]){const b=k*3+j;out.i.push(b-3,b,b+1,b-3,b+1,b-2)}
 }
 return finish(out)
}
function clump(){
 const out=mesh()
 solid(out,blob(.53),v=>v)
 return finish(out)
}
// A straight normal lights both faces of a stand like the ground below.
function stand(k){
 const out=mesh()
 for(let j=0;j<3;j++){
  const a=j*Math.PI/3+.3,c=Math.cos(a),s=Math.sin(a),base=out.p.length/3,lean=.13*(j-1)
  for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]){
   out.p.push(c*u*.5-s*(lean*v*1.4+.12*(j-1)),v-.5,s*u*.5+c*(lean*v*1.4+.12*(j-1)))
   out.n.push(0,1,0);out.u.push(...cell(k,(u+1)/2,v))
  }
  out.i.push(base,base+1,base+2,base,base+2,base+3)
 }
 return finish(out)
}

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const Q=1/8192
// Unfold one grown tree. Heights run from 0 to 1 and the shape is centred on
// its middle, like every other shape. `tuft` is the light a point receives.
function tree(form,level){
 const out=mesh(),{limbs,cards,boughs,curtain,ratio}=grown[form],v=new T.Vector3(),n=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
 const point=(x,y,z,nx,ny,nz,u,w,t)=>{const l=Math.hypot(nx,ny,nz)||1;out.p.push(x,y-.5,z);out.n.push(nx/l,ny/l,nz/l);out.u.push(u,w);out.t.push(t);return out.p.length/3-1}
 function tube(line,sides,t){
  let last
  for(let k=0;k<line.length;k+=4){
   const [x,y,z,r]=[line[k]*Q,line[k+1]*Q,line[k+2]*Q,line[k+3]*Q],ring=[]
   for(let j=0;j<sides;j++){const e=j*2*Math.PI/sides,c=Math.cos(e),s=Math.sin(e);ring.push(point(x+c*r,y,z+s*r,c,.12,s,-1,0,t))}
   if(last)for(let j=0;j<sides;j++){const m=(j+1)%sides;out.i.push(last[j],ring[j],ring[m],last[j],ring[m],last[m])}
   last=ring
  }
 }
 if(level===WOOD){
  limbs.slice(0,30).forEach((l,k)=>tube(l,k?k<9?4:3:7,.8))
  return finish(out)
 }
 // Half extents of the crown, for the core and for the light inside it.
 let low=1,high=0,wide=0
 for(let k=0;k<cards.length;k+=8){low=Math.min(low,cards[k+1]*Q);high=Math.max(high,cards[k+1]*Q);wide=Math.max(wide,Math.hypot(cards[k]*Q,cards[k+2]*Q))}
 if(!cards.length){low=.04;high=1;wide=ratio/2}
 const mid=(low+high)/2,tall=Math.max(.04,(high-low)/2),conifer=boughs.length>0
 const depth=(x,y,z)=>Math.hypot(x/wide,(y-mid)/tall,z/wide)
 const light=(x,y,z)=>(.36+.64*smooth(.42,1.02,depth(x,y,z)))*(.78+.34*smooth(low,high,y))
 if(conifer){
  const spec=level===FAR?4:7
  for(let k=0;k<(level===FAR?4:1);k++){
   const y0=level===FAR?.03+.22*k:.04,y1=level===FAR?Math.min(1,y0+.44):.97,r0=ratio*.5*(level===FAR?(1-y0)*1.04:.5),base=out.p.length/3
   for(let j=0;j<=spec+2;j++){const e=j*2*Math.PI/(spec+2)+k,c=Math.cos(e),s=Math.sin(e),w=r0*(1+.14*Math.sin(j*5+k*3));point(c*w,y0-.02*(j%2),s*w,c,.45,s,-1,0,.42+.12*k);point(c*w*.08,y1,s*w*.08,c,.7,s,-1,0,.9)}
   for(let j=0;j<spec+2;j++){const m=base+2*j;out.i.push(m,m+1,m+3,m,m+3,m+2)}
  }
  if(level!==FAR)for(let k=0;k<boughs.length;k+=6*(level===LIGHT?2:1)){
   const [y,e,l,s,d,w]=[boughs[k]*Q,boughs[k+1]*Q/.4,boughs[k+2]*Q,boughs[k+3]*Q,boughs[k+4]*Q,boughs[k+5]*Q*(level===LIGHT?1.75:1.15)]
   const c=Math.cos(e),z=Math.sin(e),base=out.p.length/3
   for(const t of [0,.55,1])for(const side of [-1,1]){
    const r=l*t,h=y+s*r-d*t*t*l*1.6-.1*w*(t>0?1:.4),f=side*w*.5*(t?1:.7)
    point(c*r-z*f,h,z*r+c*f,c*.5-z*side*.25,.8,z*.5+c*side*.25,...cell(1,t,(side+1)/2),(.4+.6*t)*(.8+.3*y))
   }
   out.i.push(base,base+1,base+3,base,base+3,base+2,base+2,base+3,base+5,base+2,base+5,base+4)
  }
  return finish(out)
 }
 // A dark, uneven heart keeps the sky from showing through.
 const heart=blob(1,level===FAR?1:0),h=heart.attributes.position,base=out.p.length/3
 for(let k=0;k<h.count;k++){
  v.fromBufferAttribute(h,k);n.copy(v)
  const bump=1+.16*Math.sin(v.x*5+v.z*3.7+form.length)+.12*Math.sin(v.y*6.1+v.z*4.3),f=(level===FAR?1.02:.66)*bump
  const x=v.x*wide*f,y=mid+v.y*tall*f*(v.y<0?.92:1.03),z=v.z*wide*f
  point(x,y,z,n.x,n.y+.25,n.z,-1,0,level===FAR?.56+.5*smooth(-.9,.9,v.y):.36)
 }
 for(let k=0;k<heart.index.count;k++)out.i.push(base+heart.index.getX(k))
 heart.dispose()
 if(level===FAR){if(low>.18)tube(limbs[0],3,.24);return finish(out)}
 const step=level===LIGHT?2:1,grow=level===LIGHT?1.38:1,sheet=sheets[grown[form].leaf]??12
 for(let k=0;k<cards.length;k+=8*step){
  const [x,y,z,dx,dy,dz,s]=Array.from({length:7},(_,j)=>cards[k+j]*Q),turn=cards[k+7]*Q/.5,size=s*grow
  // Each spray looks outwards and up, a little off in its own direction.
  n.set(x/wide,.45+(y-mid)/tall*.8,z/wide).normalize()
  v.set(Math.sin(turn*3.1)+dx,Math.cos(turn*2.3)+dy*.5,Math.sin(turn*5.7)+dz).multiplyScalar(.5).add(n).normalize()
  a.set(0,1,0).cross(v);if(a.lengthSq()<.01)a.set(1,0,0);a.normalize();b.crossVectors(v,a)
  const c=Math.cos(turn),q=Math.sin(turn),first=out.p.length/3,t=light(x,y,z)
  for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const m=(i*c-j*q)*size,o=(i*q+j*c)*size,px=x+a.x*m+b.x*o,py=y+a.y*m+b.y*o,pz=z+a.z*m+b.z*o
   point(px,py,pz,n.x+.35*(px-x)/size,n.y+.35*(py-y)/size,n.z+.35*(pz-z)/size,...cell(sheet,(i+1)/2,(j+1)/2),t)
  }
  out.i.push(first,first+1,first+2,first,first+2,first+3)
 }
 for(let k=0;k<curtain.length;k+=6*step){
  const [x,y,z,l,w]=Array.from({length:5},(_,j)=>curtain[k+j]*Q),e=Math.atan2(z,x)+.5*Math.sin(k),c=Math.cos(e),s=Math.sin(e),first=out.p.length/3
  for(const [i,t] of [[-1,0],[1,0],[1,1],[-1,1]])point(x+c*.03*t-s*i*w*grow,y-l*t,z+s*.03*t+c*i*w*grow,c,.4,s,...cell(13,(i+1)/2,1-t),.95-.3*t)
  out.i.push(first,first+1,first+2,first,first+2,first+3)
 }
 return finish(out)
}
export const foliageShapes=()=>[crown(),bough(),frond(),clump(),...[4,5,6,7,8,9,10,11].map(stand),...Object.keys(grown).flatMap(f=>[LEAVES,LIGHT,WOOD,FAR].map(l=>tree(f,l)))]

// The sheet: a broadleaf sprig, a needle spray, a palm frond and a dense
// carpet used for cores and far trees. Grey levels only, tinted per plant.
// Drawn once per visit: every town shares the same pixels.
let printed
function texture(data,n){
 const map=new T.DataTexture(data,4*n,4*n)
 map.flipY=true;map.generateMipmaps=true
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4
 map.needsUpdate=true
 sheetsInUse.add(map);map.addEventListener('dispose',()=>sheetsInUse.delete(map))
 return map
}
const sheetsInUse=new Set()
export function leafSheet(n=256,ready){
 if(printed)return texture(printed,n)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=4*n
 const g=canvas.getContext('2d',{willReadFrequently:true})
 let seed=9241
 const random=()=>(seed=Math.imul(seed,48271)>>>0)/4294967296
 const grey=v=>{const c=Math.round(255*Math.max(0,Math.min(1,v)));return `rgb(${c},${c},${c})`}
 function leaf(x,y,a,len,wide,tone){
  g.save();g.translate(x,y);g.rotate(a)
  g.fillStyle=grey(tone)
  g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(len*.35,-wide,len,0);g.quadraticCurveTo(len*.35,wide,0,0);g.fill()
  g.fillStyle=grey(tone*.84)
  g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(len*.35,wide,len,0);g.lineTo(0,0);g.fill()
  g.restore()
 }
 const clip=(k,draw)=>{g.save();g.beginPath();g.rect(k%4*n,Math.floor(k/4)*n,n,n);g.clip();g.translate(k%4*n,Math.floor(k/4)*n);draw();g.restore()}
 const s=n/256
 // Rows of photographed sprigs take over from these drawn ones once loaded.
 for(const id of [0,12,13,14,15])clip(id,()=>{
  for(let k=0;k<120;k++){
   const a=random()*6.2832,r=Math.sqrt(random())*92*s,b=a+(random()-.5)*2.2
   leaf(n/2+r*Math.cos(a),n/2+r*Math.sin(a),b,(25+15*random())*s,(8+6*random())*s,.38+.5*k/120+.14*random())
  }
 })
 clip(1,()=>{
  g.lineCap='round'
  const spray=(x,y,a,len,tone)=>{
   const m=Math.round(len/(4.2*s))
   for(let k=0;k<m;k++)for(const e of [-1,1]){
    const t=k/m,b=a+e*(.95-.35*t),l=(20-8*t)*s
    g.strokeStyle=grey(tone*(.82+.36*random()));g.lineWidth=2.5*s
    g.beginPath();g.moveTo(x+Math.cos(a)*len*t,y+Math.sin(a)*len*t)
    g.lineTo(x+Math.cos(a)*len*t+Math.cos(b)*l,y+Math.sin(a)*len*t+Math.sin(b)*l);g.stroke()
   }
  }
  for(let k=0;k<15;k++){
   const t=k/15,e=k%2?1:-1
   spray((8+212*t)*s,n/2,e*(1.02-.5*t),(108-72*t)*s,.42+.3*random())
  }
  spray(4*s,n/2,0,232*s,.8)
 })
 clip(2,()=>{
  for(let k=0;k<62;k++){
   const t=k/62,len=(112*Math.sin(Math.PI*Math.min(1,.2+.78*t))**.7+10)*s
   for(const e of [-1,1])leaf((8+226*t)*s,n/2,e*(1.12-.62*t),len,(5.4-2*t)*s,.55+.36*random())
  }
  g.strokeStyle=grey(.95);g.lineWidth=4*s;g.beginPath();g.moveTo(2*s,n/2);g.lineTo(244*s,n/2);g.stroke()
 })
 clip(3,()=>{
  g.fillStyle=grey(.26);g.fillRect(0,0,n,n)
  for(let k=0;k<520;k++){
   const x=random()*n,y=random()*n,a=random()*6.2832,len=(22+14*random())*s,wide=(8+5*random())*s,tone=.3+.52*k/520+.16*random()
   for(const dx of [-n,0,n])for(const dy of [-n,0,n])if(x+dx>-50&&x+dx<n+50&&y+dy>-50&&y+dy<n+50)leaf(x+dx,y+dy,a,len,wide,tone)
  }
 })
 // Upright plants grow from the bottom of their cell.
 const hsl=(h,q,l)=>`hsl(${h} ${q}% ${l}%)`
 function blade(x,lean,high,wide,color){
  g.fillStyle=color;g.beginPath();g.moveTo(x-wide,n)
  g.quadraticCurveTo(x-wide+lean*.25,n-high*.62,x+lean,n-high)
  g.quadraticCurveTo(x+wide+lean*.25,n-high*.58,x+wide,n);g.fill()
 }
 // Point and direction along the same curve, to hang ears and flowers.
 const tipOf=(x,lean,high)=>[x+lean,n-high,Math.atan2(-high*.4,lean*.75)]
 clip(4,()=>{for(let k=0;k<34;k++)blade((40+176*random())*s,(random()-.5)*150*s,(95+150*random())*s,(3.4+2.4*random())*s,grey(.4+.45*random()))})
 clip(5,()=>{
  for(let k=0;k<13;k++)blade((30+196*random())*s,(random()-.5)*90*s,(70+80*random())*s,3*s,hsl(50,44,46+14*random()))
  for(let k=0;k<17;k++){
   const x=(22+212*random())*s,lean=(random()-.5)*60*s,high=(165+58*random())*s,light=50+18*random()
   blade(x,lean,high,1.9*s,hsl(45,50,light))
   const [u,v,a]=tipOf(x,lean,high)
   for(let j=0;j<7;j++)for(const e of [-1,1]){
    const p=u+Math.cos(a)*j*6*s,q=v+Math.sin(a)*j*6*s
    g.fillStyle=hsl(43+4*random(),58,light+6+5*random());g.beginPath();g.ellipse(p+e*2.4*s,q,6.4*s,3.1*s,a+e*.45,0,7);g.fill()
    g.strokeStyle=hsl(46,55,light+13);g.lineWidth=1.1*s;g.beginPath();g.moveTo(p,q);g.lineTo(p+Math.cos(a+e*.28)*25*s,q+Math.sin(a+e*.28)*25*s);g.stroke()
   }
  }
 })
 clip(6,()=>{
  for(const [x,high] of [[74,214],[178,232],[126,196]]){
   blade(x*s,4*s,high*s,5*s,hsl(82,42,36))
   for(let k=0;k<8;k++){
    const y=n-(26+k*22)*s,e=k%2?1:-1,len=(76-4*k+16*random())*s
    g.fillStyle=hsl(88+10*random(),47,27+13*random());g.beginPath();g.moveTo(x*s,y+4*s)
    g.quadraticCurveTo(x*s+e*len*.45,y-44*s,x*s+e*len,y+(6+20*random())*s);g.quadraticCurveTo(x*s+e*len*.42,y-26*s,x*s,y-5*s);g.fill()
   }
   for(let k=0;k<7;k++){g.strokeStyle=hsl(44,56,62);g.lineWidth=2.4*s;g.beginPath();g.moveTo((x+4)*s,n-(high-14)*s);g.lineTo((x+4+(k-3)*6)*s,n-(high+20-2*Math.abs(k-3))*s);g.stroke()}
   g.fillStyle=hsl(74,46,46);g.beginPath();g.ellipse((x+9)*s,n-high*.5*s,6.5*s,19*s,.22,0,7);g.fill()
   g.fillStyle=hsl(34,62,46);g.beginPath();g.ellipse((x+13)*s,n-(high*.5+18)*s,3.4*s,6*s,.22,0,7);g.fill()
  }
 })
 clip(7,()=>{
  for(let k=0;k<9;k++){
   const lean=(k-4)*30*s,high=(210-9*Math.abs(k-4)**1.7)*s,x=n/2
   for(let j=2;j<17;j++){
    const t=j/17,u=x+lean*t*t*1.05+lean*.2*t,v=n-high*(1.35*t-.42*t*t),a=Math.atan2(-high*(1.35-.84*t),lean*(2.1*t+.2)),len=(34*Math.sin(Math.PI*(1-t)**.75)+5)*s
    for(const e of [-1,1])leaf(u,v,a+e*1.15,len,5.4*s,.38+.34*t+.14*random())
   }
  }
 })
 clip(8,()=>{
  for(let k=0;k<24;k++)blade((62+132*random())*s,(random()-.5)*110*s,(60+60*random())*s,3*s,hsl(92,17,43+10*random()))
  for(let k=0;k<27;k++){
   const x=(66+124*random())*s,lean=(random()-.5)*172*s,high=(150+76*random())*s
   blade(x,lean,high,1.6*s,hsl(92,20,42))
   const [u,v,a]=tipOf(x,lean,high)
   for(let j=0;j<8;j++){g.fillStyle=hsl(262+12*random(),42+10*random(),46+16*random());g.beginPath();g.ellipse(u-Math.cos(a)*(j*7-14)*s,v-Math.sin(a)*(j*7-14)*s,6*s,4.6*s,a,0,7);g.fill()}
  }
 })
 clip(9,()=>{
  for(const [x,high] of [[60,168],[198,186],[128,212]]){
   blade(x*s,3*s,high*s,4*s,hsl(92,36,33))
   for(let k=0;k<6;k++){const e=k%2?1:-1;g.fillStyle=hsl(92,42,28+13*random());g.beginPath();g.ellipse((x+e*22)*s,n-(28+24*k)*s,25*s,12*s,e*-.42,0,7);g.fill()}
   for(let k=0;k<17;k++){const a=k*.37;g.fillStyle=hsl(47+5*random(),96,56+8*random());g.beginPath();g.ellipse((x+3+Math.cos(a)*25)*s,n-high*s+Math.sin(a)*23*s,16*s,7*s,a,0,7);g.fill()}
   g.fillStyle=hsl(27,62,33);g.beginPath();g.ellipse((x+3)*s,n-high*s,12*s,11*s,0,0,7);g.fill()
  }
 })
 clip(10,()=>{
  for(let k=0;k<28;k++)blade((44+168*random())*s,(random()-.5)*96*s,(130+110*random())*s,3.2*s,hsl(70+16*random(),32,36+16*random()))
  for(let k=0;k<6;k++){
   const x=(60+136*random())*s,lean=(random()-.5)*38*s,high=(186+42*random())*s
   blade(x,lean,high,1.8*s,hsl(66,30,42));g.fillStyle=hsl(24,46,27);g.beginPath();g.ellipse(x+lean*.9,n-high+18*s,5*s,19*s,lean/high,0,7);g.fill()
  }
 })
 clip(11,()=>{
  for(let k=0;k<24;k++)blade((40+176*random())*s,(random()-.5)*110*s,(70+100*random())*s,2.6*s,hsl(84+12*random(),38,34+16*random()))
  const petals=[[4,82,50],[4,82,50],[0,0,96],[48,92,60],[222,62,62],[320,52,70]]
  for(let k=0;k<19;k++){
   const x=(44+168*random())*s,lean=(random()-.5)*110*s,high=(88+118*random())*s,[h,q,l]=petals[k%petals.length]
   blade(x,lean,high,1.4*s,hsl(88,34,40))
   for(let j=0;j<6;j++){g.fillStyle=hsl(h,q,l*(.9+.14*random()));g.beginPath();g.ellipse(x+lean+Math.cos(j*1.05)*6.4*s,n-high+Math.sin(j*1.05)*5*s,7.4*s,5.4*s,j*1.05,0,7);g.fill()}
   g.fillStyle=hsl(h===0?46:28,70,h===0?56:20);g.beginPath();g.arc(x+lean,n-high,3.4*s,0,7);g.fill()
  }
 })
 // Transparent texels borrow a mid tone: filtered edges stay clean. Painted
 // plants keep their own hues, stored for the gain applied in the shader.
 const hidden=[[120,120,120],[178,142,72],[84,112,50],[110,110,110],[126,112,140],[112,124,50],[104,108,62],[92,112,56]]
 const gain=Uint8Array.from({length:256},(_,v)=>Math.round(255*(v/255)**2.2/1.66))
 function print(){
  const pixels=g.getImageData(0,0,4*n,4*n),data=pixels.data
  for(let y=0,k=0;y<4*n;y++)for(let x=0;x<4*n;x++,k+=4){
   const row=Math.floor(y/n),id=row*4+Math.floor(x/n)
   if(!data[k+3])for(let j=0;j<3;j++)data[k+j]=id<4||id>11?118:hidden[id-4][j]
   if(id>4&&id!==7&&id<12)for(let j=0;j<3;j++)data[k+j]=gain[data[k+j]]
  }
  return new Uint8Array(data.buffer)
 }
 const map=texture(printed=print(),n)
 if(typeof Image!=='undefined'){
  const photo=new Image()
  photo.onload=()=>{
   for(const [from,to] of [[0,12],[1,13],[2,14],[3,15],[4,1]]){
    const x=to%4*n,y=Math.floor(to/4)*n
    g.clearRect(x,y,n,n);g.drawImage(photo,from*256,0,256,256,x,y,n,n)
   }
   printed=print()
   for(const m of sheetsInUse){m.image.data=printed;m.needsUpdate=true}
   ready?.()
  }
  photo.src=new URL('./sprigs.webp',import.meta.url).href
 }
 return map
}

// Hooks for the shared instance material. `warped` is the vertex code that
// moves an instance with its lot; it must run after `sprig` is set.
export function leafy(shader,paint,sheet){
 weatherUniforms(shader,paint)
 shader.uniforms.sprigs={value:sheet}
 shader.uniforms.autumn=paint.autumn??={value:0}
 shader.uniforms.breeze=paint.breeze??={value:new T.Vector2()}
 shader.vertexShader='attribute float tuft;varying vec4 sprig;varying vec3 standing;varying float turning,upright;uniform vec2 breeze;uniform float snow;\n'+shader.vertexShader
  .replace('#include <color_vertex>',`#include <color_vertex>
   // Leaves that fall carry a flag in their green channel.
   turning=0.;
   if(vColor.g>4.){vColor.g-=8.;turning=1.;}
  `)
  .replace('#include <begin_vertex>',`#include <begin_vertex>
   sprig=vec4(uv,(.56+.44*smoothstep(.34,.96,length(position)*2.))*(.82+.3*(position.y+.5)),fract(dot(instanceMatrix[3].xyz,vec3(3.13,1.71,5.37))));
   if(tuft>0.)sprig.z=tuft;
   upright=0.;
   if(normal.y>.9999){
    // Crops and grass: shade at the foot, and buried under deep snow.
    upright=1.;sprig.z=.5+.62*(position.y+.5);
    transformed.y=(transformed.y+.5)*(1.-.72*smoothstep(.15,.9,snow))-.5;
   }
   standing=(instanceMatrix*vec4(transformed,1.)).xyz;
   if(breeze.x>0.){
    // Only a view that is redrawn anyway moves real leaves.
    float wave=sin(breeze.y*1.7+standing.x*1.3+standing.z*.9)+.5*sin(breeze.y*4.3+dot(position,vec3(9.,5.,7.)));
    transformed+=inverse(mat3(instanceMatrix))*(vec3(.8,.12*(1.-upright),.5)*wave*breeze.x*.009*(position.y+.6-.1*upright));
   }
  `)
 shader.fragmentShader=weatheredGLSL+'varying vec4 sprig;varying vec3 standing;varying float turning,upright;uniform sampler2D sprigs;uniform float autumn;\n'+shader.fragmentShader
  .replace('#include <color_fragment>',`#include <color_fragment>
   vec4 cut;
   if(sprig.x<-.5){
    vec3 n=normalize(vNormal);
    vec2 q=abs(vNormal.y)>.6?standing.xz:vec2(standing.x+standing.z,standing.y);
    cut=textureGrad(sprigs,vec2(.75)+vec2(.25)*fract(q*1.7),dFdx(q)*.425,dFdy(q)*.425);
    // A ragged rim hides the facets of cores and far crowns.
    vec3 seen=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
    if(dot(n,seen)<.62*cut.r-.06)discard;
   }else{
    cut=texture2D(sprigs,sprig.xy);
    vec2 step1=fwidth(sprig.xy)*1024.;
    cut.a*=1.+.3*max(0.,log2(max(step1.x,step1.y)));
    if(cut.a<.42)discard;
   }
   diffuseColor.rgb*=1.+vec3(.2,.06,-.1)*(sprig.w-.5);
   if(turning*autumn>0.){
    float gold=smoothstep(1.-autumn*1.15,1.15-autumn*1.15,sprig.w+.22*cut.r);
    vec3 fallen=mix(vec3(.62,.13,.03),mix(vec3(.72,.32,.035),vec3(.78,.55,.08),smoothstep(.3,.8,fract(sprig.w*7.3))),smoothstep(.12,.5,fract(sprig.w*3.7)));
    diffuseColor.rgb=mix(diffuseColor.rgb,fallen*.82,gold*.9);
   }
   diffuseColor.rgb*=cut.rgb*1.66*sprig.z;
  `)
  .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   normal=normalize(vNormal);
   diffuseColor.rgb=weathered(diffuseColor.rgb,standing,.2+.8*transformDirectionByInverseViewMatrix(normal,viewMatrix).y*smoothstep(.2,.5,cut.r),0.);
  `)
  // Light passes through thin leaves.
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   totalEmissiveRadiance+=diffuseColor.rgb*vec3(.05,.065,.015)*(1.-smoothstep(0.,.5,snow));`)
  // This alpha tells the compositor which pixels rustle in the wind.
  .replace('#include <dithering_fragment>',`#include <dithering_fragment>
   gl_FragColor.a=mix(gl_FragColor.a,mix(.988,.9765,upright),sheen);`)
}
