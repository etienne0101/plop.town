// Animals that move about their pasture. Each flock keeps to its own part
// of a farm and strolls from plot to plot, every animal in its own place,
// so no two ever meet. A position depends only on the clock: nothing is
// stored, and a hidden or paused town costs nothing.
import * as T from 'three'

export const maxHerd=140
const rand=n=>Math.abs(Math.sin(n*73.31+4)*7432.1)%1
const ease=u=>u*u*(3-2*u)
const smooth=(a,b,v)=>ease(Math.max(0,Math.min(1,(v-a)/(b-a))))
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))

// Plots per flock, animals per flock, stroll speed (plots per second) and
// size. A sheep is about 1.3 m long, a cow 2.4 m, on plots of 12.5 m.
export const breeds={
 sheep:{reach:5,flock:7,speed:.075,size:.62},
 goat:{reach:4,flock:4,speed:.095,size:.66},
 cow:{reach:4,flock:3,speed:.055,size:.92}
}
const places=[[-.27,.02],[.25,-.24],[.02,.28],[.28,.2],[-.24,-.28],[0,-.05],[-.29,.3],[.04,-.33]]
const wide=[[-.3,-.27],[.27,-.02],[-.2,.29]]

// farms: [{lots,members,shed,stock,seed,side,busy,open(i,j)}]. busy plots
// hold crops, a tree or hay. open tells whether no hedge stands between.
export function flocks(farms,grid){
 const out=[]
 for(const {lots,shed,stock,seed,side,busy,open} of farms){
  const one=lots.length===1
  const free=new Set(one?lots:lots.filter(i=>!shed.has(i)&&!busy.has(i)))
  let n=0
  while(free.size&&out.length<900){
   const kind=stock[n%stock.length],breed=breeds[kind],home=free.values().next().value
   const land=[home],from=new Map([[home,null]])
   free.delete(home)
   for(const i of land)for(const j of grid.lots[i].neighbors){
    if(land.length>=breed.reach)break
    if(free.has(j)&&open(i,j)){free.delete(j);land.push(j);from.set(j,i)}
   }
   // There and back again along the plots, always over a shared edge.
   const walk=[home]
   for(const target of land.slice(1)){
    const path=[]
    for(let i=target;i!=null;i=from.get(i))path.unshift(i)
    const back=[]
    for(let i=walk.at(-1);!path.includes(i);i=from.get(i))back.push(from.get(i))
    const meet=path.indexOf(back.at(-1)??walk.at(-1))
    walk.push(...back,...path.slice(meet+1))
   }
   for(let i=from.get(walk.at(-1));i!=null&&i!==home;i=from.get(i))walk.push(i)
   while(walk.length<3)walk.push(walk[walk.length%Math.max(1,land.length)]??home)
   const legs=walk.map((i,k)=>{
    const j=walk[(k+1)%walk.length],a=grid.lots[i],b=grid.lots[j]
    return {hold:9+rand(seed+n*31+k*7)*13,go:Math.max(.16,Math.hypot(a.x-b.x,a.z-b.z))/breed.speed}
   })
   const period=legs.reduce((s,l)=>s+l.hold+l.go,0)
   const count=one?Math.min(3,breed.flock):Math.min(breed.flock,Math.max(1,Math.round(land.length*breed.flock/breed.reach+rand(seed+n)*.8)))
   for(let m=0;m<count;m++){
    const id=home*13+m*7+n
    const stops=walk.map((i,k)=>{
     let [a,b]=kind==='cow'?wide[m]:places[(m+n)%places.length]
     a+=(rand(id+k*3)-.5)*.13;b+=(rand(id+k*5+1)-.5)*.13
     // Beside the barn of a single plot, a strip along its side is free.
     if(one){const t=(m-1)*.27+(rand(id+k)-.5)*.12;[a,b]=side%2?[.38,t]:[t,.38]}
     const [x,z]=grid.at(i,a,b)
     return {x,z}
    })
    stops.forEach((s,k)=>{const q=stops[(k+1)%stops.length];s.d=Math.hypot(q.x-s.x,q.z-s.z);s.yaw=s.d<.02?0:Math.atan2(q.x-s.x,q.z-s.z)})
    out.push({kind,id,seed,stops,legs,period,shift:rand(seed+n)*period+rand(id+9)*4.5})
   }
   n++
  }
 }
 return out
}

