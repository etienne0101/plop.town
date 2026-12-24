// The plates of a style. The same seven views for every style, so that two
// styles can be compared page against page.
import {Sheet,mix,ink,paper} from './sheet.mjs'
import {View,tint} from './view.mjs'
import {house,draw,block,world,pane,doorway,steps,opening,Face,profile} from '../../../web/src/houseModel.js'
import {rgb} from './registry.mjs'
const noise=(...v)=>{const s=Math.sin(v.reduce((a,x,i)=>a+x*(12.9898+i*41.37),4.1))*43758.5453;return s-Math.floor(s)}
const W=2000,grass=0xa9bd7c,pavement=0xd9d0bd,road=0xbcb4a6,leaf=0x7f9a56
const garden=s=>s.build.details.includes('garden')?4.4:['thatch','red','prairie','westcoast','cabin','okinawa','cottage','alpine'].includes(s.id)?2.4:0
export function terrace(style,fine=0){
 let x=0;const gables=style.build.details.includes('gablestack'),row=style.variants.map((_,k)=>{const h=house(style,k,{x,fine,...(gables?{sides:[k===0,k===4]}:{})});x+=h.w;return h})
 return {row,W:x,top:Math.max(...row.map(h=>h.H+h.R+(h.across||h.R?1.2:1.9)+(h.roof==='tower'?1.4:0))),front:garden(style)}
}
// A tree, a passer-by: flat silhouettes turned to the camera.
export function tree(view,x,y,h,{z=0,color=leaf,kind='round',k=0}={}){
 const P=(u,v)=>[0,1,2].map(i=>[x,y,z][i]+view.r[i]*u+(i===2?v:0)),poly=(p,fill,o)=>view.poly(p.map(([u,v])=>P(u,v)),{fill,...o})
 poly([[-.09*h/5,0],[.09*h/5,0],[.05*h/5,h*.5],[-.05*h/5,h*.5]],0x7a5c42,{w:.8})
 if(kind==='conifer'){for(let i=0;i<4;i++){const v=h*(.12+.2*i),r=h*.25*(1-i*.2);poly([[-r,v],[r,v],[0,v+h*.36]],mix(color,ink,.12),{w:.8})}return}
 if(kind==='palm'){for(let i=0;i<9;i++){const a=Math.PI*(i/8),r=h*.36;poly([[0,h*.96],[r*.55*Math.cos(a),h*.96+r*.5*Math.sin(a)+.12],[r*Math.cos(a),h*.96+r*.6*Math.sin(a)-r*.42],[r*.5*Math.cos(a),h*.96+r*.42*Math.sin(a)-.1]],color,{w:.7})}return}
 if(kind==='cypress')return poly([[-.1,h*.06],[-h*.09,h*.3],[-h*.07,h*.7],[0,h],[h*.07,h*.7],[h*.09,h*.3],[.1,h*.06]],mix(color,ink,.25),{w:.9})
 for(const [u,v,r] of [[-.17,.55,.22],[.18,.58,.21],[0,.74,.26]]){const p=[];for(let i=0;i<13;i++){const a=i/13*Math.PI*2,q=r*h*(1+.1*Math.sin(i*2.7+k));p.push([u*h+q*Math.cos(a),v*h+q*Math.sin(a)*.92])}poly(p,mix(color,0xffffff,v>.7?.14:0),{w:.8,stroke:mix(color,ink,.55)})}
}
export function person(view,x,y,color,k=0){
 const P=(u,v)=>[0,1,2].map(i=>[x,y,0][i]+view.r[i]*u+(i===2?v:0)),poly=(p,fill)=>view.poly(p.map(([u,v])=>P(u,v)),{fill,w:.8})
 poly([[-.13,0],[-.02,0],[0,.8],[.08,0],[.19,0],[.12,.88],[-.12,.88]],0x4a4f5c);poly(k%2?[[-.24,.55],[.24,.55],[.14,1.42],[-.14,1.42]]:[[-.18,.82],[.18,.82],[.17,1.42],[-.17,1.42]],color)
 poly(Array.from({length:8},(_,i)=>[.11*Math.cos(i*.785),1.58+.13*Math.sin(i*.785)]),0xd9a98a)
}
const flora=s=>({provence:'cypress',tuscan:'cypress',catalan:'cypress',greek:'cypress',south:'palm',maghreb:'palm',havana:'palm',creole:'palm',cartagena:'palm',shophouse:'palm',okinawa:'palm',yemen:'palm',alpine:'conifer',cabin:'conifer',westcoast:'conifer',red:'conifer',east:'conifer',fjord:'conifer',hokkaido:'conifer',bavaria:'conifer'})[s.id]??'round'
function ground(view,t,style,{yard=9,side=0}={}){
 const a=-side,b=t.W+side,D=t.row[0].D,F=t.front,q=(x0,x1,y0,y1,c,z=0)=>view.poly([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],{fill:tint(c),w:.9,stroke:mix(c,ink,.4)})
 q(a,b,-F-8,-F-2.6,road);q(a,b,-F-2.6,-F,pavement);if(F)q(a,b,-F,0,grass);q(a,b,D,D+yard,grass);if(style.build.details.includes('garden'))q(a,b,D+yard,D+yard+3.4,0xcbbfa5)
 for(let x=a+1.2;x<b;x+=1.2)view.line([[x,-F-2.6,0],[x,-F,0]],{stroke:mix(pavement,ink,.18),w:.7})
}
function yards(view,t,style,yard=9){
 for(const h of [...t.row].reverse()){
  const D=h.D,x=h.x,k=h.k,q=(a,b,c,d,color)=>view.poly([[x+a,D+c,.02],[x+b,D+c,.02],[x+b,D+d,.02],[x+a,D+d,.02]],{fill:tint(color),w:.8,stroke:mix(color,ink,.35)})
  if(k%3===0)for(let i=0;i<4;i++)q(.6+i*1.1,1.4+i*1.1,4.5,yard-.8,0x9a7a58),q(.8+i*1.1,1.2+i*1.1,4.7,yard-1,0x7f9f55)
  else if(k%3===1){q(.6,h.w-.6,3.2,6.2,0xcfb99a)}
  view.eye&&block(view,[x-.08,x+.08],[D+3,D+yard],[0,1.5],mix(h.wall,0xffffff,.1),{w:.7})
  if(k%3!==0)tree(view,x+h.w*.7,D+yard-2,3.6+k*.35,{k,kind:flora(style)==='conifer'?'conifer':'round'})
 }
}
const far=(view,row)=>[...row].sort((a,b)=>view.depth([b.x+b.w/2,b.D/2,b.H/2])-view.depth([a.x+a.w/2,a.D/2,a.H/2]))
function frontage(view,t,style,{people=true}={}){
 if(style.build.details.includes('garden'))for(const h of t.row){const y=-t.front+.1;for(let i=0;i<=h.w/.32;i++)view.line([[h.x+i*.32,y,0],[h.x+i*.32,y,.75]],{stroke:0x2b2d31,w:.8});view.line([[h.x,y,.72],[h.x+h.w,y,.72]],{stroke:0x2b2d31,w:1.4});if(h.k%2)tree(view,h.x+h.w*.82,-t.front+1.1,2.3,{k:h.k})}
 if(people)for(const [u,c,k] of [[.13,0xb5564a,1],[.155,0x4f7f96,0],[.47,0xd1a04a,0],[.72,0x6c8a5a,1],[.93,0x7a5a86,0]])person(view,t.W*u,-t.front-1.4,c,k)
}
export function front(style){
 const t=terrace(style),k=(W-60)/t.W,H=Math.round(t.top*k+90),s=new Sheet(W,H),v=new View(s,{from:[0,-1,0],scale:k,cx:30,cy:H-44})
 s.poly([[0,H-44],[W,H-44],[W,H],[0,H]],{fill:tint(pavement),stroke:null})
 for(const h of t.row)draw(v,h)
 frontage(v,t,style);s.line([[0,H-44],[W,H-44]],{w:3});return s
}
export function back(style){
 const t=terrace(style,-1),k=(W-60)/t.W,H=Math.round(t.top*k+90),s=new Sheet(W,H),v=new View(s,{from:[0,1,0],scale:k,cx:W-30,cy:H-44})
 s.poly([[0,H-44],[W,H-44],[W,H],[0,H]],{fill:tint(grass),stroke:null})
 for(const h of t.row)draw(v,h)
 for(const h of t.row)if(h.k%3)tree(v,h.x+h.w*.2,h.D+6,3.2+h.k*.4,{k:h.k,kind:flora(style)==='conifer'?'conifer':'round'})
 s.line([[0,H-44],[W,H-44]],{w:3});return s
}
// Fit a drawing to the page width once its real bounds are known.
function fit(build,pad=20){
 let s=new Sheet(W,W);build(s,{scale:20,cx:0,cy:0})
 const [x0,y0,x1,y1]=s.bounds(),k=(W-2*pad)/(x1-x0)
 s=new Sheet(W,Math.round((y1-y0)*k+2*pad));build(s,{scale:20*k,cx:pad-x0*k,cy:pad-y0*k});return s
}
export function roof(style){
 const t=terrace(style,-1)
 return fit((s,o)=>{const v=new View(s,{from:[-.42,-1,1.05],...o});ground(v,t,style,{yard:5});for(const h of far(v,t.row))draw(v,h);frontage(v,t,style)})
}
export function above(style){
 const t=terrace(style,-1),D=t.row[0].D,H=1330,s=new Sheet(W,H),top=t.row.reduce((a,h)=>a+(h.H+h.R)/5,0),far1=t.W*.5+top*1.1
 const v=new View(s,{eye:[-t.W*.12,D+far1*.95,top+far1*.95],target:[t.W*.47,D*.5,top*.55],scale:1950,cx:W/2,cy:H*.5})
 ground(v,t,style,{yard:9,side:14});const flank=(k,x)=>house(style,k,{x,fine:-1})
 const beyond=[],h0=flank(0,0),h1=flank(1,0);beyond.push(flank(0,t.W),flank(3,t.W+h0.w),flank(4,-t.row[4].w))
 void h1;const row=[...t.row,...beyond]
 yards(v,t,style)
 for(const h of far(v,row))draw(v,h)
 return s
}
export function closeup(style,k=style.build.details.includes('garden')?2:0){
 const h=house(style,k,{fine:1}),t={row:[h],W:h.w,front:garden(style)},tall=h.H+h.R+(h.across||h.R?1.3:2),wide=h.w+1.4,scale=Math.min(W/wide,2560/tall),H=Math.round(tall*scale+70)
 const s=new Sheet(W,H),v=new View(s,{from:[0,-1,0],scale,cx:(W-h.w*scale)/2,cy:H-60})
 s.poly([[0,H-60],[W,H-60],[W,H],[0,H]],{fill:tint(pavement),stroke:null})
 for(const [j,x] of [[(k+4)%5,-1],[(k+1)%5,1]]){const n=house(style,j,{fine:0});n.x=x<0?-n.w:h.w;const q=new Sheet(W,H);draw(new View(q,{from:[0,-1,0],scale,cx:v.c[0],cy:v.c[1]}),n)}
 draw(v,h);person(v,(h.doorAt??0)>h.w/2?-.42:h.w+.42,-t.front-1.5,0xb5564a,1);s.line([[0,H-60],[W,H-60]],{w:3});return s
}
// The cut runs from the street to the yard through the first house.
export function section(style,k=style.build.details.includes('garden')?2:0){
 const h=house(style,k,{fine:1}),D=h.D,F=garden(style),a=-F-3.4,b=D+7,tall=h.H+h.R+(h.ends?2.7:2.2),k1=(W-40)/(b-a),low=1.5,H=Math.round((tall+low)*k1),s=new Sheet(W,H),X=y=>20+(y-a)*k1,Z=z=>(tall-z)*k1
 const cut=mix(ink,0x7a4a3c,.35),P=p=>p.map(([y,z])=>[X(y),Z(z)]),poly=(p,fill,o={})=>s.poly(P(p),{fill,w:1.4,...o}),line=(p,o={})=>s.line(P(p),{w:1.2,...o}),rect=(y0,z0,y1,z1,fill,o)=>poly([[y0,z0],[y1,z0],[y1,z1],[y0,z1]],fill,o)
 const {H:e,R,roof:form,floors}=h,m=D/2,o=h.overhang
 const line2=form==='mansard'||form==='tower'?[[0,e],[1,e+R*.76],[m,e+R],[D-1,e+R*.76],[D,e]]:h.across?[[0,e],[0,e+R],[D,e+R],[D,e]]:form==='shed'?[[-o,e],[D,e+R]]:['flat','parapet','crenel','crest','chhatri'].includes(form)?[[0,e],[D,e]]:form==='barrel'?[[0,e],[0,e+h.w*.36],[D,e+h.w*.36],[D,e]]:form==='cone'?[[.6,e],[3.6,e+4.4],[6.6,e],[8.2,e+2.6],[9.8,e]]:form==='flared'?[[-o*2,e-.1],[.5,e+.45],[m,e+R],[D-.5,e+.45],[D+o*2,e-.1]]:[[-o,e-o*.5],[m,e+R],[D+o,e-o*.5]]
 const rooms=mix(paper,0xf0dcb8,.35),attic=mix(paper,h.color,.14)
 rect(a,-low,b,0,mix(0xb59a78,paper,.35),{stroke:null});for(let i=0;i<70;i++){const y=a+(b-a)*noise(i,3),z=-.15-1.2*noise(i,5);line([[y,z],[y+.22,z-.16]],{stroke:mix(0xb59a78,ink,.35),w:1.1})}
 // Beyond the cut stands the gable, with its flue from the hearth to the stack.
 const q=Math.min(1.1,Math.max(.68,D*.125)),stackTop=e+R+(h.has('raking')?1.25:1.45),mason=h.has('granitestack')?h.surround:h.wall,masonry=mix(mason,paper,.1)
 if(h.ends){
  if(h.has('raking'))poly([[-o-.05,e-.2],[-o-.05,e+.2],[m-q-.4,e+R+.28-R/m*(q+.4)],[m-q-.1,e+R+.5-R/m*q],[m-q,e+R+.9-R/m*q],[m-q*.93,stackTop],[m+q*.93,stackTop],[m+q,e+R+.9-R/m*q],[m+q+.1,e+R+.5-R/m*q],[m+q+.4,e+R+.28-R/m*(q+.4)],[D+o+.05,e+.2],[D+o+.05,e-.2]],masonry)
  else poly([[m-q,e+R*.7],[m-q*.93,stackTop],[m+q*.93,stackTop],[m+q,e+R*.7]],masonry)
  rect(m-q-.08,stackTop,m+q+.08,stackTop+.14,h.has('granitestack')?masonry:0x73767a);for(const u of [-.45,.15])rect(m+u,stackTop+.14,m+u+.3,stackTop+.58,0xb9694a)
 }
 poly([[0,e],...line2.filter(([y])=>y>=-2),[D,e]],attic,{stroke:null})
 if(h.ends)poly([[m-q*1.15,e],[m+q*1.15,e],[m+q,e+R-R/m*q],[m,e+R],[m-q,e+R-R/m*q]],masonry,{w:.9})
 if(h.villa!==true&&!['okinawa','hanok','savanna','greek'].includes(style.id))rect(.25,-1.35,D*.6,-.2,mix(rooms,ink,.2))
 // Rooms, floors and what people do in them.
 const spine=D*.55
 floors.forEach(([z0,z1],f)=>{
  rect(.3,z0,D-.3,z1,f%2?mix(rooms,0xdfe6e0,.4):rooms,{stroke:null})
  if(h.ends){rect(m-q*1.15,z0,m+q*1.15,z1-.2,masonry,{w:.9});if(!f){const y=m-q*.35;rect(y-.62,z0,y+.62,z0+1.25,mix(ink,0x5a3a2c,.3),{w:.9});rect(y-.85,z0+1.25,y+.85,z0+1.5,h.surround,{w:.9});for(const [u,t,c] of [[-.2,.42,0xd9602f],[.12,.55,0xe8963c],[-.02,.3,0xf4cf6a]])poly([[y+u-.13,z0+.12],[y+u+.13,z0+.12],[y+u+.02,z0+.12+t]],c,{stroke:null});rect(y-.36,z0+.03,y+.36,z0+.13,0x5b3d28,{w:.7})}}
  rect(0,z0-.22,D,z0,cut,{w:.8});rect(spine-.07,z0,spine+.07,z1-.22,mix(cut,paper,.35),{w:.8});rect(spine-.09,z0,spine+.09,z0+2.05,mix(rooms,h.door,.55),{w:.9})
  const chair=(y,c)=>{rect(y,z0+.42,y+.45,z0+.5,c);line([[y+.03,z0],[y+.03,z0+.95]],{w:2});line([[y+.42,z0],[y+.42,z0+.45]],{w:2})}
  if(f===0&&h.v.ground==='shop'){rect(.6,z0,2.6,z0+.95,0x9a6a48);for(let i=0;i<4;i++)rect(3.4+i*.55,z0+.4+(i%2)*.5,3.85+i*.55,z0+.75+(i%2)*.5,[0xc8604a,0xd9a24a,0x8fae6a,0x6f8fa8][i],{w:.8});rect(3.3,z0+1.9,spine-.4,z0+2,timberColor)}
  else if((f+h.k)%3===0){rect(1.6,z0+.68,3.4,z0+.76,0x9a6a48);line([[1.8,z0],[1.8,z0+.7]],{w:2.4});line([[3.2,z0],[3.2,z0+.7]],{w:2.4});chair(.95,0xb5564a);chair(3.6,0x4f7f96);line([[2.5,z1-.22],[2.5,z1-.95]],{w:1.4});poly([[2.2,z1-1.2],[2.8,z1-1.2],[2.6,z1-.92],[2.4,z1-.92]],0xe5b85a)}
  else if((f+h.k)%3===1){rect(1,z0+.3,3,z0+.55,0xe9dfc9);rect(1,z0,1.12,z0+1,0x9a6a48);rect(2.9,z0,3,z0+.6,0x9a6a48);rect(1.2,z0+.55,1.7,z0+.72,0xf6f0e2);rect(3.9,z0,4.7,z0+1.9,mix(0x9a6a48,h.trim,.3));line([[4.3,z0+.1],[4.3,z0+1.8]])}
  else{rect(1,z0+.25,2.9,z0+.55,0x8f5a4a);rect(1,z0+.55,1.25,z0+1,0x8f5a4a);rect(3.6,z0,4.6,z0+1.15,mix(h.wall,ink,.25));rect(3.8,z0+.1,4.4,z0+.7,0x3a2f2c);poly([[3.95,z0+.12],[4.25,z0+.12],[4.1,z0+.45]],0xe0803a,{w:.8})}
  // The stair climbs behind the spine wall.
  if(f<floors.length-1){const n=12,y0=spine+.5,run=D-.9-y0;let p=[[f%2?y0+run:y0,z0]];for(let i=0;i<n;i++){const t=(i+1)/n,q=f%2?y0+run*(1-i/n):y0+run*i/n,q2=f%2?y0+run*(1-t):y0+run*t;p.push([q,z0+(z1-z0)*t],[q2,z0+(z1-z0)*t])}line(p,{w:2.2});line(p.filter((_,i)=>i%2).map(([y,z])=>[y,z+.85]),{w:1.2,stroke:0x6b4a30})}
  else{rect(spine+.6,z0,spine+2.2,z0+.9,0xdfe6e0);rect(D-1.7,z0+.55,D-.6,z0+.65,0x9a6a48)}
 })
 rect(0,e-.22,D,e,cut,{w:.8})
 // Outer walls, open where the windows are.
 for(const [y0,y1,back] of [[0,.38,0],[D-.38,D,1]])floors.forEach(([z0,z1],f)=>{
  const sill=back||f||h.v.ground==='door'?.85:.1,head=Math.min(z1-z0-.4,back?2.2:f?2.45:2.7)
  rect(y0,z0,y1,z0+sill,cut,{w:.8});rect(y0,z0+head,y1,z1,cut,{w:.8});rect(y0+.12,z0+sill,y1-.12,z0+head,0xbfd0d4,{w:.9});if(!back)rect(y0-.1,z0+sill-.1,y1,z0+sill,stoneColor,{w:.8})
 })
 rect(-.15,-1.5,.45,floors[0][0],cut,{w:.8});rect(D-.45,-1.5,D+.15,floors[0][0],cut,{w:.8})
 s.line(P(line2),{stroke:cut,w:.26*k1});s.line(P(line2.map(([y,z])=>[y,z+.12])),{stroke:h.color,w:.12*k1})
 if(!h.across&&R>1.2&&!['mansard','tower','cone'].includes(form)){line([[m,e],[m,e+R-.2]],{w:.13*k1,stroke:0x8a6444});line([[m*.45,e+R*.42],[D-m*.45,e+R*.42]],{w:.11*k1,stroke:0x8a6444});line([[m,e+.2],[m*.55,e+R*.5]],{w:.08*k1,stroke:0x8a6444});line([[m,e+.2],[D-m*.55,e+R*.5]],{w:.08*k1,stroke:0x8a6444})}
 if(h.across)for(let y=.9;y<D-.4;y+=1.35)line([[y,e+.1],[y,e+R-.1]],{w:.08*k1,stroke:0xa98a68})
 if(['mansard','tower'].includes(form)){line([[1,e+R*.74],[D-1,e+R*.74]],{w:.12*k1,stroke:0x8a6444});rect(2,e+.02,4,e+.5,0xe9dfc9)}
 if(form==='flat'||form==='parapet'||form==='crenel'||form==='crest'||form==='chhatri')for(const y of [0,D-.3])rect(y,e,y+.3,e+.85,cut,{w:.8})
 // Street side and yard side.
 if(F)rect(-F,0,0,.06,grass);else if(h.lift>.6){const n=Math.round(h.lift/.18);for(let i=0;i<n;i++)rect(-.5-(i+1)*.27,0,-.5-i*.27,h.lift*(n-i)/n,stoneColor,{w:1});rect(-.5,0,0,h.lift,stoneColor)}
 const has=h.has
 if(has('crown')&&has('balcony')){const t0=floors[1][0];rect(-1.25,t0-.16,0,t0,cut);for(let f=2;f<floors.length;f++)rect(-1.25,floors[f][0]-.16,0,floors[f][0],cut);for(let f=1;f<floors.length;f++)line([[-1.2,floors[f][0]],[-1.2,floors[f][0]+.95],[0,floors[f][0]+.95]],{w:2});const n=14,p=[];for(let i=0;i<=n;i++)p.push([-1.25-3*(1-i/n),t0*i/n]);line(p.flatMap(([y,z],i)=>i?[[p[i-1][0],z],[y,z]]:[[y,z]]),{w:2.4});line(p.map(([y,z])=>[y,z+.9]),{w:2});const q=floors.at(-1)[0]+2.4;for(const [z] of floors.slice(1)){rect(D,z-.16,D+1.6,z,0x9a8468);line([[D+1.55,z],[D+1.55,z+.95],[D,z+.95]],{w:1.8})}line([[D+1.5,0],[D+1.5,q]],{w:3});line([[D,q+.3],[D+1.8,q]],{w:4})}
 else if(has('balcony')||has('gallery'))for(const [z] of floors.slice(1)){const q=has('gallery')?1.7:.85;rect(-q,z-.16,0,z,cut,{w:.9});line([[-q+.05,z],[-q+.05,z+.95],[0,z+.95]],{w:2})}
 const view={r:[0,1,0],poly:(p,q)=>s.poly(p.map(([,y,z])=>[X(y),Z(z)]),q)};tree(view,0,D+4.2,4.6,{kind:flora(style)==='conifer'?'conifer':'round'});person(view,0,-F-1.9,0x4f7f96,0);person(view,0,D+1.9,0xd1a04a,1);if(F>4)tree(view,0,-F+.9,2.4)
 line([[a,0],[0,0]],{w:3.4});line([[D,0],[b,0]],{w:3.4})
 // Levels, in metres above the street.
 for(const [i,z] of [0,...floors.slice(1).map(f=>f[0]),e,...(R>1?[e+R]:[])].entries()){const y=b-1.5;line([[D+.5,z],[b-.2,z]],{w:.9,stroke:mix(ink,paper,.35)});s.poly([[X(y),Z(z)],[X(y)-9,Z(z)-14],[X(y)+9,Z(z)-14]],{fill:ink,stroke:null});s.text(X(y)+14,Z(z)-6,(z?'+':'±')+z.toFixed(2),{size:27,font:'sans'});void i}
 return s
}
const timberColor=0x6b4a30,stoneColor=0xcfc6b2
// Windows, doors with their steps, and roof edges of the five variants.
export function details(style){
 const s=new Sheet(W,1500),cell=W/5,k=132
 style.variants.forEach((v,i)=>{
  const h=house(style,i,{fine:1}),cx=cell*(i+.5),wall=(y0,y1)=>{s.poly([[cell*i+12,y0],[cell*(i+1)-12,y0],[cell*(i+1)-12,y1],[cell*i+12,y1]],{fill:tint(h.wall,.92),stroke:mix(ink,paper,.5),w:1})}
  const face=(cy,scale)=>new Face(new View(s,{from:[0,-1,0],scale,cx,cy}),(u,z,d)=>[u,-d,z],1)
  wall(20,440);const tall=['french','fanlight','tall','ogee','arched','pointed','qamariya','shutter'].includes(v.window),F=face(tall?412:395,k*(tall?.98:1.12));pane(F,0,.3,v.window,{...h,span:2.3,room:2.75},{k:i*2});F.flush()
  wall(470,1000);s.poly([[cell*i+12,985],[cell*(i+1)-12,985],[cell*(i+1)-12,1000],[cell*i+12,1000]],{fill:tint(pavement),stroke:null});const G=face(985,k);doorway(G,0,Math.min(h.lift,1.1),v.doorway,h);G.flush();steps(G,0,{...h,lift:Math.min(h.lift,1.1),has:d=>d==='whitewash'&&h.has(d)})
  const r=house(style,i,{fine:0,storeys:1}),low={...r,H:.9,floors:[[0,.9]],D:Math.min(r.D,8)},q=new Sheet(W,W),view=new View(q,{from:[-.35,-1,.5],scale:60,cx:0,cy:0})
  block(view,[0,r.w],[0,low.D],[0,.9],r.wall);roofOnly(view,low)
  const [x0,y0,x1,y1]=q.bounds(),z=Math.min((cell-30)/(x1-x0),450/(y1-y0));s.add(q,cx-(x0+x1)/2*z,1475-y1*z,z)
 })
 return s
}
import {roofing,crowning} from '../../../web/src/houseModel.js'
const roofOnly=(view,h)=>{const q={...h,has:d=>h.has(d)&&!['hoist','statues'].includes(d)};roofing(view,q);crowning(view,q)}
// The house that stands alone in its garden or its fields.
export function villa(style){
 const o=style.house,has=f=>o.features.includes(f),D=o.depth,main=house(style,0,{villa:true,width:o.width,depth:D,storeys:o.storeys,form:o.form,features:o.features.filter(f=>['dormers','chimneys','frame','balcony','porch','vine','oriel','carved','lace','stucco','posts','beams','tiles','patterns','painted','corners','stonebase','boards','cornice','gypsum','sgraffito','tiledfront','quoins','fanlight','columns','brickart','cumba','shisa','altana','stonechimney','hoist','niches','logs'].includes(f)).concat(has('gallery')||has('deck')||has('raised')?['gallery']:[]),fine:0,base:has('raised')?2.6:undefined})
 if(has('arcade'))main.v={...main.v,ground:'arcade',doorway:['cusped','horseshoe','pointed'].includes(main.v.doorway)?main.v.doorway:'arched'};else main.v={...main.v,ground:'door'}
 if(o.storeys===1&&main.has('gallery'))main.has=(f=>d=>d!=='gallery'&&f(d))(main.has),main.porch=true
 const parts=[main],X=o.width
 if(has('annex')){const a=house(style,1,{x:X,villa:true,width:Math.max(4.5,X*.42),depth:D*.72,storeys:Math.max(1,o.storeys-1),form:['bell','stepped','horsehead'].includes(o.form)?'eaves':o.form==='cone'?'cone':o.form==='thatch'?'thatch':o.form==='gambrel'?'gambrel':'eaves',y:D*.2});a.v={...a.v,ground:'door'};parts.push(a)}
 if(has('tower')){const a=house(style,0,{x:X*.36,villa:true,width:Math.min(5,X*.32),depth:4.6,storeys:o.storeys+1,form:style.id==='haveli'||style.build.cover==='terrace'?'flat':'hip',y:D*.3});a.v={...a.v,ground:'door'};parts.push(a)}
 if(has('silo'))parts.push({silo:1,x:X+7,y:D*.55,w:3,D:3,H:7,R:2})
 return fit((s,c)=>{
  const v=new View(s,{from:[-.62,-1,.55],...c}),x0=-5,x1=X+(has('annex')?X*.42+5:has('silo')?13:6),y0=-9,y1=D+4
  v.poly([[x0,y0,0],[x1,y0,0],[x1,y1,0],[x0,y1,0]],{fill:tint(['maghreb','adobe','haveli','yemen','savanna'].includes(style.id)?0xdcc39a:grass),stroke:mix(grass,ink,.4),w:1});v.poly([[X*.45,y0,0],[X*.45+1.8,y0,0],[X*.45+1.6,0,0],[X*.45+.2,0,0]],{fill:tint(pavement),stroke:null})
  const T=flora(style);tree(v,X*.2,D+2.6,7,{kind:T,k:1});tree(v,x1-2,D+1.5,8,{kind:T,k:2});tree(v,X*.7,D+2.4,6,{kind:'round',k:3})
  const court=has('court')
  if(court){block(v,[X-.3,X],[-6,0],[0,2.2],main.wall);}
  for(const h of parts.sort((a,b)=>v.depth([b.x+b.w/2,b.y+b.D/2,0])-v.depth([a.x+a.w/2,a.y+a.D/2,0]))){
   if(h.silo){const n=12;for(let i=0;i<n;i++){const P=(j,z)=>[h.x+1.5*Math.cos(j/n*Math.PI*2),h.y+1.5*Math.sin(j/n*Math.PI*2),z],q=[P(i,0),P(i+1,0),P(i+1,7),P(i,7)];if(v.faces(q))v.poly(q,{fill:tint(0xc9c4b8,v.shade(q)),w:.7})}cone(v,h.x,h.y,7,1.6,1.6,0x9a4632);continue}
   draw(v,h)
  }
  if(court){tree(v,X*.5,-3,3.2,{k:4,color:0x8aa65a});block(v,[0,.3],[-6,0],[0,2.2],main.wall);block(v,[0,X*.36],[-6.3,-6],[0,2.2],main.wall);block(v,[X*.62,X],[-6.3,-6],[0,2.2],main.wall);block(v,[X*.34,X*.64],[-6.4,-5.9],[2.2,2.6],main.color)}
  else{tree(v,-3,-4.5,3,{k:5});for(let i=0;i<6;i++){const a=X*.62+i*.9;v.poly([[a,-4.6,0],[a+.6,-4.6,0],[a+.6,-1.8,0],[a,-1.8,0]],{fill:tint(i%2?0x7f9f55:0x97b065),w:.7})}}
  person(v,X*.45-1.2,-5.2,0xb5564a,1)
 })
}
import {cone} from '../../../web/src/houseModel.js'
export const views={front,back,roof,above,closeup,section,details,house:villa}
