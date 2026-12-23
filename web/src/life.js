import {designFor,tierFor} from './designs.js'
import {activitySample,hoursPerSecond,localTime} from './rhythm.js'
import {label} from './labels.js'
import {ambience} from './ambience.js'
import {vehicleScale,maxDelay} from './rightOfWay.js'
import {skyGLSL} from './sky.js'
import {patrols,place,guards,modules} from './defence.js'
import {urbanPlan,occupiedSeat,wornPaths} from './urban.js'
import {breakers} from './coast.js'
import {weather} from './weather.js'
import {shops,residences,hallName,shopTitle,shopLevel} from './commerce.js'
import {square,furniture,offset,fountain} from './squares.js'
import {isStreet} from './streets.js'
import * as T from 'three'
import {herdView} from './herds.js'
import {cycle,clockHour,atHour,position,separate,trafficPlan,gatesFor} from './traffic.js'

const coats=[0xb54730,0x315c72,0x387465,0xc88427,0x765473,0x486399,0x802f38]
const skin=[0xf7c08d,0xb9794c,0x82482e,0xe49a68,0xcd8654]
const leather=0x472b22,wood=0x9b582d,linen=0xffe4b5
const maxActors=168

// Reserve a whole ride before showing it. A saturated crossing can
// otherwise stack many riders, especially near the settlers' depot.
// This visual sample never changes the simulation or the flow map.
function rideSample(trips){
 const occupied=new Map(),skip=new Set()
 for(const t of trips){
  if(!t.vehicle||t.gate!=null||t.vehicle==='cart'||t.vehicle==='barrow')continue
  const offset=t.origin===t.path[0]?0:1
  const keys=[]
  for(let k=0;k<t.path.length;k++){
   const when=t.start+t.duration*t.lengths[k+offset]/t.length
   const key=t.path[k]*1024+Math.round(when*2)
   if(occupied.has(key)||(occupied.get(key-1)??0)+(occupied.get(key+1)??0)>=2){
    skip.add(t);break
   }
   keys.push(key)
  }
  if(!skip.has(t))for(const key of keys)occupied.set(key,1)
 }
 return skip
}

