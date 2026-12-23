import {weatheredGLSL,weatherUniforms,glossOut} from './weathered.js'
import {drawTree,species} from './biomes.js'
import {crops} from './fields.js'
import {BLOOMS,GRASS,CLUMP} from './foliage.js'
import * as T from 'three'
import {tier} from './zones.js'

const rand=n=>Math.abs(Math.sin(n*343.71+17.8)*17563.83)%1
const clamp=t=>Math.max(0,Math.min(1,t))
const blend=t=>{const f=clamp(t);return f*f*(3-2*f)}
const sq=x=>x*x
const tau=Math.PI*2

const stone={
 granite:[0x777978,0xa9a399,0x686b71,0xb9aea4],
 chalk:[0xe7d8bb,0xffedce,0xcaba9e,0xd9c8af],
 sand:[0xbd7448,0xd79050,0x914e33,0xe3ac68],
 basalt:[0x514e49,0x76726a,0x444343,0x837e75],
 earth:[0x80786b,0xa39a85,0x767563,0x989683,0xb6ac92,0x656857]
}
export function wildDesign(zone,scape,code){
 const seed=zone.lots[0]+zone.width*97+zone.depth*211+scape.seed
 const id=scape.id,med=id==='mediterranean'
 const dry=['desert','americanDesert','coldDesert','semiarid','steppe'].includes(id)
 const north=['boreal','tundra','montane','alpine','pacific'].includes(id)
 const breton=/^FR-(22|29|35|56)$/.test(code)
 const palette=med?stone.chalk:dry?stone.sand:north||breton?stone.granite:id==='island'?stone.basalt:stone.earth
 const t=rand(seed),pondChance=dry?.03:med?.13:.25
 const mode=t<pondChance&&zone.lots.length>=6?'pond':t<(zone.lots.length<6?.32:.48)?'rock':t<.76?'grove':'meadow'
 const pool=Object.keys(scape.biome.trees).filter(k=>species[k].h[1]>=.85)
 const trees=med?['stonePine','holmOak','stonePine','cypress']:breton?['pine','oak','birch']:pool.length?pool:Object.keys(scape.biome.trees)
 return {mode,palette,trees,seed,low:med||dry,soil:dry?0xd8ae71:med?0xb7a16b:north?0x8a986b:0xa9b471,
  shade:dry?0x99804c:med?0x777f3d:north?0x475f4d:0x587c48}
}

// The entire garden shares a coordinate system. Its paths, waterline,
// plant communities and relief therefore continue through parcel edges.
export function landscapeField(zone,design){
 const {width:w,depth:d,kind}=zone,rank=tier(w*d),span=Math.min(w,d)
 const phase=rand(zone.lots[0])*tau
 const wild=kind==='wild',formal=kind==='formal'
 const lake=wild&&rank>0&&span>=2&&(!design||design.mode==='pond')
 function field(x,z){
  const u=x/w-.5,v=z/d-.5,r=Math.hypot(u*w,v*d)
  const edge=Math.min(x,w-x,z,d-z)
  const angle=Math.atan2(v+.028,u-.04)
  const radius=.212+.039*Math.sin(3*angle+phase)+.018*Math.cos(5*angle-phase)
  const shore=lake?(Math.hypot((u-.048)*.9,(v+.034)*1.16)-radius)*span:100
  const loop=Math.hypot(u+.014,v-.01)-.365-.029*Math.sin(3*angle+phase)
  const trail=Math.min(Math.abs(loop)*span,Math.max((u+.305)*w,Math.abs(v-.08*Math.sin(u*14))*d/Math.hypot(1,1.12*d/w*Math.cos(u*14))),
   Math.max((.305-v)*d,Math.abs(u+.07*Math.sin(v*15))*w/Math.hypot(1,1.05*w/d*Math.cos(v*15))))
  const lane=formal?Math.min(Math.abs(u*w),Math.abs(v*d),Math.abs(r-.302*span),Math.abs(edge-.2)):
   wild?(design?.mode==='rock'?Math.abs(edge-.16):
    design?.mode==='grove'?Math.abs(u+.19*Math.sin(6*v+phase))*w:
    design?.mode==='meadow'?Math.abs(v-u*.55+.09*Math.cos(8*u+phase))*d:trail):Math.min(Math.abs(v+.036*Math.sin(u*8))*d,Math.abs(u)*w,Math.abs(edge-.19))
  const path=span>1?1-blend((lane-.063)/.115):0
  const canopy=.5+.21*Math.sin(x*1.8+phase)+.22*Math.cos(z*2.6+x*.73)+.14*Math.sin(z*.81-x*2.6)
  const hill=wild?(.56*Math.exp(-sq((u+.265)*5.6)-sq((v+.24)*6))+.34*Math.exp(-sq((u-.32)*7)-sq((v-.21)*6.5)))*Math.min(2,span*.26)*blend(edge/.5)*blend(shore/.55):0
  return {u,v,r,edge,shore,path,canopy,hill,lane:span>1?lane:10}
 }
 return field
}

