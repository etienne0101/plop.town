import {RAILING,CORNICE,LOUVRE,FLOWERS,LACE,LINTEL} from './trims.js'

// One local frame per exposed facade, shared by housing and retail.
export function frontage(detail,pane,paris,flemish,level,height,wall,rich,corner,quad,across,open=true,seed=0){
 const iron=0x29373d,stone=paris?0xe6d4b7:0xe5c996
 if(corner){
  // Both façades overlap here, so the corner reads as one solid pier.
  const x=corner*.474
  detail(x,.015,.13,.464,.06,stone,.509)
  detail(x,.426,.16,.053,.09,stone,.509)
 }
 if(paris||flemish){
  detail(0,.454,1.005,.046,.094,stone,.514)
  if(paris&&(level===2||level===5||height===3&&level===1)){
   detail(0,-.016,1.006,.046,.206,stone,.586)
   quad(LACE,0,.03,1.006,.142,iron,.683)
   if(open)for(const s of [-1,1])across(LACE,s*.499,.03,.18,.142,iron,.594)
   for(const s of [-.32,.32])detail(s,-.068,.059,.096,.118,stone,.56)
  }
  if(paris&&level===height-1)quad(CORNICE,0,.395,1.004,.098,stone,.562)
  if(flemish)detail(0,.375,1,.026,.028,stone,.519)
 }
 if(!level||!paris&&!flemish)return false
 const bays=paris?[-.31,0,.31]:[-.228,.228]
 for(const a of bays){
  pane(a,.055,.209,.34,stone)
  detail(a,.041,.232,.029,.083,stone,.545)
  detail(a,.394,.244,.028,.072,stone,.532)
  if(paris){
   // Carved heads on the noble floors, plain keystones higher up.
   if(level<3)quad(CORNICE,a,.398,.25,.05,stone,.569)
   else detail(a,.414,.057,.033,.075,0xc4b49b,.54)
   if(!(level===2||level===5||height===3&&level===1))quad(RAILING,a,.052,.215,.098,iron,.571)
   if(open&&!rich&&(seed*7+level*3+Math.round(a*3))%11===0)quad(FLOWERS,a,.05,.2,.085,0xd2353c,.6)
  }else{
   quad(LINTEL,a,.388,.27,.05,0x9c4a35,.552)
   if((seed*5>>1)%3)for(const s of [-1,1])quad(LOUVRE,a+s*.132,.055,.056,.335,seed%2?0x2f5a46:0x7a2f2b,.535)
  }
 }
 if(rich){
  const a=bays[0]
  detail(a,.047,.225,.057,.072,0x764232,.604)
  detail(a,.095,.212,.039,.087,0x45663e,.61)
  for(const s of [-1,0,1])detail(a+s*.064,.124,.044,.037,.034,s?0xcf5648:0xffdda3,.63)
 }
 return true
}

export function mansard(x,z,top,wall,visible,face,put,form,profile,style){
 // Inset only along the outside walls. Continue the zinc slopes across
 // party walls at the same height as the adjoining bay.
 const pitch=style?style.rise/.42:1
 const zinc=style?.roof??0x65717d,slate=style?.roof??0x414d5c
 const inset=([a,h,b])=>[
  x+(a-x)*(visible[a>x?0:2]?.69:1),.353+h*.068,
  z+(b-z)*(visible[b>z?1:3]?.69:1)
 ]
 if(profile.rectangle){
  for(const t of profile.triangles)face(t.map(inset),top,pitch,zinc)
 }else{
  // A concave return needs the same break of pitch on both slopes.
  // Intersect each triangle with the line where slate gives way to zinc.
  const split=.31*profile.scale
  for(const t of profile.triangles){
   const upper=[],lower=[]
   for(let k=0;k<3;k++){
    const a=t[k],b=t[(k+1)%3]
    if(a[1]>split)upper.push([a[0],.353+a[1]*.068,a[2]])
    else lower.push([a[0],.009,a[2]])
    if((a[1]>split)===(b[1]>split))continue
    const f=(split-a[1])/(b[1]-a[1])
    const mid=[a[0]+f*(b[0]-a[0]),.353,a[2]+f*(b[2]-a[2])]
    upper.push(mid);lower.push(mid)
   }
   for(const poly of [upper,lower])for(let k=2;k<poly.length;k++)
    face([poly[0],poly[k-1],poly[k]],top,pitch,poly===upper?zinc:slate)
  }
 }
 for(let k=0;k<4;k++){
  const u=[1,0,-1,0][k],v=[0,1,0,-1][k],r=Math.atan2(u,v)
  const f=(a,b,h)=>[x+a*v+b*u,h,z-a*u+b*v]
  if(!visible[k])continue
  const p=inset(profile.edge[2*k]),q=inset(profile.edge[(2*k+2)%8])
  const A=f(.5,.5,.009),B=f(-.5,.5,.009)
  if(profile.rectangle)face([A,B,p,B,q,p],top,pitch,slate)
  const part=(a,b,h,w,t,d,c,shape=0)=>{
   const [px,,pz]=f(a,b,h)
   put(shape,px,top+h,pz,w,t,d,c,r)
  }
  part(0,.52,-.018,1.034,.052,.099,wall)
  if(style){
   part(0,.494,.021,1,.026,.039,style.lintelColor)
   if(!style.dormers)continue
   const h=Math.min(.236,.23*pitch+.023)
   for(const a of style.doubleDormers?[-.225,.225]:[0]){
    part(a,.416,.025,.174,h,.177,wall)
    part(a,.511,.043,.116,h-.036,.025,style.frames,15)
    part(a,.422,h+.021,.218,.081,.214,style.trim,4)
    part(a,.513,.024,.201,.021,.058,style.lintelColor)
   }
   continue
  }
  // A single centred light is typical. Occasionally pair them across a
  // bay, using the building's position so the pattern survives a reload.
  const pair=form!==2&&Math.abs(Math.sin(x*42.71+z*91.3))<.32
  for(const a of pair?[-.213,.213]:[0]){
   part(a,.423,.041,.164,.201,.128,wall)
   part(a,.49,.061,.111,.154,.019,0x2d4554)
   part(a,.503,.06,.011,.161,.013,wall)
   part(a,.431,.238,.206,.074,.19,0x74818a,form%2?1:4)
  }
 }
}

export function steppedGable(x,z,top,side,wall,put,form=0){
 const u=[1,0,-1,0][side],v=[0,1,0,-1][side],angle=Math.atan2(u,v)
 const part=(a,b,y,w,h,d,c)=>put(0,x+a*v+b*u,top+y,z-a*u+b*v,w,h,d,c,angle)
 const steps=4+form%3,rise=.64/steps
 for(let n=0;n<steps;n++){
  const w=.994-.772*n/(steps-1)
  part(0,.496,n*rise,w,rise+.004,.078,wall)
  part(0,.501,(n+1)*rise-.014,w+.018,.026,.094,0xead4af)
 }
 for(const a of [-.147,.147]){
  part(a,.546,.065,.136,.202,.018,0xecd8b8)
  part(a,.561,.079,.102,.16,.019,0x293a44)
  part(a,.575,.081,.012,.162,.014,0xe0cead)
 }
 part(0,.549,.348,.072,.116,.014,0x393635)
 part(0,.5,.647,.106,.079,.092,0xd0ba96)
}