function figures(scene){
 const material=new T.MeshLambertMaterial()
 const shapes=[new T.BoxGeometry(),new T.DodecahedronGeometry(.5),new T.CylinderGeometry(.5,.5,1,10),new T.TorusGeometry(.44,.06,4,12).rotateY(Math.PI/2)]
 const meshes=shapes.map((geo,k)=>{
  const m=new T.InstancedMesh(geo,material,maxActors*[40,9,2,4][k])
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.frustumCulled=false;m.count=0;scene.add(m)
  return m
 })
 const pose=new T.Object3D(),color=new T.Color()
 let x,y,z,yaw,u,v,size
 function part(shape,a,b,c,w,h,d,tint,pitch=0){
  const mesh=meshes[shape]
  if(mesh.count>=mesh.instanceMatrix.count)return
  pose.position.set(x+(a*u+c*v)*size,y+b*size,z+(c*u-a*v)*size)
  pose.rotation.set(pitch,yaw,0,'YXZ')
  pose.scale.set(w*size,h*size,d*size);pose.updateMatrix()
  mesh.setMatrixAt(mesh.count,pose.matrix)
  mesh.setColorAt(mesh.count++,color.set(tint))
 }
 const box=(...args)=>part(0,...args),round=(...args)=>part(1,...args)
 // Notables (ids from 300000) wear dark tailored coats and dresses, with a
 // top hat or a parasol, so the rich quarters read at a glance.
 const finery=[0x1f2a44,0x4a1f2b,0x2c3b2e,0x5e4a86,0x7a2f3f,0xe8dcc4]
 // Rain colours: plain dark cloth with a few cheerful exceptions.
 const canopies=[0x1d1f24,0x233a5c,0x6e2232,0x2f5a3c,0x1d1f24,0xc9902f,0xb7412f,0x4b3f6b]
 let closeView=false,wet=false,standing=false,dry=false
 function walker(id,phase,detail,sit,purpose,pushing=false,signal=0){
  const notable=!purpose&&id>=300000
  const dress=purpose==='furtive'?0x3e3847:purpose==='guard'?0x9c3036:purpose==='sailor'?0x214766:purpose==='artisan'?0xa96736:purpose==='promenade'?finery[id%finery.length]:null
  const swing=signal||standing?0:Math.sin(phase)*(1-sit),bob=.004*Math.abs(swing)-.013*sit,coat=dress??(notable?finery[id%finery.length]:coats[id%coats.length]),face=skin[id%skin.length]
  round(0,.009,0,.09,.008,.061,0x60563b)
  box(0,.105+bob,0,.052,.064,.039,coat,.061)
  round(0,.157+bob,.006,.048,.054,.048,face)
  // Most walkers open an umbrella in the rain. Guards, sailors and
  // anyone pushing a load carry on bareheaded, as do a few hardy souls.
  // Under a porch or a covered gallery the umbrella is furled in hand.
  const keeps=wet&&!sit&&!signal&&!pushing&&purpose!=='guard'&&purpose!=='sailor'&&id%5!==3
  const umbrella=keeps&&!dry,furled=keeps&&dry
  if(umbrella){
   const shade=canopies[id%canopies.length]
   box(.028,.172+bob,.04,.005,.13,.005,0x2a2522)
   round(.028,.236+bob,.04,.15,.022,.15,shade,.12)
   round(.028,.247+bob,.042,.1,.03,.1,shade,.12)
   box(.028,.265+bob,.044,.006,.014,.006,0x2a2522)
  }
  if(closeView){
   for(const side of [-1,1])round(side*.009,.159+bob,.028,.0045,.0055,.004,0x382a24)
   round(0,.156+bob,.03,.007,.008,.006,face)
   round(0,.165+bob,-.004,.05,.043,.04,leather)
   for(const offset of [.095,.11,.125])round(.002,offset+bob,.021,.004,.004,.004,0xddb96b)
  }
  if(!detail&&!sit){box(0,.048,0,.035,.08,.032,leather);return}
  if(purpose==='furtive'){
   round(0,.174+bob,-.006,.067,.061,.067,0x332e39)
   box(0,.137+bob,.023,.061,.018,.014,0x563744)
  }else if(purpose==='guard'){
   part(2,0,.182+bob,0,.066,.026,.065,0x384652)
   box(0,.198+bob,0,.013,.034,.035,0xd99e39)
   box(0,.105+bob,.021,.055,.012,.01,0xf1c66d)
  }else if(purpose==='sailor'){
   for(const k of [0,1,2])box(0,.086+bob+.015*k,.02,.048,.006,.004,linen)
   part(2,0,.186+bob,0,.069,.018,.061,linen)
   round(0,.198+bob,0,.016,.015,.016,0xbd3e36)
  }else if(purpose==='artisan'){
   box(0,.091+bob,.021,.043,.066,.008,leather)
   box(0,.181+bob,.008,.059,.016,.059,0x423c32)
  }else if(purpose==='promenade'){
   box(0,.071+bob,0,.066,.06,.052,coat)
   part(2,0,.183+bob,0,.081,.014,.074,linen)
   box(0,.13+bob,.021,.045,.013,.01,0xd09c57)
  }else if(purpose==='student'){
   box(0,.181+bob,0,.059,.015,.054,0x253956)
   box(0,.192+bob,0,.076,.007,.076,0x253956)
   box(0,.116+bob,-.026,.048,.055,.018,0x98532b)
  }else if(purpose==='tourist'){
   part(2,0,.18+bob,.004,.093,.012,.09,0xf4cc82)
   part(2,0,.19+bob,.004,.057,.022,.057,0xd49646)
  }else if(notable&&id%2){
   box(0,.18+bob,.005,.04,.05,.04,0x17171b)
   box(0,.18+bob,.005,.066,.006,.066,0x17171b)
  }else if(notable){
   if(!keeps){
    box(.034,.13+bob,.01,.005,.11,.005,leather)
    round(.034,.235+bob,.01,.13,.024,.13,[0xf2e6c9,0xd98aa0,0x9cc3d5][id%3])
   }
   box(0,.07+bob,0,.068,.07,.06,coat)
  }else{
   part(2,0,.181+bob,.004,.057,.017,.056,id%3?leather:linen)
   if(id%3===0)part(2,0,.174+bob,.005,.082,.005,.08,linen)
  }
  if(!notable&&!purpose){
   if(id%4===0)box(0,.079+bob,0,.068,.049,.055,coat)
   if(id%5===2)box(0,.112+bob,-.026,.045,.046,.024,wood)
   if(id%3===1)round(0,.165+bob,-.009,.053,.045,.043,id%2?0xcf995a:0x302421)
  }
  box(0,.13+bob,.005,.052,.01,.046,id%4?linen:0xd68c48)
  for(const sign of [-1,1]){
   const step=sign*swing,lift=signal||standing?0:Math.max(0,sign*Math.cos(phase))*(1-sit)
   const knee=.012*step+.009*lift
   if(closeView&&!sit){
    const toe=.029*step+.004,sole=.009+.018*lift
    rod(sign*.013,.082+bob,0,.048+.007*lift,knee,.019,0x374459)
    rod(sign*.013,.048+.007*lift,knee,sole+.006,toe-.006,.017,0x364153)
    box(sign*.013,sole,toe,.021,.016,.033,leather,lift*.31)
   }else{
   box(sign*.013,.061+bob,knee+.026*sit,.019,.048,.021,0x374459,-step*.49-lift*.34-sit*1.52)
   box(sign*.013,.03+.01*lift,knee+.011*step-.009*lift+.049*sit,.017,.042,.019,0x364153,-step*.48+lift*.51)
   box(sign*.013,.012+.014*lift,.025*step+.006+.054*sit,.021,.016,.033,leather)
   }
   if(signal&&sign===1){
    box(.035,.126,.031,.02,.065,.02,coat,-1.36-signal*.7)
    round(.035,.121+signal*.036,.063,.022,.029,.015,face)
    continue
   }
   if(umbrella&&sign===1){
    box(.033,.118+bob,.018,.018,.05,.02,coat,-.8)
    round(.031,.1+bob,.04,.019,.021,.019,face)
    continue
   }
   if(pushing){
    box(sign*.033,.107+bob,.021,.017,.068,.019,coat,-.83)
    round(sign*.033,.085,.05,.019,.019,.021,face)
    continue
   }
   box(sign*.033,.105+bob,-step*.011,.018,.053,.02,coat,step*.51)
   round(sign*.033,.079+bob,-step*.024+.006,.018,.021,.019,face)
   if(furled&&sign===1){
    box(.04,.046+bob,-step*.024+.006,.012,.058,.012,canopies[id%canopies.length])
    box(.04,.081+bob,-step*.024+.006,.005,.012,.005,0x2a2522)
   }
  }
 }
 // Frame tubes and limbs, oriented between two points in the rider plane.
 function rod(a,b,c,y,z,r,color){
  box(a,(b+y)/2,(c+z)/2,r,Math.hypot(y-b,z-c),r,color,Math.atan2(z-c,y-b))
 }
 function wheel(a,c,r,travel,detail){
  part(3,a,r,c,2*r,2*r,2*r,0x302b2a)
  if(detail)for(let k=0;k<3;k++)box(a,r,c,.006,1.85*r,.004,0xc5b49b,travel/r+k*Math.PI/3)
 }
 function ride(id,kind,travel,detail){
  const coat=coats[id%7],face=skin[id%5],frame=id%2?0x237673:0x9f3927
  const phase=travel/.088+id
  round(0,.008,-.01,.105,.006,.28,0x685437)
  wheel(0,.084,.053,travel,detail)
  if(kind==='trike'){
   for(const s of [-1,1])wheel(s*.063,-.078,.048,travel,detail)
   box(0,.071,-.077,.124,.056,.08,wood)
  }else wheel(0,-.078,.053,travel,detail)
  if(kind==='trailer'){
   rod(0,.055,-.08,.06,-.21,.011,leather)
   box(0,.067,-.224,.129,.044,.137,wood)
   box(0,.098,-.224,.106,.043,.11,0xc79e54)
   for(const s of [-1,1])wheel(s*.071,-.224,.041,travel,detail)
  }
  rod(0,.053,-.078,.052,.004,.011,frame)
  rod(0,.053,-.078,.116,-.024,.011,frame)
  rod(0,.052,.004,.116,-.024,.01,frame)
  rod(0,.052,.004,.114,.057,.011,frame)
  rod(0,.053,.084,.151,.046,.009,leather)
  box(0,.15,.046,.084,.009,.009,leather)
  box(0,.146,-.008,.054,.07,.043,coat,.39)
  round(0,.195,.014,.05,.053,.049,face)
  round(0,.212,.011,.057,.029,.054,id%2?linen:leather)
  for(const s of [-1,1]){
   const foot=.052+s*.024*Math.sin(phase),toe=.004+s*.024*Math.cos(phase)
   const knee=.035+(foot-.052)*.49
   rod(.016*s,.117,-.023,.093,knee,.018,0x364153)
   rod(.016*s,.093,knee,foot,toe,.016,0x364153)
   box(.016*s,foot,toe,.02,.012,.031,leather)
   rod(.03*s,.166,0,.148,.046,.016,coat)
   round(.03*s,.148,.046,.017,.019,.019,face)
  }
 }
 function wagon(id,phase,travel,cargo,detail){
  const hide=id%2?0x8b4a2e:0x68402e,bob=.005*Math.sin(phase*2)
  round(0,.011,0,.205,.012,.62,0x685437)
  // Horse and harness. Opposite diagonal pairs share the trot phase.
  round(0,.123+bob,.141,.111,.107,.224,hide)
  round(0,.176+bob,.217,.08,.157,.079,hide,.46)
  round(0,.217+bob,.266,.07,.075,.115,hide,.37)
  box(0,.191+bob,.315,.058,.043,.046,leather)
  box(0,.122+bob,.041,.025,.119,.029,leather,.5)
  box(0,.146+bob,.149,.119,.025,.029,leather)
  for(const s of [-1,1]){
   box(s*.021,.257+bob,.247,.015,.041,.017,hide)
   box(s*.061,.102,0,.012,.014,.335,wood)
   for(const pair of [-1,1]){
    const t=phase+(pair===s?0:Math.PI),stride=Math.sin(t),lift=Math.max(0,Math.cos(t))
    const a=s*.033,b=.134+pair*.067
    box(a,.087,b+.013*stride,.024,.076,.027,hide,stride*.43)
    box(a,.04+.013*lift,b+.033*stride-.007*lift,.018,.063,.021,hide,stride*.44-lift*.44)
    box(a,.016+.022*lift,b+.046*stride,.024,.024,.032,leather)
   }
   part(3,s*.103,.068,-.145,.119,.119,.119,leather)
   box(s*.09,.116,-.154,.012,.07,.213,wood)
   if(detail)for(let j=0;j<3;j++)box(s*.103,.068,-.145,.012,.107,.009,wood,travel/.059+j*Math.PI/3)
  }
  box(0,.071,-.145,.21,.024,.231,wood)
  box(0,.119,-.255,.18,.075,.015,wood)
  box(0,.127,-.146,.159,.091,.151,[0x764329,0x8e9087,0xb75536,0x4d5963,0xe7b33c,0x759141][cargo.good]??linen)
  if(detail&&cargo.food)for(const s of [-1,1])round(s*.037,.184,-.145,.065,.055,.068,s===1?0xe39433:0xb8341d)
  if(detail)for(const s of [-1,1])box(s*.048,.173,-.146,.009,.009,.152,linen)
  box(0,.148,-.045,.054,.079,.043,coats[id%coats.length])
  round(0,.201,-.04,.049,.053,.05,skin[id%skin.length])
  part(2,0,.222,-.04,.067,.015,.065,leather)
 }
 // Water spills from the upper bowl in thin streams and splashes into the
 // basin. Each stream keeps its own rhythm so the fall never pulses in step.
 function spout(f,time){
  x=f.x;y=f.y;z=f.z;yaw=0;u=1;v=0;size=1
  for(let k=0;k<6;k++){
   const a=k*Math.PI/3+f.seed,cx=Math.cos(a),cz=Math.sin(a)
   for(let j=0;j<3;j++){
    const t=(time*1.9+j/3+k*.37+f.seed)%1,r=.088+.03*t
    part(0,cx*r,.232-.2*t*t,cz*r,.008,.024+.02*t,.008,0xcfe8ee)
   }
   const pulse=(time*1.9+k*.37+f.seed)%1
   part(1,cx*.122,.031,cz*.122,.02+.022*pulse,.006,.02+.022*pulse,0xeaf6f8)
  }
  part(0,0,.29,0,.009,.05,.009,0xdff2f4)
 }
 return {
  fountain:spout,
  begin(rain=false){wet=rain;for(const m of meshes)m.count=0},
  diner(seat,time){
   x=seat.x;y=seat.y;z=seat.z;yaw=seat.angle;u=Math.cos(yaw);v=Math.sin(yaw);size=1
   const s=seat.seed,gesture=Math.max(0,Math.sin(time*1.77+s*3))**4
   const face=skin[s%5]
   box(0,.089,0,.049,.067,.042,seat.score>61?finery[s%6]:coats[s%7],.12)
   round(0,.145-gesture*.005,.008,.05,.055,.052,face)
   round(0,.161,.003,.054,.03,.053,s%3?leather:wood)
   box(0,.053,.021,.043,.022,.063,0x3b4245)
   box(.027,.108+gesture*.011,.027,.017,.019,.054,face,-gesture*.82)
   round(.027,.112+gesture*.026,.051-gesture*.026,.021,.021,.021,face)
  },
  // Someone waiting out the rain under a porch or a covered gallery stands
  // still, umbrella furled, and only turns to look now and then.
  shelter(spot,zoom,turn){
   x=spot.x;y=spot.y;z=spot.z;yaw=spot.angle+turn;u=Math.cos(yaw);v=Math.sin(yaw)
   size=(1+Math.max(0,Math.min(.36,.98/zoom-1)))*(1+(spot.person%6-2)*.036)
   const rain=wet;wet=false;standing=true
   walker(spot.person,0,true,0,null)
   wet=rain;standing=false
   if(spot.person%3){
    box(.041,.048,.012,.012,.062,.012,canopies[spot.person%canopies.length])
    box(.041,.011,.012,.004,.016,.004,0x2a2522)
    box(.041,.084,.012,.005,.012,.005,0x2a2522)
   }
  },
  actor(p,h,trip,zoom){
   x=p.x;y=h;z=p.z;yaw=p.yaw;u=Math.cos(yaw);v=Math.sin(yaw);dry=!!p.covered
   size=1+(1-p.sit)*Math.max(0,Math.min(.36,.98/zoom-1))
   if(trip.cargo||trip.vehicle)size=vehicleScale(size,trip)
   closeView=!!trip.windowDetail
   const step=p.stride*(trip.cargo?24:34+trip.person*17%8)+trip.person
   if(trip.boat){
    size=1
    y+=.018*Math.sin(3*p.s+trip.person)
    box(0,.078,0,.49,.19,1.16,0x643725)
    box(0,.177,0,.52,.055,1.19,0xd99550)
    for(const sign of [-1,1]){
     box(0,.125,.64*sign,.37,.19,.17,wood)
     box(0,.15,.77*sign,.21,.15,.12,wood)
     box(sign*.24,.24,0,.035,.09,1.16,wood)
     box(sign*.25,.04,-.72,.046,.022,.75,0xd0eeea)
    }
    box(0,.66,0,.039,1.15,.039,leather)
    box(0,1.05,0,.85,.035,.037,wood)
    for(let j=0;j<6;j++)box(0,.5+j*.1,.05+.1*Math.sin(j*.61),.79-j*.022,.11,.055,j===4?0xb94c32:linen)
    box(.105,1.2,0,.22,.11,.018,0xc24730)
    if(trip.good>=0)for(const side of [-1,1])box(side*.107,.3,-.32,.19,.19,.34,trip.good===5?0x749343:trip.good===1?0x9e9d95:0xbc7134)
    for(let j=0;j<Math.min(6,trip.visitors);j++){
     const a=j%2?.105:-.105,b=.18+.14*Math.floor(j/2)
     box(a,.29,b,.08,.13,.08,coats[j]);round(a,.385,b,.076,.083,.076,skin[j%5])
    }
   }else if(trip.sidewalk&&trip.cargo){
    walker(trip.person,step,true,0,null,true)
    box(0,.12,.08,.084,.07,.065,wood)
   }else if(trip.vehicle==='barrow'||trip.ground&&trip.cargo){
    walker(trip.person,step,true,0,null,true)
    wheel(0,.195,.04,p.stride,zoom>.65)
    for(const s of [-1,1])rod(s*.034,.087,.032,.045,.195,.009,wood)
    box(0,.084,.132,.115,.043,.12,wood,.14)
    round(0,.114,.135,.103,.059,.098,trip.cargo.food?0x709e46:0xbe854f)
   }else if(trip.vehicle&&trip.vehicle!=='cart')ride(trip.person,trip.vehicle,p.stride,zoom>.65)
   else if(trip.cargo){
    wagon(trip.person,step,p.stride,trip.cargo,zoom>.56)
   }else{
    size*=1+(1-p.sit)*((trip.person%6)-2)*.036
    walker(trip.person,step,zoom>.56,p.sit,trip.purpose,false,p.signal)
   }
  },
  finish(){
   for(const m of meshes){
    m.visible=!!m.count
    if(!m.count)continue
    for(const [attr,stride] of [[m.instanceMatrix,16],[m.instanceColor,3]]){
     attr.clearUpdateRanges();attr.addUpdateRange(0,m.count*stride);attr.needsUpdate=true
    }
   }
  },
  dispose(){for(const m of meshes){m.dispose();m.geometry.dispose()}material.dispose()}
 }
}