function seasonal(pool,t){
 const keys=Object.keys(pool).filter(k=>k!=='plough'),sum=keys.reduce((n,k)=>n+pool[k],0)
 t*=sum
 return keys.find(k=>(t-=pool[k])<0)??keys[0]
}

export function garden(zone,grid,height,put,terrain){
 const {width:w,depth:d,kind,lots}=zone,span=Math.min(w,d),rank=tier(lots.length)
 const wild=kind==='wild',formal=kind==='formal'
 const design=wild&&terrain?.scape?wildDesign(zone,terrain.scape,terrain.code):null
 const progress=zone.done/zone.days,field=landscapeField(zone,design)
 // A field grows what the region grows. Neighbouring fields may differ.
 const farm=kind==='crops'?terrain?.scape?.farm:null
 const sown=kind==='crops'?crops[seasonal(farm?.pool??{wheat:1},rand(lots[0]+w*31+d*7))]:null
 const stones=design?.palette??stone.earth
 function at(x,z){
  const col=Math.min(w-1,Math.floor(x)),row=Math.min(d-1,Math.floor(z))
  const i=lots[row*w+col],l=grid.lots[i],a=x-col-.5,b=z-row-.5
  const [px,pz]=grid.at(i,[a,b,-a,-b][l.rotation],[b,-a,-b,a][l.rotation])
  const f=field(x,z)
  const h=terrain?terrain.sample(px,pz):height[i]
  const stage=blend((progress-((x/w+z/d)*.31+.044*(1+Math.sin(x+z))))*4)
  const y=h+.014+blend(f.edge/.21)*(.014+stage*(f.hill+.045*blend((f.shore+.04)/.23)))
  return {...f,x:px,z:pz,y,stage,i}
 }
 const center=at(w/2,d/2)
 if(terrain){
  const density=Math.max(1,Math.min(9,Math.floor(Math.sqrt(54000/lots.length))))
  const nx=w*density,nz=d*density,vertices=[],colors=[],distances=[],indices=[]
  const color=new T.Color(),accent=new T.Color()
  for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
   const x=k/density,z=j/density,p=at(x,z),id=j*(nx+1)+k
   color.set(wild?(design?.soil??0xa9b471):formal?0x859f5c:sown?sown.ground:0x976c47)
   color.lerp(accent.set(wild?(design?.shade??0x587c48):formal?0x527641:0x795938),clamp(p.canopy*(sown?.28:.85)))
   // Interpolate distances, not the final colour. Even a narrow path
   // gets a crisp contour without tessellating the entire garden.
   distances.push(Math.min(3,p.shore)+(1-p.stage)*4,sown?3:Math.min(3,p.lane)+(1-p.stage)*2)
   if(!wild)color.lerp(accent.set(0xbcaa78),.32*(1-blend(p.edge/.26)))
   else if(p.shore>0)color.lerp(accent.set(0xc2ac78),.68*(1-blend(p.shore/.34)))
   if(formal&&rank&&p.r<span*.128+.175)color.set(0xd5be8a)
   color.lerp(accent.set(0xb48c59),1-p.stage)
   vertices.push(p.x,p.y,p.z);colors.push(color.r,color.g,color.b)
   if(k&&j)indices.push(id-nx-2,id-1,id,id-nx-2,id,id-nx-1)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.BufferAttribute(Uint8Array.from(colors,x=>Math.round(255*x)),3,true))
  geo.setAttribute('uv',new T.BufferAttribute(Int16Array.from(distances,x=>Math.round(4096*Math.max(-7,x))),2,true))
  geo.computeVertexNormals()
  terrain.add(geo)
 }
 const yaw=Math.atan2(center.z-at(w*.8,d*.5).z,at(w*.8,d*.5).x-center.x)
 // A spatial hash keeps mature crowns apart even on a large reserve.
 const crowns=new Map()
 function plant(p,s,fruit=false){
  if(design){
   const seed=rand(design.seed+p.i*37)
   const id=design.trees[Math.floor(seed*design.trees.length)],sp=species[id]
   const scale=Math.min(span<=2?1.55:2.13,(1.19+.42*rand(p.i+31))*sp.h[1])*(lots.length===1?.74:1)
   const radius=scale*(sp.form==='umbrella'?.61:sp.form==='column'?.21:.42)
   const u=Math.floor(p.x/3),v=Math.floor(p.z/3)
   for(let a=u-1;a<=u+1;a++)for(let b=v-1;b<=v+1;b++){
    const bin=crowns.get(a+b*512)
    if(bin?.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<(radius+q.radius)*.91))return
   }
   const key=u+v*512
   if(!crowns.has(key))crowns.set(key,[])
   crowns.get(key).push({x:p.x,z:p.z,radius})
   const emit=terrain.tree??((...a)=>{if(a[10]!=='far')put(...a.slice(0,10))})
   drawTree(emit,id,p.x,p.y,p.z,scale,seed)
   return
  }
  put(0,p.x,p.y-.035,p.z,.052*s,.52*s,.05*s,0x64432b)
  const evergreen=p.canopy>.73&&!fruit
  if(evergreen){
   put(3,p.x,p.y+.16*s,p.z,.55*s,.82*s,.55*s,0x2d6248)
   put(3,p.x,p.y+.47*s,p.z,.46*s,.7*s,.46*s,0x437548)
  }else{
   put(2,p.x,p.y+.24*s,p.z,.65*s,.67*s,.62*s,fruit?0x68933c:0x46773c)
   put(2,p.x-.06*s,p.y+.48*s,p.z-.03*s,.52*s,.51*s,.51*s,fruit?0x91ab46:0x739944)
   if(fruit)for(const side of [-1,1])put(5,p.x+side*.15*s,p.y+.58*s,p.z+.224*s,.093,.098,.092,0xcc5329)
  }
 }
 function rock(p,s,seed){
  put(5,p.x,p.y-.095*s,p.z,s,.56*s,s*.79,stones[seed%stones.length],seed)
  put(5,p.x+.28*s,p.y-.034*s,p.z+.17*s,s*.65,.34*s,s*.6,stones[2],seed+.4)
 }
 // Pick crags from the same relief as the lake. Leave space for the
 // winding trail, then keep smaller shrubs off these outcrops.
 const crags=[]
 if(design?.mode==='rock'&&span>=2){
  // A connected outcrop on two or three of the four central parcels.
  const count=rand(design.seed+7)<.5?2:3,start=Math.floor(rand(design.seed+27)*4)
  for(let k=0;k<count;k++){
   const a=(start+k)%4
   const p=at(Math.floor(w/2)+(a===0||a===3?-.43:.43),Math.floor(d/2)+(a<2?-.43:.43))
   crags.push({...p,radius:.64})
   if(p.stage<.55)continue
   const h=(design.low?.39:.68)+.24*rand(p.i)
   put(5,p.x,p.y-.16,p.z,1.24,h+.13,1.17,stones[k],yaw+.19*k)
   put(5,p.x-.08,p.y+h*.45,p.z+.07,.88,h*.65,.81,stones[(k+1)%stones.length],yaw+.22*k)
   put(5,p.x+.21,p.y+h*.88,p.z,.28,.21,.32,design.shade)
  }
 }
 if(wild&&rank&&span>=3&&(!design||design.mode==='pond'||design.mode==='rock'&&span>=5)){
  const count=Math.min(12,Math.ceil(lots.length/42))
  for(let j=0;j<count;j++){
   let best,score=0
   for(let k=0;k<90;k++){
    const seed=lots[0]+j*373+k*2
    const t=at(w*rand(seed),d*rand(seed+1))
    if(t.shore<.04||t.edge<.31||t.lane<.32)continue
    const radius=Math.min(.22+Math.sqrt(lots.length)*.07,1.48,t.edge*.97,t.lane-.09,t.shore+.24)
    if(crags.some(c=>Math.hypot(c.x-t.x,c.z-t.z)<c.radius+radius+.48))continue
    const value=radius*(1+t.hill+rand(seed+451)*.29)
    if(value>score){score=value;best={...t,radius}}
   }
   if(!best)break
   crags.push(best)
   const {x,y,z,radius:r}=best
   if(best.stage<.55)continue
   for(let a=0;a<6;a++){
    const angle=yaw+a*2.4,scale=1-a*.112
    const dx=Math.cos(angle)*r*(a?.64:0),dz=Math.sin(angle)*r*(a?.58:0)
    put(5,x+dx,y-r*.41,z+dz,1.58*r*scale,r*scale*(design?.low?(a?.74:1.04):a?1.39:2.34),1.45*r*scale,
     stones[a%stones.length],angle,.28*Math.cos(a+1))
   }
  }
 }
 function flowers(p,n){
  for(let j=0;j<2;j++)put(BLOOMS,p.x+.07*Math.cos(3.1*j+n),p.y-.01,p.z+.07*Math.sin(3.1*j+n),.21,.15+.03*j,.21,[0xf6d98a,0xfcf4e2,0xf0b9c2,0xd3c0ea][n%4],n+j)
 }
 for(let j=0;j<d;j++)for(let i=0;i<w;i++){
  const seed=lots[j*w+i]
  const p=at(i+.5,j+.5)
  if(p.stage<.4){
   put(0,p.x,p.y,p.z,.04,.21,.04,0x835033)
   put(0,p.x,p.y+.175,p.z,.112,.051,.05,0xf3cd82,yaw)
   continue
  }
  if(sown){
   const emit=terrain?.tree??((...a)=>put(...a.slice(0,10))),{du,dv}=sown
   const rows=Math.round(1/dv),steps=Math.round(1/du)
   for(let a=0;a<rows;a++)for(let b=0;b<steps;b++){
    const g=rand(seed*17+a*41+b),t=at(i+(a+.5)/rows,j+(b+.5+.3*(g-.5))/steps)
    if(t.stage<.35)continue
    const margin=t.edge<.16
    if(margin&&g>.45)continue
    emit(margin?g<.16?BLOOMS:GRASS:sown.shape,t.x,t.y-.006,t.z,margin?.24:sown.w*(.92+.2*g),(margin?.12:sown.h*(.88+.26*rand(seed+b*13+a)))*(.4+.6*t.stage),margin?.24:sown.w*(.92+.2*g),
     margin?g<.16?0xf4f0e4:0x93a552:sown.tint?sown.tint[Math.floor(g*3)]:0xfff8ea,yaw+g*.7,0,'near')
   }
   // The hedge of the lane follows the long side of a field worth sheltering.
   if(farm?.hedge&&lots.length>=6&&(w>=d?j===0:i===0)){
    const n=farm.spacing<1?2:1
    for(let k=0;k<n;k++){
     const g=rand(seed*7+k)
     if(n===1&&(i+j)%2||g<.08)continue
     const t=w>=d?at(i+(k+.5)/n,.09):at(.09,j+(k+.5)/n),sp=species[farm.hedge]
     if(t.stage>.5)drawTree(emit,farm.hedge,t.x,t.y,t.z,(sp.h[0]+(sp.h[1]-sp.h[0])*g)*.8,g)
    }
   }
   continue
  }
  if(kind==='vineyard'){
   for(const a of [.24,.76]){
    const margin=grid.lots[seed].free?.2:.04
    const lo=j===0?margin:.04,hi=j===d-1?1-margin:.96
    const start=at(i+a,j+lo),end=at(i+a,j+hi)
    const angle=Math.atan2(end.x-start.x,end.z-start.z)
    for(const t of [start,end])put(0,t.x,t.y,t.z,.032,.31,.032,0x795239,angle)
    for(let k=0;k<4;k++){
     const q=at(i+a,j+lo+(hi-lo)*(k+.5)/4)
     put(20,q.x,q.y+.08,q.z,.24,.24,(hi-lo)*.36,k%2?0x637e34:0x78913b,angle)
     if(k===1||k===3)put(5,q.x+.071*Math.cos(angle),q.y+.117,q.z-.071*Math.sin(angle),.061,.092,.067,seed%3?0x51354e:0xb3b850)
    }
   }
   continue
  }
  if(wild){
   if(lots.length===1){plant(p,.72);continue}
   for(let n=0;n<4;n++){
    const k=seed*13+n*5
    const t=at(i+.1+.8*rand(k),j+.1+.8*rand(k+1))
    if(t.stage<.4||t.shore<-.055||t.path>.39||crags.some(c=>Math.hypot(c.x-t.x,c.z-t.z)<c.radius*.96))continue
    if(t.shore<.22){
     if(rand(k+2)>.49)rock(t,.14+(.23+.094*rank)*rand(k+3),k)
     else for(let a=-1;a<=1;a++)put(0,t.x+.031*a,t.y,t.z,.025,.11+.085*rand(k+a),.02,0x8f9a43,yaw,.21*a)
    }else if(n===0&&t.canopy>(design?.mode==='grove'?.19:design?.mode==='meadow'?.69:.38)&&t.edge>.17)plant(t,.56+rand(k+3)*.69)
    else if(n===1&&t.canopy>.57)put(5,t.x,t.y-.025,t.z,.37,.27,.32,design?.shade??0x678d43)
    else if(design?.mode==='meadow'&&n===2&&rand(k+1)>.38)flowers(t,k)
    else if(n===2&&t.hill>.13&&rand(k+3)>.48)rock(t,.22+rand(k+4)*.38,k)
    else if(t.canopy<.52&&rand(k+4)>.39)flowers(t,k)
   }
  }else if(formal){
   // Repeat low hedges along the avenues, with a circular flower
   // border around the fountain and gaps at each path junction.
   if(span>=3&&p.edge<.65&&p.path<.3){
    if(rank>=2&&p.u<-.22&&p.v<-.22){
     for(const dx of [.28,.72]){
      const t=at(i+dx,j+.55)
      put(0,t.x,t.y,t.z,.214,.04,.36,0xbdb596,yaw)
      put(0,t.x,t.y+.04,t.z,.151,.186,.067,0xe4d8b9,yaw)
     }
    }else plant(p,.72+(i+j)%2*.23)
   }else if(!rank){
    for(const a of [.25,.75])for(const b of [.25,.75]){
     const t=at(i+a,j+b)
     put(0,t.x,t.y,t.z,.368,.103,.362,0x366938,yaw)
     // A cushion of petals with taller stems above the clipped box.
     put(CLUMP,t.x,t.y+.07,t.z,.31,.1,.3,a===b?0xc96362:0xf4bb61,yaw)
     put(BLOOMS,t.x,t.y+.09,t.z,.3,.15,.28,a===b?0xf3b6ae:0xfbe3a4,yaw+a*3)
    }
   }else if(p.path<.3&&p.r>span*.32){
    put(5,p.x,p.y,p.z,.465,.418,.444,0x3c6e38)
    flowers(at(i+.228,j+.29),seed)
    flowers(at(i+.68,j+.72),seed+1)
   }
  }else{
   if(span>2&&p.edge<.6&&p.path<.22&&(i+j)%2===0){plant(p,.81,true);continue}
   // Low earthed-up ridges. A row keeps its crop from one parcel to the
   // next, so the plot reads as long lines rather than tiled boxes.
   for(let k=0;k<4;k++){
    const t=at(i+(k+.5)/4,j+.5)
    const grain=rank&&t.u>.14&&t.v<0,row=i*4+k
    const crop=[[0x7f9a4a,.15,.085],[0x8fa58a,.17,.11],[0x6d8c3f,.1,.13],[0x7f9a4a,.15,.085],[0x5f7f45,.13,.1]][row%5]
    for(let n=0;n<5;n++){
     const q=at(i+(k+.5)/4,j+(n+.5)/5),g=rand(seed*31+k*7+n)
     if(q.path>.44)continue
     put(0,q.x,q.y-.01,q.z,.19,.05,.205,0x7a5940,yaw)
     if(grain){
      for(const e of [-.25,.25]){
       const w=at(i+(k+.5)/4,j+(n+.5+e)/5)
       put(5,w.x,w.y+.02,w.z,.12,.13+.04*g,.12,g>.5?0xcfae5e:0xbf9d52,yaw+e)
      }
      continue
     }
     const pumpkin=row%5===4&&n%2===0
     put(5,q.x,q.y+.02,q.z,pumpkin?.13:crop[1]*(.85+.3*g),pumpkin?.09:crop[2]*(.85+.3*g),pumpkin?.13:crop[1]*(.85+.3*g),
      pumpkin?0xc98a45:crop[0],yaw+g*3)
    }
    if(grain||t.path>.44)continue
    if(row%7===3)flowers({...t,y:t.y+.06},seed+k)
   }
  }
 }
 if(formal&&rank&&progress>.52){
  for(const radius of [.215,.357]){
   const count=Math.ceil(tau*radius*span/.205)
   for(let k=0;k<count;k++){
    const a=tau*k/count
    const p=at(w*.5+Math.sin(a)*span*radius,d*.5+Math.cos(a)*span*radius)
    if(p.path>.36||p.edge<.58)continue
    put(5,p.x,p.y,p.z,.251,.208,.251,0x386437)
    put(CLUMP,p.x,p.y+.15,p.z,.2,.1,.2,radius<.3?0xd65f55:0xf1bc57,a)
    put(BLOOMS,p.x,p.y+.17,p.z,.22,.13,.22,radius<.3?0xf3b6ae:0xfbe3a4,a)
   }
  }
  const {x,y,z}=center,s=Math.min(span*.26,1.55)
  put(6,x,y,z,s,.12,s,0xc9b287)
  put(6,x,y+.12,z,s*.87,.021,s*.87,0x4aa1a4)
  put(6,x,y+.14,z,.125,.35,.125,0xddd1ac)
  put(2,x,y+.35,z,s*.5,.15,s*.5,0xe5d4a6)
  put(2,x,y+.46,z,.126,.21,.126,0x69b7be)
 }
}

