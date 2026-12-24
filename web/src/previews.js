// Small drawings of what each tool builds, shown in the construction menu.
// They are plain SVG strings, projected like the town and coloured with its
// architectural style: walls, roof, trim, roof shape and facade treatment.
// Nothing here touches the 3D scene, so a menu never costs a frame.
import {climate} from './biomes.js'
import {farming} from './fields.js'

const W=120,H=76,S=7.3,OX=60,OY=22,F=.44
const n1=v=>Math.round(v*10)/10
const hex=c=>'#'+(c&0xffffff).toString(16).padStart(6,'0')
export function mix(a,b,t){
 let v=0
 for(const s of [0,8,16])v|=Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s
 return v
}
const dark=(c,t=.2)=>mix(c,0x2b2233,t),light=(c,t=.25)=>mix(c,0xfffaf0,t)
const dry=new Set(['desert','semiarid','americanDesert','coldDesert','savanna'])
const northern=new Set(['boreal','tundra'])

// The look a town gives to every drawing.
export function lookOf(style,center){
 const part=style.parts?.default??style,zone=center?climate(...center):'temperate'
 const farm=farming(zone,...(center??[2,47])),crop=Object.keys(farm.pool).reduce((a,b)=>farm.pool[a]>=farm.pool[b]?a:b)
 const kind=part.kind??'lime',rise=part.rise??.35
 return {
  key:[part.wall,part.roof,part.trim,kind,rise,part.roofType,style.id,zone,farm.hedge,crop].join(),crop,hedge:farm.hedge,
  wall:part.wall,roof:part.roof,trim:part.trim,door:part.door??part.trim,kind,rise,
  roofType:part.roofType??(style.id==='paris'?'mansard':rise<.19?'flat':part.gable??style.gable?'gable':'hip'),
  arch:style.id==='maghreb',
  soil:dry.has(zone)?0xdfc48d:northern.has(zone)?0x93ab78:0xa3c274,
  leaf:dry.has(zone)?0x8b9a55:northern.has(zone)?0x44694f:0x5f9148,
  tree:zone==='desert'?'palm':northern.has(zone)||['alpine','cabin','westcoast','red','fjord'].includes(style.id)?'fir':'round'
 }
}

function canvas(look){
 const out=[]
 const P=(x,y,z=0)=>[n1(OX+(x-y)*.866*S),n1(OY+(x+y)*F*S-z*S)]
 const path=pts=>'M'+pts.map(p=>P(...p).join(' ')).join('L')
 const c={
  look,out,P,
  poly(pts,fill,extra=''){out.push('<path d="'+path(pts)+'Z" fill="'+hex(fill)+'"'+extra+'/>')},
  line(pts,stroke,w=1,extra=''){out.push('<path d="'+path(pts)+'" fill="none" stroke="'+hex(stroke)+'" stroke-width="'+w+'"'+extra+'/>')},
  dot(x,y,z,r,fill,extra=''){const [a,b]=P(x,y,z);out.push('<circle cx="'+a+'" cy="'+b+'" r="'+r+'" fill="'+hex(fill)+'"'+extra+'/>')},
  disc(x,y,z,r,fill,extra=''){const [a,b]=P(x,y,z);out.push('<ellipse cx="'+a+'" cy="'+b+'" rx="'+n1(r*1.22*S)+'" ry="'+n1(r*.62*S)+'" fill="'+hex(fill)+'"'+extra+'/>')},
  // An upright drum, dome or cone.
  drum(x,y,z,r,h,fill){
   const [a,b]=P(x,y,z),rx=n1(r*1.22*S),ry=n1(r*.62*S),t=n1(b-h*S)
   out.push('<path d="M'+n1(a-rx)+' '+t+'V'+b+'A'+rx+' '+ry+' 0 0 0 '+n1(a+rx)+' '+b+'V'+t+'Z" fill="'+hex(fill)+'"/>',
    '<path d="M'+a+' '+t+'V'+n1(b+ry)+'A'+rx+' '+ry+' 0 0 0 '+n1(a+rx)+' '+b+'V'+t+'Z" fill="'+hex(dark(fill,.18))+'"/>',
    '<ellipse cx="'+a+'" cy="'+t+'" rx="'+rx+'" ry="'+ry+'" fill="'+hex(light(fill,.2))+'"/>')
  },
  dome(x,y,z,r,fill,tall=1){
   const [a,b]=P(x,y,z),rx=n1(r*1.22*S),ry=n1(r*1.22*S*tall)
   out.push('<path d="M'+n1(a-rx)+' '+b+'A'+rx+' '+ry+' 0 0 1 '+n1(a+rx)+' '+b+'A'+rx+' '+n1(r*.62*S)+' 0 0 1 '+n1(a-rx)+' '+b+'Z" fill="'+hex(fill)+'"/>',
    '<path d="M'+a+' '+n1(b-ry)+'A'+rx+' '+ry+' 0 0 1 '+n1(a+rx)+' '+b+'A'+rx+' '+n1(r*.62*S)+' 0 0 1 '+a+' '+n1(b+r*.62*S)+'Z" fill="'+hex(dark(fill,.16))+'"/>')
  },
  cone(x,y,z,r,h,fill){
   const [a,b]=P(x,y,z),rx=n1(r*1.22*S),t=n1(b-h*S),ry=n1(r*.62*S)
   out.push('<path d="M'+a+' '+t+'L'+n1(a-rx)+' '+b+'A'+rx+' '+ry+' 0 0 0 '+n1(a+rx)+' '+b+'Z" fill="'+hex(fill)+'"/>',
    '<path d="M'+a+' '+t+'V'+n1(b+ry)+'A'+rx+' '+ry+' 0 0 0 '+n1(a+rx)+' '+b+'Z" fill="'+hex(dark(fill,.18))+'"/>')
  },
  // Draw a whole object higher, on a slope or a terrace.
  lift(z,run){out.push('<g transform="translate(0 '+n1(-z*S)+')">');run();out.push('</g>')},
  // Left wall runs along x at y=y1, right wall along y at x=x1.
  left:(x0,y1,w,z,h,fill,extra)=>c.poly([[x0,y1,z],[x0+w,y1,z],[x0+w,y1,z+h],[x0,y1,z+h]],fill,extra),
  right:(x1,y0,d,z,h,fill,extra)=>c.poly([[x1,y0,z],[x1,y0+d,z],[x1,y0+d,z+h],[x1,y0,z+h]],fill,extra),
  flat:(x,y,z,w,d,fill,extra)=>c.poly([[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z]],fill,extra),
  box(x,y,z,w,d,h,fill,top=light(fill,.2)){
   c.left(x,y+d,w,z,h,fill);c.right(x+w,y,d,z,h,dark(fill,.17));c.flat(x,y,z+h,w,d,top)
  },
  // A pointed or round opening on either wall.
  gate(side,at,wall,z,w,h,fill){
   const pts=[[0,0]]
   for(let k=0;k<=8;k++){const a=Math.PI*(1-k/8);pts.push([w/2+w/2*Math.cos(a),h-w/2+w/2*Math.sin(a)])}
   pts.push([w,0])
   c.poly(pts.map(([u,v])=>side==='left'?[at+u,wall,z+v]:[wall,at+w-u,z+v]),fill)
  }
 }
 return c
}