// Where an animal is at time t: {x,z,yaw,walk,stride}. walk goes from 0,
// grazing, to 1. The stride follows the ground covered, so feet hold.
export function stroll(animal,t,out={}){
 const {stops,legs,period}=animal
 let left=((t+animal.shift)%period+period)%period,k=0
 while(k<legs.length-1&&left>=legs[k].hold+legs[k].go){left-=legs[k].hold+legs[k].go;k++}
 const a=stops[k],b=stops[(k+1)%stops.length],last=stops[(k+stops.length-1)%stops.length]
 const {hold,go}=legs[k]
 if(left<hold){
  out.x=a.x;out.z=a.z;out.walk=0;out.stride=0
  out.yaw=last.yaw+turn(a.yaw-last.yaw)*smooth(hold-2.2,hold,left)
 }else{
  const u=Math.min(1,(left-hold)/go),e=ease(u)
  out.x=a.x+(b.x-a.x)*e;out.z=a.z+(b.z-a.z)*e;out.yaw=a.yaw
  out.walk=a.d<.02?0:Math.min(1,u*8,(1-u)*8);out.stride=e*a.d
 }
 return out
}

const cattle=[[0xf1e8d8,0x3b2f2a],[0xa85f35,0x8d4c2b],[0xf3ead6,0xb8673a],[0x5c3b2a,0x4a2f22],[0xead9bb,0xe0cba6]]
const goats=[[0xb57641,0x5b3a28],[0x73513a,0x3d2b22],[0xefe4cf,0xd9c6a6],[0x3c332e,0x2a2421]]

// One animal from a dozen simple parts. part(shape,x,y,z,w,h,d,colour,
// pitch) receives coordinates in the animal's own frame, nose along +z.
export function drawAnimal(part,animal,{walk=0,stride=0,rest=0,nod=0}){
 const {kind,id,seed}=animal,cow=kind==='cow',goat=kind==='goat',sheep=kind==='sheep'
 const [coat,mark]=cow?cattle[Math.floor(rand(rand(id)<.72?seed+3:id+1)*cattle.length)]:goat?goats[Math.floor(rand(id)*goats.length)]:[rand(id)<.6?0xffffff:0xf4f0e8,rand(seed+5)<.35?0x4b423c:0xe9dcc7]
 const leg=goat?.105:cow?.088:.066,down=leg*.8*rest,foot=cow?.034:.024
 if(rest<.92)for(const s of [-1,1])for(const f of [-1,1]){
  const swing=Math.sin(stride*(cow?42:62)+(s*f>0?0:Math.PI))*.42*walk
  part(0,s*(cow?.042:.034),0,f*.077-Math.sin(swing)*leg*.5,foot,Math.max(.012,leg*(1-rest)),foot,sheep?mark:cow?coat:mark,swing)
 }
 const y=leg*.9-down
 if(sheep){
  part(1,0,y,0,.158,.142,.236,coat)
  part(1,0,y+.052,-.028,.128,.104,.166,coat)
 }else if(goat){
  part(0,0,y,0,.082,.097,.22,coat)
  part(0,0,y+.083,-.012,.03,.022,.19,mark)
  part(0,0,y+.075,-.118,.022,.052,.024,coat,-.5)
 }else{
  part(1,0,y-.012,.004,.142,.148,.3,coat)
  part(0,0,y+.024,-.03,.106,.104,.19,coat)
  part(0,.012,y+.05,-.052,.1,.083,.076,mark)
  part(0,-.012,y+.056,.05,.1,.075,.058,mark)
  part(0,0,y-.002,-.136,.014,.116,.014,mark)
 }
 // Head on the grass while grazing, up when it walks or looks around.
 const up=Math.max(walk,nod,rest*.6),hx=0,hz=cow?.172:.148,low=cow?.02:.012
 const hy=low+(y+(goat?.115:cow?.085:.082)-low)*up,neck=(y+.06+hy)/2
 part(0,hx,neck-.03,(hz+.09)/2,cow?.066:.05,.07,Math.max(.07,hz-.075),sheep?coat:coat,.9*(1-up)-.35*up)
 part(0,hx,hy,hz,cow?.078:.056,cow?.082:.062,cow?.11:.088,sheep||cow?mark:coat,.55*(1-up))
 part(0,hx,hy+(cow?.004:.002),hz+(cow?.052:.044),cow?.06:.036,cow?.04:.032,.03,cow?0xd8a288:goat?mark:0x6b5a50,.55*(1-up))
 for(const s of [-1,1]){
  if(goat)part(0,s*.017,hy+.058,hz-.03,.012,.066,.014,0xe8d6b0,-.55)
  else part(0,s*(cow?.054:.04),hy+(cow?.056:.04),hz-.022,cow?.04:.032,.015,.02,sheep?mark:coat)
  if(cow)part(0,s*.032,hy+.08,hz-.02,.012,.04,.012,0xefe3c8)
 }
}

