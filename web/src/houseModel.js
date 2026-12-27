// The model of a house, shared by the plates of the architecture registry and
// by the town. A house is a set of planes with openings, a roof form and a few
// additions, all read from style.json, in metres: x runs along the street, y
// towards the back yard, z upwards. A view turns it into a drawing (see
// 3d-models-registries/scripts/lib/view.mjs) or into triangles (houseMesh.js).
export const paper=0xfbf7ec,ink=0x2d2b33
const englishTerraces=new Set(['englandStock','englandGeorgian','englandVictorian','englandPolychrome','englandStucco'])
export const isEnglishTerrace=id=>englishTerraces.has(id)
const mediumEnglish=(view,h)=>view.solid?.level===1&&isEnglishTerrace(h.style.id)
export const mix=(a,b,t)=>{let v=0;for(const s of [16,8,0])v|=Math.round((a>>s&255)*(1-t)+(b>>s&255)*t)<<s;return v}
export const rgb=v=>typeof v==='number'?v:parseInt(v.slice(1),16)
export const tint=(color,light=1,wash=.12)=>mix(mix(color,ink,Math.max(0,.34*(1-light))),paper,wash)
const lerp=(a,b,t)=>a+(b-a)*t,mid=(a,b,t)=>a.map((v,k)=>lerp(v,b[k],t))
const noise=(...v)=>{const s=Math.sin(v.reduce((a,x,i)=>a+x*(12.9898+i*41.37),4.1))*43758.5453;return s-Math.floor(s)}
export const covers={zinc:0x8a949b,slate:0x4d5868,tile:0xa5553a,pantile:0xb9643f,shingle:0x7a6552,thatch:0xb08d52,tin:0x7d8a8e,gravel:0x9c978c,terrace:0xcdb891,kawara:0x4d5359}
export const glass=0x6d838d,dusk=0x35424c,leaf=0x6f8f52,moss=0x8ea465,iron=0x2b2d31,timber=0x6b4a30,stone=0xcfc6b2

export class Face{
 constructor(view,at,w){
  this.view=view;this.at=at;this.w=w;this.layers=[];this.shift=0;this.layer=0
  const p=[at(0,0,0),at(w,0,0),at(w,1,0)];this.visible=view.faces(p);this.light=view.shade(p)
 }
 poly(p,color,{d=0,line=ink,w=1.1,merge=false,light=this.light,m,ring}={}){this.view.poly(p.map(([u,v])=>this.at(u,v,d+this.shift)),{fill:tint(color,light),stroke:line,w,merge,...(this.view.solid?{raw:color,face:this,flat:p,d:d+this.shift,m,ring}:{})})}
 rect(a,b,c,e,color,o){this.poly([[a,b],[c,b],[c,e],[a,e]],color,o)}
 line(p,{d=0,color=ink,w=.8}={}){this.view.line(p.map(([u,v,k])=>this.at(u,v,(k??d)+this.shift)),{stroke:color,w,...(this.view.solid?{face:this}:{})})}
 // Thickness in metres.
 beam(p,color,size,d=0){this.line(p,{d,color:this.view.solid?color:tint(color,this.light),w:size*this.view.pixel})}
 box(a,b,c,e,d0,d1,color,{line=ink,w=1.1,m}={}){
  const {view}=this,at=(u,v,d)=>this.at(u,v,d+this.shift),sides=[
   [at(a,b,d0),at(c,b,d0),at(c,b,d1),at(a,b,d1)],[at(a,e,d1),at(c,e,d1),at(c,e,d0),at(a,e,d0)],
   [at(a,b,d0),at(a,b,d1),at(a,e,d1),at(a,e,d0)],[at(c,b,d1),at(c,b,d0),at(c,e,d0),at(c,e,d1)],
   [at(a,b,d1),at(c,b,d1),at(c,e,d1),at(a,e,d1)]]
  for(const [i,p] of sides.entries())if(view.faces(p))view.poly(p,{fill:tint(color,view.shade(p)),stroke:line,w,...(view.solid?{raw:color,m,box:true,...(i===4?{face:this,flat:[[a,b],[c,b],[c,e],[a,e]],d:d1+this.shift}:{})}:{})})
 }
 later(layer,draw){(this.layers[layer]??=[]).push(draw)}
 flush(){for(const l of this.layers)l?.forEach(f=>f());this.layers=[]}
}
export const world=view=>new Face(view,(u,v,d)=>[u,-d,v],1)
export const block=(view,x,y,z,color,o)=>{
 const F=world(view),back=[[x[1],y[1],z[0]],[x[0],y[1],z[0]],[x[0],y[1],z[1]],[x[1],y[1],z[1]]]
 F.box(x[0],z[0],x[1],z[1],-y[1],-y[0],color,o);if(view.faces(back))view.poly(back,{fill:tint(color,view.shade(back)),w:1.1,...(view.solid?{raw:color}:{}),...o})
}

const arc=(cx,cy,rx,ry,from,to,n)=>Array.from({length:n+1},(_,i)=>{const a=from+(to-from)*i/n;return [cx+rx*Math.cos(a),cy+ry*Math.sin(a)]})
// The outline of an opening of a given type, counter-clockwise from its left foot.
export function opening(type,c,w,v,h){
 const a=c-w/2,b=c+w/2,t=v+h,foot=[[a,v],[b,v]]
 if(['arched','fanlight','qamariya','fan'].includes(type))return [...foot,...arc(c,t-w/2,w/2,w/2,0,Math.PI,8)]
 if(type==='segment')return [...foot,...arc(c,t-w*.18,w/2,w*.18,0,Math.PI,6)]
 if(type==='pointed')return [...foot,[b,t-w*.85],[b-w*.07,t-w*.5],[b-w*.24,t-w*.2],[c,t],[a+w*.24,t-w*.2],[a+w*.07,t-w*.5],[a,t-w*.85]]
 if(type==='ogee')return [...foot,[b,t-w*.95],[b-w*.05,t-w*.66],[b-w*.22,t-w*.45],[c+w*.12,t-w*.3],[c,t],[c-w*.12,t-w*.3],[a+w*.22,t-w*.45],[a+w*.05,t-w*.66],[a,t-w*.95]]
 if(type==='horseshoe')return [[a+w*.08,v],[b-w*.08,v],...arc(c,t-w/2,w/2,w/2,-.5,Math.PI+.5,10)]
 if(type==='cusped'){const p=[...foot];for(let i=0;i<5;i++){const q=Math.PI*(i+.5)/5;p.push(...arc(c+w*.36*Math.cos(q),t-w*.5+w*.36*Math.sin(q),w*.15,w*.15,q-1.3,q+1.3,3))}return p}
 if(type==='round'||type==='moon')return arc(c,v+h/2,Math.min(w,h)/2,Math.min(w,h)/2,0,Math.PI*2,14).slice(0,-1)
 return [...foot,[b,t],[a,t]]
}
const sizes={french:[1.05,2.3],casement:[.95,1.5],cross:[1.1,1.55],sash:[.98,1.75],arched:[1,1.8],pointed:[.95,1.95],ogee:[.9,2.1],horseshoe:[.9,1.6],lattice:[1.05,1.35],shoji:[1.5,1.6],tall:[.8,2.1],round:[1.05,1.3],slot:[.5,.8],shutter:[1,1.9],fanlight:[1.1,2.3],qamariya:[.85,1.75],cusped:[.95,1.75],small:[.6,.75]}
export function pane(F,c,v,type,s,{scale=1,k=0}={}){
 let [w,h]=sizes[type]??sizes.casement;w=Math.min(w*scale,s.span*.74);h=Math.min(h,s.room-.35)*Math.min(1,scale)
 const {has,trim,surround}=s,o=opening(type,c,w,v,h),fine=s.fine>0,plain=s.fine<0,d=s.d??0
 const shut=has('shutters')&&!['round','lattice','shoji'].includes(type)||type==='shutter',jamb=has('dressed')?.17:.02,sw=Math.min(w*.5,(s.span-w)/2-.03-jamb)
 const deep=(s.recess===false?0:F.view.hole?.(F,o,.15,d,s.wall))??0,g=d-deep
 if(has('dressed'))dress(F,c,w,v,h,s,{d})
 else if(surround!==undefined)F.later(1,()=>F.poly(opening(type==='casement'&&s.kind!=='frame'?'segment':type,c,w+.26,v-.04,h+.17),surround,{d,w:.7,merge:true,ring:deep?o:undefined}))
 F.later(2,()=>F.poly(o,type==='shoji'?0xf2ead6:glass,{d:g,w:1,merge:true,m:type==='shoji'?undefined:'glass'}))
 if(!F.view.solid&&!plain&&type!=='shoji'&&type!=='round')F.later(3,()=>F.poly([[c-w/2,v+h*(o.length>4?.62:.86)],[c+w/2,v+h*(o.length>4?.62:.86)],...o.slice(2)],dusk,{d,line:null}))
 const bar=mix(trim,0xffffff,s.pale?.75:.1),bars=[],top=v+h*(o.length>4?.66:.72)
 if(type==='lattice'||type==='shoji'||type==='horseshoe'||type==='cusped'){for(let i=1;i<(fine?6:4);i++)bars.push([[c-w/2+w*i/(fine?6:4),v],[c-w/2+w*i/(fine?6:4),v+h*(type==='horseshoe'||type==='cusped'?.7:1)]]);for(let i=1;i<3;i++)bars.push([[c-w/2,v+h*i/3],[c+w/2,v+h*i/3]])}
 else if(type==='sash'){bars.push([[c-w/2,v+h/2],[c+w/2,v+h/2]]);if(fine||s.pale&&!plain)bars.push([[c-w/6,v],[c-w/6,v+h]],[[c+w/6,v],[c+w/6,v+h]]);if(fine)bars.push([[c-w/2,v+h*.25],[c+w/2,v+h*.25]],[[c-w/2,v+h*.75],[c+w/2,v+h*.75]])}
 else if(type!=='slot'&&type!=='round'){bars.push([[c,v],[c,v+h*(o.length>4?.95:1)]],[[c-w/2,top],[c+w/2,top]]);if(fine||type==='cross')bars.push([[c-w/2,v+h*.36],[c+w/2,v+h*.36]])}
 else if(type==='round')bars.push([[c-w/2,v+h/2],[c+w/2,v+h/2]],[[c,v],[c,v+h]])
 F.later(4,()=>{for(const b of bars)F.line(b,{d:g,color:bar,w:Math.max(1,.055*F.view.pixel)});F.line([...o,o[0]],{d:g,color:bar,w:Math.max(1.1,.075*F.view.pixel)})})
 if(type==='fanlight'||type==='qamariya')F.later(4,()=>{for(let i=0;i<4;i++)F.poly(arc(c,v+h-w/2,w*.44,w*.44,Math.PI*(i+.08)/4,Math.PI*(i+.92)/4,2).concat([[c,v+h-w/2]]),[0xd2703c,0x4f8a6b,0xd9b04a,0x4a78a8][i],{d:g,line:null})})
 if(shut)F.later(5,()=>{for(const q of [-1,1]){const a=c+q*(w/2+jamb),b=c+q*(w/2+jamb+sw),planks=has('braced')?'planks':'louvre';if(F.view.solid?.level===0)F.box(Math.min(a,b),v,Math.max(a,b),v+h*(o.length>4?.86:1),d,d+.06+(jamb>.1?.03:0),trim,{m:planks});else F.rect(Math.min(a,b),v,Math.max(a,b),v+h*(o.length>4?.86:1),trim,{d:d+.05,w:.9,merge:true,m:planks});if(has('braced')){brace(F,Math.min(a,b),Math.max(a,b),v,v+h*(o.length>4?.86:1),trim,d,q);continue}if(fine&&!F.view.solid)for(let i=1;i<9;i++)F.line([[Math.min(a,b)+.05,v+h*i/10],[Math.max(a,b)-.05,v+h*i/10]],{d:d+.05,color:mix(trim,ink,.35),w:.7})}})
 if(has('pediments')&&k%2===0&&surround!==undefined)F.later(5,()=>F.poly([[c-w/2-.22,v+h+.16],[c+w/2+.22,v+h+.16],[c,v+h+.5]],surround,{d:d+.08,w:.9}))
 if(has('lintel')&&surround!==undefined)F.later(5,()=>F.rect(c-w/2-.2,v+h+.1,c+w/2+.2,v+h+.32,surround,{d:d+.06,w:.9}))
 if(!plain&&has('keystones')&&surround!==undefined)F.later(5,()=>F.poly([[c-.1,v+h],[c+.1,v+h],[c+.16,v+h+.3],[c-.16,v+h+.3]],surround,{d:d+.06,w:.8}))
 if(has('carved')||has('lace')&&s.kind!=='brick'&&s.kind!=='stone')F.later(5,()=>{F.poly([[c-w/2-.2,v+h+.12],[c+w/2+.2,v+h+.12],[c+w/2+.05,v+h+.34],[c,v+h+.52],[c-w/2-.05,v+h+.34]],s.lace,{d:d+.05,w:.8});if(has('carved'))F.rect(c-w/2-.2,v-.34,c+w/2+.2,v-.1,s.lace,{d:d+.05,w:.8})})
 if(!['french','shoji','slot','round'].includes(type)&&s.kind!=='log')F.later(5,()=>plain?F.line([[c-w/2-.14,v-.06],[c+w/2+.14,v-.06]],{d:d+.1,color:mix(surround??trim,ink,.35),w:1.6}):F.box(c-w/2-.14,v-.12,c+w/2+.14,v-.02,d,d+.16,surround??trim,{w:.8}))
 if(has('grilles')&&k%2===0)F.later(6,()=>{F.box(c-w/2-.1,v-.1,c+w/2+.1,v,d,d+.26,iron,{w:.6});for(let i=0;i<5;i++)F.line([[c-w/2+w*i/4,v],[c-w/2+w*i/4,v+h*.98]],{d:d+.25,color:iron,w:1.1});F.line([[c-w/2,v+h*.98],[c+w/2,v+h*.98]],{d:d+.25,color:iron,w:1.3})})
 if(has('flowers')&&k%3!==1||noise(c,v,s.seed)<.18&&s.garnish)F.later(7,()=>{F.box(c-w/2,v-.2,c+w/2,v-.03,d+.03,d+.24,timber,{w:.7});flowers(F,c-w/2,c+w/2,v+.02,d+.2,s.bloom,Math.round(noise(c,v)*99))})
 return {w,h}
}
export function flowers(F,a,b,v,d,color,k){
 if(F.view.solid)return F.view.tufts(F,a,b,v,d-.08,color,k)
 const n=Math.max(3,Math.round((b-a)/.2)),p=[[a,v-.05]]
 for(let i=0;i<=n;i++)p.push([lerp(a,b,i/n),v+.1+.13*noise(i,k,2)])
 p.push([b,v-.05]);F.poly(p,leaf,{d,w:.7})
 for(let i=0;i<n;i++)F.poly(arc(lerp(a,b,(i+.5)/n),v+.06+.12*noise(i,k,5),.055,.055,0,5.2,4),color,{d,line:null,merge:true})
}
export function doorway(F,c,v,type,s,{h=2.25}={}){
 const {has,surround}=s,fine=s.fine>0,w=type==='double'||type==='sliding'?1.45:type==='moon'?1.8:type==='lattice'?1.6:1.02,color=s.door,d=0
 const shape=type==='double'&&has('arcadeDoor')?'arched':['arched','horseshoe','pointed','cusped','moon','fan'].includes(type)?type:'rect'
 const tall=shape==='fan'||shape==='arched'?h+.45:h,o=opening(shape,c,w,v,tall)
 const deep=F.view.hole?.(F,o,.2,0,s.wall)??0,inside=(layer,draw)=>F.later(layer,()=>{F.shift=-deep;draw();F.shift=0})
 if(has('dressed'))dress(F,c,w,v,tall,s,{arched:shape==='arched'})
 else F.later(1,()=>F.poly(opening(shape,c,w+.4,v,tall+.2),surround??mix(s.trim,0xffffff,.2),{d:.04,w:1,ring:deep?o:undefined}))
 inside(2,()=>F.poly(o,shape==='fan'?glass:color,{d,w:1.1,m:shape==='fan'?'glass':'planks'}))
 const dark=mix(color,ink,.35),pale=mix(color,0xffffff,.22),leaves=['double','sliding','lattice','horseshoe','moon'].includes(type)||shape==='pointed'?2:1
 inside(3,()=>{
  if(shape==='fan'){F.rect(c-w/2,v,c+w/2,v+h-.1,color,{w:1});for(let i=1;i<4;i++)F.line([[c,v+h],[c+w*.48*Math.cos(Math.PI*i/4),v+h+w*.48*Math.sin(Math.PI*i/4)]],{color:0xf6f0e2,w:1.2})}
  if(type==='moon')return F.poly(opening('moon',c,w*.8,v+.2,tall-.4),dusk,{w:.8})
  for(let i=0;i<leaves;i++){
   const a=c-w/2+w*i/leaves+.1,b=c-w/2+w*(i+1)/leaves-.1,top=v+(shape==='rect'?h-.14:h*.72)
   if(type==='sliding'||type==='lattice'){for(let q=1;q<(fine>0?6:4);q++)F.line([[lerp(a,b,q/(fine?6:4)),v+.5],[lerp(a,b,q/(fine?6:4)),top]],{color:pale,w:1});F.line([[a,v+.5],[b,v+.5]],{color:pale,w:1.2});continue}
   if(type==='glass')F.rect(a,v+h*.42,b,top,glass,{w:.8,m:'glass'});else F.rect(a,v+h*.5,b,top,pale,{w:.7})
   if(type==='dutch')F.line([[c-w/2,v+h*.5],[c+w/2,v+h*.5]],{w:2})
   F.rect(a,v+.16,b,v+h*.38,type==='glass'?pale:mix(color,0xffffff,.12),{w:.7})
  }
  if(leaves===2)F.line([[c,v],[c,v+tall*(shape==='rect'?1:.96)]],{color:dark,w:1.2})
  F.poly(arc(c+(leaves===2?.12:w*.34),v+h*.46,.045,.045,0,5.2,5),0xd8b25a,{w:.5})
  if(has('tiles')&&shape==='horseshoe')F.line(opening('horseshoe',c,w+.2,v,tall+.1).slice(2),{color:0x2f7d8a,w:.13*F.view.pixel})
  if(has('studs'))for(let i=0;i<8;i++)F.poly(arc(c-w*.35+w*.7*(i%4)/3,v+.5+(i>3?.7:0),.03,.03,0,5,4),0xd8b25a,{line:null})
 })
 return w
}