function ground(c,fill=c.look.soil){
 c.poly([[0,8,0],[8,8,0],[8,8,-.5],[0,8,-.5]],dark(fill,.3))
 c.poly([[8,0,0],[8,8,0],[8,8,-.5],[8,0,-.5]],dark(fill,.42))
 c.flat(0,0,0,8,8,fill)
}
function tree(c,x,y,s=1,kind=c.look.tree,leaf=c.look.leaf){
 c.disc(x+.15,y+.15,0,.55*s,dark(c.look.soil,.25),' opacity=".55"')
 const [a,b]=c.P(x,y),k=S*s
 c.out.push('<path d="M'+a+' '+b+'v'+n1(-k*(kind==='palm'?2:.9))+'" stroke="#75543a" stroke-width="'+n1(1.7*s)+'"/>')
 if(kind==='palm'){
  const t=n1(b-k*2)
  for(const [u,v] of [[-1,.35],[-.8,-.35],[0,-.7],[.8,-.35],[1,.35]])c.out.push('<path d="M'+a+' '+t+'q'+n1(u*k*.5)+' '+n1((v-.6)*k*.6)+' '+n1(u*k)+' '+n1(v*k)+'" fill="none" stroke="'+hex(leaf)+'" stroke-width="'+n1(1.8*s)+'" stroke-linecap="round"/>')
 }else if(kind==='fir')for(const [z,r,h] of [[.45,.62,1.2],[1.05,.48,1.05],[1.65,.32,.95]])c.cone(x,y,z*s,r*s,h*s,mix(leaf,0xffffff,z*.06))
 else{
  const r=n1(k*.72)
  c.out.push('<circle cx="'+a+'" cy="'+n1(b-k*1.35)+'" r="'+r+'" fill="'+hex(dark(leaf,.12))+'"/><circle cx="'+n1(a-k*.16)+'" cy="'+n1(b-k*1.5)+'" r="'+n1(r*.72)+'" fill="'+hex(light(leaf,.16))+'"/>')
 }
}
const bush=(c,x,y,color=c.look.leaf,r=2)=>{c.dot(x,y,.15,r,dark(color,.12));c.dot(x-.05,y-.05,.28,r*.62,light(color,.18))}
const blooms=[0xe9687c,0xf7c64f,0xf6f0e2,0xb27ac2]
function flowers(c,x,y,w,d,n=9){
 for(let k=0;k<n;k++)c.dot(x+w*((k*.754877+.1)%1),y+d*((k*.56984+.13)%1),.1,1.15,blooms[k%4])
}
function person(c,x,y,color=0x3b6fb0){
 const [a,b]=c.P(x,y)
 c.out.push('<path d="M'+a+' '+b+'v-3.4" stroke="'+hex(color)+'" stroke-width="2.3" stroke-linecap="round"/><circle cx="'+a+'" cy="'+n1(b-5.2)+'" r="1.35" fill="#e8b48c"/>')
}
function windows(c,x,y,w,d,z,h,{door=true,floors=Math.max(1,Math.round(h/1.55)),rows=0}={}){
 const {trim,arch}=c.look,glass=0x49677f,step=h/floors
 const face=(side,at,span,wall)=>{
  const n=rows||Math.max(1,Math.round(span/1.15))
  for(let f=0;f<floors;f++)for(let k=0;k<n;k++){
   const u=at+span*(k+.5)/n,b=z+f*step+step*.3,ww=.42,hh=step*.45
   if(door&&!f&&side==='left'&&k===(n>>1)){c.gate('left',u-.3,wall,z,.6,step*.74,c.look.door);continue}
   if(arch){c.gate(side,u-ww/2,wall,b,ww,hh,trim);continue}
   const put=side==='left'?c.left.bind(null,u-ww/2-.08,wall,ww+.16):c.right.bind(null,wall,u-ww/2-.08,ww+.16)
   put(b-.07,hh+.14,side==='left'?trim:dark(trim,.15))
   const pane=side==='left'?c.left.bind(null,u-ww/2,wall,ww):c.right.bind(null,wall,u-ww/2,ww)
   pane(b,hh,glass)
  }
 }
 face('left',x,w,y+d);face('right',y,d,x+w)
}
// Timber, bricks, logs, boards or courses of stone.
function facing(c,x,y,w,d,z,h){
 const {kind,wall,trim}=c.look
 const both=(u0,v0,u1,v1,color,width)=>{
  c.line([[x+w*u0,y+d,z+h*v0],[x+w*u1,y+d,z+h*v1]],color,width)
  c.line([[x+w,y+d*u0,z+h*v0],[x+w,y+d*u1,z+h*v1]],dark(color,.12),width)
 }
 if(kind==='frame'){
  for(const u of [.02,.34,.67,.98])both(u,0,u,1,trim,.9)
  for(const v of [.03,.5,.97])both(0,v,1,v,trim,.9)
  both(.02,.5,.34,.97,trim,.8);both(.98,.5,.67,.97,trim,.8)
 }else if(kind==='brick'||kind==='log'){
  const step=kind==='log'?.33:.25
  for(let v=step;v<h;v+=step)both(0,v/h,1,v/h,kind==='log'?dark(wall,.28):light(wall,.22),kind==='log'?.8:.4)
 }else if(kind==='board')for(let u=.1;u<1;u+=.12)both(u,0,u,1,dark(wall,.16),.5)
 else if(kind==='stone'||kind==='quebec')for(let k=0;k<9;k++){
  const v=.1+(k*.29)%.85,u=(k*.41)%.82
  both(u,v,u+.12,v,dark(wall,.2),.8)
 }else if(kind==='ashlar')for(const v of [.33,.66])both(0,v,1,v,dark(wall,.16),.7)
}
// The roof keeps the pitch and the shape of the regional style.
function roof(c,x,y,w,d,z,{along=w>=d?'x':'y',o=.25,color=c.look.roof,type=c.look.roofType,rise=c.look.rise}={}){
 const x0=x-o,y0=y-o,x1=x+w+o,y1=y+d+o,span=along==='x'?d:w
 if(type==='flat'){
  c.box(x-.06,y-.06,z,w+.12,d+.12,.32,light(c.look.wall,.12),c.look.wall)
  c.flat(x+.2,y+.2,z+.3,w-.4,d-.4,dark(c.look.wall,.14))
  return
 }
 if(type==='mansard'){
  const i=.42,t=z+.95
  c.poly([[x0,y1,z],[x1,y1,z],[x1-i,y1-i,t],[x0+i,y1-i,t]],color)
  c.poly([[x1,y0,z],[x1,y1,z],[x1-i,y1-i,t],[x1-i,y0+i,t]],dark(color,.22))
  c.flat(x0+i,y0+i,t,x1-x0-2*i,y1-y0-2*i,light(color,.18))
  for(let u=x+.55;u<x+w-.2;u+=1.15)c.left(u-.2,y1-.18,.4,z+.22,.45,c.look.wall)
  return
 }
 const h=Math.max(.45,span*rise*1.05),t=z+h
 if(type==='gable'){
  if(along==='x'){
   const m=y+d/2
   c.poly([[x0,y0,z],[x1,y0,z],[x1,m,t],[x0,m,t]],dark(color,.2))
   c.poly([[x+w,y,z],[x+w,y+d,z],[x+w,m,t-.05]],dark(c.look.wall,.17))
   c.poly([[x0,y1,z-.08],[x1,y1,z-.08],[x1,m,t],[x0,m,t]],color)
   c.line([[x1,y1,z-.08],[x1,m,t],[x1,y0,z-.08]],c.look.trim,.9)
   c.line([[x0,m,t],[x1,m,t]],light(color,.2),.9)
  }else{
   const m=x+w/2
   c.poly([[x0,y0,z],[x0,y1,z],[m,y1,t],[m,y0,t]],light(color,.06))
   c.poly([[x,y+d,z],[x+w,y+d,z],[m,y+d,t-.05]],c.look.wall)
   c.poly([[x1,y0,z-.08],[x1,y1,z-.08],[m,y1,t],[m,y0,t]],dark(color,.2))
   c.line([[x0,y1,z-.08],[m,y1,t],[x1,y1,z-.08]],c.look.trim,.9)
  }
  return
 }
 const i=Math.min(span/2,1.25),a=along==='x'?[x0+i,(y0+y1)/2,t]:[(x0+x1)/2,y0+i,t],b=along==='x'?[x1-i,(y0+y1)/2,t]:[(x0+x1)/2,y1-i,t]
 if(along==='x'){
  c.poly([[x0,y0,z],[x1,y0,z],b,a],dark(color,.12))
  c.poly([[x0,y0,z],[x0,y1,z],a],light(color,.1))
  c.poly([[x0,y1,z],[x1,y1,z],b,a],color)
  c.poly([[x1,y0,z],[x1,y1,z],b],dark(color,.22))
 }else{
  c.poly([[x0,y0,z],[x1,y0,z],a],dark(color,.12))
  c.poly([[x0,y0,z],[x0,y1,z],b,a],light(color,.1))
  c.poly([[x0,y1,z],[x1,y1,z],b],color)
  c.poly([[x1,y0,z],[x1,y1,z],b,a],dark(color,.22))
 }
 c.line([a,b],light(color,.2),.9)
}
function house(c,x,y,w,d,h,opts={}){
 const wall=opts.wall??c.look.wall
 c.box(x,y,0,w,d,h,wall)
 if(!opts.wall)facing(c,x,y,w,d,0,h)
 if(opts.windows!==false)windows(c,x,y,w,d,0,h,opts)
 if(c.look.kind==='balcony'&&h>1.8){
  c.box(x-.05,y+d,h*.5,w+.1,.32,.09,c.look.trim)
  c.line([[x,y+d+.32,h*.5+.45],[x+w,y+d+.32,h*.5+.45]],c.look.trim,.9)
 }
 roof(c,x,y,w,d,h,opts)
 if(opts.chimney)c.box(x+w*.7,y+d*.28,h+.35,.38,.38,1.05,dark(wall,.12))
}
function awning(c,x,y,w,z=1.25,color=0xc9503f){
 const n=Math.max(4,Math.round(w/.5))
 for(let k=0;k<n;k++)c.poly([[x+w*k/n,y,z+.42],[x+w*(k+1)/n,y,z+.42],[x+w*(k+1)/n,y+.75,z],[x+w*k/n,y+.75,z]],k%2?0xfff6e6:color)
}
function table(c,x,y,color=0xd96a4a){
 c.disc(x,y,.42,.32,0xf3efe4);c.line([[x,y,0],[x,y,1.3]],0x6b5545,1)
 c.cone(x,y,1.25,.72,.42,color)
}