// World-anchored, filtered contours keep the bank and the waterline
// distinct even at grazing angles. No per-park image or render target.
export function gardenMaterial(paint){
 const mat=new T.MeshLambertMaterial({vertexColors:true})
 mat.onBeforeCompile=shader=>{
  weatherUniforms(shader,paint)
  shader.vertexShader='varying vec4 gardenPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    gardenPoint=vec4(position.xz,uv*8.);
  `)
  shader.fragmentShader=weatheredGLSL+'varying vec4 gardenPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=gardenPoint.xy;
   float shore=gardenPoint.z;
   float path=gardenPoint.w;
   float px=max(.004,length(fwidth(p)));
   float ripple=sin(p.y*48.+1.4*sin(p.x*6.+p.y*4.))*sin(p.x*11.+p.y*6.+2.*sin(p.y*22.));
   float swell=.55+.45*sin(p.x*6.+1.2*sin(p.y*5.)+sin(p.x*4.-p.y*5.));
   float fine=1.-smoothstep(.012,.06,px);
   float fleck=sin(p.x*93.+2.*sin(p.y*34.))*sin(p.y*76.+p.x*22.)*fine;
   float rim=max(px*.66,.012);
   vec3 grass=diffuseColor.rgb*(1.+.09*fleck);
   vec3 trail=vec3(.75,.54,.275)*(.96+.1*fleck);
   grass=mix(grass,trail,1.-smoothstep(.089-rim,.098+rim,path));
   shore+=.014*ripple*fine+.024*sin(p.x*17.+p.y*9.);
   vec3 water=mix(vec3(.014,.156,.218),vec3(.071,.45,.389),smoothstep(-.68,-.021,shore));
   water+=vec3(.19,.315,.29)*smoothstep(.51,.98,ripple)*fine*swell;
   water+=.21*(1.-smoothstep(.0,rim+.018,abs(shore+.043)));
   vec3 bank=mix(vec3(.695,.527,.291),grass,smoothstep(.047,.139,shore));
   bank=weathered(bank,vec3(p.x,0.,p.y),1.,1.-smoothstep(.089,.11,path));
   float dry=smoothstep(-rim,rim,shore);
   diffuseColor.rgb=mix(water,bank,dry);
   gloss=mix(1.,gloss,dry);
  `).replace('#include <dithering_fragment>',glossOut)
 }
 return mat
}