// Reuse both colour and depth of the town while only its people move.
// The depth copy keeps walkers hidden behind walls and under tree canopies.
function backdrop(renderer,overlay,sky){
 const clipToTown=new T.Matrix4()
 const depth=new T.DepthTexture(1,1)
 const cache=new T.WebGLRenderTarget(1,1,{depthTexture:depth,samples:2})
 // Match the display encoding so deep greens survive the cached pass.
 cache.texture.colorSpace=T.SRGBColorSpace
 const programs=new Map()
 function program(mode,fog){
  const key=mode*2+Number(fog)
  if(programs.has(key))return programs.get(key)
  // Compile out unused weather. Clear weather should not evaluate a
  // storm shader on every pixel, especially on a software renderer.
  const material=new T.ShaderMaterial({
   defines:{SKY:mode,GROUND_MIST:Number(fog)},
   uniforms:{...sky,clipToTown:{value:clipToTown},town:{value:cache.texture},terrainDepth:{value:depth}},
   vertexShader:`varying vec2 coords,cloudUV;
    varying vec4 flash;
    uniform mat4 clipToTown;
    uniform vec3 eye;
    uniform float skyTime;
    void main(){
     coords=uv;
     gl_Position=vec4(position.xy,0.,1.);
     vec3 ray=(clipToTown*gl_Position).xyz;
     cloudUV=(ray.xz+eye.xz*((6.-ray.y)/max(.095,eye.y)))*.012+vec2(-.0024,.0011)*skyTime;
     #if SKY == 2
      // One pulse and direction for the entire bolt, calculated only
      // at the four corners of the background.
      float age=mod(skyTime+8.,9.)-8.85;
      float seed=floor((skyTime+8.)/9.)+.47;
      float angle=(.14+.81*pow(max(0.,eye.y),4.))*sin(seed*43.+1.1);
      flash=vec4(smoothstep(-.09,0.,age)*(1.-smoothstep(0.,.14,age)),seed,cos(angle),sin(angle));
     #endif
    }`,
   fragmentShader:`varying vec2 coords;
    uniform sampler2D town;
    uniform sampler2D terrainDepth;

    ${skyGLSL}
    void main(){
     ivec2 texel=ivec2(gl_FragCoord.xy);
     float depthValue=texelFetch(terrainDepth,texel,0).r;
     gl_FragDepth=depthValue;
     gl_FragColor=texelFetch(town,texel,0);
     gl_FragColor.a=1.;
     if(depthValue>=1.&&horizon<1.){
      if(disc.z>0.)gl_FragColor.rgb=sunlight(gl_FragColor.rgb,coords);
      if(nightFall>.4&&skyMode==0)gl_FragColor.rgb+=starlight(coords.x*pixel.y/pixel.x+heading,coords.y-horizon)*smoothstep(.4,1.,nightFall);
     }
     #if SKY > 0 || GROUND_MIST == 1
      gl_FragColor.rgb=skyLight(gl_FragColor.rgb,coords,depthValue);
     #endif
     #include <colorspace_fragment>
    }`
  })
  programs.set(key,material)
  return material
 }
 const layer=new T.Mesh(new T.PlaneGeometry(2,2),program(0,false))
 layer.frustumCulled=false;layer.renderOrder=-100;overlay.add(layer)
 return {
  capture(scene,camera){
   const {width,height}=renderer.domElement
   layer.material=program(sky.skyMode.value,sky.bankHeight.value>0)
   sky.pixel.value.set(1/width,1/height)
   cache.setSize(width,height)
   renderer.setRenderTarget(cache);renderer.render(scene,camera);renderer.setRenderTarget(null)
   clipToTown.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  },
  // While the camera moves the cache would be rebuilt every frame. Draw
  // the town, then the figures over its depth buffer, in a single pass.
  direct(scene,overlay,camera){
   renderer.render(scene,camera)
   const clear=renderer.autoClear
   renderer.autoClear=false;layer.visible=false
   renderer.render(overlay,camera)
   renderer.autoClear=clear;layer.visible=true
  },
  dispose(){cache.dispose();for(const m of programs.values())m.dispose();layer.geometry.dispose()}
 }
}