// Dressed stone: no two blocks have quite the same grey.
const dressing=(s,i,j)=>mix(s.surround,[ink,0xffffff,0xa9895f][Math.floor(noise(i,j,s.seed)*3)],.03+.13*noise(j,i,s.seed+3))
// Long and short blocks around an opening, under a lintel or an arch.
function dress(F,c,w,v,h,s,{d=0,arched=false}={}){
 const straight=arched?h-w/2:h,n=Math.max(2,Math.round(straight/.38)),step=straight/n,key=Math.round(c*13+v*7)
 F.later(1,()=>{
  for(const q of [-1,1])for(let i=0;i<n;i++){const a=c+q*w/2,b=c+q*(w/2+(i%2?.16:.31));F.rect(Math.min(a,b),v+i*step+.01,Math.max(a,b),v+(i+1)*step-.01,dressing(s,i+key,q+2),{d:d+.03,w:.6,merge:true})}
  if(!arched)return F.rect(c-w/2-.34,v+h,c+w/2+.34,v+h+.32,dressing(s,key,9),{d:d+.035,w:.7})
  const at=(r,t)=>[c+r*Math.cos(t),v+straight+r*Math.sin(t)],m=7
  for(let i=0;i<m;i++){const a=Math.PI*(i+.03)/m,b=Math.PI*(i+.97)/m,r=w/2,R=r+(i===3?.4:.31);F.poly([at(r,a),at(R,a),at(R,b),at(r,b)],dressing(s,i,key),{d:d+.03,w:.6,merge:true})}
 })
}
// Corner stones, laid long and short in turn.
function quoins(F,u0,u1,H,s,right=true){
 for(const [u,q] of right?[[u0,1],[u1,-1]]:[[u0,1]])for(let z=.02,i=0;z<H-.2;z+=.35,i++){const b=u+q*((i+(u0===u))%2?.56:.36);F.rect(Math.min(u,b),z,Math.max(u,b),Math.min(H-.02,z+.33),dressing(s,i,q+5),{d:.035,w:.7,merge:true})}
}
// A few stones show where the lime has worn thin.
function worn(F,a,b,v0,v1,s,n){
 for(let k=0;k<n;k++){
  const u=lerp(a,b,noise(k,s.seed,21)),v=lerp(v0,v1,noise(k,s.seed,22)**1.6)
  for(let i=0;i<2+Math.floor(noise(k,s.seed,23)*3);i++){
   const w=.24+.2*noise(i,k,24),h=.15+.09*noise(i,k,25),x=u+(i%2?.36:0)-w/2+.05*noise(k,i),y=v+Math.floor(i/2)*.26
   if(x>a-.3&&x+w<b+.3&&y>v0&&y+h<v1)F.poly([[x+w*.08,y],[x+w*.85,y+h*.04],[x+w,y+h*.45],[x+w*.88,y+h*.96],[x+w*.2,y+h],[x,y+h*.6]],dressing(s,i,k),{d:.012,w:.6,merge:true})
  }
 }
}
// Two rails and a brace hold the planks of a shutter.
function brace(F,a,b,v0,v1,color,d,q){
 if(F.view.solid?.level>0)return
 const c=mix(color,0xffffff,.13),o={d:d+(F.view.solid?.095:.06),w:.7,merge:true},y0=v0+(v1-v0)*.16,y1=v1-(v1-v0)*.16,t=.09,[p,r]=q<0?[a+.03,b-.03]:[b-.03,a+.03]
 F.rect(a+.03,y0-t/2,b-.03,y0+t/2,c,o);F.rect(a+.03,y1-t/2,b-.03,y1+t/2,c,o)
 const z=[[p,y0+t*.5],[p,y0+t*1.6],[r,y1-t*.5],[r,y1-t*1.6]];F.poly(q<0?[z[0],z[3],z[2],z[1]]:[z[0],z[1],z[2],z[3]],c,o)
}

// Wall finishes stay sparse, the way a draughtsman suggests a material.
function finish(F,a,b,v0,v1,s){
 if(F.view.solid)return
 const {kind,wall,fine,has,seed}=s,dark=mix(wall,ink,.2),pale=mix(wall,0xffffff,.45),line=(p,color=dark,w=.7)=>F.line(p,{color:tint(color,F.light,.1),w})
 const area=(b-a)*(v1-v0)*(fine<0?.45:1),scatter=(n,draw)=>{for(let i=0;i<n;i++)draw(lerp(a,b,noise(i,seed,1)),lerp(v0,v1,noise(i,seed,2)),noise(i,seed,3))}
 const cut=(u,l)=>[u,Math.min(b,u+l)]
 if(has('tiledfront')){
  const g=fine>0?.32:.5,c=mix(wall,0xffffff,.5),e=mix(wall,ink,.3)
  for(let u=a+g;u<b;u+=g)line([[u,v0],[u,v1]],c,.8);for(let v=v0+g;v<v1;v+=g)line([[a,v],[b,v]],c,.8)
  for(let i=0,u=a+g/2;u<b;u+=g,i++)for(let j=i%2,v=v0+g/2+(i%2)*g;v<v1;v+=2*g)F.poly([[u-g*.24,v],[u,v-g*.24],[u+g*.24,v],[u,v+g*.24]],e,{line:null,merge:true})
  return
 }
 if(kind==='ashlar'){for(let v=v0+.42,r=0;v<v1;v+=fine>0?.42:.6,r++){line([[a,v],[b,v]],mix(wall,ink,.13));for(let u=a+.5+(r%2)*.6;u<b;u+=1.2)if(noise(u,v,seed)<.6)line([[u,v],[u,Math.min(v1,v+(fine>0?.42:.6))]],mix(wall,ink,.13))}return}
 if(kind==='brick'){
  if(fine>0){for(let v=v0+.24;v<v1;v+=.24)line([[a,v],[b,v]],mix(wall,0xf4e8d4,.28),.6);scatter(area*7,(u,v,r)=>{const y=v0+Math.floor((v-v0)/.24)*.24;F.rect(u,y+.02,Math.min(b,u+.3),Math.min(v1,y+.22),mix(wall,r<.5?ink:0xf0b080,.16),{line:null,merge:true})})}
  else scatter(area*2.2,(u,v,r)=>{const [p,q]=cut(u,.3+r*.7),y=v0+Math.round((v-v0)/.2)*.2;if(y<v1)line([[p,y],[q,y]],r<.55?dark:pale,.9)})
  return
 }
 if(kind==='stone'||kind==='quebec'){scatter(area*(fine>0?3.4:1.5),(u,v,r)=>{const w=.22+r*.34,h=.16+r*.14;if(u+w<b&&v+h<v1)F.poly([[u,v+h*.2],[u+w*.3,v],[u+w*.9,v+h*.1],[u+w,v+h*.7],[u+w*.6,v+h],[u+w*.1,v+h*.85]],mix(wall,r<.4?ink:r<.7?0xffffff:0xb08a5a,.13),{line:mix(wall,ink,.3),w:.6,merge:true})});return}
 if(kind==='board'||has('boards')){for(let v=v0+.22;v<v1;v+=fine>0?.2:fine<0?.6:.34)line([[a,v],[b,v]],dark);return}
 if(kind==='log'||has('logs')){for(let v=v0+.3;v<v1;v+=.32){line([[a,v],[b,v]],mix(wall,ink,.4),1.3);line([[a,v+.1],[b,v+.1]],pale,.6)}return}
 if(kind==='frame'&&!has('posts')){return}
 scatter(area*.5,(u,v,r)=>{const [p,q]=cut(u,.15+r*.5);line([[p,v],[q,v+.03]],r<.5?dark:pale,.7)})
}
function timbering(F,a,b,floors,s){
 const c=s.trim,t=.17
 for(let f=0;f<floors.length;f++){
  const [v0,v1]=floors[f];if(f===0&&!s.allTimber)continue
  const n=s.bays,span=(b-a)/n
  F.beam([[a,v0+.09],[b,v0+.09]],c,t+.05);F.beam([[a,v1-.08],[b,v1-.08]],c,t)
  for(let i=0;i<=n;i++)F.beam([[a+span*i+(i?i===n?-.09:0:.09),v0],[a+span*i+(i?i===n?-.09:0:.09),v1]],c,t)
  for(let i=0;i<n;i++){const u=a+span*i;F.beam([[u,v0+.85],[u+span,v0+.85]],c,t*.75);if((i+f+s.seed)%2===0){F.beam([[u+.1,v0],[u+span/2,v0+.85]],c,t*.75);F.beam([[u+span-.1,v0],[u+span/2,v0+.85]],c,t*.75)}else{F.beam([[u+span/2,v0],[u+span/2,v0+.85]],c,t*.75)}}
 }
}