const paving={path:0xcda36d,pedestrian:0xd9b48f,roman:0xaaa294,avenue:0xdcc394,cycleway:0xc98577,boulevard:0x8f8375,quay:0xc9bfa9}
function lane(c,id,profile,x0,x1,y0,y1,z=0){
 const color=paving[id]??paving.path,w=x1-x0,d=y1-y0
 c.flat(x0,y0,z,w,d,color)
 const along=(y,stroke,width,dash)=>c.line([[x0,y,z],[x1,y,z]],stroke,width,dash?' stroke-dasharray="'+dash+'"':'')
 if(id==='pedestrian'||id==='roman'||id==='quay'){
  const step=id==='pedestrian'?.62:1.05,rows=id==='pedestrian'?4:3
  for(let k=1;k<rows;k++)along(y0+d*k/rows,dark(color,.2),.5)
  for(let r=0;r<rows;r++)for(let x=x0+(r%2?step:step/2);x<x1;x+=step)c.line([[x,y0+d*r/rows,z],[x,y0+d*(r+1)/rows,z]],dark(color,.2),.5)
  if(id==='roman')for(const y of [y0,y1])along(y,light(color,.55),1.7)
 }else if(id==='path')for(const v of [.3,.7])along(y0+d*v,dark(color,.13),1.3)
 else if(id==='avenue'){for(const v of [0,1])along(y0+d*v,light(color,.5),1.3)}
 else if(id==='cycleway'){
  along(y0+d/2,0xfff5e8,.9,'3 2.6')
  for(const v of [0,1])along(y0+d*v,0xe7dfd0,1.3)
 }else if(id==='boulevard'){
  const green=profile===2
  c.flat(x0,y0+d*.4,z,w,d*.2,green?0xc98577:c.look.leaf)
  if(green)along(y0+d/2,0xfff5e8,.9,'3 2.6')
  for(const v of [0,1])along(y0+d*v,0xe9dcc2,2.2)
 }
}
const wide=id=>id==='boulevard'?3:id==='path'||id==='pedestrian'?1.5:2.1
// A street in front of a row in the local style, with what its profile adds.
// The street itself fills the picture: its surface, kerbs, planting and
// people. Buildings belong to other buttons.
function street(c,id,profile=0){
 ground(c)
 const w=Math.min(3.6,wide(id)*1.55),y0=4-w/2,y1=4+w/2,stone=light(paving.avenue,.35),kerb=id==='path'||id==='pedestrian'?0:.62
 const shops=profile===1&&['pedestrian','roman'].includes(id),back=y0-kerb,front=y1+kerb
 // Planting behind the street comes first, so it stays behind.
 const line=(n,y,s,kind)=>{for(let k=0;k<n;k++)tree(c,(k+.5)*8/n,y,s,kind)}
 if(id==='avenue')line(4,back-.35,profile===2?1.05:.72)
 else if(id==='path'&&profile===1)for(let x=.4;x<8;x+=.75)bush(c,x,back-.25,undefined,2.6)
 else if(id==='path'&&profile===2)line(4,back-.6,.7,'round')
 else if(!shops&&id!=='boulevard'){tree(c,1.1,back-1,.85);bush(c,3.2,back-.6);tree(c,6.4,back-.9,.75)}
 if(shops)for(const [x,color] of [[.7,0xc9503f],[3.2,0x3d7a6b],[5.7,0xc58a2c]]){
  c.box(x,back-.75,0,1.6,.5,.7,0xb98a5a);flowers(c,x+.1,back-.65,1.3,.3,5)
  for(const u of [0,1.6])c.line([[x+u,back-.2,0],[x+u,back-.2,1.5]],0x6b5545,1)
  awning(c,x-.1,back-.85,1.8,1.35,color)
 }
 if(kerb){
  for(const y of [back,y1]){
   c.flat(0,y,0,8,kerb,stone)
   for(let x=.5;x<8;x+=.8)c.line([[x,y,0],[x,y+kerb,0]],dark(stone,.14),.5)
  }
 }
 lane(c,id,profile,0,8,y0,y1)
 // A crossing where people step over the carriageway.
 if(['roman','avenue','boulevard'].includes(id)&&!shops)for(let y=y0+.16;y<y1-.2;y+=.48)c.flat(6.1,y,0,.85,.24,0xfff8e8)
 if(id==='path'){
  if(profile===1)for(let x=.6;x<8;x+=.75)bush(c,x,y1+.3,undefined,2.8)
  else if(profile===2)for(let k=0;k<4;k++){tree(c,1+k*2,y1+.7,.72,'round');c.dot(.8+k*2,y1+.6,1,1,0xd9483b);c.dot(1.2+k*2,y1+.7,1.25,1,0xd9483b)}
  else{bush(c,1,y1+.9);tree(c,6.6,y1+1,.8);flowers(c,3,y1+.6,2,.8,6)}
 }
 if(id==='avenue')for(let k=0;k<4;k++){
  const s=profile===2?1.15:.8
  if(profile===1)flowers(c,k*2+.2,front+.15,1.4,.6,7)
  else tree(c,1+k*2,front+.4,s)
 }
 if(id==='boulevard'){
  if(profile===1)flowers(c,.3,y0+w*.42,5.4,w*.16,16)
  else if(!profile)for(let k=0;k<3;k++)tree(c,1+k*2,4,.7)
  else for(let k=0;k<4;k++)bush(c,1+k*2,front+.35)
 }
 if(id==='cycleway')for(const x of profile?[2,5.4]:[3.6]){
  for(const u of [0,.75])c.out.push('<circle cx="'+c.P(x+u,4)[0]+'" cy="'+n1(c.P(x+u,4)[1]-1.8)+'" r="1.9" fill="none" stroke="#2e3c4d" stroke-width=".8"/>')
  person(c,x+.36,3.9,0x2f6fb5)
 }
 if(id==='pedestrian'&&profile===2){
  for(let x=.6;x<8;x+=1.7)c.line([[x,y1,0],[x,y1,1.7]],0x55606b,1.2)
  c.poly([[.2,y0,1.9],[7.8,y0,1.9],[7.8,4,2.5],[.2,4,2.5]],0xa8c8d2,' opacity=".6"')
  c.poly([[.2,y1,1.8],[7.8,y1,1.8],[7.8,4,2.5],[.2,4,2.5]],0xbfdce3,' opacity=".72"')
  for(let x=.2;x<8;x+=1.52)c.line([[x,y1,1.8],[x,4,2.5]],0x55606b,.7)
 }
 if(id==='roman'&&profile===2)for(let k=0;k<3;k++){tree(c,1.4+k*2.6,front+.35,.8);c.box(2.4+k*2.6,front+.2,.25,.9,.25,.12,0x8a5a37)}
 if(id==='roman'&&profile===3){
  for(let x=0;x<8;x+=.5)c.line([[x,front,0],[x,front,.62]],0xefe4cf,1.3)
  c.line([[0,front,.66],[8,front,.66]],0xfaf2e0,2)
 }
 if(shops){table(c,1.4,y1-.2);table(c,4.6,y1-.1,0x3d7a6b)}
 if(shops||id==='pedestrian'&&!profile){person(c,2.4,4);person(c,5.7,4.3,0xb5523f)}
 else if(id==='roman'||id==='boulevard')person(c,6.5,y0+.7,0xb5523f)
}
function stairs(c){
 const soil=c.look.soil,color=paving.pedestrian,top=2.7,at=x=>top*(1-x/8)
 c.poly([[0,8,top],[8,8,0],[8,8,-.5],[0,8,-.5]],dark(soil,.3))
 c.right(8,0,8,-.5,.5,dark(soil,.42))
 c.poly([[0,0,top],[8,0,0],[8,8,0],[0,8,top]],soil)
 for(const [x,y,s] of [[1.4,1.4,.9],[4.2,1.1,.8],[6.4,1.6,.7]])c.lift(at(x),()=>tree(c,x,y,s))
 for(let k=0;k<10;k++){
  const x=k*.8,z=at(x+.8)
  c.flat(x,2.7,z+.27,.8,2.9,k%2?color:light(color,.12))
  c.right(x+.8,2.7,2.9,z,.27,dark(color,.28))
 }
 for(const y of [2.7,5.6])c.line([[0,y,top+.75],[8,y,.75]],dark(c.look.trim,.1),1.1)
 bush(c,7,7);c.lift(at(2),()=>tree(c,2,7,.75))
 c.lift(at(4.3)+.2,()=>person(c,4.3,4.2,0xb5523f))
}
function water(c,fill=0x5fa9c4){
 c.poly([[2.2,8,0],[5.8,8,0],[5.8,8,-.5],[2.2,8,-.5]],dark(fill,.25))
 c.flat(2.2,0,0,3.6,8,fill)
 for(const [x,y] of [[2.8,1.6],[4.4,1],[3.1,6.8],[4.6,7.3]])c.line([[x,y],[x+.8,y]],light(fill,.45),.9)
}
function bridge(c,kind='stone',id='roman',profile=0){
 ground(c);water(c)
 const two=kind==='double',wood=kind==='wood',z=two?3:1.5,y0=3,y1=5,stone=mix(c.look.wall,0xb3a68f,.55),beam=0x9a6a40
 if(!wood){
  c.left(0,y1,8,0,z,stone)
  const row=(b,h,n)=>{for(let k=0;k<n;k++){const u=1.7+k*4.6/n;c.gate('left',u+.12,y1,b,4.6/n-.24,h,b?0xbcd9e0:0x3b7f9b)}}
  if(two){row(0,1.5,3);c.line([[0,y1,1.62],[8,y1,1.62]],light(stone,.3),1.3);row(1.75,1,6)}
  else row(0,1.32,2)
  // Ramps join both banks at street level.
  c.right(8,y0,y1-y0,0,z,dark(stone,.2))
 }else for(const x of [2.4,4,5.6])for(const y of [y0,y1])c.line([[x,y,0],[x,y,z]],beam,2)
 const surface=wood?0xc0905a:paving[id]??paving.roman
 if(wood)c.left(0,y1,8,z-.22,.22,dark(beam,.1))
 if(wood){c.flat(0,y0,z,8,y1-y0,surface);for(let x=.4;x<8;x+=.45)c.line([[x,y0,z],[x,y1,z]],dark(surface,.22),.6)}
 else lane(c,id,profile,0,8,y0,y1,z)
 for(const y of [y0,y1]){
  if(wood){for(let x=0;x<=8;x+=1.6)c.line([[x,y,z],[x,y,z+.7]],beam,1.1);c.line([[0,y,z+.7],[8,y,z+.7]],beam,1.3)}
  else c.left(0,y,8,z,.4,light(stone,.16))
 }
 person(c,4,4,0xb5523f)
}
// A level road carried across a hollow on a grassy bank.
function embankment(c,id='roman',profile=0){
 const soil=c.look.soil,z=1.7,w=wide(id),y0=3.4-w/2,y1=3.4+w/2,foot=y1+1.9,bank=mix(soil,c.look.leaf,.35)
 ground(c)
 c.poly([[0,y1,z],[8,y1,z],[8,foot,0],[0,foot,0]],bank)
 c.poly([[8,y0-1.9,0],[8,y0,z],[8,y1,z],[8,foot,0]],0xb08a62)
 c.poly([[8,y0-1.3,0],[8,y0,z-.55],[8,y1,z-.55],[8,foot-.6,0]],0x957250)
 for(let k=0;k<11;k++){const x=.5+k*.72,v=.2+(k*.43)%.6;c.line([[x,y1+1.9*v,z*(1-v)],[x-.05,y1+1.9*(v+.14),z*(.86-v)]],dark(bank,.22),1)}
 lane(c,id,profile,0,8,y0,y1,z)
 for(const [x,v] of [[1.6,.6],[5.2,.4]])c.lift(z*(1-v),()=>bush(c,x,y1+1.9*v))
 tree(c,3.4,7.3,.7);bush(c,6.5,7.3)
 c.lift(z,()=>person(c,4.2,3.4,0xb5523f))
}
function tunnel(c,id='roman',profile=0){
 ground(c)
 const soil=c.look.soil,w=Math.min(2.4,wide(id)),y0=4-w/2
 const hill=(x,r,h,fill)=>{const pts=[];for(let k=0;k<=14;k++){const a=Math.PI*k/14;pts.push([x,4-r*Math.cos(a),h*Math.sin(a)**.8])}c.poly(pts,fill)}
 for(let k=0;k<=9;k++)hill(k*.5,3.5,3.1,mix(dark(soil,.2),light(soil,.1),k/9))
 hill(4.62,3.1,2.7,mix(soil,0x9a8c78,.45))
 const stone=mix(c.look.wall,0xb3a68f,.45)
 c.gate('right',y0-.35,4.68,0,w+.7,Math.min(2.4,w*.5+1.25),stone)
 c.gate('right',y0,4.7,0,w,Math.min(2,w*.5+.85),0x2c2a35)
 lane(c,id,profile,4.7,8,y0,y0+w)
 person(c,6.8,4,0xb5523f)
 bush(c,6.1,1.4);tree(c,6.6,7,.72)
}
function square(c,id='pedestrian'){
 ground(c)
 tree(c,1.3,1.6,.85);bush(c,2.6,1.1);tree(c,6.8,1.5,.8)
 // Four arms open into the square.
 const arm=paving[id]??paving.pedestrian
 c.flat(3.4,0,0,1.2,8,arm)
 lane(c,id,0,0,8,4.3,5.5)
 c.disc(4,4.9,0,2.5,light(paving[id]??paving.pedestrian,.18))
 for(const r of [1.9,1.25])c.disc(4,4.9,0,r,light(paving[id]??paving.pedestrian,.1),' stroke="'+hex(dark(paving.pedestrian,.12))+'" stroke-width=".6"')
 c.drum(4,4.9,0,.75,.35,0xc9bfa9);c.disc(4,4.9,.35,.58,0x6bb5cf);c.drum(4,4.9,.35,.17,.75,0xd8cfba);c.dot(4,4.9,1.4,1.5,0xbfe4ee)
 tree(c,1.2,6.8,.72);tree(c,6.9,6.7,.72)
 person(c,2.6,5.2);person(c,5.6,4.2,0xb5523f);person(c,4.9,6.3,0x6a4c93)
}
function row(c,alone){
 ground(c)
 if(alone){
  for(const [x,h] of [[.5,2.2],[3.15,2.6],[5.8,2.1]]){house(c,x,2.6,1.75,2.1,h);bush(c,x+.3,5.6);bush(c,x+1.4,5.7,blooms[0],1.6)}
  for(const x of [2.7,5.35])c.line([[x,2.4,0],[x,6.2,0]],dark(c.look.leaf,.1),2.4)
 }else for(const [x,h] of [[.6,2.3],[2.9,3],[5.2,2.5]])house(c,x,2.6,2.3,2.1,h,{along:'x',o:.06})
 lane(c,'pedestrian',0,0,8,6.4,7.5)
}
function passage(c,mode){
 ground(c)
 house(c,.9,2.2,6,2.6,3.6,{along:'x',door:false,floors:2,rows:5})
 const wall=c.look.wall
 c.left(2.4,4.82,3,0,1.95,wall)
 c.gate('left',2.75,4.83,0,2.3,1.9,dark(wall,.25))
 c.gate('left',2.95,4.84,0,1.9,1.7,mode===2?light(wall,.12):0x3a3340)
 if(mode===2){c.gate('left',3.6,4.85,0,.62,1.15,c.look.door)}
 else{c.poly([[2.95,4.84,0],[4.85,4.84,0],[4.85,8,0],[2.95,8,0]],paving.pedestrian);person(c,3.9,6.1,0xb5523f)}
 bush(c,1.3,5.5);bush(c,6.4,5.5)
}
function battlement(c,x,y,w,d,h,fill,z=0){
 c.box(x,y,z,w,d,h,fill)
 for(let u=x;u<x+w-.2;u+=.62)c.box(u,y+d-.22,z+h,.34,.22,.34,light(fill,.06))
 for(let v=y;v<y+d-.2;v+=.62)c.box(x+w-.22,v,z+h,.22,.34,.34,light(fill,.06))
}
const masonry=c=>mix(c.look.wall,0xb9ad98,.5)
function tower(c,x,y,r,h,fill,cap=true){
 c.drum(x,y,0,r,h,fill)
 c.line([[x-.1,y+r*.8,h*.55],[x-.1,y+r*.8,h*.72]],0x2f2b33,1.3)
 if(cap)c.cone(x,y,h,r*1.18,r*2.3,c.look.roof)
 else for(let k=0;k<5;k++)c.dot(x+r*.9*Math.cos(k*1.2),y+r*.9*Math.sin(k*1.2),h+.15,1.2,light(fill,.1))
}
function castle(c){
 ground(c)
 const s=masonry(c)
 tower(c,1.4,1.5,.8,3,s);tower(c,6.6,1.5,.8,3,s)
 house(c,2.4,1.7,3.2,2.2,3.2,{wall:s,floors:2,type:c.look.roofType==='flat'?'flat':'hip'})
 battlement(c,1.2,6.2,5.5,.6,1.5,s)
 c.gate('left',3.35,6.82,0,1.15,1.25,0x5d3b28)
 tower(c,1.3,6.5,.85,3,s);tower(c,6.7,6.5,.85,3,s)
}
function fortress(c){
 ground(c)
 const s=masonry(c)
 battlement(c,.7,.8,6.4,.7,2,s)
 battlement(c,2.6,2,2.6,2.6,4.2,s)
 for(const z of [1.4,2.8])c.gate('left',3.7,4.62,z,.4,.8,0x2f2b33)
 battlement(c,.7,6.1,6.4,.7,2,s)
 c.gate('left',3.2,6.82,0,1.3,1.5,0x3b2c26)
 battlement(c,.3,5.7,1.4,1.4,2.8,s);battlement(c,6.2,5.7,1.4,1.4,2.8,s)
}
function rampart(c,strong){
 ground(c)
 const s=masonry(c)
 if(strong){
  battlement(c,0,3.5,8,1.1,2.3,s)
  battlement(c,3,3,2.1,2.1,3.6,s)
  c.gate('left',3.75,5.12,1.2,.5,1,0x2f2b33)
  for(const x of [1.1,6.4])c.gate('left',x,4.62,.9,.35,.7,0x2f2b33)
  person(c,6.3,6.1,0x7d2d2d)
 }else{
  c.box(0,3.8,0,8,.5,1.35,s,light(s,.3))
  for(let k=0;k<13;k++)c.line([[.3+k*.6,4.3,.25+(k*.37)%.95],[.65+k*.6,4.3,.25+(k*.37)%.95]],dark(s,.2),.8)
  tree(c,1.8,2.2,.8);bush(c,5.8,5.6);bush(c,2.2,5.8,blooms[0],1.6)
 }
}
function module(c,k){
 ground(c)
 const s=masonry(c)
 if(k===1){battlement(c,2.4,2.2,3.2,3.2,4.4,s);for(const z of [1.2,2.8])c.gate('left',3.7,5.42,z,.5,1,0x2f2b33);c.gate('left',3.55,5.43,0,.9,1,0x5d3b28)}
 else if(k===2){house(c,1.2,2.6,4.4,2.6,2.3,{wall:s,windows:false,along:'x',type:c.look.roofType==='flat'?'flat':'gable'});for(const x of [1.7,2.9,4.1])c.gate('left',x,5.22,.6,.6,1.3,0x4d7fa0);house(c,5.6,3,1.6,1.8,3.6,{wall:s,windows:false,type:'hip',rise:.9});cross(c,6.4,3.9,5.3)}
 else if(k===3){c.box(.8,2.8,0,6.4,2.4,2.9,s);for(let x=1.1;x<6.6;x+=1.25)c.gate('left',x,5.22,.2,.95,1.7,0x3a3340);for(let x=1;x<7;x+=.62)c.box(x,5,2.9,.34,.22,.34,light(s,.06))}
 else{battlement(c,1,2.6,6,2.6,2.6,s);for(let x=1.5;x<6.4;x+=1.1)c.gate('left',x,5.22,1.3,.45,.8,0x2f2b33);c.gate('left',3.5,5.23,0,1,1.15,0x5d3b28);person(c,2.4,6.4,0x7d2d2d);person(c,5.6,6.4,0x7d2d2d)}
}
function cross(c,x,y,z,color=0xe9c766){
 c.line([[x,y,z],[x,y,z+.95]],color,1.1)
 const [a,b]=c.P(x,y,z+.62)
 c.out.push('<path d="M'+n1(a-1.7)+' '+b+'h3.4" stroke="'+hex(color)+'" stroke-width="1.1"/>')
}
function church(c,grand){
 ground(c)
 const h=grand?3.4:2.4
 house(c,1.4,2.4,grand?4.4:3.7,2.6,h,{windows:false,along:'x',type:c.look.roofType==='flat'?'flat':'gable',rise:Math.max(.42,c.look.rise)})
 for(let x=1.8;x<(grand?5.2:4.6);x+=1.05)c.gate('left',x,5.02,.6,.5,h*.6,0x4d7fa0)
 const spire=(x,y,w,z)=>{
  c.box(x,y,0,w,w,z,c.look.wall);c.gate('left',x+w/2-.22,y+w+.02,z-1.1,.44,.8,0x3a3340);c.gate('right',y+w/2-.22,x+w+.02,z-1.1,.44,.8,0x3a3340)
  if(c.look.roofType==='flat')c.dome(x+w/2,y+w/2,z,w*.48,c.look.roof,1)
  else{const m=[x+w/2,y+w/2,z+w*1.7];c.poly([[x-.1,y+w+.1,z],[x+w+.1,y+w+.1,z],m],c.look.roof);c.poly([[x+w+.1,y-.1,z],[x+w+.1,y+w+.1,z],m],dark(c.look.roof,.22))}
  cross(c,x+w/2,y+w/2,z+w*(c.look.roofType==='flat'?.55:1.65))
 }
 if(grand){spire(5.6,1.7,1.4,4.7);spire(5.6,4.2,1.4,4.7);c.gate('right',3.3,7.02,0,.8,1.5,c.look.door)}
 else{spire(5.1,2.8,1.7,3.7);c.gate('right',3.3,6.82,0,.75,1.3,c.look.door)}
 bush(c,1.4,6);bush(c,3.2,6.2)
}
function abbey(c){
 ground(c)
 house(c,.8,.8,4.7,1.9,2.6,{windows:false,along:'x',type:c.look.roofType==='flat'?'flat':'gable',rise:Math.max(.42,c.look.rise)})
 c.box(5.5,.9,0,1.5,1.5,3.6,c.look.wall);c.gate('left',6,2.42,2.4,.5,.9,0x3a3340);roof(c,5.5,.9,1.5,1.5,3.6,{type:c.look.roofType==='flat'?'flat':'hip',rise:.8,o:.1});cross(c,6.25,1.65,4.7)
 for(const x of [1.2,2.4,3.6])c.gate('left',x,2.72,.7,.5,1.5,0x4d7fa0)
 c.flat(1,3,0,5.8,4.4,light(c.look.soil,.25));flowers(c,2.6,4.2,2.6,2,10);tree(c,3.9,5.2,.6)
 for(const [x,y,w,d] of [[.8,3,.9,4.4],[6.1,3,.9,4.4],[.8,6.6,6.2,.9]]){
  c.box(x,y,0,w,d,1.1,c.look.wall);roof(c,x,y,w,d,1.1,{type:c.look.roofType==='flat'?'flat':'hip',rise:.5,o:.1})
 }
 for(let k=0;k<6;k++)c.gate('left',1.05+k,7.52,0,.6,.95,0x4a424a)
}
function columns(c,x,y,w,d,h,{n=5,pediment=true,color=0xece3cf,roofing=0xd9cdb4}={}){
 c.box(x-.4,y-.4,0,w+.8,d+.8,.3,0xd8ccb3)
 c.box(x+.5,y+.5,.3,w-1,d-1,h-.3,dark(color,.22))
 for(let k=0;k<n;k++)c.line([[x+w*k/(n-1),y+d,.3],[x+w*k/(n-1),y+d,h]],color,2.6)
 for(let k=0;k<4;k++)c.line([[x+w,y+d*(1-k/3),.3],[x+w,y+d*(1-k/3),h]],dark(color,.13),2.5)
 c.box(x-.25,y-.25,h,w+.5,d+.5,.42,color)
 if(pediment){
  const m=y+d/2,t=h+.42+d*.27
  c.poly([[x-.3,y-.3,h+.42],[x+w+.3,y-.3,h+.42],[x+w+.3,m,t],[x-.3,m,t]],dark(roofing,.12))
  c.poly([[x-.3,y+d+.3,h+.42],[x+w+.3,y+d+.3,h+.42],[x+w+.3,m,t],[x-.3,m,t]],roofing)
  c.poly([[x+w+.3,y-.3,h+.42],[x+w+.3,y+d+.3,h+.42],[x+w+.3,m,t]],light(color,.1))
 }
}

