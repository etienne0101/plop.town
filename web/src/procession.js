import * as T from 'three'
import {crowd,loadCast,metre,steps} from './cast.js'
import {streetGraph} from './traffic.js'
import {bikeRoad} from './streets.js'

// Use the traffic network, including porches and the intermediate deck
// samples of elevated crossings. Choose the exit closest to the view.
export function promenade(grid,cells,sample,pane){
 const {roads,links}=streetGraph(grid,cells)
 const point=i=>cells[i].point??grid.lots[i]
 let i,best=Infinity
 for(const j of roads){
  const p=point(j),d=(p.x-pane.x)**2+(p.z-pane.z)**2
  if(d<best){best=d;i=j}
 }
 if(i==null)return
 const p=point(i)
 const height=a=>a.deck??sample(a.x,a.z)
 const state={x:p.x,z:p.z,y:height(p),bike:bikeRoad(cells[i]),travel:0,yaw:0}
 let path=[],traversed=[],target,prev,direction
 function choose(angle,forward){
  let high=-Infinity,next
  for(const j of links.get(i)){
   const a=point(i),b=point(j)
   const dot=Math.cos(Math.atan2(b.x-a.x,b.z-a.z)-angle)
   const score=dot-(forward&&j===prev&&dot<.9?1.55:0)
   if(score>high){high=score;next=j}
  }
  return next
 }
 const first=choose(Math.atan2(pane.dx,pane.dz))
 if(first!=null)state.yaw=Math.atan2(point(first).x-p.x,point(first).z-p.z)
 function step(dt,angle,forward=true,pace=1){
  if(path.length&&direction!==forward){
   const origin=i
   i=target;target=origin
   const remaining=path
   path=traversed.reverse()
   traversed=remaining.reverse()
   prev=null
  }
  direction=forward
  if(!path.length){
   target=choose(angle,forward)
   if(target==null)return false
   if(target===prev&&links.get(i).length===1){
    const a=point(i),b=point(target)
    if(Math.cos(Math.atan2(b.x-a.x,b.z-a.z)-angle)<0)return false
   }
   const a=cells[i].over,b=cells[target].over
   const span=a?.b===target?a:b?.b===i?b:null
   path=span?(span===a?span.points.slice():span.points.slice().reverse()):[point(target)]
   traversed=[point(i)]
   if(span)path.shift()
   state.bike=span?span.id==='cycleway':bikeRoad(cells[target])||bikeRoad(cells[i])
  }
  const to=path[0],dx=to.x-state.x,dz=to.z-state.z,d=Math.hypot(dx,dz)
  const shift=Math.min(d,dt*pace*(state.bike?.69:.36)),t=d?shift/d:1
  if(d>.001){
   const delta=Math.atan2(dx,dz)+(forward?0:Math.PI)-state.yaw
   state.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*10)
  }
  state.x+=dx*t;state.z+=dz*t;state.travel+=forward?shift:-shift
  if(to.deck!=null||point(i).deck!=null)state.y+=(height(to)-state.y)*t
  else state.y=sample(state.x,state.z)
  if(t===1){
   traversed.push(path.shift())
   if(!path.length){prev=i;i=target}
  }
  return true
 }
 return {state,step}
}

