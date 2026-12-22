// The principal bay carries the sign and entrance. The wings continue its
// sill, pilaster and cornice lines, including around a return in the street.
const trades=['pastry','butcher','cheese']
const works=['brewery','distillery','cellar']
const cloister=['parish','abbey']
export const venues=new Set([...trades,...works,...cloister,'doctor','playhouse','brothel','fence','market'])

export function venueLift(id,size){
 const span=Math.min(3,Math.sqrt(size)-1)
 if(id==='playhouse')return .19+.093*span
 if(cloister.includes(id))return .24+.126*span
 if(id==='market')return .204+.114*span
 if(works.includes(id)&&id!=='cellar')return .077+.074*span
 return id==='doctor'&&size>=4?.088:0
}

const brass=0xe3b35e,stone=0xefdbb8,oak=0x543421,glass=0x345660
export function venueFront(id,detail,pane,accent,style,wall,door,head,upper,front){
 const {trim,kind}=style
 const timber=['log','board','frame'].includes(kind)
 const sacred=cloister.includes(id),show=id==='playhouse',mill=works.includes(id)
 const discreet=id==='fence'||id==='brothel'
 const frame=timber?trim:stone
 const band=(a,b,w,h,c,out=.54)=>detail(a,b,w,h,.02,c,out)
 const pilaster=(x,w,c)=>{
  detail(x,0,w,head,.094,c,.519)
  detail(x,.008,w+.044,.066,.115,c,.531)
  detail(x,head-.127,w+.042,.054,.112,c,.531)
 }
 const light=(a,y,w,h,c)=>{
  band(a,y-.016,w+.045,h+.032,c,.501)
  pane(a,y,w,h,c)
  band(a,y,.016,h,c)
  band(a,y+h*.64,w,.014,c)
  detail(a,y-.026,w+.074,.029,.081,c,.538)
 }
 const portal=(w,h,c)=>{
  detail(0,.006,w+.077,h+.04,.066,c,.529)
  band(0,.009,w,h,oak,.566)
  for(const s of [-1,1]){
   band(s*w*.246,h*.46,w*.396,h*.45,discreet||mill?trim:glass,.584)
   band(s*w*.07,h*.36,.018,.052,brass,.601)
  }
 }
 detail(0,0,1,.045,.059,frame,.51)
 detail(0,head-.078,1.012,.078,.105,frame,.524)
 band(0,head-.099,1,.024,show?brass:trim,.546)
 if(show){
  for(const s of [-1,1]){
   pilaster(s*.439,.083,frame)
   const a=s*(door?.31:.23)
   const y=head-.388
   detail(a,.087,door?.126:.301,head-.236,.046,accent,.517)
   if(door)band(a,.118,.018,head-.309,brass,.557)
   if(!door){
    pane(a,.14,.178,head-.357,brass,.558)
    band(a,.14,.016,head-.357,brass,.572)
    band(a,head-.281,.178,.014,brass,.572)
    detail(a,.115,.238,.033,.082,frame,.553)
   }
   else detail(a,y,.156,.035,.067,brass,.571)
  }
  if(door){
   portal(.382,.335,frame)
   detail(0,.367,.887,.054,.282,accent,.649)
   detail(0,.415,.912,.023,.294,brass,.65)
   for(let j=-4;j<=4;j++)band(.092*j,.378,.036,.027,0xffdd85,.793)
   detail(0,.452,.326,head-.56,.051,accent,.527)
   for(const s of [-1,1])detail(.045*s,head-.208,.026,.104,.032,brass,.575,s*.47)
  }
 }else if(sacred){
  for(const s of [-1,1]){
   pilaster(s*.44,.086,frame)
   const a=s*(door?.289:.212),w=door?.106:.182
   const h=head-.381
   light(a,.153,w,h,frame)
   for(const d of [-1,1])detail(a+d*w*.27,.14+h,w*.76,.032,.045,frame,.537,-d*.74)
   band(a,.162,w*.24,h*.87,accent,.553)
  }
  if(door){
   portal(.319,.396,frame)
   for(const s of [-1,1])detail(.101*s,.484,.271,.049,.096,frame,.563,-s*.57)
  }
 }else if(mill){
  for(const s of [-1,1]){
   detail(s*.46,0,.063,head-.079,.063,trim,.526)
   light(s*(door?.339:.221),.149,door?.114:.258,head-.315,frame)
  }
  if(door){
   portal(.428,.344,trim)
   for(const s of [-1,1]){
    detail(.344*s,.018,.164,.202,.159,0x995832,.663)
    for(const y of [.052,.161])detail(.344*s,y,.173,.022,.166,oak,.664)
   }
  }
 }else if(discreet){
  for(const s of [-1,1]){
   const a=s*(door?.31:.235)
   light(a,.129,.146,.195,frame)
   for(const d of [-1,1])band(a+d*.055,.113,.096,.225,accent,.559)
  }
  if(door){
   portal(.218,.321,trim)
   detail(.169,.253,.069,.096,.092,brass,.598)
   band(.169,.269,.052,.058,0xffdd85,.65)
  }
 }else if(id==='doctor'){
  for(const s of [-1,1]){
   const a=s*(door?.314:.225),w=door?.152:.221
   light(a,.112,w,head-.278,frame)
   for(const d of [-1,1])band(a+d*(w*.5+.04),.111,.047,head-.273,accent)
  }
  if(door){
   portal(.19,.318,frame)
   if(head>.5){
    for(const s of [-1,1]){
     detail(.169*s,0,.039,.366,.043,frame,.68)
     detail(.169*s,.016,.065,.06,.065,frame,.68)
    }
   }
   detail(0,.319,.389,.039,.202,accent,.621)
   detail(0,.321,.146,.141,.034,stone,.718)
   band(0,.339,.036,.106,accent,.739)
   band(0,.374,.106,.036,accent,.739)
  }
 }else if(id==='butcher'&&!upper){
  // Enamel fascia, chilled display cases and a cream cleaver on oxblood.
  // The service elevation has a loading door and a high grille.
  const red=0x81242b,cream=0xffedce
  detail(0,.006,1,.092,.058,red,.524)
  detail(0,.361,1,.094,.074,red,.531)
  for(const s of [-1,1])detail(s*.471,.014,.056,.36,.063,red,.53)
  if(!front&&!door){
   band(0,.033,.37,.31,red,.56)
   band(0,.042,.012,.295,brass,.576)
   for(const s of [-1,1]){
    band(s*.32,.202,.154,.097,glass,.551)
    for(let j=0;j<3;j++)band(s*.32,.218+j*.028,.154,.009,cream,.57)
   }
   return
  }
  for(const s of [-1,1]){
   const x=s*(door?.285:.217),w=door?.29:.38
   light(x,.107,w,.228,red)
   detail(x,.083,w+.04,.043,.137,cream,.59)
   for(let k=-1;k<=1;k++){
    const u=x+k*w*.31
    detail(u,.126,w*.282,k?.043:.059,.08,k?0xc55b51:0x9b3437,.594)
    band(u,.145,w*.18,.01,cream,.64)
   }
   for(const k of [-1,1]){
    band(x+k*.065,.261,.009,.077,brass,.56)
    detail(x+k*.065,.215,.057,.074,.052,0x9e3932,.579,k*.13)
   }
  }
  if(door){
   portal(.17,.308,red)
   detail(0,.337,.34,.132,.04,red,.592)
   band(-.039,.36,.147,.072,cream,.625)
   band(.092,.408,.115,.024,brass,.625)
  }
 }else if(trades.includes(id)){
  if(upper||!front&&!door){
   for(const s of [-1,1]){
    light(s*.229,.117,.186,.216,frame)
    for(const u of [-1,1])band(s*.229+u*.138,.106,.054,.241,trim)
   }
   return
  }
  const goods={pastry:[0xe7aa8e,0xffeee0],cheese:[0xedd183,0xffefbb]}[id]
  for(const s of [-1,1]){
   const a=s*(door?.293:.231),w=door?.272:.357
   light(a,.109,w,.208,accent)
   detail(a,.069,w+.039,.068,.113,oak,.589)
   for(const n of [-1,0,1])detail(a+n*w*.3,.137,w*.24,n?.043:.071,.079,goods[Number(!n)],.6)
  }
  detail(0,.339,1,.051,.189,accent,.605)
  if(door){
   portal(.173,.29,accent)
   for(let n=-3;n<=3;n++)band(n*.139,.338,.056,.052,stone,.701)
   detail(0,.322,.282,.101,.036,oak,.724)
   band(0,.335,.253,.074,accent,.75)
   if(id==='cheese'){
    for(let n=0;n<2;n++)band(0,.346+n*.025,.13-n*.04,.023,brass,.768)
   }else{
    band(0,.348,.132,.037,stone,.767)
    for(const n of [-1,0,1])band(n*.042,.381,.03,.017,goods[0],.769)
   }
  }
 }
}