// Line symbols for shops, services and workshops.
const signs={
 grocer:'M8 9c-4-1-5 9 0 10 2 0 2 0 4 0 5-1 6-11 0-10-2 1-2 1-4 0Zm3 0q0-3 3-4',
 bakery:'M3 14c0-5 5-7 9-7s9 2 9 7c0 3-18 3-18 0Zm6-6 1 5m3-6 1 5',
 pastry:'M5 12h14l-2 8H7ZM5 12q0-5 7-6 7 1 7 6M12 6V3',
 butcher:'M5 9c4-5 14-4 14 3s-10 9-13 5q-3-4-1-8Zm3 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 cheese:'M3 15 16 6q5 2 5 9ZM3 15v5h18v-5M9 17v.2M16 12v.2',
 cellar:'M10 3h4v5l2 3v10H8V11l2-3ZM8 14h8',
 cafe:'M4 9h13v6q-1 5-6 5t-7-5ZM17 10q5 0 4 3t-4 3M8 3v3m4-3v3',
 restaurant:'M7 3v18M4 3v5q0 3 3 3t3-3V3M17 3q-4 5 0 10v8',
 bar:'M5 8h11v12H5ZM16 10q5 0 4 4t-4 3M5 8q0-4 4-3 2-3 5 0 3 0 2 3',
 jeweler:'M7 5h10l4 5-9 10-9-10ZM3 10h18M9 10l3 10 3-10',
 brothel:'M12 20C3 14 3 7 7 6q4-1 5 3 1-4 5-3c4 1 4 8-5 14Z',
 fence:'M4 9q8-4 16 0-1 9-5 8-3-1-3-3 0 2-3 3-4 1-5-8Z',
 doctor:'M12 5v14M5 12h14',school:'M3 9l9-4 9 4-9 4ZM7 11v5q5 3 10 0v-5',library:'M12 6q-4-3-9-1v13q5-2 9 1 4-3 9-1V5q-5-2-9 1Zm0 0v13',
 college:'M3 9l9-4 9 4-9 4ZM7 11v5q5 3 10 0v-5M21 9v6',playhouse:'M4 5h16v8q-1 7-8 7t-8-7ZM8 10h2m4 0h2m-8 5q4 3 8 0',
 post:'M3 6h18v12H3ZM3 6l9 8 9-8',bank:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 8l4 4-4 4-4-4Z',notary:'M6 4h12v16H6ZM9 8h6m-6 4h6m-6 4h3',
 saw:'M12 5l1 2 3-1 0 3 3 1-2 2 2 3-3 0 0 3-3-1-1 2-2-2-3 1 0-3-3-1 2-2-2-3 3 0 0-3 3 1Z',quarry:'M4 20 15 8M8 6q7-1 12 7',
 kiln:'M4 8h16v9H4ZM4 12h16M10 8v4m5 0v5',paper:'M6 3h9l4 4v14H6ZM15 3v4h4M9 12h7m-7 4h7',iron:'M3 8h13q0 3 5 3-1 4-7 4v3h2v2H7v-2h2v-3Q4 14 3 8Z',gold:'M4 18l3-6h10l3 6ZM9 12l2-5h4l2 5',
 brewery:'M6 5q6-3 12 0 3 7 0 14-6 3-12 0-3-7 0-14ZM4 10h16M4 15h16',distillery:'M10 3h4v5l5 10q0 3-3 3H8q-3 0-3-3l5-10ZM7 15h10'
}
function badge(c,id){
 if(!signs[id])return
 c.out.push('<circle cx="103" cy="59" r="12.5" fill="#fffdf6" stroke="'+hex(c.look.trim)+'" stroke-width="1.6"/><path transform="translate(94 50) scale(.75)" d="'+signs[id]+'" fill="none" stroke="#2c3f58" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>')
}
const awnings={grocer:0x3f8b55,bakery:0xd08a35,pastry:0xd46a8d,butcher:0xb93f37,cheese:0xd9a72f,cellar:0x7b2f4b,cafe:0x2f7d75,restaurant:0x9c3b32,bar:0x3d5f8f,jeweler:0x3b3f72,brothel:0xb02f52,fence:0x5d5a55}
function shop(c,id,yard){
 ground(c)
 house(c,1.4,1.6,4.6,3,3.4,{along:'x',floors:2,rows:4,door:false,chimney:id==='bakery'})
 c.left(1.7,4.62,4,.1,1.35,0x4a3a36);c.left(1.95,4.63,1.35,.35,.95,0xbfdbe2);c.left(4.1,4.63,1.35,.35,.95,0xbfdbe2)
 c.gate('left',3.42,4.64,.1,.56,1.2,c.look.door)
 awning(c,1.55,4.64,4.3,1.35,awnings[id]??0xc9503f)
 lane(c,'pedestrian',0,0,8,6.3,7.7)
 if(yard){for(const x of [1.6,3.5,5.4])table(c,x,6);person(c,4.5,7,0xb5523f)}
 else{person(c,2.6,6.7);if(id==='cellar'||id==='bar')c.drum(6.7,5.2,0,.42,.9,0x8c5a34);if(id==='grocer')for(const [x,color] of [[1.7,0xd9583b],[2.5,0xe3a83b],[5,0x77a344]]){c.box(x,5.4,0,.65,.5,.35,0x9c6b40,color)}}
}
function market(c){
 ground(c)
 for(const x of [1.2,3.1,5,6.9])for(const y of [2,5.8])c.line([[x,y,0],[x,y,2]],0x7b5538,2.2)
 for(const [x,color] of [[1.6,0xc9503f],[3.6,0x3d7a6b],[5.4,0xc58a2c]]){c.box(x,4,0,1.2,.8,.6,0x9c6b40,color);flowers(c,x+.1,4.1,1,.6,4)}
 roof(c,1,1.8,6.1,4.2,2,{along:'x',type:c.look.roofType==='flat'?'hip':c.look.roofType==='mansard'?'hip':undefined,rise:Math.max(.24,c.look.rise*.8)})
 person(c,3.1,6.9);person(c,5.2,6.8,0xb5523f)
}
function home(c){ground(c);house(c,2,1.9,3.6,3,2.6,{chimney:true,along:'x'});lane(c,'path',0,0,8,6.6,7.5);bush(c,2.2,5.5);bush(c,5.4,5.6,blooms[0],1.8);tree(c,6.9,3.2,.95)}
function manor(c){
 ground(c)
 house(c,.9,2.2,2,3,3.4,{along:'y',door:false});house(c,2.9,2.5,2.6,2.3,2.9,{along:'x'});house(c,5.5,2.2,1.9,3,3.4,{along:'y',door:false})
 c.flat(3.6,4.8,0,1.2,3.2,paving.path);for(const x of [2.6,5.5]){bush(c,x,6);bush(c,x,7.2)}
}
function civic(c,id){
 if(id==='bank'||id==='playhouse'){ground(c);columns(c,1.5,2,4.8,3,2.7,{color:light(c.look.wall,.45),roofing:c.look.roof});return}
 ground(c)
 if(id==='college'){
  house(c,.9,1,5.9,1.8,3,{along:'x',door:false,rows:5});house(c,.9,2.8,1.8,3.4,2.6,{along:'y',door:false})
  house(c,5,2.8,1.8,3.4,2.6,{along:'y',door:false});c.box(3.3,2.1,3,1.1,1.1,1.6,c.look.wall);roof(c,3.3,2.1,1.1,1.1,4.6,{type:'hip',rise:.9})
  tree(c,3.9,5,.62);return
 }
 house(c,1.2,2,5.2,2.8,id==='school'?2.4:3.2,{along:'x',rows:5,floors:id==='school'?1:2})
 if(id==='school'){c.box(3.3,2.9,3,.9,.9,1.2,c.look.wall);roof(c,3.3,2.9,.9,.9,4.2,{type:'hip',rise:1});person(c,2.6,6.4,0xd59a2c);person(c,3.5,6.8,0x3b6fb0);person(c,4.5,6.4,0xb5523f)}
 else{c.flat(3.2,4.8,0,1.2,3.2,paving.pedestrian);bush(c,2,5.8);bush(c,5.6,5.8)}
}
function smoke(c,x,y,z){for(const [k,r] of [[0,1.8],[.6,2.5],[1.4,3.1]])c.dot(x+k*.25,y-k*.25,z+k,r,0xf4f2ee,' opacity=".75"')}
function chimney(c,x,y,h,r=.38){c.drum(x,y,0,r,h,0xa95f45);smoke(c,x,y,h+.5)}
function works(c,id){
 if(id==='quarry'){
  ground(c)
  for(const [r,z,color] of [[3.3,0,0xc9b48f],[2.5,-.1,0xb39c78],[1.7,-.2,0x9b8566]])c.disc(4,4.2,z,r,color)
  for(const [x,y] of [[2,2.4],[5.9,3.1],[3,6.4]]){c.box(x,y,0,.9,.7,.6,0xb9b1a0)}
  c.line([[6.8,2.4,0],[6.8,2.4,3]],0x7b5538,2);c.line([[6.8,2.4,3],[3.8,4.2,3.3]],0x7b5538,1.6);c.line([[3.8,4.2,3.3],[3.8,4.2,1.3]],0x4a4038,.7);c.box(3.5,3.9,.7,.6,.6,.5,0xd8d0bf)
  return
 }
 if(id==='gold'){
  ground(c)
  const hill=(x,r,h,fill)=>{const pts=[];for(let k=0;k<=12;k++){const a=Math.PI*k/12;pts.push([x,4-r*Math.cos(a),h*Math.sin(a)**.8])}c.poly(pts,fill)}
  for(let k=0;k<=7;k++)hill(k*.55,3.4,3.2,mix(0x7c6d5b,0xb8a58a,k/7))
  c.right(3.95,3,2,0,1.7,0x2c2a35);for(const y of [3,5])c.line([[4,y,0],[4,y,1.8]],0x7b5538,2);c.line([[4,2.8,1.8],[4,5.2,1.8]],0x7b5538,2.2)
  for(const y of [3.7,4.4])c.line([[4,y,0],[8,y,0]],0x5d5a55,.9)
  c.box(5.6,3.6,.25,1.1,.9,.6,0x6a5a4b,0xf0c23e);return
 }
 ground(c)
 house(c,1.2,1.8,4.4,3,2.4,{along:'x',rows:3,floors:1})
 if(id==='saw'){for(let k=0;k<4;k++)c.box(1.4,5.6+k*.42,0,3.8,.34,.32,k%2?0xb98352:0xa8713f);c.box(1.4,5.85,.32,3.8,.34,.32,0xc79463)}
 else if(id==='brewery'){chimney(c,6.6,2.6,3.6);for(const x of [1.8,2.9,4])c.drum(x,6.2,0,.45,.95,0x9c6636)}
 else if(id==='distillery'){c.drum(6.8,4,0,.7,1,0xc07a45);c.dome(6.8,4,1,.7,0xd08a52,.9);c.line([[6.8,4,1.8],[5.9,4.6,2],[5.7,5.4,.4]],0xc07a45,1.5);c.drum(5.3,6.2,0,.42,.8,0x9c6636)}
 else if(id==='paper'){chimney(c,6.6,2.4,3.2);for(const [x,z] of [[2,0],[3.1,0],[2.5,.42]])c.box(x,5.8,z,1,.8,.4,0xf5eedd)}
 else if(id==='iron'){chimney(c,6.4,2.6,4,.5);c.gate('left',2.7,4.83,0,1.2,1.4,0xf08a2d);c.gate('left',2.95,4.84,0,.7,.9,0xffd36a);c.box(5,6,0,.9,.5,.5,0x4d535c)}
 else{c.dome(6.6,3.6,0,1,0xb9694a,1.2);smoke(c,6.6,3.6,1.8);for(const [x,z] of [[1.8,0],[2.9,0],[4,0],[2.3,.42],[3.4,.42]])c.box(x,5.9,z,1,.6,.4,0xc06a48)}
}
const beasts={cow:[0xf4ede0,0x6b4a36,1.25],sheep:[0xfffaf0,0x4a4340,.95],goat:[0xc9a37c,0x6d4a33,.9]}
export function beast(c,kind,x,y){
 const [body,head,s]=beasts[kind],[a,b]=c.P(x,y)
 c.out.push('<g transform="translate('+a+' '+b+') scale('+s+')"><path d="M-3.200-2v2.400M-1-2v2.400M1.800-2v2.400M3.400-2v2.400" stroke="'+hex(head)+'" stroke-width=".9"/><rect x="-4.200" y="-6" width="8.200" height="4.600" rx="'+(kind==='sheep'?2.3:1.5)+'" fill="'+hex(body)+'"/>'+
  (kind==='cow'?'<path d="M-2.800-6h2.700l-.6 2.400h-2zM1.300-3.800h1.800v2H1.200z" fill="'+hex(head)+'"/>':'')+
  '<rect x="3.200" y="-7.200" width="3" height="2.800" rx="1" fill="'+hex(head)+'"/>'+(kind==='goat'?'<path d="M4-7q0-2-1.500-2.500M5.200-7q0-2-1.200-3" stroke="#e8d9bd" stroke-width=".7" fill="none"/>':'')+'</g>')
}
function pasture(c,herd=['cow']){
 ground(c,mix(c.look.soil,c.look.leaf,.12))
 for(const y of [.4,7.5]){c.line([[.3,y,.35],[7.7,y,.35]],0x8d6a48,.9);for(let x=.3;x<8;x+=1.23)c.line([[x,y,0],[x,y,.55]],0x8d6a48,1.2)}
 house(c,.9,1,2.3,1.8,1.5,{windows:false,along:'x'});c.gate('left',1.6,2.82,0,.8,1.1,0x4a3a30)
 const spots=[[4.8,2],[6.4,3.4],[3.1,4.4],[5.3,5.2],[2.2,6.3],[6.6,6.6]]
 spots.forEach(([x,y],k)=>beast(c,herd[k%herd.length],x,y))
}
function garden(c,id){
 const green=mix(c.look.soil,c.look.leaf,.3)
 ground(c,id==='vegetable'?c.look.soil:id==='crops'?0xb99a55:green)
 if(id==='crops'){
  // The regional crop in long rows, with the trees of its lane.
  const corn=c.look.crop==='corn',violet=c.look.crop==='lavender'
  for(let y=1.3;y<7.7;y+=corn?.95:.7){
   c.line([[.4,y,.12],[7.6,y,.12]],corn?0x6f8f3a:violet?0x7d6a9a:0xc49a45,corn?3.4:3)
   for(let x=.5;x<7.6;x+=corn?.6:.42)c.line([[x,y,.1],[x+.05,y,corn?1.15:.62]],corn?0x86a648:violet?0x9a86c4:0xe6c36a,corn?1.6:1.1)
  }
  for(let x=.8;x<7.6;x+=c.look.hedge==='cypress'?.95:2.2)c.look.hedge==='cypress'?c.cone(x,.45,0,.3,2.7,0x35573a):tree(c,x,.6,.95)
  return
 }
 if(id==='vineyard')for(let y=1;y<8;y+=1.35){c.line([[.6,y,0],[7.4,y,0]],0x94704a,2);for(let x=.8;x<7.5;x+=.72){bush(c,x,y,0x5f8f3c,2.1);if((x*10|0)%3===0)c.dot(x+.1,y+.12,.2,1,0x6d3b78)}}
 else if(id==='vegetable'){
  for(let k=0;k<4;k++){const y=.7+k*1.8;c.box(.6,y,0,4.5,1.15,.18,0x9b6b43,0x7d5535);for(let x=1;x<5;x+=.62){const color=[0x77a344,0xd9583b,0x4f8a47,0xe39a35][k];c.dot(x,y+.35,.28,1.3,color);c.dot(x+.2,y+.85,.28,1.3,light(color,.15))}}
  house(c,5.9,1,1.5,1.4,1.3,{windows:false});c.drum(6.6,4.4,0,.42,.7,0x7a8b94);person(c,6.4,6.3,0xd59a2c)
 }else if(id==='formal'){
  c.flat(3.5,0,0,1,8,0xead8b4);c.flat(0,3.5,0,8,1,0xead8b4)
  for(const [x,y] of [[.6,.6],[4.9,.6],[.6,4.9],[4.9,4.9]]){c.box(x,y,0,2.5,2.5,.3,dark(c.look.leaf,.15),c.look.leaf);c.flat(x+.35,y+.35,.3,1.8,1.8,light(green,.2));flowers(c,x+.5,y+.5,1.5,1.5,9)}
  c.drum(4,4,0,.8,.35,0xd3c8b0);c.disc(4,4,.35,.62,0x6bb5cf);c.dot(4,4,.9,1.5,0xbfe4ee)
 }else{
  c.disc(4.8,4.9,0,1.7,0x6bb0c6);c.disc(4.6,4.8,0,1.1,0x86c3d4)
  tree(c,1.6,1.7,1.15);tree(c,3.4,1.2,.9);tree(c,6.4,1.8,1.1);tree(c,1.4,4.6,.95)
  flowers(c,2,6.2,3,1.4,9);bush(c,6.8,5.6)
 }
}
const decks=[0xc9ab7f,0x86674f,0xa39d91]
function terrace(c,id,finish=0){
 ground(c)
 house(c,1,.7,5.6,1.8,2.8,{along:'x',rows:4})
 if(id==='woodDeck'){
  const wood=decks[finish]??decks[0]
  c.box(1,2.9,0,5.6,3.6,.25,dark(wood,.1),wood)
  for(let y=3.2;y<6.5;y+=.36)c.line([[1,y,.25],[6.6,y,.25]],dark(wood,.2),.6)
  table(c,2.6,4.3);table(c,4.9,5,0x3f7f8c);c.drum(6.1,3.4,.25,.25,.4,0xb0623f);bush(c,6.1,3.4,undefined,2.2)
 }else{
  c.flat(1,2.9,0,5.6,3.6,finish===2?0xcabd9f:0xb9cd86)
  if(finish===1)for(let y=3.4;y<6.4;y+=.95)for(let x=1.5;x<6.4;x+=.85){bush(c,x,y,0x4f8a47,2.1);c.dot(x,y,.45,1.6,[0xd9345c,0xf08fab,0xf7c6cf][Math.round(x*7+y*3)%3])}
  else if(finish===2){for(const [x,y,r] of [[2,4,.7],[3.6,5.4,.9],[5.4,4.1,.75]]){c.disc(x,y,.1,r,0x9d9484);c.disc(x-.1,y-.1,.35,r*.65,0xb8b0a0)}flowers(c,1.4,3.2,4.8,3,14)}
  else flowers(c,1.2,3.1,5.2,3.2,34)
 }
}
function shore(c){
 ground(c);const fill=0x5fa9c4
 c.poly([[0,8,0],[8,8,0],[8,8,-.5],[0,8,-.5]],dark(fill,.25));c.poly([[8,4,0],[8,8,0],[8,8,-.5],[8,4,-.5]],dark(fill,.35))
 c.flat(0,4,0,8,4,fill)
 for(const [x,y] of [[.8,7.2],[5.8,5],[3,6.2],[6.4,7.3]])c.line([[x,y],[x+.9,y]],light(fill,.45),.9)
}
function boat(c,x,y,sail=0xfff8ea,s=1){
 const [a,b]=c.P(x,y)
 c.out.push('<g transform="translate('+a+' '+b+') scale('+s+')"><path d="M-6-2.500H7L4.500 1.500h-8.500z" fill="#8a4f32"/><path d="M0-2.500V-15" stroke="#5b4030" stroke-width="1"/><path d="M1-14.500 7-4.200H1z" fill="'+hex(sail)+'"/><path d="M-1-12.500V-4.200h-4.500z" fill="'+hex(dark(sail,.1))+'"/></g>')
}
function waterside(c,id,free){
 shore(c)
 if(id==='quay'||free){
  house(c,1,.5,2.2,1.7,2.5,{along:'x'});house(c,3.2,.5,2.4,1.7,2.1,{along:'x'})
  c.left(0,4.3,8,-.05,.5,0xa99e88);lane(c,'quay',0,0,8,3,4.3,.45)
  if(free){c.box(3.2,4.3,-.05,1.2,2.4,.5,0xa99e88,0xc9bfa9);c.box(3.2,5.7,-.05,3.8,1.1,.5,0xa99e88,0xc9bfa9);tower(c,6.4,6.2,.32,2.2,0xf6f0e6)}
  else{for(const x of [1.4,3.8,6.2])c.dot(x,4.1,.6,1.2,0x4a4038);boat(c,5,6.1);person(c,2.4,3.7,0xb5523f)}
 }else if(id==='marina'){
  c.left(0,4.2,8,0,.35,0xa99e88);lane(c,'quay',0,0,8,3.1,4.2,.35)
  house(c,1,.7,2.7,1.8,1.9,{along:'x'})
  for(const x of [1.6,4.6])c.box(x,4.2,.05,.5,3.4,.18,0xb58a5c)
  boat(c,3.3,5.4,0xfff8ea,.8);boat(c,3.3,7,0xe9c48b,.8);boat(c,6.3,5.5,0xf2dede,.8);boat(c,6.3,7.1,0xfff8ea,.8)
 }else{
  c.left(0,4.4,8,0,.45,0xa99e88);lane(c,'quay',0,0,8,2.7,4.4,.45)
  house(c,.8,.5,4.2,1.9,2.3,{along:'x',rows:4,floors:1})
  c.line([[6.3,3.5,.4],[6.3,3.5,4]],0x7b5538,2.2);c.line([[6.3,3.5,4],[5.6,5.6,4.4]],0x7b5538,1.7);c.line([[5.6,5.6,4.4],[5.6,5.6,2.4]],0x4a4038,.7);c.box(5.3,5.3,1.8,.7,.6,.55,0xb98352)
  for(const [x,color] of [[1.6,0xb98352],[2.5,0xa8713f],[3.4,0x8c5a34]])c.box(x,3.2,.45,.65,.6,.55,color)
  boat(c,2.8,6.4,0xf0dcb4,1.15)
 }
}
// A waterway cut through the picture: quays and a boat, or grassy verges.
function waterway(c,id){
 const half={ditch:.32,leat:.6,smallCanal:1.15,canal:1.6,grandCanal:2.1}[id],quay={smallCanal:.75,canal:.95,grandCanal:1.15}[id]??0,deep=quay?.55:.25
 ground(c)
 const y0=4-half,y1=4+half,stone=0xd9cdb6
 if(quay){
  tree(c,1.2,y0-quay-.55,.8);tree(c,4.2,y0-quay-.7,.85);tree(c,7,y0-quay-.55,.75)
  c.flat(0,y0-quay,0,8,quay,0xc3b59c);c.flat(0,y0-.14,.02,8,.16,stone)
 }else c.flat(0,y0-.55,0,8,.55,0x7f9a3f)
 c.left(0,y0,8,-deep,deep,quay?0xa79a84:0x7a6243)
 c.flat(0,y0,-deep,8,2*half,0x5fb0b5)
 for(const [x,y,w] of [[.6,.3,1.7],[3.4,.62,1.4],[5.7,.25,1.6],[1.9,.8,1.3]])c.line([[x,y0+2*half*y,-deep],[x+w,y0+2*half*y,-deep]],0xd5f0ee,.9)
 if(half>1)boat(c,3.4,4.1,id==='grandCanal'?0xb5523c:0xf0dcb4,id==='grandCanal'?1.05:.72)
 if(quay){
  c.flat(0,y1,0,8,quay,0xc3b59c);c.flat(0,y1-.02,.02,8,.16,stone)
  for(const x of [1.5,5.9]){c.line([[x,y1+quay*.7,0],[x,y1+quay*.7,1.5]],0x3a3631,1.2);c.dot(x,y1+quay*.7,1.6,1.7,0xffdb8d)}
  person(c,3.7,y1+quay*.55,0xb5523f)
 }else{
  c.flat(0,y1,0,8,.55,0x7f9a3f)
  for(let k=0;k<13;k++)for(const y of [y0-.2,y1+.22]){const x=.3+k*.6+(y>4?.2:0);c.line([[x,y,0],[x+(k%3-1)*.12,y,.55+.3*((k*7)%3)]],k%3?0x7d9440:0xb7b25d,1.1)}
  if(id==='ditch')for(const x of [1.1,3.1,5.1,6.9])for(const y of [y0-1.4,y1+1.5])bush(c,x,y,undefined,1.6)
 }
}
function monument(c,id){
 if(id==='cathedral')return church(c,true)
 if(id==='plaza')return square(c)
 if(id==='greek'){ground(c);columns(c,1.4,1.9,5,3.6,2.8,{n:6});return}
 if(id==='greatLibrary'||id==='museum'){
  ground(c);const wall=light(c.look.wall,.35)
  if(id==='museum'){columns(c,1.2,1.2,5.4,2.4,2.4,{n:6,color:wall,roofing:c.look.roof});const m=[4,6,1.8];c.poly([[2.9,7.1,0],[5.1,7.1,0],m],0xb6dbe5);c.poly([[5.1,4.9,0],[5.1,7.1,0],m],0x86bccd);c.line([[2.9,7.1,0],m,[5.1,4.9,0]],0xf2fbfd,.7);return}
  columns(c,1.4,1.8,5,3.4,2.4,{n:6,color:wall,pediment:false});c.drum(3.9,3.5,2.8,1.25,.6,wall);c.dome(3.9,3.5,3.4,1.25,c.look.roof,1);return
 }
 ground(c)
 if(id==='egyptian'){
  for(const [x,k] of [[1,0],[4.8,1]]){c.poly([[x,4.6,0],[x+2.3,4.6,0],[x+2,4.4,3.5],[x+.3,4.4,3.5]],0xdcb67c);c.poly([[x+2.3,3.2,0],[x+2.3,4.6,0],[x+2,4.4,3.5],[x+2,3.4,3.5]],0xb58d58);c.flat(x+.3,3.4,3.5,1.7,1,0xf0d29c);c.line([[x+.5,4.55,1.2+k*.1],[x+1.8,4.55,1.2]],0x9c5a3a,1.2)}
  c.left(3.3,4.4,1.5,0,2.3,0xcaa368);c.left(3.65,4.42,.8,0,1.6,0x3d3129)
  for(const x of [2.6,5.4]){c.box(x,6,0,.4,.4,3,0xd7ad74);const m=[x+.2,6.2,3.6];c.poly([[x,6.4,3],[x+.4,6.4,3],m],0xf0cf72);c.poly([[x+.4,6,3],[x+.4,6.4,3],m],0xc9a044)}
 }else if(id==='mosque'){
  const wall=light(c.look.wall,.3),top=c.look.arch?c.look.roof:0x3f8c84
  c.box(1.6,2,0,4,3.4,2.1,wall);for(const x of [2,3.2,4.4])c.gate('left',x,5.42,.1,.8,1.5,mix(top,0x223344,.4))
  c.dome(3.6,3.7,2.1,1.35,top,1.05);c.line([[3.6,3.7,3.6],[3.6,3.7,4.3]],0xe9c766,1.1)
  c.drum(6.7,5.2,0,.34,4.2,wall);c.disc(6.7,5.2,3.2,.5,dark(wall,.1));c.cone(6.7,5.2,4.2,.4,.9,top)
 }else if(id==='totem'){
  tree(c,1.6,2.2,1,'fir');tree(c,5.4,1,.9,'fir');
  [0xb8432f,0x2f6f73,0xe0b04a,0x7d4a2d].forEach((color,k)=>{c.box(3.5,3.6,k*1.15,1,1,1.12,color);c.dot(3.8,4.62,k*1.15+.7,1.1,0xfff6e2);c.dot(4.25,4.62,k*1.15+.7,1.1,0xfff6e2);c.line([[3.75,4.62,k*1.15+.32],[4.3,4.62,k*1.15+.32]],0x2f2622,1)})
  c.poly([[1.9,4.2,4],[3.5,4.2,3.7],[3.5,4.2,4.3]],0x2f6f73);c.poly([[6.1,4.2,4],[4.5,4.2,3.7],[4.5,4.2,4.3]],0x2f6f73)
  bush(c,2,6);bush(c,6,5.6)
 }else if(id==='hindu'){
  for(let k=0;k<6;k++){const w=4.2-k*.55;c.box(4-w/2,4-w*.4,k*.78,w,w*.8,.72,[0xe0a25a,0xd2734d,0xe9c274,0x4f9a94,0xd2734d,0xe9c274][k]);for(let x=0;x<4-k*.5;x++)c.dot(4-w/2+.4+x*(w-.8)/Math.max(1,3-k*.5),4+w*.4,k*.78+.35,1,0xfff2d2)}
  c.dome(4,4,4.65,.55,0xe9c766,1);c.gate('left',3.6,5.7,0,.8,1.1,0x4a2f2a)
 }else if(id==='buddhist'){
  for(let k=0;k<4;k++){const w=3-k*.45,z=k*1.2;c.box(4-w/2,4-w/2,z,w,w,.95,0xb9402f);roof(c,4-w/2,4-w/2,w,w,z+.9,{type:'hip',rise:.2,o:.62,color:0x46565e})}
  c.line([[4,4,5],[4,4,6.3]],0xe9c766,1.5)
 }else if(id==='maya'){
  for(let k=0;k<5;k++){const w=6-k*.95;c.box(4-w/2,4-w/2,k*.68,w,w,.68,mix(0xcabb9a,0xa9b17c,k*.05))}
  for(let k=0;k<5;k++){const w=6-k*.95;c.poly([[3.45,4+w/2+.02,k*.68],[4.55,4+w/2+.02,k*.68],[4.55,4+w/2-.45,(k+1)*.68],[3.45,4+w/2-.45,(k+1)*.68]],0xe6dabd)}
  c.box(3.2,3.2,3.4,1.6,1.6,1,0xd6c8a6);c.gate('left',3.75,4.82,3.4,.5,.7,0x4a3a30)
 }else if(id==='theatre'){
  for(let k=5;k>=1;k--)c.disc(4,4,k*.42,1.1+k*.52,k%2?0xd9cbb0:0xc4b495)
  for(let k=4;k>=1;k--)c.disc(4.05+(5-k)*.02,4.05,k*.42-.1,1+k*.5,k%2?0xe9ddc6:0xd3c5a8)
  c.disc(4.1,4.1,.1,1.2,0xdcb882);c.box(5.4,5.4,0,1.6,.5,1.2,0xcabb9a)
 }else if(id==='clock'){
  house(c,.9,2.4,2.5,2.4,2,{along:'x'});const w=1.9
  c.box(3.9,2.6,0,w,w,4.3,c.look.wall);facing(c,3.9,2.6,w,w,0,4.3)
  c.dot(4.85,4.5,3.4,3.3,0xfffaf0,' stroke="'+hex(c.look.trim)+'" stroke-width=".9"');c.line([[4.85,4.52,3.4],[4.85,4.52,3.75]],0x2b3440,.8);c.line([[4.85,4.52,3.4],[5.08,4.52,3.4]],0x2b3440,.8)
  roof(c,3.9,2.6,w,w,4.3,{type:'hip',rise:.62})
 }else if(id==='palace'){
  house(c,.8,1.6,6.2,2.2,3,{along:'x',rows:7,floors:2,type:c.look.roofType==='gable'?'hip':undefined})
  c.box(3.1,2.1,3,1.6,1.6,.9,light(c.look.wall,.2));c.dome(3.9,2.9,3.9,.8,c.look.roof,1.1)
  c.flat(0,4.8,0,8,3.2,0xe6d5b1);c.disc(4,6.3,0,.95,0x6bb5cf);for(const x of [1.2,6.8]){bush(c,x,5.6);bush(c,x,6.9)}
 }else if(id==='sky'){
  c.drum(4,4,0,1.9,1.9,light(c.look.wall,.2));for(const x of [3,4.1])c.gate('left',x,5.35,.2,.55,1.1,0x49677f)
  c.dome(4,4,1.9,1.9,0xa9bdc6,.95);c.poly([[3.8,4.6,2.9],[4.3,4.5,2.9],[4,3.6,3.9],[3.7,3.7,3.9]],0x2d3a4d);c.line([[4,4.3,3],[5.6,4.6,4.9]],0xe9c766,2.4)
 }else if(id==='arch'){
  const s=light(masonry(c),.25);c.box(1.8,3.2,0,4.4,1.7,3.6,s);c.gate('left',3.2,4.92,0,1.6,2.5,0x6f675c);c.poly([[3.2,4.92,0],[4.8,4.92,0],[4.8,8,0],[3.2,8,0]],paving.roman)
  c.box(1.6,3,3.6,4.8,2.1,.5,light(s,.2));c.gate('right',3.7,6.22,0,.7,1.7,0x5c5449);person(c,4,6.6,0xb5523f)
 }
}
function stroke(c,points){
 ground(c)
 const curve=[]
 for(let k=0;k<=24;k++){const t=k/24;curve.push([.6+6.8*t,4+2.1*Math.sin(t*6),0])}
 const corners=[[.6,5.6,0],[3.4,2,0],[4.9,5.8,0],[7.4,3,0]],pts=points?corners:curve
 for(const [w,color] of [[7,dark(paving.path,.2)],[5.4,paving.path]])c.line(pts,color,w,' stroke-linecap="round" stroke-linejoin="round"')
 if(points)for(const p of corners)c.dot(...p,2.6,0xffffff,' stroke="#2456c9" stroke-width="1.6"')
 else{
  const [a,b]=c.P(...curve.at(-1))
  c.out.push('<path d="M'+a+' '+b+'l5-13 4 1.500-5 13z" fill="#d49a4e"/><path d="M'+a+' '+b+'l-.6-4 4 1.400z" fill="#2456c9"/>')
 }
 tree(c,1.8,1.6,.8);bush(c,6.4,6.8)
}
function trail(c){
 ground(c)
 const pts=[];for(let k=0;k<=20;k++){const t=k/20;pts.push([8*t,4+1.5*Math.sin(t*5.5),0])}
 c.line(pts,dark(paving.path,.15),6.5,' stroke-linejoin="round"');c.line(pts,light(paving.path,.12),5,' stroke-linejoin="round"')
 for(const [x,y] of [[1,1.4],[3.4,1.8],[6,1.6]])tree(c,x,y,.95)
 flowers(c,1,6.6,2,1,7);flowers(c,5,6.4,2.4,1,8);c.box(3.4,6.8,.25,1,.3,.12,0x8a5a37);person(c,4.4,3.9,0xb5523f)
}