// The queen and her litter. Four bearers carry a gilded chair slung between two
// poles; she may step down, walk ahead of it in her heels and climb back in.
// Lengths of the chair are hundredths of a town unit. `heel` is told whenever a
// foot lands, so that the sound keeps the rhythm of the walk.
const royalInk=[0xd88a67,0x8a2f7c,0xe33378,0x7fd0a0,0x731041,0xf6bf59]
const bearerInk=[[0x9c553b,0x17131a],[0xf1b68e,0x7a4a26],[0xbb7651,0x2a1d18],[0xe69c73,0x17131a]].map(([a,b])=>[a,b,0x1f2a44,0x17172c,0x100e19,0xe33378])
const gap=.4,ahead=.27,stepDown=1.5
export function procession(scene,heel,paved=()=>0){
 const group=new T.Group(),pose=new T.Object3D(),color=new T.Color()
 const mat=new T.MeshLambertMaterial()
 const shapes=[new T.BoxGeometry(),new T.SphereGeometry(.5,16,10),new T.TorusGeometry(.45,.05,6,24).rotateY(Math.PI/2),new T.CylinderGeometry(.5,.5,1,12)]
 const meshes=shapes.map(g=>new T.InstancedMesh(g,mat,300))
 for(const m of meshes){m.count=0;m.frustumCulled=false;group.add(m)}
 scene.add(group);group.scale.setScalar(.01)
 const ink=0x17172c,white=0xfff5e7,gold=0xf6bf59,deep=0xc98a2c,wine=0x731041,pink=0xe33378
 function part(x,y,z,w,h,d,c,type=0,rz=0,rx=0){
  const m=meshes[type]
  if(m.count>=300)return
  pose.position.set(x,y,z);pose.rotation.set(rx,0,rz);pose.scale.set(w,h,d);pose.updateMatrix()
  m.setMatrixAt(m.count,pose.matrix);m.setColorAt(m.count++,color.set(c))
 }
 const sides=[-1,1]
 // Shoulder poles with turned ends, and gilded hangers down to the floor.
 for(const s of sides){
  part(s*5.35,15.9,0,.75,36,.75,gold,3,0,Math.PI/2)
  for(const e of sides){
   part(s*5.35,15.9,e*18,1.35,1.35,1.35,gold,1);part(s*5.35,15.9,e*16.6,1.05,1.05,.7,deep,1)
   part(s*5.35,13.2,e*6,.42,5.6,.42,gold,3);part(s*5.35,10.6,e*6,.95,.8,.95,deep,1);part(s*5.35,16.1,e*6,1.1,1.1,1.5,deep,1)
  }
  part(s*5.3,10,0,.7,1.5,13,gold);part(s*5.62,10,0,.12,.8,12,wine)
 }
 part(0,10,0,10.6,1,13,wine);part(0,10.52,0,9.4,.12,12,pink)
 for(const e of sides)part(0,10,e*6.4,11.2,1.5,.6,gold)
 for(let k=-5;k<=5;k++)for(const s of sides){part(s*5.7,8.9,k*1.12,.36,1.15,.36,gold,1);part(k*1,8.9,s*6.75,.36,1.15,.36,gold,1)}
 // Chair: seat, arms, tufted back, a shell crest and curled feet.
 const seat=16.4,back=-3.6
 part(0,seat-.75,-.6,7.6,.9,6.6,gold);part(0,seat+.05,-.6,7,1.1,6.2,wine,1)
 for(const s of sides){
  for(const z of [-3.3,2.1])part(s*3.4,13,z,.7,5,.7,gold,3)
  part(s*3.95,seat+2.5,-.7,.65,.6,6,gold);part(s*3.95,seat+2.8,-.7,1,.55,5.2,wine,1);part(s*3.95,seat+2.5,2.4,1.15,1.15,1.15,deep,1);part(s*3.95,seat+1.1,2,.5,2.6,.5,gold,3)
  part(s*3.75,seat+5.4,back-.3,.75,11,.75,gold,3);part(s*3.75,seat+11.2,back-.3,1.3,1.5,1.3,deep,1)
 }
 part(0,seat+5.6,back-.3,7.2,10.4,.5,gold);part(0,seat+5.6,back,6.4,9.4,.5,wine);part(0,seat+5.6,back-.6,6.4,9.4,.3,wine)
 for(let j=-1;j<=1;j++)for(let k=0;k<4;k++)for(const z of [back+.28,back-.78])part(j*2+(k%2?.5:0)-.25,seat+2.4+k*2.1,z,.4,.4,.26,gold,1)
 for(let k=0;k<9;k++){const a=k*.35-1.4;part(Math.sin(a)*2.6,seat+11+Math.cos(a)*2.3,back-.3,.75,2.4,.6,k%2?gold:pink,1,-a)}
 part(0,seat+10.9,back-.2,2,1.6,1.2,deep,1)
 const counts=meshes.map(m=>m.count)
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 // Petals fall slowly around the queen, then rest on the paving.
 const bits=new T.InstancedMesh(new T.PlaneGeometry(1,1.3),new T.MeshBasicMaterial({side:T.DoubleSide,color:0xffffff}),130)
 bits.count=0;bits.frustumCulled=false;scene.add(bits)
 const rose=[0xff6fa8,0xffb3d1,0xffe08a,0xffffff,0xd84a86]
 let thrown=[]
 function cheer(now){
  if(thrown.length>90)thrown=thrown.slice(40)
  for(let k=0;k<(still?14:42);k++){
   const a=Math.random()*6.283,v=.05+Math.random()*.15
   thrown.push({t:now,x:queen.x,y:queen.y+.2,z:queen.z,vx:Math.sin(a)*v,vz:Math.cos(a)*v,vy:.16+Math.random()*.16,spin:Math.random()*6,tint:rose[k%5],floor:floor+.005})
  }
 }
 function scatter(now){
  if(!thrown.length&&!bits.count)return
  thrown=thrown.filter(b=>now-b.t<9000)
  thrown.forEach((b,k)=>{
   const t=still?3:(now-b.t)/1000,rise=b.vy*(1-Math.exp(-t*2.4))/2.4-.075*Math.max(0,t-.25),y=Math.max(b.floor,b.y+rise),rest=y===b.floor
   const drift=(1-Math.exp(-t*1.1))/1.1,fade=Math.min(1,(9-(now-b.t)/1000)*.8)
   pose.position.set(b.x+b.vx*drift+(rest?0:Math.sin(t*3+b.spin)*.012),y,b.z+b.vz*drift)
   pose.rotation.set(rest?-1.57:t*3+b.spin,b.spin,rest?0:t*2);pose.scale.setScalar(.0095*Math.max(.01,fade));pose.updateMatrix()
   bits.setMatrixAt(k,pose.matrix);bits.setColorAt(k,color.set(b.tint))
  })
  bits.count=thrown.length;bits.instanceMatrix.needsUpdate=true;if(bits.instanceColor)bits.instanceColor.needsUpdate=true
 }
 let folk,gone=false
 loadCast().then(data=>{if(!gone)folk=crowd(scene,data,8)}).catch(()=>{})
 const queen={x:0,y:0,z:0,yaw:0},chair={x:0,y:0,z:0,yaw:0},trail=[]
 // down goes from 0, seated, to 1, on her feet. lag is how far behind her the
 // empty chair follows, along the very path she took.
 let wanted=0,down=0,lag=0,gait=0,march=0,rest=1,halt=1,last=0,travel=null,floor=0
 const smooth=t=>t*t*(3-2*t),turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t
 function follow(p){
  const top=trail[trail.length-1]
  if(!top||Math.hypot(p.x-top.x,p.z-top.z)>.012){trail.push({x:p.x,y:p.y,z:p.z,yaw:p.yaw});if(trail.length>140)trail.shift()}
  chair.x=p.x;chair.y=p.y;chair.z=p.z;chair.yaw=p.yaw
  let left=lag,a=p
  for(let k=trail.length-1;k>=0&&left>0;k--){
   const b=trail[k],d=Math.hypot(a.x-b.x,a.z-b.z),t=d?Math.min(1,left/d):0
   chair.x=a.x+(b.x-a.x)*t;chair.y=a.y+(b.y-a.y)*t;chair.z=a.z+(b.z-a.z)*t;chair.yaw=turn(a.yaw??p.yaw,b.yaw,t)
   left-=d;a=b
  }
 }
 function update(p,now=0){
  const dt=last?Math.min(.1,Math.max(0,(now-last)/1000)):0,first=!last;last=now
  const moved=travel==null?0:p.travel-travel;travel=p.travel
  const goal=wanted
  // She only sits once the bearers wait right behind her, and they only close
  // the gap again once she is comfortable.
  down=still&&goal!==down?goal:Math.max(0,Math.min(1,down+Math.sign(goal-down)*Math.min(Math.abs(goal-down),dt/stepDown)))
  if(down===1&&moved)lag=Math.min(gap,lag+Math.abs(moved))
  else if(!down&&lag)lag=Math.max(0,lag-dt*.3)
  const before={x:chair.x,z:chair.z},was={x:queen.x,z:queen.z}
  follow(p)
  const ground=.004+Math.max(.012,paved(p.x,p.z))
  floor=p.y+ground
  const lift=p.bike&&lag<.02?.043:0,cu=Math.sin(chair.yaw),cv=Math.cos(chair.yaw)
  const jump=first?0:Math.hypot(chair.x-before.x,chair.z-before.z),dir=moved<0?-1:1
  march+=dir*jump/(folk?folk.data.rigs[1].stride*metre:.19)
  halt=first?1:Math.max(0,Math.min(1,halt+(jump>dt*.03?-dt:dt)*4))
  const sway=still?0:.006*Math.sin(march*4*Math.PI)*(1-halt)
  group.position.set(chair.x,chair.y+ground+lift+sway*.35,chair.z);group.rotation.set(0,chair.yaw,sway,'YXZ')
  // On her feet she starts just in front of the chair and gains on it.
  const lead=ahead*(1-lag/gap),t=smooth(down),throne=.105
  const fx=p.x+Math.sin(p.yaw)*lead,fz=p.z+Math.cos(p.yaw)*lead
  const sx=chair.x+cu*.008,sz=chair.z+cv*.008,side=Math.sin(Math.PI*t)
  queen.x=sx+(fx-sx)*t;queen.z=sz+(fz-sz)*t
  queen.y=chair.y+ground+lift+throne+(p.y-chair.y-lift-throne)*Math.max(0,Math.min(1,t*1.5-.25))+side*.012
  queen.yaw=turn(chair.yaw,p.yaw,t)
  const strides=first?0:Math.hypot(queen.x-was.x,queen.z-was.z),walking=down===1&&strides>dt*.02
  rest=Math.max(0,Math.min(1,rest+(walking?-dt:dt)*4.2))
  scatter(now)
  if(folk){
   const cycle=folk.data.rigs[0].stride*metre,to=gait+dir*strides/cycle
   if(down===1&&walking)for(let n=steps(folk.data,0,Math.min(gait,to),Math.max(gait,to));n>0;n--)heel?.(1)
   if(down>0&&down<1&&goal&&smooth(Math.max(0,down-dt/stepDown))*1.5<1.2&&t*1.5>=1.2)heel?.(.8)
   gait=to
   folk.begin()
   if(t>.5)folk.shade(queen.x,queen.y,queen.z,.085)
   for(const s of sides)for(const e of sides){
    const x=s*.074,z=e*.108,k=(s+1)+(e+1)/2,side=s<0?'L':'R'
    const bx=chair.x+x*cv+z*cu,bz=chair.z+z*cv-x*cu,step=march+(e<0?.5:0)+(s<0?.06:0)
    if(!lift)folk.shade(bx,chair.y+ground,bz,.065)
    if(lift)folk.put('suit',true,bx,chair.y+ground+lift,bz,chair.yaw,1,'idle'+side,0,null,0,0,bearerInk[k])
    else folk.put('suit',true,bx,chair.y+ground,bz,chair.yaw,1,'walk'+side,step,'idle'+side,now*.0003+k*.21,smooth(halt),bearerInk[k])
   }
   const time=still?.2:now*.00016,q=[queen.x,queen.y,queen.z,queen.yaw,1]
   const both=['queen','train']
   for(const n of both){
    if(down<1){if(n==='train'&&down<.62)continue;folk.put(n,true,...q,'throne',time,'pose',time*2,smooth(Math.min(1,down*1.7)),royalInk)}
    else folk.put(n,true,...q,'strut',gait,'pose',still?.2:now*.00022,smooth(rest),royalInk)
   }
   folk.finish()
  }
  for(let j=0;j<4;j++)meshes[j].count=counts[j]
  // A small gilded step unfolds in front while she climbs down or up.
  if(down>0&&down<1){const h=Math.min(1,side*3);for(const [y,z] of [[6.4,9],[3,12.4]]){part(0,y*h,z,6,.7,3.4,gold);part(0,y*h+.4,z,5.2,.2,2.8,pink)}}
  for(const a of sides)for(const b of sides){
   const x=a*7.4,z=b*10.8
   if(lift){
    part(x,-.7,z,1,7.2,7.2,ink,2);part(x,-.7,z,.5,5.2,.5,gold,0,0,march*6)
    for(const s of sides)part(x+s*1.3,-.35,z+.6,1.7,.3,3,gold)
   }
   if(!folk){part(x,9,z,3.4,14,2.6,ink,3);part(x,17,z,3,3.4,3,0xbb7651,1)}
  }
  if(!folk){const o=down>.5?0:10;part(0,o+9,0,5,14,4,pink,1);part(0,o+18,0,4,6,4,0x8a2f7c,1)}
  for(const m of meshes){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 }
 return {update,cheer,queen,chair,
  get afoot(){return !!wanted},get free(){return down===1&&wanted===1||!down&&!wanted&&lag<.001},
  get busy(){return down!==wanted||!wanted&&lag>0||rest>0&&rest<1||halt>0&&halt<1||thrown.length>0},
  toggle(){wanted=wanted?0:1},
  dispose(){gone=true;folk?.dispose();scene.remove(group,bits);bits.dispose();bits.geometry.dispose();bits.material.dispose();for(const m of meshes){m.dispose();m.geometry.dispose()}mat.dispose()}}
}