// Place one feature on the ridge of the principal volume. Dimensions here
// follow the ridge, independently of the orientation of its supporting lot.
export function venueCrown(id,put,x,z,top,ridge,style,tiles,wall,rise,zinc){
 const {angle,length,width,size}=ridge
 const {trim}=style
 const y=top+.018+(zinc?.068:rise)*ridge.h,depth=y-top
 const cos=Math.cos(angle),sin=Math.sin(angle)
 const part=(shape,a,b,t,w,h,d,c,r=0)=>put(shape,x+a*cos+b*sin,y+t,z-a*sin+b*cos,w,h,d,c,angle+r)
 const centre=(k,t,w,h,c)=>part(k,0,0,t,w,h,w,c)
 const big=width>=2
 const monitor=(span,w,h,c)=>{
  part(0,0,0,-depth,span,depth,w,tiles)
  part(0,0,0,0,span,h,w,c)
  part(0,0,0,0,span+.053,.041,w+.061,trim)
  const count=Math.ceil(span/.24)
  for(const s of [-1,1])for(let i=0;i<count;i++)
   part(0,span*((i+.5)/count-.5),s*w*.5,.048,span/count*.76,h-.071,.022,glass)
  part(0,0,0,h,span+.066,.037,w+.084,trim)
  part(4,0,0,h+.035,w+.111,rise*w*.83,span+.094,tiles,Math.PI/2)
 }
 if(cloister.includes(id)){
  const w=id==='abbey'?.685:.534,h=.335+Math.min(5,size)*.075
  centre(0,-depth,w,depth+h,wall)
  centre(0,.04,w+.047,.051,stone)
  for(let i=0;i<4;i++){
   const r=i*Math.PI/2
   for(const s of [-1,1]){
    const a=w*.179*s,b=w*.504
    part(0,a*Math.cos(r)+b*Math.sin(r),b*Math.cos(r)-a*Math.sin(r),.127,w*.228,h-.193,.025,oak,r)
   }
  }
  centre(0,h,w+.091,.059,stone)
  const peak=rise*w*2.27
  centre(1,h+.057,w+.13,peak,tiles)
  centre(0,h+peak,.032,.26,brass)
  part(0,0,0,h+peak+.162,.153,.034,.034,brass)
 }else if(id==='brewery'||id==='distillery'){
  if(big||length>=3)monitor(Math.min(1.44,length*.44),.42,.204,wall)
  const a=big||length>=3?0:.164
  for(const s of big&&size>=6?[-1,1]:[1]){
   const x=s*a,z=big?.62:length>=3?.322:.138
   const h=.316+(big?.289:.036)
   const brick=id==='brewery'?0x9b5137:0xb36c40
   part(11,x,s*z,-depth,.183,h+depth,.183,brick)
   for(const t of [h-.092,h-.019])part(11,x,s*z,t,.216,.044,.216,stone)
   part(11,x,s*z,h+.025,.14,.009,.14,oak)
  }
 }else if(id==='pastry'||id==='butcher'){
  const a=length>=2?Math.min(.85,length*.27):.186
  const h=id==='pastry'?.205:.141
  part(0,a,-.13,-depth,.162,depth+h,.144,wall)
  part(0,a,-.13,h,.199,.033,.182,trim)
  for(const s of [-1,1])part(11,a+s*.04,-.13,h+.033,.06,.072,.06,0x95563f)
 }else if(id==='cheese'&&big){
  monitor(.593,.252,.129,trim)
 }else if(id==='playhouse'&&big){
  const w=Math.min(1.15,.39*width)
  centre(6,-depth,w,depth+.18,wall)
  centre(6,-.088,w+.048,.045,stone)
  centre(6,.158,w+.068,.046,brass)
  for(let i=0;i<12;i++){
   const r=i*Math.PI/6
   part(0,w*.5*Math.sin(r),w*.5*Math.cos(r),-.026,.118,.154,.029,glass,r)
  }
  centre(2,.194,w+.084,w*.396,tiles)
  centre(6,.173+w*.396,.061,.122,brass)
  centre(5,.274+w*.396,.107,.123,brass)
 }else if(id==='market'&&size>=2||id==='doctor'&&big||id==='playhouse'&&size>=2){
  const span=Math.min(2.69,length*(id==='market'?.69:.43))
  monitor(span,id==='market'?.491:.338,id==='doctor'?.148:.196,wall)
 }
}