// Roofs. Quads run eave left, eave right, ridge right, ridge left.
export function slope(view,q,cover,color,{edge=true,fine=0}={}){
 if(view.solid)return view.slab(q,cover,color,edge)
 if(!view.faces(q))return
 const light=view.shade(q),dark=tint(mix(color,ink,.32),light),pale=tint(mix(color,0xffffff,.35),light),[a,b,c,d]=q,dist=(p,r)=>Math.hypot(...p.map((v,k)=>v-r[k]))
 view.poly(q,{fill:tint(color,light),w:1.2})
 const L=Math.max(dist(a,b),dist(c,d)),S=dist(a,d),up=(t,s0=0,s1=1)=>[mid(mid(a,b,t),mid(d,c,t),s0),mid(mid(a,b,t),mid(d,c,t),s1)],over=(s,t0=0,t1=1)=>[mid(mid(a,d,s),mid(b,c,s),t0),mid(mid(a,d,s),mid(b,c,s),t1)]
 const line=(p,color=dark,w=.8)=>view.line(p,{stroke:color,w}),g=fine>0?.55:fine<0?1.5:1
 if(['pantile','kawara'].includes(cover)){const n=Math.min(40,Math.round(L/(.42*g)));for(let i=1;i<n;i++)line(up(i/n),i%3?dark:pale,.8);if(fine>0)for(let i=1;i<S/.5;i++)line(over(i*.5/S),dark,.4)}
 else if(['zinc','tin'].includes(cover)){const n=Math.min(24,Math.round(L/(.75*g)));for(let i=1;i<n;i++)line(up(i/n),dark,1)}
 else if(['slate','tile','shingle'].includes(cover)){
  const n=Math.min(22,Math.max(2,Math.round(S/(.42*g))));for(let i=1;i<n;i++)line(over(i/n),dark,.7)
  const m=Math.round(L*S*(fine>0?1.6:fine<0?.3:.7));for(let i=0;i<m;i++){const r=Math.floor(noise(i,L,1)*n),t=noise(i,L,2);line(up(t,r/n,(r+1)/n),i%4?dark:pale,.7)}
 }else if(cover==='thatch'||cover==='sod'){
  const m=Math.round(L*S*(fine>0?3:fine<0?.8:1.5)),green=tint(0x7f9a52,light)
  if(cover==='sod')view.poly(q,{fill:green,w:1.2})
  for(let i=0;i<m;i++){const t=noise(i,L,1),r=noise(i,L,2)*.9;line(up(t,r,Math.min(1,r+.07+.06*noise(i,L,3))),i%3?dark:pale,.9)}
  if(cover==='thatch'){line(over(.93),dark,1.4);line(over(.03),dark,1.6)}
 }else{const m=Math.round(L*S*.35);for(let i=0;i<m;i++){const t=noise(i,L,1),r=noise(i,L,2);line(over(r,t,Math.min(1,t+.02)),i%2?dark:pale,1)}}
 if(edge)view.line([a,b],{stroke:ink,w:2.2})
}
const profiles={
 stepped:r=>{const p=[[0,0]],n=5;for(let i=0;i<n;i++){p.push([.5*i/n+.0,r*(i+.7)/n*.98]);p.push([.5*(i+1)/n-(i===n-1?.06:0),r*(i+.7)/n*.98])}p.push([.44,r*1.1]);return p},
 bell:r=>[[0,0],[0,r*.12],[.08,r*.17],[.13,r*.3],[.16,r*.5],[.24,r*.6],[.27,r*.72],[.3,r*.9],[.4,r*1.02],[.5,r*1.06]],
 neck:r=>[[0,0],[0,r*.1],[.1,r*.14],[.2,r*.3],[.25,r*.52],[.3,r*.56],[.3,r*.98],[.27,r*1.02],[.4,r*1.13],[.5,r*1.18]],
 spout:r=>[[0,0],[0,r*.08],[.4,r*.86],[.4,r*1.02],[.36,r*1.02],[.36,r*1.1],[.5,r*1.14]],
 crown:r=>[[0,0],[0,r*.55],[.2,r*.55],[.28,r*.8],[.36,r],[.5,r*1.06]],
 crest:r=>[[0,0],[0,r*.35],[.1,r*.42],[.2,r*.36],[.3,r*.6],[.4,r*.9],[.5,r]],
 gable:r=>[[0,0],[.5,r]]
}
// Scrolled gables are cut twice at the corners, which rounds them.
const round=p=>{for(let k=0;k<2;k++)p=[p[0],...p.slice(1,-1).flatMap((q,i)=>[mid(p[i],q,.75),mid(q,p[i+2],.25)]),p.at(-1)];return p}
export const profile=(form,r)=>{let p=(profiles[form]??profiles.gable)(r);if(['bell','crest'].includes(form))p=round(p);return [...p,...p.slice(0,-1).reverse().map(([u,v])=>[1-u,v])]}

const rises={mansard:3.5,tower:3.4,flat:0,parapet:0,crenel:0,crest:0,chhatri:0,horsehead:1.9,barrel:0,shed:1.6}
export function house(style,k,{x=0,fine=0,width,depth=11,storeys,form,villa=false,features=[],y=0,base,reach=0,sides=[false,false],rear=true,run=0,...own}={}){
 const v=own.variant??style.variants[k],b=style.build,kind=v.kind??b.kind,all=[...b.details,...(v.details??[])],details=new Set([...(villa?all.filter(d=>!['garden','jetty','hoist','signs','laundry','railings'].includes(d)):all),...features])
 let bays=villa?Math.max(2,Math.round(width/3)):v.bays;const narrow=['neck','bell','spout','stepped'].includes(v.form)
 const total=width??bays*(['arcade','shop'].includes(v.ground)?1.95:narrow?1.7:1.85)+.9,f=storeys??v.storeys,roof=form??v.form
 // A low wing leans on a free gable where the plot is long enough.
 const free=[0,1].map(s=>villa||sides[s]),wing=details.has('penty')&&total>8.4&&roof==='eaves'?free[1]?1:free[0]?0:-1:-1,aside=wing<0?0:Math.min(3.8,Math.max(2.6,total*.23)),w=total-aside
 if(wing===0)x+=aside
 if(wing>=0)bays=Math.min(bays,Math.max(2,Math.round(w/2.8)))
 const ground=v.ground==='arcade'||v.ground==='shop'?3.6:3.05,room=style.build.kind==='ashlar'||['havana','barcelona','vienna'].includes(style.id)?3.25:2.85
 const lift=base??(villa?.35:{stoop:1.35,straight:details.has('balcony')&&details.has('crown')?.45:1.1,spiral:.45,curved:.45,step:.32,side:.15}[v.steps]??.12)
 const floors=[[lift,lift+(villa?2.9:ground)]];for(let i=1;i<f;i++)floors.push([floors.at(-1)[1],floors.at(-1)[1]+(i===f-1&&f>4?2.55:room)])
 const H=floors.at(-1)[1]+(roof==='flat'||roof==='parapet'?.25:.1),pitch=b.rise
 const across=['gable','bell','stepped','neck','spout','gambrel','crown'].includes(roof)
 const span=across?w:Math.max(depth,reach),R=rises[roof]??Math.max(.9,Math.min(villa?6:7.5,span*pitch*(across?1.15:.85)))
 const wall=rgb(v.wall),trim=rgb(v.trim),pale=(style.id.startsWith('england')||['england','amsterdam','brownstone','edinburgh','brique','flamand','stockholm','fjord','red','maritime','painted','prairie','cottage','plateau','montreal'].includes(style.id))&&((trim>>16&255)+(trim>>8&255)+(trim&255)>420)
 const lace=mix(((trim>>16&255)+(trim>>8&255)+(trim&255))>380?trim:0xf4ecd8,0xffffff,.25)
 const surround=details.has('dressed')?kind==='stone'?mix(wall,0xffffff,.4):0xb7aa95:['frame','log'].includes(b.kind)?undefined:b.kind==='board'?lace:['montreal'].includes(style.id)?0xd9cdb6:b.kind==='brick'?mix(trim,0xf0e2c4,.7):details.has('whitewash')?undefined:mix(wall,0xffffff,.42)
 const color=own.color??rgb(v.roof),cover=own.cover??b.cover
 // Gables that carry a chimney: every free one, and one for each party wall
 // unless two low homes share a roof, the way a longere grew room by room.
 const ends=details.has('gablestack')&&roof==='eaves'?[free[0],free[1]||own.party!==false]:null
 const h={style,v,k,x,y,w,D:depth,sides,rear,run,awning:own.awning,H,R,floors,bays,roof,across,cover,color,wall,trim,door:rgb(v.door),surround,pale,lace,kind,ends,wide:total,ridge:details.has('redridge')?0xb4623f:mix(color,ink,.25),fine,villa,lift,seed:k*7+style.id.length*3+style.id.charCodeAt(0),
  has:d=>details.has(d),span:(w-.7)/bays,room:2.85,garnish:['paris','provence','ligure','rome','venice','alsace','south','shophouse','creole','vienna'].includes(style.id),bloom:[0xc8414a,0xd8688a,0xe0a04a,0xb04a90,0xe8e0d0][k%5],overhang:villa||!narrow?{alpine:1.1,bavaria:1,hanok:.9,istanbul:.8,basque:.8,jp:.7,okinawa:.9,westcoast:.8,tuscan:.6,breton:.18}[style.id]??.38:.05}
 if(wing>=0){
  const deep=depth*.64,a=h.annex={...h,x:wing?x+w:x-aside,y:y+depth*.2,w:aside,D:deep,H:2.6,R:R*deep/depth,floors:[[.12,2.5]],bays:1,span:aside-.7,wing,ends:[wing===0,wing===1],low:true,rear:false,sides:[wing===0,wing===1],doorAt:null,annex:null,v:{...v,ground:'blind',steps:'none'}}
  a.has=d=>!['lucarnes','skylights','chimneys','dormers'].includes(d)&&details.has(d)
 }
 return h
}
const front=(view,h)=>new Face(view,(u,v,d)=>[h.x+u,h.y-d,v],h.w),rear=(view,h)=>new Face(view,(u,v,d)=>[h.x+h.w-u,h.y+h.D+d,v],h.w)
const left=(view,h)=>new Face(view,(u,v,d)=>[h.x-d,h.y+h.D-u,v],h.D),right=(view,h)=>new Face(view,(u,v,d)=>[h.x+h.w+d,h.y+u,v],h.D)
const cameraSide=(view,h)=>{if(view.solid)return 1;const e=view.eye?view.eye[1]:-view.f[1]*1e4;return e<h.y+h.D/2?1:-1}

