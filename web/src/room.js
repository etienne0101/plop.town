import * as T from 'three'

// The same opening always leads to the same room, including after a resize.
export function interior(pane){
 const n=Math.abs(Math.round(pane.x*337+pane.z*107+pane.y*619))
 const kind=({library:1,school:5,college:5,cafe:4,bar:4,restaurant:4,market:6,grocer:6,bakery:6,
  saw:7,iron:7,port:7,bank:3,notary:3})[pane.kind]??[0,1,2,3][n%4]
 return {kind,far:Math.floor(n/4)%2,pet:n%3===0?1+Math.floor(n/9)%2:0}
}
export function room(pane,draw){
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 const {far,pet,kind}=interior(pane)
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(65,1,.02,14)
 const key=new T.DirectionalLight(0xffe5bd,1.65)
 key.position.set(-4,5,3)
 const fill=new T.HemisphereLight(0xfff7ed,0xcf9969,1.8)
 const glow=new T.PointLight(0xffb353,2.5,4)
 const mat=new T.MeshLambertMaterial(),pose=new T.Object3D(),color=new T.Color()
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 grain;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n grain=uv;')
  s.fragmentShader='varying vec2 grain;\n'+s.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\nfloat line=grain.x*108.+sin(grain.y*9.+grain.x*7.);diffuseColor.rgb*=.97+.024*sin(line)+.013*cos(line*2.47);')
 }
 const meshes=[new T.BoxGeometry(),new T.SphereGeometry(.5,16,12),new T.ConeGeometry(.5,1,8)].map(g=>{
  const m=new T.InstancedMesh(g,mat,420);m.frustumCulled=false;return m
 })
 scene.add(...meshes,key,fill,glow)
 const wood=new T.Color(pane.trim).lerp(new T.Color(0xbd8051),.54)
 const edge=wood.clone().multiplyScalar(1.6),dark=0x583127,cream=0xffe7bc,teal=0x296761,gold=0xecad50
 const hues=[0xae5037,0x2d6782,0xd89a48,0x486454,0x773746,0xcea47b]
 const box=(x,y,z,w,h,d,c,r=0,m=meshes[0],a=0)=>{
  pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,a,r);pose.updateMatrix()
  m.setMatrixAt(m.count,pose.matrix);m.setColorAt(m.count++,color.set(c))
 }
 const oval=(x,y,z,w,h,d,c,r)=>box(x,y,z,w,h,d,c,r,meshes[1])
 let last=-1,angle=0,open=false,from=0,start=-Infinity
 function build(aspect){
  for(const m of meshes)m.count=0
  const w=Math.min(1.47,aspect*(far?1.28:1.04)),h=.91,side=w+.95
  eye.position.z=far?3.55:pet?1.98:1.74
  eye.aspect=aspect;eye.updateProjectionMatrix()
  const wall=[0x7a9b89,0x416567,0xd6a581,0xa19c80,0xc27953,0xc8b98d,0x91afa0,0xa48870][kind]
  for(const s of [-1,1]){
   box(s*(w+4),0,0,8,9,.18,wall)
   box(0,s*(h+2),0,w*2,4,.18,wall)
   box(s*(w+.08),0,.1,.18,2*h+.28,.22,wood)
   box(0,s*(h+.07),.1,2*w+.32,.15,.23,wood)
   box(s*(w+.015),0,.2,.035,2*h,.04,edge)
   box(0,s*h,.2,w*2,.04,.05,edge)
   for(let i=0;i<8;i++)box(s*(w+.1+i*.068),.18,.29+.025*Math.cos(i*3),.083,2.2,.1,i%2?0x973e32:0xb35337,.035*s)
   box(s*(w+.32),-.35,.37,.54,.07,.04,gold)
   for(let i=0;i<5;i++)box(s*(w+.06+i*.1),1.32,.32,.033,.12,.08,gold)
   // Each leaf pivots about its outer upright.
   const a=s*angle
   function sash(x,y,b,c,tint,d=.044){
    box(s*w-s*x*Math.cos(a),y,.12-x*Math.sin(angle),b,c,d,tint,0,meshes[0],-a)
   }
   for(const k of [0,w-.03]){
    sash(k,0,.06,h*2,wood);sash(k+s*.015,0,.01,h*2,edge,.055)
   }
   for(const sign of [-1,1]){
    sash(w/2,sign*(h-.025),w,.05,wood)
    if(pane.finish<.08)sash(w/2,sign*.31,w,.026,wood)
    sash(0,sign*.62,.08,.115,gold,.09)
   }
   sash(w-.052,-.2,.034,.15,gold,.09)
  }
  box(0,1.37,.3,w*2+1.42,.045,.045,dark)
  box(0,-.986,.23,w*2+.43,.086,.57,edge)
  box(0,-1.09,.12,w*2+.24,.13,.18,wood)
  const plant=-w*.77
  box(plant,-.842,.35,.17,.2,.16,0xbe5d37)
  box(plant,-.755,.35,.202,.04,.19,0xe88552)
  for(let i=-3;i<=3;i++)oval(plant-i*.034,-.66+Math.cos(i)*.049,.35+i*.013,.077,.26,.074,i%2?0x467442:0x91aa55,i*.49)
  if(far){
   for(let i=-19;i<20;i++)box(i*.3,-1.69,2.5,.297,.1,5,i%2?0x965635:0xaa6a40)
   box(0,-1.48,.13,12,.3,.1,dark)
   box(0,-1.31,.15,12,.055,.16,wood)
   for(let j=0;j<4;j++)box(0,-1.63+j*.008,1.49,3.28-j*.14,.014,2.22-j*.15,[0x7f3529,cream,0xb65c43,0x7d342e][j])
   for(let j=-4;j<=4;j++)for(const s of [-1,1])box(j*.3,-1.59,1.49+s*.75,.094,.012,.094,gold,0,meshes[0],.78)
   const shelf=(x,wares)=>{
    box(x,-.21,.2,1.17,2.77,.18,dark)
    for(const s of [-1,1])box(x+s*.6,-.21,.42,.093,2.82,.62,wood)
    for(let j=0;j<6;j++){
     const y=-1.49+j*.44
     box(x,y,.43,1.22,.07,.63,wood)
     for(let i=0;i<10;i++){
      const xx=x-.49+i*.108,c=hues[(i*7+j*3)%6],h=.27+.095*Math.cos(i*13+j*7)
      if(wares)oval(xx,y+.13,.48,.16,.22,.21,c)
      else{box(xx,y+h/2+.032,.52,.098,h,.31,c);box(xx,y+.1,.68,.084,.016,.01,gold)}
     }
    }
   }
   if(kind===0||kind===4){
    box(-side,-.95,.31,1.34,1.22,.51,0x934d37)
    box(-side,-1.18,.59,.92,.88,.06,0x361c21)
    for(let i=-2;i<=2;i++)box(-side+i*.127,-1.35+.04*Math.cos(i),.65,.23,.43+.28*Math.cos(i),.19,i%2?0xff8425:0xffd75e,-i*.11,meshes[2])
    for(const s of [-1,1])box(-side,-1.52,.75+s*.06,.86,.1,.125,dark,s*.115)
    box(-side,-1.61,.51,1.56,.12,1.08,0x654136)
    box(-side,-.29,.4,1.6,.15,.8,wood)
    box(-side,.49,.16,.89,.99,.08,dark)
    box(-side,.49,.21,.78,.87,.04,0x83afb0)
    oval(-side,.6,.24,.36,.36,.03,cream)
    oval(-side,.23,.26,.78,.28,.04,teal)
   }else if(kind===5){
    box(-side,.34,.13,1.45,1.36,.13,wood)
    box(-side,.34,.21,1.32,1.22,.04,0x214538)
    for(let j=0;j<4;j++)box(-side-.14,.7-j*.21,.24,.86-j*.12,.022,.012,cream)
   }else shelf(-side,kind===6||kind===7)
   if(kind===1||kind===6)shelf(side,kind===6)
   else{
    const bed=kind===2,desk=kind>=3
    const x=w+.43
    if(desk){
     box(x,-.83,1.02,1.55,.13,1.24,wood)
     for(const k of [-1,1])for(const s of [-1,1])box(x+k*.63,-1.24,1.02+s*.46,.108,.78,.11,dark)
     for(let i=0;i<3;i++)box(x,-.72+i*.08,1.12,.48,.074,.37,hues[i],0,meshes[0],.13*i)
    }else{
     const c=bed?0x6286a4:teal
     box(x,-1.28,1.31,1.51,.48,2.21,c)
     box(x,-.93,.4,1.48,1.19,.32,wood)
     if(!bed)box(x+.58,-.77,1.34,.36,1.08,2.17,c)
     for(let i=0;i<3;i++){
      oval(x,-1.02,.66+i*.67,1.53,.36,.98,bed?cream:0x418678)
      oval(x+.23-i*.2,-.65,(bed?.61:.68)+i*(bed?.1:.36),.65,bed?.31:.59,.34,i===1?gold:cream,.24-i*.24)
     }
     box(x,-.885,1.96,1.52,.12,.8,bed?0x954635:gold)
     for(let i=0;i<3;i++)box(x,-.822,1.63+i*.045,1.51,.008,.019,cream)
    }
   }
   glow.position.set(-side,-1,.91)
   if(kind===0||kind===4)glow.intensity=2.4
   else{glow.position.set(-w-.05,.06,.96);glow.intensity=.86}
   // A reading lamp and its brass base.
   const x=-w-.05
   box(x,-.65,.95,.042,1.92,.042,gold)
   oval(x,-1.56,.95,.48,.11,.48,dark)
   box(x,.19,.95,.62,.62,.62,0xffc36e,0,meshes[2])
  }else glow.intensity=.4
  if(pet){
   const cat=pet===1,x=w*.48,y=cat?-.696:-.655,z=far?.49:.35,c=cat?0xd37939:0xca8d52
   if(cat){
    oval(x,y-.166,z,.84,.19,.39,0x95572b)
    oval(x,y-.124,z,.85,.107,.413,0xe7ad5e)
    oval(x+.083,y-.06,z,.53,.24,.29,c)
    oval(x+.088,y-.069,z+.134,.45,.11,.096,cream)
   }else oval(x,y-.38,z,.61,.75,.45,c)
   const a=x-(cat?.14:0)
   oval(a,y,z,.38,.34,.32,c)
   for(const s of [-1,1]){
    if(cat)box(a+s*.116,y+.143,z,.138,.17,.14,c,-s*.22,meshes[2])
    else oval(a+s*.184,y-.007,z,.14,.34,.162,dark,s*.25)
    oval(a+s*.072,y+.013,z+.147,.036,cat?.012:.044,.03,0x251925,s*.14)
    oval(a+s*.037,y-.057,z+.15,.112,.098,.08,cream)
   }
   oval(a,y-.033,z+.198,.06,.043,.031,0x35202a)
  }
  for(const m of meshes){m.instanceMatrix.needsUpdate=true;if(m.count)m.instanceColor.needsUpdate=true}
 }
 return {toggle(){open=!open;from=angle;start=performance.now();return open},
  render(renderer,yaw,pitch,aspect,darkness){
   const t=still?1:Math.min(1,(performance.now()-start)/380)
   const next=T.MathUtils.lerp(from,open?1.33:0,t*t*(3-2*t))
   if(t<1)draw()
   if(last!==aspect||angle!==next){last=aspect;angle=next;build(aspect)}
   eye.rotation.set(pitch+(far?-.136:-.043),yaw,0,'YXZ')
   key.intensity=1.85-darkness*1.48;fill.intensity=1.84-darkness*1.08
   const auto=renderer.autoClear
   renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,eye);renderer.autoClear=auto
  },
  dispose(){for(const m of meshes){m.dispose();m.geometry.dispose()}mat.dispose()}
 }
}