export function life({root,peaks,horizon,focus,camp,game,grid,scene,renderer,camera,sample,paint,draw,drawPending,save,demo,wear,neighbourhood}){
 const orbit=camera
 let renderFrame
 const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
 const sky={skyMode:{value:0},skyTime:{value:0},cloudCover:{value:0},horizon:{value:1},
  impact:{value:new T.Vector3(0,0,-1)},disc:{value:new T.Vector3()},sunset:{value:0},heading:{value:0},eye:{value:new T.Vector3()},pixel:{value:new T.Vector2()},
  fogMap:{value:null},wideShore:paint.wideShore,vapour:{value:null},bankHeight:{value:0},bankDensity:{value:.55}}
 const overlay=new T.Scene(),people=figures(overlay),herd=herdView(overlay)
 const sun=new T.DirectionalLight(0xffefce,2.1)
 sun.position.set(-4,7,3)
 overlay.add(new T.HemisphereLight(0xfff8df,0x9eaea8,1.8),sun)
 const hud=document.createElement('div')
 hud.className='movement'
 hud.innerHTML=`<div><button class="run" title="Suspendre la circulation">Ⅱ</button>
 <button class="period" title="Passer au créneau suivant"></button>
 <details class="destinations"><summary>Accès</summary><div class="exits"></div></details>
 <select class="atlas" aria-label="Quartiers et attractivité"><option value="">Quartiers</option><option value="home">Habitat</option><option value="shop">Commerces</option><option value="visit">Tourisme</option><option value="central">Centralité</option><option value="renown">${label('District renown')}</option></select>
 <button class="density" aria-pressed="false">Flux</button></div>
 <small></small><button class="clear-overlay" hidden></button><div class="legend" hidden>Peu <i></i> Fréquenté</div>`
 root.append(hud)
 const climate=weather(hud,scene,overlay,draw,grid,camp,sample,sky,paint.coast,peaks,horizon,demo?null:game)
 const background=backdrop(renderer,overlay,sky)
 const sound=ambience(climate.sound,grid,camp,paint.coast,focus,camera,climate,paint.near,sample)
 const surf=breakers(overlay,grid,sample,{...paint,night:climate.dark})
 let waves=false
 const get=s=>hud.querySelector(s)
 let time=atHour(7.6),paused=false,heat=false,plan,gates=[],signs=[],last=0,frame=0,visible=0,stale=true,previous=-1
 let animals=[],grazing=0,pastureTime=0
 const point=new T.Vector3()
 function connections(){
  const n=Object.keys(camp.gates??{}).length
  gates=gatesFor(game,camp,grid)
  if(gates.filter(g=>!g.water&&!g.ground).length!==n)save()
  for(const {label} of signs)label.remove()
  get('.destinations').hidden=!gates.length
  get('.exits').replaceChildren()
  signs=gates.map(gate=>{
   const label=document.createElement('span'),link=document.createElement('button')
   const arrow=document.createElement('b')
   arrow.textContent='➜';arrow.style.display='inline-block'
   label.className='destination';label.append(arrow,'  '+gate.name)
   if(!gate.water)root.append(label)
   link.textContent=(gate.ground?'⇢ ':'↗ ')+gate.name;link.title=gate.ground?'Chemin naturel · voyageurs à pied et en barque':'Voir le passage des voyageurs et convois'
   let turn=0
   link.onclick=()=>{
    const flow=plan.trips.filter(t=>t.gate===gate.b&&!!t.sea===!!gate.water)
    const boats=flow.filter(t=>t.boat)
    const focus=boats.length?boats:[...flow.filter(t=>t.cargo?.food),...flow.filter(t=>t.purpose),...flow.filter(t=>!t.purpose&&!t.cargo?.food)]
    const t=focus.length?focus[turn++%focus.length]:null
    if(t){
     time=Math.max(0,t.start+t.crossing-3)
     if(climate.linked())climate.setHour(clockHour(time))
     status()
    }
    if(heat)get('.density').click()
    get('.destinations').open=false
    hud.dispatchEvent(new CustomEvent('gate',{detail:gate}))
   }
   get('.exits').append(link)
   return {label,gate,arrow,link}
  })
 }
 const questions=[]
 const advice='Ce lieu est trop visible. Place-le au fond d’une impasse fermée, avec quatre cases bâties de chaque côté. Les gardes découragent les clients, sauf les notables.'
 function clearQuestions(){
  for(const {button} of questions)button.remove()
  questions.length=0
 }
 function layout(){
  for(const {button,i} of questions){
   const {x,z}=grid.lots[i]
   point.set(x,sample(x,z)+.72+(camp.cells[i]?.h??1)*.5,z).project(camera)
   button.hidden=heat||camera.zoom<.39||Math.abs(point.x)>.94||Math.abs(point.y)>.9
   button.style.left=(point.x+1)*50+'%'
   button.style.top=(1-point.y)*50+'%'
  }
  for(const {label,gate:g,arrow} of signs){
   if(g.water)continue
   point.set(g.x,sample(g.x,g.z)+.57,g.z).project(camera)
   if(g.dx!=null){
    const outward=new T.Vector3(g.dx,0,g.dz).transformDirection(camera.matrixWorldInverse)
    arrow.style.transform='rotate('+Math.atan2(-outward.y,outward.x)+'rad)'
   }
   label.hidden=Math.max(Math.abs(point.x),Math.abs(point.y))>1
   label.style.left=(point.x+1)*50+'%';label.style.top=(1-point.y)*50+'%'
  }
 }
 let night=false
 function status(){
  const hour=climate.linked()?climate.hour:night?(22+time*8/cycle)%24:clockHour(time),minutes=climate.linked()?Math.round(hour*60)%1440:Math.floor(hour*12)*5
  if(previous===minutes)return
  previous=minutes
  get('.period').textContent=String(Math.floor(minutes/60)).padStart(2,'0')+' h '+String(minutes%60).padStart(2,'0')
  if(!demo){
   const clock=document.querySelector('#tools .clock')
   if(clock)clock.textContent=get('.period').textContent
  }
  if(night)get('small').textContent='Vie nocturne'
  else if(plan.trips.length)get('small').textContent=(plan.urban.event?plan.urban.event+' · ':'')+plan.employed+' / '+camp.pop+' en emploi · '+plan.carts+' convois'
  else get('small').textContent='Relie maisons et emplois par une rue.'
  get('.period').title=get('small').textContent+' · Passer au créneau suivant'
  get('small').title='Habitants affectés à un emploi accessible. Journée animée indépendante du bouton Jour suivant.'
 }
 // Planning every journey takes tens of milliseconds in a large town.
 // After the first plan, edits show at once and the trips follow when
 // the browser is idle. A stroke of several lots plans only once.
 let pending=0
 const idle=typeof requestIdleCallback==='function'
 function population(){
  // The renderer can only schedule light changes after village setup.
  if(!plan&&game.pace===4&&!demo)setPace()
  climate.sync()
  if(!plan)return replan()
  if(pending)return
  pending=idle?requestIdleCallback(()=>{pending=0;replan();draw()},{timeout:250}):setTimeout(()=>{pending=0;replan();draw()},40)
 }
 const atlas=get('.atlas')
 const off=get('.clear-overlay')
 function updateMap(){
  off.hidden=!heat
  if(heat)off.textContent=(atlas.value?atlas.selectedOptions[0].textContent:label('Traffic'))+' ×'
  paint.density(heat?plan.flow:null,plan.urban.areas,atlas.value)
 }
 off.onclick=()=>{atlas.value='';atlas.onchange()}
 let rounds=[]
 let diners=[],onscreen=[],fast=false,springs=[],flowing=[],shelters=[],waiting=[],roofs=new Map()
 // Rain empties terraces and fills porches gradually, over a few seconds.
 let wetness=null,soaked=0
 // Lots under a roof, binned like the steering grid so a walker finds the
 // nearest one without scanning the town.
 const bin=(x,z)=>Math.floor(x*1.6)+4096*Math.floor(z*1.6)
 function roof(l){
  const r=Math.min(...l.corners.map(c=>(c.x-l.x)**2+(c.z-l.z)**2))/2,d=Math.sqrt(r),spot={x:l.x,z:l.z,r}
  for(let a=Math.floor((l.x-d)*1.6);a<=Math.floor((l.x+d)*1.6);a++)for(let b=Math.floor((l.z-d)*1.6);b<=Math.floor((l.z+d)*1.6);b++){
   const k=a+4096*b
   if(!roofs.has(k))roofs.set(k,[])
   roofs.get(k).push(spot)
  }
 }
 function covered(x,z){
  for(const l of roofs.get(bin(x,z))??[])if((x-l.x)**2+(z-l.z)**2<l.r)return true
  return false
 }
 function replan(){
  climate.rebuild();sound?.rebuild()
  delayed.clear()
  rounds=patrols(camp.cells)
  diners=[];springs=[];shelters=[];roofs=new Map()
  const urban=neighbourhood?.()??urbanPlan(camp,grid,game.day)
  const oldPlan=plan
  plan=trafficPlan(camp,grid,game,gates,urban)
  clearQuestions()
  for(const {i,exposed} of plan.privateVenues){
   if(!exposed||questions.length>=24)continue
   const button=document.createElement('button')
   button.className='lane-tip';button.textContent='?';button.title=advice
   button.setAttribute('aria-label',advice)
   button.setAttribute('aria-expanded','false')
   button.onclick=()=>{
    const open=button.getAttribute('aria-expanded')!=='true'
    button.setAttribute('aria-expanded',String(open))
    button.textContent=open?advice:'?'
   }
   root.append(button);questions.push({button,i})
  }
  for(const key in camp.cells){
   const i=+key
   if(camp.cells[i].id==='pedestrian'&&camp.cells[i].profile>=2)continue
   if(!plan.roads.has(i)||!camp.cells[i].plaza&&!grid.lots[i].neighbors.some(j=>shops[camp.cells[j]?.id]?.terrace))continue
   const area=urban.areas.get(i)
   const demand=(plan.flow.get(i)?.foot??0)+Math.min(4,camp.pop/9)+(camp.balance?.tourists??0)
   for(const {type,a,b,side,venue} of furniture(grid,camp.cells,i))if(type==='table'&&venue){
    const [tx,tz]=grid.at(i,...offset(side,a,b))
    for(const s of [-1,1]){
     const [x,z]=grid.at(i,...offset(side,a+s*.092,b))
     diners.push({x,z,venue,score:area?.score??30,event:area?.event,demand,y:sample(x,z)+(camp.cells[i].plaza?.042:0),angle:Math.atan2(tx-x,tz-z),seed:i+diners.length})
    }
   }
  }
  for(const key in camp.cells){
   const i=+key,spring=fountain(grid,camp.cells,i)
   if(!spring)continue
   const x=grid.lots[i].x+spring.x,z=grid.lots[i].z+spring.z
   springs.push({x,z,y:sample(x,z),seed:i%7*.9})
  }
  // Porches and covered galleries keep a few people dry when it rains.
  for(const key in camp.cells){
   const i=+key,c=camp.cells[i],l=grid.lots[i]
   if(!l)continue
   const spot=([a,b],[ta,tb],k)=>{
    const [x,z]=grid.at(i,a,b),[tx,tz]=grid.at(i,ta,tb)
    shelters.push({x,z,y:sample(x,z)+.012,angle:Math.atan2(tx-x,tz-z),person:1000+i*2+k,seed:(i*7+k*5)%13/13})
   }
   if(c.porch===0||c.porch===1||c.id==='pedestrian'&&c.profile===2)roof(l)
   if(c.porch===0||c.porch===1){
    // Against each pier of the passage, looking out of opposite mouths.
    for(const s of [-1,1])spot(offset(c.porch,s*.22,s*.2),offset(c.porch,s*.22,s*.9),s>0?1:0)
   }else if(c.id==='pedestrian'&&c.profile===2){
    const links=l.neighbors.map(j=>isStreet(camp.cells[j]?.id)||camp.cells[j]?.porch!=null)
    if(links.filter(Boolean).length>2||square(grid,camp.cells,i))continue
    const side=links.findIndex(Boolean),vertical=side<0?c.vertical:side%2===1
    const local=(a,b)=>vertical?[-b,a]:[a,b]
    // Along both shop fronts under the glass roof, facing across the street.
    for(const s of [-1,1])spot(local(s*.24,s*.16),local(s*.1,-s*.6),s>0?1:0)
   }
  }
  plan.skip=rideSample(plan.trips)
  plan.night.skip=rideSample(plan.night.trips)
  // Preserve steering and pedal phase across unrelated construction edits.
  if(oldPlan){
   const key=t=>[t.person,t.start,t.vehicle,t.path[0],t.path.at(-1),t.length].join('/')
   const active=new Map()
   for(const t of oldPlan.schedule[Math.floor(time)])if(motion.has(t))active.set(key(t),motion.get(t))
   for(const t of plan.schedule[Math.floor(time)]){
    const pose=active.get(key(t))
    if(pose)motion.set(t,pose)
   }
  }
  wear?.(wornPaths(camp,grid,plan.trails,game.day))
  hud.hidden=!!demo&&!camp.demo
  if(demo){time=atHour(7.6);heat=false;get('.density').setAttribute('aria-pressed','false');get('.legend').hidden=true}
  for(const {gate,link} of signs){
   const trips=plan.trips.filter(t=>(!gate.water||t.boat)&&t.gate===gate.b&&!!t.sea===!!gate.water),arrivals=trips.filter(t=>t.inbound).length
   link.textContent=(gate.water?'⚓ ':gate.ground?'⇢ ':'↗ ')+gate.name+(trips.length?'  ·  ↓ '+arrivals+'  ↑ '+(trips.length-arrivals):'')
   link.title=arrivals+' arrivées, '+(trips.length-arrivals)+' départs · '+(gate.water?'Voir le port':gate.ground?'Chemin naturel':'Voir le boulevard')
  }
  get('.destinations').hidden=true
  plan.carts=plan.trips.filter(t=>t.cargo).length
  updateMap()
  previous=-1;status()
  stale=true
  if(!frame)frame=requestAnimationFrame(tick)
 }
 const motion=new WeakMap(),delayed=new Set()
 const eyeMatrix=new T.Matrix4(),projection=new T.Matrix4()
 let moved=-Infinity,shown=null
 function show(rebuild=false,light=false){
  const linked=climate.linked(),hour=climate.hour
  const late=linked?hour>=22||hour<6:climate.dark.value>=.5
  if(linked)time=late?((hour+2)%24)*cycle/8:atHour(hour)
  if(night!==late){
   night=late
   delayed.clear();previous=-1
  }
  if(linked||previous<0)status()
  if(rebuild){
   waves=!renderFrame&&!!surf?.update(camera)
   if((waves||climate.active()||climate.linked()&&!paused)&&!frame)frame=requestAnimationFrame(tick)
   fast=light;onscreen=[]
   if(camera.zoom>.74)for(const seat of diners){
    point.set(seat.x,seat.y,seat.z).project(camera)
    if(Math.abs(point.x)<1.03&&Math.abs(point.y)<1.03)onscreen.push(seat)
    if(onscreen.length>=32)break
   }
   waiting=[]
   if(camera.zoom>.74)for(const spot of shelters){
    point.set(spot.x,spot.y,spot.z).project(camera)
    if(Math.abs(point.x)<1.03&&Math.abs(point.y)<1.03)waiting.push(spot)
    if(waiting.length>=24)break
   }
   flowing=[]
   if(camera.zoom>.74)for(const f of springs){
    point.set(f.x,f.y,f.z).project(camera)
    if(Math.abs(point.x)<1.03&&Math.abs(point.y)<1.03)flowing.push(f)
    if(flowing.length>=12)break
   }

  }
  if(rebuild){
   overlay.fog=scene.fog;layout();stale=true
   // A solar refresh or a hover does not mean the camera moved.
   if(!eyeMatrix.equals(camera.matrixWorld)||!projection.equals(camera.projectionMatrix)){
    eyeMatrix.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix)
    moved=performance.now()
   }
  }
  shown=document.timeline.currentTime
  const old=visible
  const actors=[]
  visible=0;people.begin(!!climate.rain.value)
  const now=performance.now(),dry=climate.rain.value?1:0
  wetness=wetness==null?dry:wetness+Math.sign(dry-wetness)*Math.min(Math.abs(dry-wetness),Math.min(1,(now-soaked)/1000)/14)
  soaked=now
  if(camera.zoom>.245&&!heat)for(const [k,route] of rounds.entries()){
   const span=Math.max(.1,route.len-.46),phase=(time*.34/span+k*.61)%2
   const p=place(route,.5+(1-Math.abs(phase-1)-.5)*span/Math.max(span,route.len),sample)
   point.set(p.x,p.y,p.z).project(camera)
   if(renderFrame&&(point.z< -1||point.z>1))continue
   if(Math.abs(point.x)>1.08||Math.abs(point.y)>1.08||visible>=maxActors)continue
   people.actor({...p,sit:0,stride:time*.34,yaw:p.yaw+(phase>1?Math.PI:0)},p.y,{person:k,purpose:'guard'},camera.zoom)
   visible++
  }
  if(camera.zoom>.245&&!heat)for(const [j,i] of plan.posts){
   if(visible>=maxActors)break
   const {x,z}=grid.lots[j],door=grid.lots[i],y=sample(x,z)+.013
   point.set(x,y,z).project(camera)
   if(Math.abs(point.x)>1.04||Math.abs(point.y)>1.04)continue
   const yaw=Math.atan2(x-door.x,z-door.z)+.53*Math.sin(time*.79+i)
   people.actor({x,z,yaw,stride:0,sit:0,signal:calm?.5:.51+.49*Math.sin(time*2.3+j)},y,{person:j,purpose:'guard'},camera.zoom)
   visible++
  }
  const active=night?plan.night:plan
  const scheduled=active.schedule[Math.floor(time)]
  // Give people already on screen priority when the crowd budget is full.
  let candidates=scheduled
  if(!heat&&camera.zoom>.245&&scheduled.length>maxActors){
   const current=[],incoming=[]
   for(const t of scheduled){
    const dt=time-motion.get(t)?.time
    ;(dt>=0&&dt<.15?current:incoming).push(t)
   }
   candidates=current.concat(incoming)
  }
  if(delayed.size){
   const tail=[]
   for(const t of delayed){
    const elapsed=time-t.start-t.duration
    if(elapsed>=maxDelay||time<motion.get(t).time||time-motion.get(t).time>=.4)delayed.delete(t)
    else if(elapsed>=0&&!scheduled.includes(t))tail.push(t)
   }
   if(tail.length)candidates=tail.concat(candidates)
  }
  if(camera.zoom>.245&&!heat)for(const trip of candidates){
   if(visible>=maxActors)break
   if(active.skip.has(trip))continue
   const p=position(trip,time)??(delayed.has(trip)?position(trip,time,trip.length):null)
   if(!p)continue
   const height=p.deck??sample(p.x,p.z)
   const here=delayed.has(trip)?motion.get(trip).p:p
   point.set(here.x,here.deck??height,here.z).project(camera)
   if(renderFrame&&(point.z< -1||point.z>1))continue
   if(Math.abs(point.x)>1.08||Math.abs(point.y)>1.08)continue
   if(trip.boat)people.actor(p,height+.01,trip,camera.zoom)
   else actors.push({p,trip,height})
   visible++
  }
  if(visible){
   separate(actors,Math.max(1,Math.min(1.36,.98/camera.zoom)),motion,time,sample)
   for(const {p,trip,hidden,box,behind} of actors){
    if(hidden){visible--;delayed.delete(trip);continue}
    if(box){
     if(behind)delayed.add(trip)
     else delayed.delete(trip)
    }
    p.covered=wetness>.1&&roofs.size&&covered(p.x,p.z)
    const detailed=renderFrame&&(p.x-camera.position.x)**2+(p.z-camera.position.z)**2<16
    people.actor(p,(p.deck??sample(p.x,p.z))+.012,detailed?{...trip,windowDetail:true}:trip,camera.zoom)
   }
  }
  if(!heat&&!light)for(const seat of onscreen){
   if(visible>=maxActors)break
   if(wetness>.1+.85*(seat.seed*.618%1))continue
   if(night?seat.venue==='bar'?seat.seed%3!==0:seat.venue==='restaurant'&&time<cycle*.4&&seat.seed%3===0:occupiedSeat(seat,clockHour(time))){people.diner(seat,time);visible++}
  }
  if(!heat&&!light&&wetness>.1)for(const spot of waiting){
   if(visible>=maxActors)break
   if(wetness<=.1+.85*spot.seed||night&&spot.seed>.4)continue
   people.shelter(spot,camera.zoom,calm?0:.3*Math.sin(now*.00045+spot.person));visible++
  }
  if(!heat&&!light)for(const f of flowing){
   if(visible>=maxActors)break
   people.fountain(f,calm?f.seed:performance.now()*.001);visible++
  }
  sound?.listen(actors,paused,visible)
  sound?.spatial(camera)
  const near=heat?0:Math.max(0,Math.min(1,(camera.zoom-.245)/.07))
  grazing=herd.show(animals,camera,sample,pastureTime,{rest:sleep(),grow:near*near*(3-2*near)})
  visible+=grazing
  if(!renderer.shadowMap.needsUpdate&&!waves&&!climate.active()&&sky.disc.value.z===0&&!old&&!visible&&!rebuild)return
  if(renderFrame){
   people.finish()
   background.direct(scene,overlay,camera)
   renderFrame(renderer,climate.dark.value)
   return
  }
  const panorama=sky.horizon.value<1&&(sky.disc.value.z>0||climate.dark.value>.4)
  if(!waves&&!visible&&!climate.active()&&!panorama&&!plan.trips.length&&!plan.night.trips.length&&!diners.length&&!springs.length&&!rounds.length&&!animals.length){renderer.render(scene,camera);stale=true;return}
  people.finish()
  if(stale&&!panorama&&!sky.skyMode.value&&!sky.bankHeight.value&&performance.now()-moved<250)return background.direct(scene,overlay,camera)
  if(stale){background.capture(scene,camera);stale=false}
  renderer.render(overlay,camera)
 }
 // The herd lies down at nightfall and gets up with the light.
 const sleep=()=>{const v=Math.max(0,Math.min(1,(climate.dark.value-.35)/.35));return v*v*(3-2*v)}
 let pace=16.7,previousFrame=0
 function tick(t){
  frame=0
  if(!climate.active()&&(paused||!climate.linked()&&!waves&&!plan.trips.length&&!plan.night.trips.length&&!plan.posts.size&&!diners.length&&!springs.length&&!rounds.length&&!wetness&&!animals.length))return
  frame=requestAnimationFrame(tick)
  // Figures move at 60 fps while frames keep pace, and fall back to
  // 30 fps on a loaded or hot machine. The town stays cached.
  if(previousFrame)pace=pace*.92+Math.min(50,t-previousFrame)*.08
  previousFrame=t
  // A live backdrop filter can cost more than the cached city on a
  // constrained compositor. Retain the gradients and drop only the blur.
  const sunlight=climate.linked()&&!paused&&camera.zoom>.245&&climate.dark.value<.5&&!heat
  // A stroll reads well at 30 frames a second when nobody else is about.
  const people=visible-grazing
  const interval=!people&&climate.slow()?48:!people&&grazing&&!climate.active()?32:people||climate.active()?(pace>20?32:15):sunlight?31:waves?48:100
  if(t-last<interval)return
  const dt=last?Math.min(.125,(t-last)/1000):0
  last=t
  if(fast||document.hidden||document.querySelector(demo?'dialog[open]:not(.management)':'.studio,dialog[open]:not(.inspecting)'))return
  if(waves)surf.step(t)
  if(climate.active())climate.step(dt)
  if(!paused){
   if(!calm)pastureTime+=dt*(1-sleep())
   const delta=dt*hoursPerSecond(game.pace,cycle)
   if(climate.linked()){
    if(climate.advance(delta,t,pace)){
     renderer.shadowMap.needsUpdate=true
     stale=true
    }
    status()
   }
   else{time=(time+delta*cycle/16)%cycle;status()}
  }
  // The full pass includes the figures, whichever callback runs first.
  if(shown===document.timeline.currentTime||drawPending())return
  if(climate.active()||camera.zoom>.245&&!heat)show()
 }
 get('.run').onclick=()=>{
  paused=!paused;draw();get('.run').textContent=paused?'▶':'Ⅱ'
  get('.run').title=paused?'Reprendre la circulation':'Suspendre la circulation'
  if(!paused&&!frame){last=previousFrame=0;frame=requestAnimationFrame(tick)}
 }
 get('.period').onclick=()=>{
  if(climate.linked())return climate.setHour([5,8,12,17,19,22].find(h=>h>climate.hour+.1)??0)
  const hour=clockHour(time)
  time=night?(time+cycle/4)%cycle:atHour([8,12,17,19].find(h=>h>hour+.1)??6.8);status();draw()
 }
 atlas.onchange=()=>{
  heat=!!atlas.value
  get('.density').setAttribute('aria-pressed','false')
  get('.legend').hidden=!heat
  get('.legend').innerHTML='Faible <i class="appeal"></i> Fort'
  updateMap();draw()
 }
 get('.density').onclick=()=>{
  if(atlas.value){atlas.value='';heat=false}
  get('.legend').innerHTML='Peu <i></i> Fréquenté'
  heat=!heat;get('.density').setAttribute('aria-pressed',String(heat))
  get('.legend').hidden=!heat;updateMap();draw()
 }
 function snapshot(){
  if(pending){
   ;(idle?cancelIdleCallback:clearTimeout)(pending)
   pending=0;replan()
  }
  return activitySample(plan,camp,game.day)
 }
 function setPace(){
  if(game.pace===4){
   game.solarCycle=true
   climate.sync()
   climate.setHour(localTime(camp))
  }
  if(paused)get('.run').click()
  previous=-1;draw()
 }
 connections()
 return {
  muffle:sound?.muffle,
  lens(next,frame){camera=next||orbit;renderFrame=frame;stale=true;sound?.muffle(!!next)},
  // After the GPU drops and restores the context, the cached town is empty.
  restore(){stale=true;previous=-1;if(!frame)frame=requestAnimationFrame(tick)},
  connections,population,show,climate,snapshot,setPace,plop:sound?.plop,paused:()=>paused,
  recordDay(){
   // A placement may still be waiting for a new travel plan. Measure
   // that day off the rendering thread instead of forcing two replans.
   if(pending)return false
   const records=camp.activityHistory??=[]
   records.push(snapshot())
   return true
  },
  graze(list){animals=list;stale=true;if(list.length&&!frame)frame=requestAnimationFrame(tick)},
  overlay(key){
   if(key==='flow'){if(!heat||atlas.value)get('.density').click()}
   else{atlas.value=key;atlas.onchange()}
  },

  get metric(){return atlas.value},
  gates:()=>gates,
  onGate:fn=>hud.addEventListener('gate',e=>fn(e.detail)),
  info(i){
   const p=plan.urban.areas.get(i)
   const value=this.detail(i)
   if(!p)return value
   const score=atlas.value||'score'
   const prefix=p.name+' · '+(atlas.value?atlas.selectedOptions[0].textContent:'Attrait')+' '+p[score]+'/100'
   const peak=plan.peak.get(i)
   const district=score==='renown'?designFor(camp)?.districts?.[tierFor(p.renown)]?.name:null
   return [prefix,district,value,peak?'Pic à '+(6+peak.indexOf(Math.max(...peak)))+' h':''].filter(Boolean).join(' · ')
  },
  detail(i){
   const f=plan.flow.get(i)
   const plaza=square(grid,camp.cells,i)
   if(f)return (plaza?'Place · ':'')+(f.foot+f.carts)+' passages / jour · '+(f.bikes??0)+' à vélo · '+f.carts+' livraisons'
   if(plaza)return 'Place · '+game.catalog[camp.cells[i].id].name
   const cell=camp.cells[i]
   if(!cell)return ''
   let title=''
   if(shops[cell.id]){
    const levels=cell.h-(cell.homes??0)
    title=levels>1?shopTitle(cell)+' · '+shopLevel(cell.id,levels-1):game.catalog[cell.id].name
    if(cell.id==='market'&&levels===1){
     const group=new Set([i])
     for(const k of group)for(const j of grid.lots[k].neighbors)if(camp.cells[j]?.id==='market')group.add(j)
     title=hallName(group.size)+' · '+group.size+' case'+(group.size>1?'s':'')
    }
    title+=' · '+plan.people.filter(p=>p.work===i).length+' employés'
   }
   if(cell.id==='fortress')return modules[cell.parts?.[cell.h-1]??0]+' · Gardes disponibles '+guards(cell)
   if(cell.id==='manor')return 'Une famille par manoir, ailes comprises'
   if(residences(cell)){
    const residents=plan.people.filter(p=>p.home===i)
    const jobs=new Set(residents.filter(p=>p.work!=null).map(p=>game.catalog[camp.cells[p.work].id].name))
    return (title?title+' · ':'')+residents.length+' résidents'+(jobs.size?' · '+[...jobs].join(', '):' · Aucun emploi desservi')
   }
   if(title)return title+' · Maison pour ajouter un logement'
   const workers=plan.people.filter(p=>p.work===i)
   if(workers.length)return workers.length+' employés · Départs de '+Math.floor(Math.min(...workers.map(p=>p.start)))+' h à '+Math.ceil(Math.max(...workers.map(p=>p.start)))+' h'
   return ''
  },
  dispose(){
   cancelAnimationFrame(frame);hud.remove();clearQuestions()
   if(pending)(idle?cancelIdleCallback:clearTimeout)(pending)
   for(const s of signs)s.label.remove()
   sound?.dispose();people.dispose();herd.dispose();background.dispose();climate.dispose();surf?.dispose()
  }
 }
}