// The medium silhouette retains side and yard openings with a sash bar and
// lighting, but not individual recessed surrounds on walls that are often
// occluded by another house. Close meshes and the drawn plates are unchanged.
function mediumOpening(F,c,lo,hi,span,h,door=false){
 const w=Math.min(door?1.02:.95,span*.72),a=c-w/2,b=c+w/2,v=lo+(door?.05:.85),top=Math.min(hi-.28,v+(door?2.15:1.55))
 if(top-v<.3||w<.25)return
 F.rect(a-.09,v-.05,b+.09,top+.09,h.surround??h.lace,{d:.02,w:.7})
 F.rect(a,v,b,top,door?h.door:glass,{d:.045,m:door?'planks':'glass'})
 if(!door)F.line([[a,(v+top)/2],[b,(v+top)/2]],{d:.07,color:h.trim,w:.055*F.view.pixel})
}
function shell(view,h){
 for(const [side,F] of [left(view,h),right(view,h)].entries()){
  if(!F.visible)continue
  F.rect(0,0,h.D,h.H,h.wall,{m:'wall'});finish(F,.05,h.D-.05,.1,h.H-.05,{...h,fine:0})
  if(h.ends){if(h.villa||h.sides[side])gableWindows(F,h,side)}
  else if(h.villa||h.sides[side]){(h.has('stonebase')||h.has('jetty')&&!h.villa)&&F.rect(0,0,h.D,h.floors[0][1],stone,{m:'stone'});if(!h.villa&&h.has('frame'))timbering(F,0,h.D,h.floors,{...h,bays:Math.max(2,Math.round(h.D/2.1)),allTimber:!h.has('jetty')});const n=Math.max(1,Math.round(h.D/(h.villa?3.4:2.7)));for(const [f,[v0,v1]] of h.floors.entries())for(let i=0;i<n;i++)if(h.villa||noise(i,f,h.seed,side)<.72){if(mediumEnglish(view,h))mediumOpening(F,h.D*(i+.5)/n,v0,v1,h.D/n,h);else pane(F,h.D*(i+.5)/n,v0+.9,h.v.window==='french'?'casement':h.v.window,{...h,span:h.D/n,room:v1-v0-.6},{k:i+1})}F.flush()}
 }
}
// A gable with a chimney has few windows: the flue takes the middle.
function gableWindows(F,h,side){
 const n=side*2+h.seed,at=noise(n,3)<.5?.25:.75
 if(h.has('quoins'))quoins(F,0,h.D,h.H,h)
 if(h.has('worn'))worn(F,h.D*.43,h.D*.57,.15,h.H-.3,h,3)
 if(!h.low||h.D>4.2)for(const [f,[v0,v1]] of h.floors.entries())if(h.annex&&side===h.annex.wing)continue;else if(f||noise(n,4)<.8)pane(F,h.D*(f%2?1-at:at),v0+.95,h.low?'casement':'casement',{...h,has:d=>d!=='shutters'&&h.has(d),span:h.D/2.4,room:v1-v0-.6,garnish:false},{k:1,scale:h.low?.8:.92})
 F.flush()
}
// A plate of masonry of any outline: its front, its back and its thickness.
function prism(F,p,d0,d1,color,{m,front=true,back=true,skip=()=>false}={}){
 const {view}=F,n=p.length,put=(q,o={})=>{if(view.faces(q))view.poly(q,{fill:tint(color,view.shade(q)),w:.9,...(view.solid?{raw:color,m}:{}),...o})}
 if(back)put(p.map(([u,v])=>F.at(u,v,d0)).reverse())
 for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];if(!skip(a,b))put([F.at(...b,d1),F.at(...a,d1),F.at(...a,d0),F.at(...b,d0)])}
 if(front&&F.visible)F.poly(p,color,{d:d1,w:1.1,m})
}
// The gable climbs above the slates as a low parapet and runs into a chimney as
// broad as the hearth below: that profile is what tells a longere from afar.
function gable(view,h,side,beyond){
 // A drawing paints what the ridge hides before the slates, the rest after.
 const F=side?right(view,h):left(view,h),{D,H,R,wall}=h,m=D/2,o=h.overhang,drop=o*.55,pitch=(R+drop)/(m+o),line=u=>H+R-pitch*Math.abs(u-m)
 const raised=h.has('raking'),mason=h.has('granitestack')?h.surround:wall,s=Math.min(1.1,Math.max(.68,D*.125)),T=H+R+(raised?1.25:1.45),up=.3,E=o+.05,low=H-drop-.16,thick=.34,deep=.82
 const X=(a,b)=>side?[h.x+h.w-b,h.x+h.w-a]:[h.x+a,h.x+b],Y=(a,b)=>[h.y+m+a,h.y+m+b],cap=mix(h.has('granitestack')?h.surround:0x73767a,ink,.08)
 const away=(side?1:-1)*cameraSide(view,h),hidden=a=>view.solid?true:(a[0]-m)*away>-.01===!!beyond
 if(raised){
  // Inside faces stand on the roof, never below it.
  for(const q of [-1,1])if(hidden([m+q])){const e=m+q*(m+E),i=h.low?m:m+q*s,p=[[e,line(e)-.06],[i,line(i)-.06],[i,line(i)+up],[e,line(e)+up]].map(([u,v])=>F.at(u,v,-thick));const r=q<0?[...p].reverse():p;if(view.faces(r))view.poly(r,{fill:tint(wall,view.shade(r)),w:.9,...(view.solid?{raw:wall}:{})})}
 }
 if(!h.low&&!beyond){const b=line(m+s)-.1;prism(F,[[m-s,b],[m+s,b],[m+s*.93,T],[m-s*.93,T]],-deep,raised?0:.035,mason,{m:h.has('granitestack')?'stone':'wall',front:!raised,skip:(a,q)=>a[1]===b&&q[1]===b})}
 if(raised){
  const half=q=>h.low?[]:[[m+q*(s+.42),line(m+s+.42)+up],[m+q*(s+.12),line(m+s+.12)+up+.12],[m+q*s,line(m+s)+up+.5],[m+q*s*.93,T]]
  const p=[[0,H],[0,low-.24],[-E,low],[-E,line(-E)+up],...half(-1),...(h.low?[[m,H+R+up]]:[]),...half(1).reverse(),[D+E,line(-E)+up],[D+E,low],[D,low-.24],[D,H]].reverse()
  prism(F,p,-thick,0,wall,{m:'wall',back:false,front:!beyond,skip:(a,b)=>!view.solid&&!hidden([(a[0]+b[0])/2])||a[1]<=H&&b[1]<=H&&a[0]===b[0]&&(a[0]===0||a[0]===D)||a[1]===H&&b[1]===H||a[1]>=T-.01||b[1]>=T-.01})
  if(!view.solid&&F.visible&&!beyond)F.rect(.62,H-.07,D-.62,H+.07,wall,{line:null})
 }
 if(beyond)return
 if(!h.low&&F.visible&&!(h.annex&&side===h.annex.wing)&&(h.villa||h.sides[side])){pane(F,m+(noise(side,h.seed)<.5?-1:1)*Math.min(m*.48,s+.75),H+.35,'small',{...h,has:d=>d==='dressed'&&h.has(d),span:1.2,room:1.4},{k:1});F.flush()}
 if(h.low)return
 block(view,X(-.09,deep+.09),Y(-s-.07,s+.07),[T-.02,T+.13],cap,{w:.9})
 if(h.has('granitestack'))block(view,X(-.05,deep+.05),Y(-s-.03,s+.03),[T-.42,T-.24],mix(cap,0xffffff,.12),{w:.7})
 // The slate laid flat on two bricks keeps the rain out, or a clay pot does.
 if(noise(h.seed,side,8)<.5)for(let i=0;i<1+side;i++)block(view,X(deep/2-.13,deep/2+.13),Y(-.13-.3*side+i*.62,.13-.3*side+i*.62),[T+.13,T+.58],0xb9694a,{w:.7})
 else{for(const q of [-1,1])block(view,X(.12,deep-.12),Y(q*s*.6-.08,q*s*.6+.08),[T+.13,T+.33],mix(cap,0xffffff,.2),{w:.6});block(view,X(.02,deep-.02),Y(-s*.82,s*.82),[T+.33,T+.41],0x5b6067,{w:.7})}
}
// Roof windows lie in the slates.
function skylights(view,h,back){
 const {D,H,R,w}=h,o=h.overhang,drop=o*.55,run=D/2+o,rise=R+drop,L=Math.hypot(run,rise),c=run/L,n=rise/L
 const F=back?new Face(view,(u,v,d)=>[h.x+w-u,h.y+D+o-v*c+d*n,H-drop+v*n+d*c],w):new Face(view,(u,v,d)=>[h.x+u,h.y-o+v*c-d*n,H-drop+v*n+d*c],w)
 if(!F.visible)return
 const m=Math.max(1,Math.round(w/4.4))
 for(let i=0;i<m;i++){const u=w*(i+.5)/m+(noise(i,h.seed,back?1:2)-.5)*.8,v=L*(.4+.1*noise(i,h.seed,5));F.box(u-.44,v,u+.44,v+1.15,.05,.17,0x4b5157,{w:.8});F.rect(u-.34,v+.11,u+.34,v+1.04,glass,{d:.175,w:.7,m:'glass'})}
}
// Stone dormers rise straight from the wall and break the eave.
function lucarnes(view,h){
 const F=front(view,h);if(!F.visible)return
 const {H,R,D}=h,o=h.overhang,color=h.kind==='stone'?mix(h.surround,h.wall,.35):h.surround,back=z=>-(D/2)*(z-H)/R,d1=o+.07
 const n=Math.max(1,Math.min(5,Math.floor(h.w/2.7))),hw=Math.min(.86,h.w/n*.36),z0=H-.45,z1=H+1.25,tip=z1+hw*1.5
 for(let i=0;i<n;i++){
  const c=h.bays===n?.35+h.span*(i+.5):h.w*(i+.5)/n,dark=mix(h.color,ink,.12)
  F.box(c-hw+.07,H+.02,c+hw-.07,z1-.06,back(z1+.3),d1-.2,dark,{w:.8})
  for(const s of [-1,1]){const e=z1-.1,t=tip-.2,w=hw+.02,q=[F.at(c+s*w,e,s<0?back(e)-.1:d1-.2),F.at(c+s*w,e,s<0?d1-.2:back(e)-.1),F.at(c,t,s<0?d1-.2:back(t)-.1),F.at(c,t,s<0?back(t)-.1:d1-.2)];slope(view,q,'slate',h.color,{edge:false})}
  // Shoulders, raking stones and a blunt top.
  const p=[[c-hw,z0],[c+hw,z0],[c+hw,z1-.18],[c+hw+.09,z1-.12],[c+hw+.09,z1+.05],[c+.12,tip+.02],[c+.05,tip+.12],[c-.05,tip+.12],[c-.12,tip+.02],[c-hw-.09,z1+.05],[c-hw-.09,z1-.12],[c-hw,z1-.18]]
  prism(F,p,d1-.36,d1,color,{m:'stone'})
  if(!view.solid)for(let z=z0+.36,j=0;z<tip-.3;z+=.36,j++){const e=z<z1?hw:hw*(tip-z)/(tip-z1);F.line([[c-e,z],[c+e,z]],{d:d1,color:mix(color,ink,.3),w:.7});for(const u of j%2?[-.62,.62]:[-.9,0,.9])if(Math.abs(u)*hw<e-.1)F.line([[c+u*hw,z-.36],[c+u*hw,z]],{d:d1,color:mix(color,ink,.3),w:.7})}
  pane(F,c,H-.02,'casement',{...h,surround:mix(h.surround,0xffffff,.16),has:()=>false,garnish:false,span:hw*1.75,room:1.72,d:d1},{scale:.8,k:1});F.flush()
 }
}
export function roofing(view,h){
 const {x,y,w,D,H,R,roof,cover,color,fine}=h,o=h.overhang,X=x+w,o1=h.villa&&!h.ends?o*.8:0,s={fine},Q=(q,c=cover,k=color)=>slope(view,q,c,k,s)
 const wallPoly=p=>{if(view.faces(p))view.poly(p,{fill:tint(h.wall,view.shade(p)),w:1.1,...(view.solid?{raw:h.wall,m:'wall'}:{})})}
 const z=H,m=y+D/2,drop=o*.55
 if(['flat','parapet','crenel','crest','chhatri'].includes(roof)){
  const p=roof==='crenel'?.75:roof==='flat'?.4:.7,t=.28,floor=[[x,y,z],[X,y,z],[X,y+D,z],[x,y+D,z]]
  Q(floor,cover,cover==='gravel'?0xa8a294:color)
  const wall=(a,b,c,d,h1=p)=>block(view,[a,b],[c,d],[z-.02,z+h1],h.wall,{w:1,m:'wall'})
  const near=cameraSide(view,h)>0,F=()=>{if(roof==='crest'){const G=front(view,h),p=profile('crest',2).map(([u,v])=>[u*w,v+z]);if(view.solid)view.rim(G,p,-.3,0,h.lace);G.poly(p,h.wall,{d:0,w:1.2,m:'wall'});G.line(profile('crest',1.75).map(([u,v])=>[.12+u*(w-.24),v+z]),{color:h.lace,w:2})}else wall(x,X,y,y+t)},B=()=>wall(x,X,y+D-t,y+D)
  near?B():F();wall(x,x+t,y,y+D);wall(X-t,X,y,y+D)
  if(roof==='flat'&&cover==='gravel'){block(view,[x+w*.3,x+w*.3+1.5],[y+D*.55,y+D*.55+2],[z,z+1.6],mix(h.wall,0xffffff,.15));block(view,[x+w*.65,x+w*.65+.5],[y+D*.3,y+D*.3+.5],[z,z+1.1],0x9a5a44)}
  if(cover==='terrace'&&roof!=='chhatri'){const a=x+w*.18,b=x+w*.58,c=y+D*.5;if(h.k%2===0){block(view,[a,b],[c,c+2.6],[z,z+2.1],h.wall)}else{for(const i of [0,1])view.line([[a+i*(b-a),c,z],[a+i*(b-a),c,z+1.9]],{stroke:timber,w:1.6});view.line([[a,c,z+1.75],[b,c,z+1.75]],{stroke:iron,w:.8});for(let i=0;i<4;i++)view.poly([[a+(b-a)*(i+.15)/4,c,z+1.75],[a+(b-a)*(i+.85)/4,c,z+1.75],[a+(b-a)*(i+.85)/4,c,z+.9],[a+(b-a)*(i+.15)/4,c,z+.9]],{fill:[0xf6f0e2,0xd98a6a,0x8fb0c4,0xe5cf8f][i],w:.8})}}
  if(roof==='chhatri')for(const u of [.2,.8]){const cx=x+w*u,cy=y+1.3;for(const [i,j] of [[-1,1],[1,1],[-1,-1],[1,-1]])block(view,[cx+i*.6-.07,cx+i*.6+.07],[cy+j*.6-.07,cy+j*.6+.07],[z,z+1.8],h.wall,{w:.7});block(view,[cx-.9,cx+.9],[cy-.9,cy+.9],[z+1.8,z+1.95],h.wall,{w:.9});dome(view,cx,cy,z+1.95,.72,.95,mix(h.wall,0xffffff,.2))}
  near?F():B()
  if(roof==='crenel'){const G=near?front(view,h):rear(view,h);for(let u=.1;u<w-.3;u+=.62)G.box(u,z+p,u+.36,z+p+.42,-t,0,h.wall,{w:.8})}
  return
 }
 if(roof==='barrel'){const n=8,p=arc(x+w/2,z,w/2,w*.36,Math.PI,0,n);for(let i=0;i<n;i++){const [a,b]=[p[i],p[i+1]];Q([[a[0],y+D,a[1]],[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+D,b[1]]],'terrace',h.wall)}for(const F of [front(view,h),rear(view,h)])if(F.visible)F.poly(arc(w/2,z,w/2,w*.36,0,Math.PI,10),h.wall);return}
 if(roof==='cone'){for(const [u,q,r] of [[.24,.35,.24],[.72,.35,.24],[.48,.7,.26]])cone(view,x+w*u,y+D*q,z,w*r*.92,w*r*1.5,0xa59a86);return}
 if(h.across){
  const c=x+w/2,f=o,deep=y+D+(h.villa?o:0),eave=[x-o1,z-drop*(h.villa?1:0)],other=[X+o1,eave[1]]
  const near=cameraSide(view,h)>0,shaped=['stepped','bell','neck','spout','crown'].includes(roof),start=y-(shaped?0:f)
  const gableWall=F=>{if(!F.visible)return;const shape=F.back||!shaped?(roof==='gambrel'?[[0,0],[.18,R*.62],[.5,R],[.82,R*.62],[1,0]]:[[0,0],[.5,R],[1,0]]):profile(roof,R);const p=shape.map(([u,v])=>[u*w,v+z]);F.poly(p,h.wall,{m:'wall'});if(view.solid&&shaped&&!F.back)view.rim(F,p,-.32,0,h.kind==='brick'?h.surround:h.lace)
   if(h.has('frame')){F.beam([[0,z+.06],[w,z+.06]],h.trim,.2);for(const u of [.3,.5,.7])F.beam([[w*u,z],[w*u,z+R*(1-Math.abs(u-.5)*2)*.94]],h.trim,.15);F.beam([[w*.22,z+R*.42],[w*.78,z+R*.42]],h.trim,.15)}else if(!view.solid&&(h.kind==='board'||h.kind==='log'))for(let v=.3;v<R*.9;v+=.36)F.line([[w*.5*v/R+.1,z+v],[w-w*.5*v/R-.1,z+v]],{color:mix(h.wall,ink,.25),w:.7})
   const lit=h.kind==='brick'?h.surround:h.lace
   if(shaped&&!F.back){F.line(p,{color:tint(lit,F.light),w:.16*view.pixel});if(roof!=='crown')F.line([[w*.12,z+R*.18],[w*.88,z+R*.18]],{color:tint(lit,F.light),w:.1*view.pixel})}
   const n=R>4&&w>5?2:1;for(let i=0;i<n;i++){pane(F,w*(n===2?.36+.28*i:.5),z+.45,h.v.window==='french'||h.v.window==='shoji'?'casement':h.v.window,{...h,span:1.7,room:2.1},{scale:.72,k:1})}if(R>3.4)pane(F,w/2,z+R*.58,'small',{...h,has:d=>false,span:1.4,room:1.4},{k:1});F.flush()
   if(h.has('hoist')&&!F.back)F.later(1,()=>{F.box(w/2-.08,z+R*.86,w/2+.08,z+R*.98,0,.9,timber);F.line([[w/2,z+R*.86,.8],[w/2,z+R*.4,.8]],{w:.9})});F.flush()}
  const A=front(view,h),B=rear(view,h);B.back=true
  near?gableWall(B):gableWall(A)
  if(roof==='gambrel'){const a=[x+w*.18,z+R*.62],b=[X-w*.18,z+R*.62];Q([[eave[0],deep,eave[1]],[eave[0],start,eave[1]],[a[0],start,a[1]],[a[0],deep,a[1]]]);Q([[a[0],deep,a[1]],[a[0],start,a[1]],[c,start,z+R],[c,deep,z+R]]);Q([[other[0],start,other[1]],[other[0],deep,other[1]],[b[0],deep,b[1]],[b[0],start,b[1]]]);Q([[b[0],start,b[1]],[b[0],deep,b[1]],[c,deep,z+R],[c,start,z+R]])}
  else{Q([[eave[0],deep,eave[1]],[eave[0],start,eave[1]],[c,start,z+R],[c,deep,z+R]]);Q([[other[0],start,other[1]],[other[0],deep,other[1]],[c,deep,z+R],[c,start,z+R]])}
  near?gableWall(A):gableWall(B)
  if(!shaped){const F=near?A:B,d=f,q=[[eave[0]-x,eave[1]],[w/2,z+R],[other[0]-x,other[1]]];if(F.visible)F.line(q.map(([u,v])=>[u,v]),{d,color:tint(h.has('lace')||h.has('corners')?h.lace:mix(h.color,ink,.3),F.light),w:.2*view.pixel})}
  return
 }
 // Forms with the ridge along the street.
 const steep=roof==='mansard'||roof==='tower',raked=s=>h.ends?.[s]&&h.has('raking'),in0=raked(0)?.26:0,in1=raked(1)?.26:0,q=(ya,za,yb,zb,ia=0,ib=0)=>[[x+in0-(h.villa&&!ia?o1:0)+ia,ya,za],[X-in1+(h.villa&&!ia?o1:0)-ia,ya,za],[X-in1-ib+(h.villa&&!ib?o1:0),yb,zb],[x+in0+ib-(h.villa&&!ib?o1:0),yb,zb]],flip=([a,b,c,d])=>[b,a,d,c]
 const ends=pts=>{if(!raked(0))wallPoly(pts.map(([yy,zz])=>[x,yy,zz]).reverse());if(!raked(1))wallPoly(pts.map(([yy,zz])=>[X,yy,zz]))}
 const near=cameraSide(view,h)>0
 if(steep){
  const l=R*.76,i=1;ends([[y,z],[y+D,z],[y+D-i,z+l],[m,z+R],[y+i,z+l]])
  for(const side of near?[-1,1]:[1,-1]){const a=side>0?y:y+D,b=side>0?y+i:y+D-i,lo=q(a-side*.12,z,b,z+l),hi=q(b,z+l,m,z+R);Q(side>0?lo:flip(lo));Q(side>0?hi:flip(hi),'zinc',mix(color,0xffffff,.12))}
 }else if(roof==='hip'||roof==='curved'){
  const inset=h.villa||h.w>7?Math.min(w*.42,D*.42):w*.3,lift=roof==='curved'?.55:0,over=roof==='curved'?Math.max(o,.8):o,a=x-(h.villa?over:0),b=X+(h.villa?over:0),e=z-over*.4
  const corner=(xx,yy)=>[xx,yy,e+lift],r1=[x+inset,m,z+R],r2=[X-inset,m,z+R],ys=[y-over,y+D+over],bow=(p,s)=>s
  if(lift){for(const [p1,p2,t1,t2] of [[corner(b,ys[1]),corner(a,ys[1]),r2,r1],[corner(a,ys[1]),corner(a,ys[0]),r1,r1],[corner(b,ys[0]),corner(b,ys[1]),r2,r2],[corner(a,ys[0]),corner(b,ys[0]),r1,r2]].sort(()=>0)){const n=4,low=t=>{const p=mid(p1,p2,t);p[2]-=lift*4*t*(1-t);return p};for(let i=0;i<n;i++)Q([low(i/n),low((i+1)/n),mid(t1,t2,(i+1)/n),mid(t1,t2,i/n)])}}
  else for(const p of [[[b,ys[1],e],[a,ys[1],e],r1,r2],[[a,ys[1],e],[a,ys[0],e],r1,r1],[[b,ys[0],e],[b,ys[1],e],r2,r2],[[a,ys[0],e],[b,ys[0],e],r2,r1]])Q(p)
  view.line([r1,r2],{stroke:tint(mix(color,ink,.25)),w:Math.max(2,.2*view.pixel)})
 }else if(roof==='shed'){ends([[y,z],[y+D,z],[y+D,z+R]]);Q(q(y-o,z-o*.2,y+D+.2,z+R));const B=rear(view,h);if(B.visible)B.rect(0,z,w,z+R,h.wall,{m:'wall'})}
 else{
  const flare=roof==='flared',e=z-drop
  ends([[y,z],[y+D,z],[m,z+R]])
  if(h.ends&&!view.solid)for(const s of [0,1])if(h.ends[s])gable(view,h,s,true)
  for(const side of near?[-1,1]:[1,-1]){
   const a=side>0?y-o*(flare?2:1):y+D+o*(flare?2:1),turn=p=>side>0?p:flip(p)
   if(flare){const b=side>0?y+.5:y+D-.5;Q(turn(q(a,z-.1,b,z+.45)));Q(turn(q(b,z+.45,m,z+R)))}else Q(turn(q(a,e,m,z+R)))
  }
  view.line([[x+in0-(h.villa?o1:0),m,z+R],[X-in1+(h.villa?o1:0),m,z+R]],{stroke:tint(h.ridge),w:Math.max(1.6,(cover==='thatch'?.3:h.has('redridge')?.2:.16)*view.pixel)})
  if(h.ends)for(const s of left(view,h).visible?[1,0]:[0,1])if(h.ends[s])gable(view,h,s)
  if(roof==='horsehead')for(const xx of [x,X])for(const [ya,yb,dz] of [[y-.2,y+D*.26,.7],[y+D*.26,y+D*.38,1.5],[y+D*.38,y+D*.62,2.3],[y+D*.62,y+D*.74,1.5],[y+D*.74,y+D+.2,.7]]){block(view,[xx-.16,xx+.16],[ya,yb],[z-.3,z+dz],h.wall,{w:.9,m:'wall'});block(view,[xx-.28,xx+.28],[ya-.1,yb+.1],[z+dz,z+dz+.18],h.color,{w:.9})}
  if(roof==='cross'){const c=x+w*.32,g=w*.2,r=R*.82;const y1=y-o,tip=[c,y1,z+r],inn=[c,m-(D/2)*(1-r/R),z+r];Q([[c-g-.2,y+.2,z-.1],[c-g-.2,y1,z-.1],tip,inn]);Q([[c+g+.2,y1,z-.1],[c+g+.2,y+.2,z-.1],inn,tip]);const F=front(view,h);if(F.visible){F.poly([[c-x-g,z],[c-x+g,z],[c-x,z+r]],h.wall,{m:'wall'});pane(F,c-x,z+.4,h.v.window,{...h,span:1.8,room:1.9},{scale:.75,k:1});F.flush()}}
 }
}
export function cone(view,cx,cy,z,r,rise,color,n=14){
 const ring=Array.from({length:n},(_,i)=>[cx+r*Math.cos(i/n*Math.PI*2),cy+r*Math.sin(i/n*Math.PI*2),z]),tip=[cx,cy,z+rise]
 const f=ring.map((p,i)=>[p,ring[(i+1)%n],tip]).filter(p=>view.faces(p)).sort((a,b)=>view.depth(b[0])-view.depth(a[0]))
 for(const p of f){const l=view.shade(p);view.poly(p,{fill:tint(color,l),stroke:tint(mix(color,ink,.3),l),w:.8});for(const t of [.3,.6])view.line([mid(p[0],tip,t),mid(p[1],tip,t)],{stroke:tint(mix(color,ink,.35),l),w:.7})}
}
export function dome(view,cx,cy,z,r,rise,color){
 const n=10,rings=[[1,0],[1.04,.3],[.8,.65],[.4,.9],[0,1.12]]
 for(let j=0;j<4;j++)for(let i=0;i<n;i++){const P=(q,k)=>[cx+r*rings[q][0]*Math.cos(k/n*Math.PI*2),cy+r*rings[q][0]*Math.sin(k/n*Math.PI*2),z+rise*rings[q][1]],p=[P(j,i),P(j,i+1),P(j+1,i+1),P(j+1,i)];if(j===3)p.pop();if(view.faces(p.slice(0,3)))view.poly(p,{fill:tint(color,view.shade(p)),stroke:tint(mix(color,ink,.25)),w:.5})}
}
export function crowning(view,h){
 const {x,y,w,D,H,R,roof,v}=h,m=y+D/2,near=cameraSide(view,h),steep=roof==='mansard'||roof==='tower'
 const F=near>0?front(view,h):rear(view,h),slopeAt=z=>steep?.95*(z/(R*.76)):D/2*z/R
 if(h.has('skylights')&&roof==='eaves'){if(!h.has('lucarnes'))skylights(view,h,false);if(h.rear)skylights(view,h,true)}
 if(h.has('lucarnes')&&roof==='eaves')lucarnes(view,h)
 else if(h.has('dormers')&&!h.across&&!['flat','parapet'].includes(roof))for(const F of view.solid?[front(view,h),...(h.rear?[rear(view,h)]:[])]:[near>0?front(view,h):rear(view,h)])if(F.visible){
  const n=Math.max(1,steep?h.bays:Math.min(h.bays,Math.round(w/3.2))),low=steep?.35:R*.16,tall=steep?1.75:Math.min(1.5,R*.42),dw=.62
  for(let i=0;i<n;i++){
   const c=w*(i+.5)/n,d1=-slopeAt(low)+(steep?.35:.1),d0=-slopeAt(low+tall+.4)-.3,paint=h.style.id==='plateau'||h.kind==='board'?h.trim:mix(h.wall,0xffffff,.2),z=H+low
   F.box(c-dw,z,c+dw,z+tall,d0,d1,paint,{w:1})
   if((i+h.k)%2||!steep){for(const s of [-1,1]){const q=[F.at(c+s*(dw+.12),z+tall-.05,s<0?d0:d1+.1),F.at(c+s*(dw+.12),z+tall-.05,s<0?d1+.1:d0),F.at(c,z+tall+.55,s<0?d1+.1:d0),F.at(c,z+tall+.55,s<0?d0:d1+.1)];slope(view,q,'zinc',h.color,{edge:false})}F.poly([[c-dw,z+tall],[c+dw,z+tall],[c,z+tall+.5]],paint,{d:d1,w:1})}
   else F.poly(arc(c,z+tall,dw,.42,0,Math.PI,7),mix(h.color,0xffffff,.12),{d:d1+.05,w:1})
   pane(F,c,z+.15,'casement',{...h,has:()=>false,span:1.35,room:tall+.15,surround:undefined,d:d1},{scale:.86,k:1});F.flush()
  }
 }
 if(roof==='tower'){const a=.35,b=Math.min(w*.46,3.1);const z=H+1.1;const p=[[a,1.15],[b,1.15],[b,-1.3],[a,-1.3]].map(([u,d])=>front(view,h).at(u,z,d)),tip=front(view,h).at((a+b)/2,z+4,-.1);block(view,[x+a,x+b],[y-1.15,y+1.3],[H-.2,z],h.trim);for(let i=0;i<4;i++)slope(view,[p[i],p[(i+1)%4],tip,tip],'slate',h.color)}
 const stack=(cx,cy,top,wide=.5,c=h.kind==='brick'?mix(h.wall,ink,.1):h.has('whitewash')?h.wall:0xb0664a)=>{block(view,[cx-wide,cx+wide],[cy-.32,cy+.32],[top-1.8,top],c);for(let i=0;i<Math.round(wide*4);i++)block(view,[cx-wide+.1+i*.42,cx-wide+.36+i*.42],[cy-.13,cy+.13],[top,top+.4],0xc27a52,{w:.7})}
 if(!h.ends&&(h.has('chimneys')||h.has('dormers')||h.style.build.kind==='brick'&&!h.villa)){if(!h.across&&!['flat','parapet','crenel','crest'].includes(roof))stack(x+(roof==='hip'||roof==='curved'?w*.36:h.villa?w*.08:.55),m+.2,H+R+.9);else if(h.across&&!['flat'].includes(roof))stack(x+w*.78,y+D*.6,H+R*.8,.4)}
 if(h.villa&&!h.ends&&h.has('chimneys')&&!h.across&&roof!=='hip')stack(x+w*.92,m+.2,H+R+.9)
 if(h.has('stonechimney'))block(view,h.villa?[x-1,x]:[x+w-1.3,x+w-.3],[m-.8,m+.8],[h.villa?0:H,H+R+1],0xa39a8a)
 if(h.has('flue'))block(view,[x+w*.7,x+w*.7+.24],[y+D*.35,y+D*.35+.24],[H,H+R+1],0x7d8488)
 if(h.has('shisa')&&F.visible){const c=x+w/2;block(view,[c-.22,c+.22],[y+D*.3-.2,y+D*.3+.2],[H+R*.55,H+R*.55+.6],0xb5603f)}
 if(h.has('crown')&&!h.villa&&['flat','parapet'].includes(roof)&&near>0){const G=front(view,h);const p=profile(h.k%2?'crown':'crest',[1.5,1.1,1.35,1,1.6][h.k]).map(([u,q])=>[u*w,q+H-.05]),c=h.surround??mix(h.wall,0xffffff,.1);if(view.solid)view.rim(G,p,-.22,.1,c);G.poly(p,c,{d:.1,w:1.2});G.box(-.05,H-.3,w+.05,H-.02,0,.35,h.trim)}
 if(h.has('altana')&&h.k%2===0){const z=H+R*.5+1,a=x+w*.35,b=x+w*.85,c=y+D*.45;for(const px of [a,b])for(const py of [c,c+2.4])view.line([[px,py,H+R*.4],[px,py,z+1]],{stroke:timber,w:1.6});view.poly([[a,c,z],[b,c,z],[b,c+2.4,z],[a,c+2.4,z]],{fill:0xa8845c,w:1});view.line([[a,c,z+.9],[b,c,z+.9],[b,c+2.4,z+.9],[a,c+2.4,z+.9],[a,c,z+.9]],{stroke:timber,w:1.3})}
 if(h.has('statues')&&h.across&&near>0){const G=front(view,h);G.poly([[w/2-.16,H+R*1.05],[w/2+.16,H+R*1.05],[w/2+.12,H+R*1.05+.8],[w/2,H+R*1.05+1.05],[w/2-.12,H+R*1.05+.8]],h.lace,{d:.05,w:.9})}
}
function rail(F,a,b,v,d0,d1,color,{style='iron',h=.95,fine=0}={}){
 if(F.view.solid)return F.view.railing(F,[[a,v,d0],[a,v,d1],[b,v,d1],[b,v,d0]],h,color,style)
 const step=fine>0?.14:fine<0?.5:.26,draw=(p,q)=>{const n=Math.max(2,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/step));for(let i=0;i<=n;i++){const u=lerp(p[0],q[0],i/n),d=lerp(p[1],q[1],i/n);F.line([[u,v+.02,d],[u,v+h,d]],{color,w:style==='wood'?1.6:.9})}F.line([[p[0],v+h,p[1]],[q[0],v+h,q[1]]],{color,w:style==='wood'?3:2});F.line([[p[0],v+.12,p[1]],[q[0],v+.12,q[1]]],{color,w:1.2})}
 draw([a,d0],[a,d1]);draw([b,d0],[b,d1]);draw([a,d1],[b,d1])
}
function balcony(F,a,b,v,out,h,kind){
 F.box(a,v-.16,b,v,0,out,kind==='wood'?timber:kind==='stone'?h.surround??stone:mix(h.wall,0xffffff,.3))
 if(kind==='wood'&&!h.has('lattice')){const color=h.style.id==='cartagena'||h.style.id==='andes'?h.trim:timber;F.box(a,v,b,v+.85,out-.06,out,color,{w:.9});for(let u=a+.2;u<b;u+=.24)F.line([[u,v+.06],[u,v+.8]],{d:out,color:mix(color,ink,.4),w:.8});for(const u of [a+.06,b-.06])F.beam([[u,v],[u,v+2.3]],color,.12,out)}
 else rail(F,a,b,v,0,out,kind==='stone'?h.lace:kind==='wood'?timber:iron,{style:kind==='stone'?'wood':'iron',fine:h.fine})
 if(h.has('flowers')||h.bloomy)flowers(F,a+.1,b-.1,v+.95,out,h.bloom,Math.round(a*7+v))
}
// A flight along a path: each step is a tread and its riser.
function flight(F,path,n,color,{width=.95,railing=true}={}){
 const P=i=>path(i/n),order=Array.from({length:n},(_,i)=>i).sort((a,b)=>P(a)[1]-P(b)[1]),sides=[[],[]]
 for(const i of order){
  const [u,d,v,a]=P(i),[u2,d2,v2,a2]=P(i+1),n1=[Math.cos(a),Math.sin(a)],n2=[Math.cos(a2),Math.sin(a2)],h=width/2
  const q=[[u-n1[0]*h,v2,d-n1[1]*h],[u+n1[0]*h,v2,d+n1[1]*h],[u2+n2[0]*h,v2,d2+n2[1]*h],[u2-n2[0]*h,v2,d2-n2[1]*h]].map(p=>F.at(...p))
  F.view.poly(q,{fill:tint(mix(color,0xffffff,.25)),w:.9})
  if(F.view.solid)F.view.poly([q[0],q[1],[q[1][0],q[1][1],q[1][2]-(v2-v)],[q[0][0],q[0][1],q[0][2]-(v2-v)]],{fill:tint(mix(color,0xffffff,.12)),raw:mix(color,0xffffff,.12)})
  F.line([[u-n1[0]*h,v2,d-n1[1]*h],[u+n1[0]*h,v2,d+n1[1]*h]],{color:mix(color,ink,.2),w:2})
 }
 if(!railing)return
 for(let i=0;i<=n;i++){const [u,d,v,a]=P(i);for(const s of [0,1]){const k=(s?1:-1)*width/2;sides[s].push([u+Math.cos(a)*k,v+1,d+Math.sin(a)*k]);if(i%2===0&&!F.view.solid)F.line([[u+Math.cos(a)*k,v,d+Math.sin(a)*k],[u+Math.cos(a)*k,v+1,d+Math.sin(a)*k]],{color:iron,w:.9})}}
 if(F.view.solid)for(const s of sides)F.view.railing(F,s.map(([u,v,d])=>[u,v-1,d]),1,iron,'iron',false)
 for(const s of sides){F.line(s,{color:iron,w:2.2});F.line(s.map(([u,v,d])=>[u,v-1.02,d]),{color:iron,w:2})}
}
export function steps(F,c,h){
 const {steps:kind}=h.v,z=h.lift,plex=h.has('crown')&&h.has('balcony')
 if(kind==='step'||plex)F.box(c-.8,0,c+.8,z*.5,0,.75,stone),F.box(c-.7,z*.5,c+.7,z,0,.4,stone)
 else if(kind==='side'){const n=5;for(let i=0;i<n;i++)F.box(c+.6+i*.3,0,c+.9+i*.3,z*(n-i)/n,0,1,h.has('whitewash')?h.wall:stone,{w:.8})}
 else if(kind==='stoop'||kind==='straight'){const n=Math.max(4,Math.round(z/.19));for(let i=0;i<n;i++)F.box(c-.72,0,c+.72,z*(n-i)/n,.5+i*.27,.77+i*.27,stone,{w:.8});F.box(c-.72,0,c+.72,z,0,.5,stone,{w:.8});for(const s of [-.72,.72]){const p=[[c+s,z+.95,.1],[c+s,z+.95,.5],[c+s,.95,.5+n*.27]];F.line(p,{color:iron,w:2});for(let i=0;i<=n;i+=1)F.line([[c+s,z*(n-i)/n+.02,.5+i*.27],[c+s,z*(n-i)/n+.95,.5+i*.27]],{color:iron,w:.9})}}
}
function plexStair(F,h,c){
 const top=h.floors[1][0],n=14,kind=h.v.steps,z=.1,out=1.25
 // On a shallow garden the flight runs along the house or turns sooner.
 if(h.run&&kind!=='spiral'){
  const side=c>h.w/2?-1:1,q=Math.max(.7,h.run-out)
  if(kind==='straight')return flight(F,t=>[c+side*(.3+Math.min(3.1,h.w*.55)*(1-t)),out+.45,lerp(z,top,t),Math.PI/2],n,iron)
  return flight(F,t=>{const a=(1-t)*Math.PI/2;return [c+side*(q*(1-Math.cos(a))+.7*(1-t)),out+q*Math.sin(a),lerp(z,top,t),-side*a]},n,iron)
 }
 if(kind==='straight')flight(F,t=>[c,out+3.1*(1-t),lerp(z,top,t),0],n,iron)
 else if(kind==='curved')flight(F,t=>{const a=(1-t)*1.35;return [c+2.1*(1-Math.cos(a)),out+2.1*Math.sin(a),lerp(z,top,t),-a]},n,iron)
 else{F.box(c-.05,0,c+.05,top+1,out+.62,out+.72,iron,{w:.8});flight(F,t=>{const a=-Math.PI/2+(1-t)*5.2;return [c+.45*Math.cos(a),out+.67+.45*Math.sin(a),lerp(z,top,t),a]},n,iron,{width:.85})}
}
export function shopfront(F,a,b,v,top,h){
 const paint=h.style.id==='jp'||h.style.id==='hoian'?0x4a3022:h.door,n=Math.max(2,Math.round((b-a)/1.1)),asia=['jp','hokkaido','okinawa','hoian','huizhou','hanok','shophouse'].includes(h.style.id)
 F.box(a,v,b,top-.35,0,.08,paint);F.box(a-.05,top-.62,b+.05,top-.2,0,.16,mix(paint,0xffffff,.12))
 for(let i=0;i<n;i++){const p=a+.1+(b-a-.2)*i/n+.04,q=a+.1+(b-a-.2)*(i+1)/n-.04,door=i===(h.k%n);F.rect(p,v+(door?.1:.6),q,top-.75,door?mix(glass,paint,.25):glass,{d:.09,w:.9,m:'glass'});if(!door)F.poly([[p+.1,v+.7],[q-.1,v+.7],[q-.2,v+1.05],[p+.2,v+1.1]],[0xd9a24a,0xc8604a,0x8fae6a][i%3],{d:.09,line:null})}
 const s=h.awning??[0xb5443a,0x3f6b52,0x35607c,0xc9963c,0x7a4a5a][h.k%5],d=1.15,z=top-.62
 if(asia){for(let i=0;i<4;i++)F.rect(a+(b-a)*(i+.04)/4,z-.62,a+(b-a)*(i+.96)/4,z,s,{d:.2,w:.9});return}
 const N=Math.round((b-a)/.42);for(let i=0;i<N;i++){const p=lerp(a,b,i/N),q=lerp(a,b,(i+1)/N),l=[F.at(p,z-.55,d),F.at(q,z-.55,d),F.at(q,z,.1),F.at(p,z,.1)];F.view.poly(l,{fill:tint(i%2?0xf6efe0:s),w:.8});F.rect(p,z-.75,q,z-.55,i%2?0xf6efe0:s,{d,w:.7})}
}
function arcade(F,h,v0,v1){
 const n=h.bays,s=h.span,shape=['pointed','cusped','horseshoe'].includes(h.v.doorway)?h.v.doorway:'arched',lintel=h.has('columns')||h.has('posts')
 for(let i=0;i<n;i++){const c=.35+s*(i+.5),w=s*.76,top=v1-v0-.35
  const hollow=opening(lintel?'rect':shape,c,w,v0-h.lift+.02,top+h.lift),deep=F.view.hole?.(F,hollow,1.2,0,h.wall)??0
  F.later(2,()=>F.poly(hollow,mix(h.wall,ink,.5),{d:-deep,w:1.2}))
  F.later(3,()=>{F.shift=-deep;F.rect(c-w*.32,v0-h.lift+.05,c+w*.32,v0+2,i===h.k%n?h.door:mix(glass,ink,.25),{w:.8,light:.6,m:i===h.k%n?'planks':'glass'});F.shift=0;if(h.surround!==undefined)F.line(opening(lintel?'rect':shape,c,w+.1,v0-h.lift+.02,top+h.lift+.05).slice(1),{color:tint(h.surround,F.light),w:.13*F.view.pixel})})}
 for(let i=0;i<=n;i++){const c=Math.max(.35,Math.min(h.w-.35,.35+s*i));F.later(4,()=>{F.box(c-.22,0,c+.22,.35,0,.1,h.surround??stone,{w:.9});if(lintel)F.box(c-.15,.35,c+.15,v1-.35,0,.12,h.lace,{w:.9})})}
}
// A Victorian bay is a small polygonal room projecting from the wall, not a
// window decal. Its canted or bowed sides have their own panes and roof.
function projectingBay(F,h,b,top){
 const c=.35+h.span*(b+.5),half=h.span*.45,d=Math.min(.85,h.span*.43),lod=F.view.solid?.level??0
 const points=h.has('bowbay')?(lod===2?[[-1,0],[-.43,.89],[.43,.89],[1,0]]:[[-1,0],[-.83,.53],[-.43,.89],[.43,.89],[.83,.53],[1,0]]):[[-1,0],[-.55,1],[.55,1],[1,0]]
 const ring=points.map(([u,v])=>[c+u*half,v*d]),wall=mix(h.wall,h.trim,.2),stonework=h.trim
 for(let i=0;i<ring.length-1;i++){
  const [a,o]=ring[i],[b,p]=ring[i+1],dx=b-a,dy=p-o,len=Math.hypot(dx,dy)
  const G=new Face(F.view,(u,z,out)=>F.at(a+(dx*u-dy*out)/len,z,o+(dy*u+dx*out)/len),len)
  if(G.visible){
   G.rect(0,0,len,top,wall,{m:'wall'})
   G.rect(0,.16,len,.38,stonework,{d:.07,w:.8})
   for(const [j,[lo,hi]] of h.floors.entries()){
    if(lo>=top-.1)break
    if(lod===2){
     const a=len*.13,b=len*.87,low=lo+.8,high=Math.min(top-.24,lo+2.45)
     if(high>low){G.rect(a,low,b,high,stonework,{d:.02});G.rect(a+.04,low+.06,b-.04,high-.06,glass,{d:.04,m:'glass'})}
    }else{
     pane(G,len/2,lo+.8,'sash',{...h,span:len,room:hi-lo-.7,surround:stonework,has:()=>false,garnish:false,recess:i===Math.floor((ring.length-1)/2)},{scale:Math.min(1,len/.95),k:j+i})
     G.flush()
    }
    const edge=Math.min(hi,top)
    G.rect(0,edge-.2,len,edge,stonework,{d:.09,w:.8})
   }
  }
  const q=[F.at(a,top,o),F.at(b,top,p),F.at(b,top+.28,0),F.at(a,top+.28,0)]
  slope(F.view,q,h.cover,h.color,{edge:false})
 }
}
function street(view,h){
 const F=front(view,h),{w,H,floors,bays,has,v,k}=h;if(!F.visible)return
 const a0=.35,s=h.span,ctx=h,door=v.ground==='door'?(['neck','bell','spout'].includes(h.roof)||bays<3?k%2?bays-1:0:k%bays):k%bays,plex=has('crown')&&has('balcony')
 F.rect(0,0,w,H,h.wall,{m:'wall'})
 if(has('whitebasement'))F.rect(0,0,w,floors[0][1],0xf6f0e6,{m:'ashlar',w:.8})
 if(has('stonebase')||has('jetty')||has('rustic'))F.rect(0,0,w,floors[0][1],has('rustic')?mix(h.wall,ink,.12):stone,{w:.9,m:has('rustic')?'ashlar':'stone'})
 finish(F,.04,w-.04,has('stonebase')||has('whitebasement')?floors[0][1]:.2,H-.05,ctx);if(has('stonebase')||has('jetty'))finish(F,.04,w-.04,.1,floors[0][1],{...ctx,kind:'stone',wall:stone,has:()=>false})
 if(has('whitebasement')&&view.solid?.level!==2)for(let z=.44;z<floors[0][1]-.08;z+=.44)F.line([[0,z],[w,z]],{color:0xc9c4ba,w:1.1})
 if(has('rustic'))for(let z=.5;z<floors[0][1];z+=.45)F.line([[0,z],[w,z]],{color:mix(h.wall,ink,.35),w:1.2})
 if(!view.solid)F.rect(0,H-.55,w,H-.02,mix(h.wall,ink,.2),{line:null})
 if(has('frame'))timbering(F,0,w,floors,{...ctx,bays,allTimber:h.villa&&!has('jetty')})
 if(has('posts')||has('frame')&&h.kind==='lime')for(let i=0;i<=bays;i++)F.beam([[Math.max(.08,Math.min(w-.08,a0+s*i)),0],[Math.max(.08,Math.min(w-.08,a0+s*i)),H]],h.trim,.17)
 if(has('dressed')){if(has('quoins'))quoins(F,0,w,H,h,true);if(has('worn'))for(let b=0;b<bays;b++)for(const [f,[z0]] of floors.entries())if(noise(b,f,h.seed,6)<.55&&(f||v.ground==='door'&&b!==door||v.ground==='blind'))worn(F,a0+s*(b+.25),a0+s*(b+.75),f?z0-.35:.1,z0+.55,{...h,seed:h.seed+b*3+f},1)}
 else if(has('quoins'))for(const u of [0,w-.5])for(let z=0,i=0;z<H-.3;z+=.36,i++)F.rect(u+(i%2&&u?.16:0),z,u+.5-(i%2&&!u?.16:0),z+.32,mix(h.surround??stone,0xffffff,.1),{d:.03,w:.7,merge:true})
 if(has('corners'))for(const u of [0,w-.18])F.rect(u,0,u+.18,H,h.lace,{d:.03,w:.8})
 if(has('bands'))for(const [z] of floors.slice(1))F.box(0,z-.16,w,z+.04,0,.1,h.surround??stone,{w:.8})
 if(has('gypsum'))for(const [z,t] of floors.slice(1)){const p=[];for(let u=0,i=0;u<=w+.01;u+=.3,i++)p.push([Math.min(w,u),z-.05+(i%2)*.24]);F.line(p,{color:0xfaf4e6,w:2.2});F.line([[0,z-.12],[w,z-.12]],{color:0xfaf4e6,w:2.6});F.line([[0,z+.26],[w,z+.26]],{color:0xfaf4e6,w:1.6})}
 if(has('patterns'))for(let j=0;j<3;j++)for(let i=0;i<w/.8;i++)F.poly([[i*.8+.1,.5+j*.9],[i*.8+.4,.95+j*.9],[i*.8+.7,.5+j*.9]],(i+j)%2?0x3b2a22:0xf0e2c4,{w:.7,merge:true})
 if(has('sgraffito'))for(let i=0;i<bays;i++)for(const [z,t] of floors.slice(1)){const c=a0+s*i;F.poly(arc(c,z+1.5,.2,.62,0,6,8),mix(h.wall,0xc9803c,.4),{w:.7,merge:true})}
 if(has('painted')){F.line([[.25,floors[0][0]],[.25,H-.6],[w-.25,H-.6],[w-.25,floors[0][0]]],{color:mix(h.lace,h.wall,.2),w:2.4});for(const [z] of floors.slice(1))F.line([[.25,z],[w-.25,z]],{color:h.lace,w:1.8})}
 if(has('scales'))for(let i=0;i<w/.3;i++)F.line(arc(i*.3+.15,H-.7,.15,.16,Math.PI,2*Math.PI,4),{color:mix(h.wall,ink,.35),w:.8})
 if(has('niches')&&!h.across)for(let i=0;i<bays;i++)F.poly(opening('pointed',a0+s*(i+.5),s*.9,floors.at(-1)[0]+.2,H-floors.at(-1)[0]-.5),mix(h.wall,0xffffff,.25),{w:.8})
 // Oriels and boxed rooms project over the street.
 const boxed=has('cumba')||has('jharokha')||has('oriel')&&(k%2===0||h.style.id==='painted'||h.style.id==='plateau'),bay=boxed&&floors.length>1?has('cumba')?[a0+s*.5*(bays>2?1:0),w-a0-s*.5*(bays>2?1:0)]:[a0+s*(door===0?bays-1:0)+.05,a0+s*((door===0?bays-1:0)+1)-.05]:null
 const bayB=(has('cantedbay')||has('bowbay'))&&bays>1&&v.ground==='door'?(door===0?1:door-1):-1, bayLevels=has('doublebay')?Math.min(2,floors.length):1
 const bx=bay&&(h.roof==='tower'?[.35,Math.min(w*.46,3.1)]:bay)
 floors.forEach(([z0,z1],f)=>{
  const top=z1-.12
  if(f===0){
   if(v.ground==='arcade')return arcade(F,h,z0,z1)
   if(v.ground==='shop'){const dw=bays>2?s:0,fromLeft=k%2===0;F.later(5,()=>shopfront(F,fromLeft?a0+dw:a0,fromLeft?w-a0:w-a0-dw,.1,z1-.1,h));if(dw){const c=fromLeft?a0+s/2:w-a0-s/2;doorway(F,c,z0,v.doorway,h);h.doorAt=c}else h.doorAt=null;return}
  }
  for(let b=0;b<bays;b++){
   // Openings of a long house come where the rooms want them.
   if(has('penty')&&bays>3&&b!==door&&(b-door+bays)%3===2)continue
   const c=a0+s*(b+.5),tall=['french','tall','fanlight','ogee'].includes(v.window)
   if(b===bayB&&f<bayLevels||bx&&f>0&&c>bx[0]&&c<bx[1])continue
   if(f===0&&bays>4&&has('penty')&&b!==door&&(b-door+bays)%bays===bays-2){doorway(F,c,z0,'dutch',{...h,door:h.trim});continue}
   if(f===0&&b===door&&v.ground!=='blind'){doorway(F,c,z0,v.doorway,h);h.doorAt=c;if(plex&&bays>2){doorway(F,c-s*(b?1:-1)*.62,z0,v.doorway,{...h,door:mix(h.door,h.trim,.5)});}continue}
   if(f===0&&b===door+(door?-1:1)&&plex&&bays>2){continue}
   if(plex&&f>0&&b===door){doorway(F,c,z0+.05,'glass',h);continue}
   const type=f===floors.length-1&&floors.length>3&&v.window==='french'?'casement':f===0&&['ogee','qamariya','lattice'].includes(v.window)?'casement':v.window
   pane(F,c,z0+(tall&&type===v.window?.25:.85),type,{...ctx,span:s,room:z1-z0-(tall?.15:.65)},{k:b+f+k,scale:f===floors.length-1&&floors.length>3?.86:1})
  }
 })
 F.flush()
 if(bayB>=0)projectingBay(F,h,bayB,floors[bayLevels-1][1]-.3)
 if(bx){
  const G=front(view,h),d=has('cumba')?.8:has('jharokha')?.75:1,z0=h.roof==='tower'||h.style.id==='plateau'?.2:floors[1][0]-.1,z1=has('jharokha')||h.roof==='mansard'&&h.style.id!=='plateau'?floors[Math.min(2,floors.length-1)][1]-.2:H-.15
  const paint=h.kind==='brick'?mix(h.trim,h.wall,.35):has('cumba')||h.kind==='board'?h.wall:mix(h.wall,0xffffff,.12)
  if(z0>1)for(const u of [bx[0]+.12,bx[1]-.12])G.poly([[u-.06,z0-.65],[u+.06,z0-.65],[u+.06,z0],[u-.06,z0]],timber,{d:d*.5,w:.8})
  G.box(bx[0],z0,bx[1],z1,0,d,paint);G.box(bx[0]-.1,z1-.05,bx[1]+.1,z1+.16,0,d+.12,h.surround??h.lace,{w:1})
  const wide=bx[1]-bx[0],n=has('cumba')?Math.max(2,Math.round(wide)):wide>1.7?2:1,type={round:'arched',fanlight:'sash'}[v.window]??v.window
  for(const [z,t] of floors){
   if(z<z0-.3||t>z1+.6)continue
   for(let i=0;i<n;i++)pane(G,bx[0]+wide*(i+.5)/n,z+.7,type,{...h,has:q=>q==='lace'&&has('lace'),garnish:false,span:wide/n,room:t-z-.35,d},{k:1})
   G.flush();G.box(bx[0]-.04,t-.2,bx[1]+.04,t-.08,d,d+.07,h.surround??h.lace,{w:.7})
  }
 }
 // Balconies.
 const kind=['alpine','bavaria','basque','westcoast','cartagena','andes','istanbul'].includes(h.style.id)?'wood':['venice'].includes(h.style.id)?'stone':'iron'
 if(has('firstbalcony')&&floors.length>1)balcony(F,.1,w-.1,floors[1][0]+.12,.6,h,'iron')
 if(has('balcony')&&floors.length>1){
  if(kind==='wood')for(const [z] of floors.slice(1))balcony(F,.25,w-.25,z,1.05,h,'wood')
  else if(plex)for(const [z] of floors.slice(1))balcony(F,bx?bx[1]+.05:.3,w-.3,z,1.25,h,'iron')
  else if(h.style.id==='paris'||h.style.id==='havana'){balcony(F,.1,w-.1,floors[1][0]+.12,.6,h,'iron');if(floors.length>4)balcony(F,.1,w-.1,floors.at(-2)[0]+.12,.55,h,'iron')}
  else floors.slice(1).forEach(([z],f)=>{for(let b=0;b<bays;b++){const c=a0+s*(b+.5);if((b+f+k)%2===0&&!(bx&&c>bx[0]&&c<bx[1]))balcony(F,c-s*.42,c+s*.42,z+.12,.62,h,kind)}})
 }
 if(has('gallery')&&!plex&&!h.villa||has('gallery')&&h.villa){for(const [i,[z]] of floors.slice(1).entries()){F.box(.05,z-.16,w-.05,z,0,1.7,0x8a7f70);rail(F,.05,w-.05,z,0,1.7,iron,{fine:h.fine})}
  for(let i=0;i<=bays;i++)F.box(Math.min(w-.15,.05+(w-.2)*i/bays),0,Math.min(w-.05,.15+(w-.2)*i/bays),floors.at(-1)[0]+2.4,1.6,1.7,iron,{w:.6})
  if(floors.length>1)F.box(0,floors.at(-1)[0]+2.4,w,floors.at(-1)[0]+2.55,0,1.8,h.color)}
 if(has('porch')){const z=floors[0][0]+2.45,a=.2,b=w-.2;F.box(a,floors[0][0]-.2,b,floors[0][0],0,1.9,0x9a8468);for(let i=0;i<=bays;i++){const u=lerp(a+.08,b-.08,i/bays);F.box(u-.07,floors[0][0],u+.07,z,1.7,1.84,h.lace,{w:.8})}rail(F,a,b,floors[0][0],.1,1.78,h.lace,{style:'wood',h:.75});const q=[F.at(a-.2,z,2.05),F.at(b+.2,z,2.05),F.at(b+.2,z+.75,0),F.at(a-.2,z+.75,0)];slope(view,q,h.cover,h.color)}
 if(has('pentroof')){const z=floors[0][1]-.05,q=[F.at(-.05,z-.45,.95),F.at(w+.05,z-.45,.95),F.at(w+.05,z+.12,0),F.at(-.05,z+.12,0)];slope(view,q,h.cover,h.color)}
 // Top of the wall.
 const z=H
 if(has('cornice')||h.has('brackets')||h.roof==='mansard'||h.roof==='parapet'){F.box(-.05,z-.32,w+.05,z-.12,0,.28,h.surround??h.lace);F.box(-.08,z-.12,w+.08,z+.02,0,.42,h.surround??h.lace);if(has('brackets')||h.fine>0)for(let u=.2;u<w;u+=.62)F.box(u,z-.62,u+.14,z-.32,0,.26,h.surround??h.lace,{w:.7})}
 if(has('genoise'))for(const [i,q] of [.26,.13].entries())for(let u=0;u<w-.1;u+=.26)F.line(arc(u+.13,z-q-.02,.12,.11,Math.PI,0,3),{d:.12+.1*i,color:h.color,w:1.6})
 if(has('balustrade')){
  F.box(0,z+.05,w,z+.16,-.2,.2,h.lace)
  // At intermediate distance keep the white stone rhythm with the same
  // rail shader used elsewhere; high above, a light coping preserves the
  // silhouette. Individual stone balusters remain solid in close views.
  const lite=has('whitebasement')?view.solid?.level:0
  if(lite===1)view.railing(F,[[.1,z+.16,.05],[w-.1,z+.16,.05]],.56,h.lace,'wood',false)
  else if(!lite)for(let u=.1;u<w-.1;u+=.28)F.box(u,z+.16,u+.12,z+.72,-.08,.05,h.lace,{w:.6})
  F.box(0,z+.72,w,z+.86,-.12,.12,h.lace)
 }
 if(has('lace')&&!has('cornice')&&h.kind!=='brick'&&!h.across)for(let u=0;u<w-.05;u+=.24)F.poly([[u,z-.1],[u+.24,z-.1],[u+.12,z-.36]],h.lace,{d:h.overhang,w:.6,merge:true})
 // Life along the wall.
 if(has('sundial')&&k===0){F.poly(arc(w*.5,H-1.1,.48,.48,0,6.1,10),h.lace,{d:.03});F.line([[w*.5,H-1],[w*.5+.2,H-1.4]],{w:1.6})}
 if(has('vine')&&k%2===0||has('vine')&&h.villa){const u=k?w-.35:.35,p=[],n=9;for(let i=0;i<=n;i++)p.push([u-.24-.22*noise(i,k,1),i/n*H*.72]);for(let i=n;i>=0;i--)p.push([u+.24+.35*noise(i,k,2),i/n*H*.76]);F.poly(p,leaf,{d:.08,w:.8,m:'foliage'});for(let i=0;i<12;i++)F.poly(arc(u-.15+.5*noise(i,k,3),H*.1+H*.62*noise(i,k,4),.08,.08,0,5,4),h.bloom,{d:.09,line:null,merge:true})}
 if(has('lantern'))for(const u of [w*.3,w*.7]){const z=floors[0][1]-.55;F.line([[u,z+.4,.6],[u,z+.2,.6]],{w:1});F.poly(arc(u,z,.2,.22,0,6,8),0xd2553c,{d:.6,w:.9})}
 if(has('anchors'))for(const [z] of floors.slice(1))for(const u of [.45,w-.45]){F.line([[u,z-.25],[u,z+.35]],{color:iron,w:2.4});F.line([[u-.12,z+.05],[u+.12,z+.05]],{color:iron,w:2})}
 if(has('laundry')&&k%2&&floors.length>2){const z=floors[2][0]+.1;F.line([[.4,z,.5],[w-.4,z-.08,.5]],{w:.9});for(let i=0;i<5;i++){const u=.6+(w-1.6)*i/5;F.rect(u,z-.75-.1*(i%2),u+.45,z-.04,[0xf6f0e2,0x8fb0c4,0xd98a6a,0xe5cf8f,0xf6f0e2][i],{d:.5,w:.8})}}
 if(has('signs')&&k%2===0){F.box(w-.6,floors[0][1]+.35,w-.5,floors[0][1]+1.15,.1,.9,h.door,{w:.9})}
 if(has('beams')){for(let u=.45;u<w-.2;u+=.62)F.box(u,z-.42,u+.2,z-.22,0,.5,timber,{w:.8})}
 if(has('railings')&&v.ground==='door'&&h.doorAt)rail(F,h.doorAt>w/2?.1:h.doorAt+1,h.doorAt>w/2?h.doorAt-1:w-.1,0,.1,1.2,iron,{fine:h.fine})
 if(has('gateway')&&h.doorAt){F.poly([[h.doorAt-1.1,h.lift+2.75],[h.doorAt+1.1,h.lift+2.75],[h.doorAt+1.35,h.lift+3.05],[h.doorAt-1.35,h.lift+3.05]],h.color,{d:.35,w:1})}
 if(plex&&floors.length>1){steps(F,h.doorAt??w/2,h);plexStair(F,h,Math.max(1.1,Math.min(w-1.1,(h.doorAt??w/2)+(h.v.steps==='spiral'?.9:0))))}
 else if(h.v.ground!=='arcade'&&h.doorAt!==null)steps(F,h.doorAt??w/2,h)
}
// The yard side is plainer: service windows, a lean-to, galleries and washing.
function yard(view,h){
 const F=rear(view,h),{w,H,floors,bays,has,k}=h;if(!F.visible)return
 const s=h.span,plainWall=h.style.id==='plateau'?0xa8583e:h.kind==='ashlar'||has('tiledfront')||has('stucco')?mix(h.wall,0xcdbfa8,.45):h.wall
 F.rect(0,0,w,H,plainWall,{m:'wall'});finish(F,.04,w-.04,.15,H-.05,{...h,wall:plainWall,kind:h.kind==='ashlar'?'lime':h.style.id==='plateau'?'brick':h.kind,has:d=>false,fine:0})
 if(!view.solid)F.rect(0,H-.45,w,H-.02,mix(plainWall,ink,.2),{line:null})
 if(has('dressed')&&has('quoins'))quoins(F,0,w,H,h)
 if(!h.rear)return
 // The common medium model may face an adjacent back wall: keep the rear
 // windows, but do not project a lean-to into that neighbour. The full
 // addition remains in the close mesh where the actual rear is free.
 if(mediumEnglish(view,h)){
  floors.forEach(([z0,z1],f)=>{for(let b=0;b<bays;b++){
   const door=f===0&&b===(k+1)%bays
   if(door||(b+f*2+k)%5!==4)mediumOpening(F,.35+s*(b+.5),z0,z1,s,h,door)
  }})
  return
 }
 if(has('frame'))timbering(F,0,w,floors,h)
 const plain=['horseshoe','pointed','ogee','cusped','qamariya','round','fanlight','french','arched'].includes(h.v.window)?'casement':h.v.window
 floors.forEach(([z0,z1],f)=>{for(let b=0;b<bays;b++){if(f===0&&b===(k+1)%bays){doorway(F,.35+s*(b+.5),z0,'glass',{...h,has:()=>false,fine:0});continue}if((b+f*2+k)%5===4)continue;pane(F,.35+s*(b+.5),z0+.9,(b+f)%3===2?'small':plain,{...h,has:d=>d==='shutters'&&has('shutters'),span:s,room:z1-z0-.7,garnish:false,fine:0},{k:b+f,scale:.9})}})
 F.flush();F.line([[w-.25,.2],[w-.25,H-.1]],{color:0x7d8488,w:.12*view.pixel})
 const wood=['montreal','plateau'].includes(h.style.id)||has('gallery')||['jp','hanok','istanbul','cartagena'].includes(h.style.id)
 if(wood&&floors.length>1){for(const [z] of floors.slice(1)){F.box(.3,z-.15,w*.62,z,0,1.5,0x9a8468);rail(F,.3,w*.62,z,0,1.5,timber,{style:'wood'})}for(const u of [.35,w*.62-.05])F.box(u-.06,0,u+.06,floors.at(-1)[0]+2.3,1.4,1.5,timber,{w:.8});F.box(.2,floors.at(-1)[0]+2.3,w*.62+.1,floors.at(-1)[0]+2.45,0,1.7,h.color)}
 else if(!h.villa){const a=k%2?w*.45:.1,b=k%2?w-.1:w*.55,d=2.8;F.box(a,0,b,2.3,0,d,mix(plainWall,0xffffff,.1),{m:'wall'});const flat=h.cover==='terrace'||h.cover==='gravel';if(!flat)slope(view,[F.at(a-.1,2.2,d+.2),F.at(b+.1,2.2,d+.2),F.at(b+.1,3.2,0),F.at(a-.1,3.2,0)],h.cover,h.color);F.rect(a+.5,.1,a+1.4,2.05,h.door,{d:d+.01,m:'planks'});if(b-a>2.4)F.rect(b-1.1,.95,b-.3,1.8,glass,{d:d+.01,m:'glass'})}
 if(k%2===0){const z=floors[Math.min(1,floors.length-1)][0]+.3;F.line([[w*.66,z,.5],[w-.2,z,.5]],{w:.9});for(let i=0;i<3;i++)F.rect(w*.68+i*.42,z-.7,w*.68+i*.42+.34,z-.03,[0xf6f0e2,0x8fb0c4,0xd98a6a][i],{d:.5,w:.8})}
}
export function draw(view,h){
 const near=cameraSide(view,h)>0,wing=h.annex,close=wing&&(wing.wing?right:left)(view,h).visible
 if(wing&&!close)draw(view,wing)
 shell(view,h)
 if(near){yard(view,h);street(view,h);roofing(view,h);crowning(view,h)}else{street(view,h);yard(view,h);roofing(view,h);crowning(view,h)}
 if(close)draw(view,wing)
 // Balconies and stairs stand in front of the eaves they touch.
}