const trades=new Set(['saw','quarry','kiln','paper','iron','gold','brewery','distillery'])
const offices=new Set(['doctor','school','library','college','playhouse','post','bank','notary'])
const roads=new Set(['path','pedestrian','roman','avenue','cycleway','boulevard'])
const plots=new Set(['crops','vineyard','vegetable','formal','wild'])
function draw(c,id,o){
 const via=o.street??'roman'
 switch(id){
 case 'home':return home(c)
 case 'manor':return manor(c)
 case 'castle':return castle(c)
 case 'fortress':return fortress(c)
 case 'module':return module(c,o.k)
 case 'wall':return rampart(c,o.k)
 case 'bridge':return bridge(c,o.k)
 case 'elevated':return bridge(c,'stone',via,o.profile)
 case 'fillSlope':return embankment(c,via,o.profile)
 case 'bore':return tunnel(c,via,o.profile)
 case 'place':return square(c,via)
 case 'mode':return stroke(c,o.k)
 case 'trail':return trail(c)
 case 'placement':return row(c,o.k)
 case 'passage':return passage(c,o.k)
 case 'forecourts':return shop(c,o.shop,true)
 case 'market':return market(c)
 case 'parish':return church(c,false)
 case 'abbey':return abbey(c)
 case 'pasture':return pasture(c,o.herd)
 case 'woodDeck':case 'flowerDeck':return terrace(c,id,o.profile)
 case 'quay':case 'port':case 'marina':return waterside(c,id,o.k)
 case 'ditch':case 'leat':case 'smallCanal':case 'canal':case 'grandCanal':return waterway(c,id)
 }
 if(roads.has(id))return id==='pedestrian'&&o.profile===3?stairs(c):street(c,id,o.profile)
 if(plots.has(id))return garden(c,id)
 if(awnings[id])return shop(c,id)
 if(offices.has(id))return civic(c,id)
 if(trades.has(id))return works(c,id)
 monument(c,id)
}
export const drawn=id=>!!(awnings[id]||signs[id]||roads.has(id)||plots.has(id))

// Menus redraw after every edit, so keep the finished strings.
const cache=new Map()
export function preview(id,look,options={}){
 const key=look.key+'|'+id+'|'+JSON.stringify(options)
 let svg=cache.get(key)
 if(!svg){
  const c=canvas(look)
  draw(c,id,options)
  badge(c,id==='forecourts'?options.shop:id)
  svg='<svg class="vista" aria-hidden="true" viewBox="0 0 '+W+' '+H+'">'+c.out.join('')+'</svg>'
  if(cache.size>400)cache.clear()
  cache.set(key,svg)
 }
 return svg
}