export function herdView(scene){
 const material=new T.MeshLambertMaterial()
 const box=new T.BoxGeometry().translate(0,.5,0),round=new T.IcosahedronGeometry(.5,1).translate(0,.5,0)
 const meshes=[box,round].map((geo,k)=>{
  const m=new T.InstancedMesh(geo,material,maxHerd*[15,2][k])
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=0;m.visible=false
  scene.add(m);return m
 })
 const pose=new T.Object3D(),color=new T.Color(),point=new T.Vector3(),at={},state={}
 let x=0,y=0,z=0,u=1,v=0,yaw=0,size=1
 function part(shape,a,b,c,w,h,d,tint,pitch=0){
  const m=meshes[shape]
  if(m.count>=m.instanceMatrix.count)return
  pose.position.set(x+(a*u+c*v)*size,y+b*size,z+(c*u-a*v)*size)
  pose.rotation.set(pitch,yaw,0,'YXZ');pose.scale.set(w*size,h*size,d*size);pose.updateMatrix()
  m.setMatrixAt(m.count,pose.matrix);m.setColorAt(m.count++,color.setHex(tint))
 }
 return {
  // Draw the animals in view and return how many there are. grow brings
  // them in gently as the camera comes closer.
  show(list,camera,sample,clock,{rest=0,grow=1}={}){
   for(const m of meshes)m.count=0
   let n=0
   if(grow>0)for(const animal of list){
    if(n>=maxHerd)break
    stroll(animal,clock,at)
    y=sample(at.x,at.z)+.03
    point.set(at.x,y,at.z).project(camera)
    if(Math.abs(point.x)>1.06||Math.abs(point.y)>1.06||point.z>1||point.z<-1)continue
    x=at.x;z=at.z;yaw=at.yaw;u=Math.cos(yaw);v=Math.sin(yaw);size=breeds[animal.kind].size*grow
    state.walk=at.walk*(1-rest);state.stride=at.stride;state.rest=rest
    state.nod=smooth(.72,.9,Math.sin(clock*.31+animal.id*1.7))*(1-at.walk)
    drawAnimal(part,animal,state);n++
   }
   for(const m of meshes){
    m.visible=!!m.count
    if(!m.count)continue
    for(const [attr,stride] of [[m.instanceMatrix,16],[m.instanceColor,3]]){
     attr.clearUpdateRanges();attr.addUpdateRange(0,m.count*stride);attr.needsUpdate=true
    }
   }
   return n
  },
  dispose(){for(const m of meshes){m.removeFromParent();m.dispose();m.geometry.dispose()}material.dispose()}
 }
}
