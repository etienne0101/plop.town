// Small surprises above the cached town: hot-air balloons on fine days,
// snowmen once the snow is deep enough, and fireworks on request. They add at
// most three draw calls, follow the weather and ask nothing of the player.
import * as T from 'three'
import {isStreet} from './streets.js'

const rand=(n,k=0)=>{const v=Math.sin(n*127.1+k*311.7+7.3)*43758.5453;return v-Math.floor(v)}
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
const paints=[0xc8402f,0x2f6f9f,0xe0a52e,0x3f7d5a,0x7a4f96]
export const maxBalloons=3,maxSnowmen=14,sparks=9216,showLength=27

// One buffer per figure, coloured by vertex.
function joined(parts){
 const position=[],normal=[],color=[],c=new T.Color()
 for(const [geo,paint] of parts){
  const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,n=g.attributes.normal
  for(let k=0;k<p.count;k++){
   position.push(p.getX(k),p.getY(k),p.getZ(k));normal.push(n.getX(k),n.getY(k),n.getZ(k))
   c.set(typeof paint==='function'?paint(p,k-k%3):paint);color.push(c.r,c.g,c.b)
  }
  if(g!==geo)g.dispose()
  geo.dispose()
 }
 const out=new T.BufferGeometry()
 out.setAttribute('position',new T.Float32BufferAttribute(position,3))
 out.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 out.setAttribute('color',new T.Float32BufferAttribute(color,3))
 return out
}
function balloon(){
 const profile=[[.09,0],[.2,.13],[.38,.36],[.52,.62],[.58,.86],[.54,1.1],[.4,1.3],[.2,1.41],[.001,1.45]].map(p=>new T.Vector2(...p))
 // Alternate gores: the balloon's own colour, then cream, with a crown band.
 const cloth=(p,k)=>{
  let x=0,y=0,z=0
  for(let n=0;n<3;n++){x+=p.getX(k+n);y+=p.getY(k+n)/3;z+=p.getZ(k+n)}
  const gore=Math.floor((Math.atan2(z,x)/Math.PI+1)*8)
  return y>1.2||y>.55&&y<.68?0xf2dca8:gore%2?0xffffff:0xf4ead2
 }
 const parts=[[new T.LatheGeometry(profile,16),cloth],
  [new T.BoxGeometry(.17,.13,.17).translate(0,-.33,0),0x8a5a33],
  [new T.BoxGeometry(.19,.025,.19).translate(0,-.26,0),0x5d3b22]]
 for(const a of [-1,1])for(const b of [-1,1])parts.push([new T.CylinderGeometry(.005,.005,.3,3).translate(a*.08,-.13,b*.08),0x5d4a36])
 for(const a of [-1,1])parts.push([new T.IcosahedronGeometry(.035,1).translate(a*.04,-.2,0),0xd69a6c])
 return joined(parts)
}
function snowman(){
 const white=0xf4f7fb,coal=0x24262a
 const ball=(r,y)=>[new T.IcosahedronGeometry(r,2).translate(0,y,0),white]
 return joined([ball(.078,.06),ball(.056,.162),ball(.041,.238),
  [new T.ConeGeometry(.009,.05,6).rotateX(Math.PI/2).translate(0,.238,.062),0xe07a26],
  ...[-1,1].map(s=>[new T.BoxGeometry(.009,.009,.009).translate(s*.015,.252,.037),coal]),
  ...[0,1,2].map(k=>[new T.BoxGeometry(.009,.009,.009).translate(0,.13+k*.024,.056-Math.abs(k-1)*.003),coal]),
  [new T.TorusGeometry(.037,.011,5,12).rotateX(Math.PI/2).translate(0,.205,0),0xb8322c],
  [new T.BoxGeometry(.018,.062,.01).rotateZ(.2).translate(.026,.172,.052),0xb8322c],
  [new T.CylinderGeometry(.045,.045,.006,12).translate(0,.272,0),coal],
  [new T.CylinderGeometry(.029,.03,.05,12).translate(0,.298,0),coal],
  ...[-1,1].map(s=>[new T.CylinderGeometry(.003,.004,.1,4).rotateZ(s*-1.05).translate(s*.09,.19,0),0x5b4029])])
}
// Rockets and stars are a pure function of time, so nothing is simulated.
function pyrotechnics(){
 const at=new Float32Array(sparks*3),seed=new Float32Array(sparks*4),hue=new Float32Array(sparks*3),c=new T.Color()
 // Four samples along each star's path draw its falling tail.
 const shells=24,tail=4,per=sparks/shells/tail
 const tints=[0xffcf6b,0xff5b4a,0x67c7ff,0xb98bff,0x8dff9c,0xffffff,0xff8fc4]
 for(let s=0;s<shells;s++)for(let k=0;k<per;k++)for(let n=0;n<tail;n++){
  const i=(s*per+k)*tail+n,y=1-2*(k+.5)/per,r=Math.sqrt(1-y*y),a=k*2.39996
  // A third of the shells open as a ring, the others as a sphere or willow.
  const ring=s%3===1
  at.set(ring?[Math.cos(a),.25*Math.sin(a),Math.sin(a)]:[r*Math.cos(a),y,r*Math.sin(a)],i*3)
  seed.set([s+n/8,rand(s,1),rand(s,2),rand(s*per+k,3)],i*4)
  c.set(k%5===0?0xffffff:tints[(s*3+(k%2&&s%4===2?2:0))%tints.length]);hue.set([c.r,c.g,c.b],i*3)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(at,3))
 geometry.setAttribute('seed',new T.BufferAttribute(seed,4))
 geometry.setAttribute('hue',new T.BufferAttribute(hue,3))
 const uniforms={clock:{value:0},origin:{value:new T.Vector3()},size:{value:4}}
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec4 seed;attribute vec3 hue;uniform float clock,size;uniform vec3 origin;varying vec4 tint;
   void main(){
    float shell=floor(seed.x),lag=(seed.x-shell)*8.;
    float born=shell*.98+seed.y*.6-step(20.,shell)*(shell-20.)*.8,t=clock-born-lag*.045,climb=1.1,burst=t-climb;
    vec3 aim=origin+vec3((seed.y-.5)*7.,2.9+seed.z*1.9,(fract(seed.z*7.)-.5)*5.);
    vec3 p;float glow;
    if(burst<0.){
     float u=clamp(t/climb-seed.w*.12,0.,1.);
     p=mix(vec3(aim.x,origin.y,aim.z),aim,1.-(1.-u)*(1.-u));
     glow=step(0.,t)*step(.72,seed.w)*(1.-seed.w)*2.2;
    }else{
     float reach=(1.3+.9*seed.y)*(.9+.2*seed.w)*(1.-exp(-burst*2.3));
     p=aim+position*reach-vec3(0.,.3*burst*burst*(mod(shell,3.)==2.?1.6:.7),0.);
     glow=smoothstep(2.5+.5*seed.w,.2,burst)*(burst>1.1?.55+.45*sin(clock*34.+seed.w*90.):1.);
    }
    glow*=1.-lag*.23;tint=vec4(hue,glow);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize=glow>.01?size*(.75+.6*seed.w)*(1.-lag*.16):0.;
   }`,
  fragmentShader:`varying vec4 tint;
   void main(){
    float d=length(gl_PointCoord-.5)*2.;
    float core=smoothstep(1.,.0,d);
    gl_FragColor=vec4((tint.rgb*1.5+smoothstep(.45,0.,d))*core*core*tint.a,1.);
   }`})
 const points=new T.Points(geometry,material)
 points.frustumCulled=false;points.visible=false
 return {points,uniforms,geometry,material}
}

// Children build snowmen on open ground beside a street. Free-drawn towns have
// no survey lots there, so measure the room left by everything already built.
export function snowmanSpots(camp,grid,sample,limit=maxSnowmen){
 const spots=[],built=[]
 for(const key in camp.cells){
  const l=grid.lots[key]
  if(l&&!(l.neighbors?.length&&l.neighbors.every(j=>camp.cells[j]?.id===camp.cells[key].id)))built.push([l,camp.cells[key].id])
 }
 for(const [l,id] of built){
  if(spots.length>=limit*2)break
  const i=Math.round(l.x*97+l.z*389)
  if(!isStreet(id)||rand(i,5)>.4)continue
  for(let k=0;k<4;k++){
   const a=(rand(i,6)+k/4)*Math.PI*2,x=l.x+Math.cos(a)*.98,z=l.z+Math.sin(a)*.98
   if(built.some(([o,c])=>(o.x-x)**2+(o.z-z)**2<(isStreet(c)?.6:c==='garden'?.3:.68)))continue
   if(spots.some(s=>(s.x-x)**2+(s.z-z)**2<3))break
   const y=sample(x,z)
   // Below the water line there is nothing to stand on.
   if(!Number.isFinite(y)||Math.abs(y-sample(l.x,l.z))>.35)continue
   spots.push({x,y,z,turn:Math.atan2(-Math.cos(a),-Math.sin(a))+(rand(i,7)-.5)*.7,size:.95+.5*rand(i,8),rank:rand(i,9)})
   break
  }
 }
 return spots.sort((a,b)=>a.rank-b.rank).slice(0,limit)
}

export function delights(scene,{grid,camp,sample,climate,still,focus}){
 const material=new T.MeshLambertMaterial({vertexColors:true})
 const matrix=new T.Matrix4(),turn=new T.Quaternion(),place=new T.Vector3(),size=new T.Vector3(),up=new T.Vector3(0,1,0)
 let fleet=null,crowd=null,show=null,spots=null,fair=0,last=0,launched=-1e9,clock=0
 const instanced=(geometry,count)=>{
  const m=new T.InstancedMesh(geometry,material,count)
  m.frustumCulled=false;m.count=0;scene.add(m)
  return m
 }
 return {
  // Returns how many moving things are on screen.
  step(now,camera){
   const dt=last?Math.min(.1,(now-last)/1000):0
   last=now
   let moving=0
   const wants=climate.pleasant&&climate.dark.value<.35?1:0
   fair+=Math.max(-dt*.12,Math.min(dt*.08,wants-fair))
   if(!last||still)fair=wants
   if(fair>.002){
    if(!fleet){
     fleet=instanced(balloon(),maxBalloons)
     for(let k=0;k<maxBalloons;k++)fleet.setColorAt(k,new T.Color(paints[Math.floor(rand(camp.id??grid.lots.length,k+1)*paints.length)]).lerp(new T.Color(0xffffff),.12))
    }
    clock+=dt*(.35+.8*(climate.wind?.value??.2))
    const reach=17
    for(let k=0;k<maxBalloons;k++){
     // Each one crosses the sky, small at both ends of its journey.
     const t=(clock*.0085*(1+.25*k)+rand(k,21)*.7+k*.31)%1,edge=smooth(0,.12,t)*smooth(1,.88,t)
     const lane=(rand(k+Math.floor(clock*.0085*(1+.25*k)+rand(k,21)*.7+k*.31)*7,22)-.5)*17
     place.set(focus.x+(t-.5)*2*reach,6.4+k*.9+.22*Math.sin(clock*.32+k*2.1)+(1-fair)*9,focus.z+lane+.9*Math.sin(clock*.07+k))
     turn.setFromAxisAngle(up,clock*.05*(k%2?1:-1)+k)
     size.setScalar(edge*(.92+.22*rand(k,23)))
     fleet.setMatrixAt(k,matrix.compose(place,turn,size))
    }
    fleet.count=maxBalloons;fleet.instanceMatrix.needsUpdate=true
    if(!still)moving+=maxBalloons
   }else if(fleet)fleet.count=0
   const deep=smooth(.42,.75,climate.snow.value)
   if(deep>0){
    crowd??=instanced(snowman(),maxSnowmen)
    spots??=snowmanSpots(camp,grid,sample)
    spots.forEach((s,k)=>{
     const grown=smooth(s.rank*.4,1,deep)
     place.set(s.x,s.y+.012,s.z);turn.setFromAxisAngle(up,s.turn);size.setScalar(Math.max(.001,s.size*grown))
     crowd.setMatrixAt(k,matrix.compose(place,turn,size))
    })
    crowd.count=spots.length;crowd.instanceMatrix.needsUpdate=true
    if(crowd.userData.deep!==deep){crowd.userData.deep=deep;moving++}
   }else if(crowd)crowd.count=0
   if(show){
    const t=(now-launched)/1000
    show.points.visible=t>=0&&t<showLength
    if(show.points.visible){
     show.uniforms.clock.value=t
     show.uniforms.size.value=Math.max(5,Math.min(26,(camera.isPerspectiveCamera?15:15*Math.sqrt(camera.zoom))*Math.min(2,globalThis.devicePixelRatio||1)))
     moving++
    }
   }
   return moving
  },
  // Lots change under the snowmen: look for places again.
  moved(){spots=null},
  celebrate(now,at=focus){
   if(!show){show=pyrotechnics();scene.add(show.points)}
   show.uniforms.origin.value.set(at.x,sample(at.x,at.z),at.z)
   launched=now
  },
  busy:now=>now-launched<showLength*1000,
  dispose(){
   for(const m of [fleet,crowd])if(m){m.removeFromParent();m.geometry.dispose();m.dispose()}
   if(show){show.points.removeFromParent();show.geometry.dispose();show.material.dispose()}
   material.dispose()
  }
 }
}
