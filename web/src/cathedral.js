import {motif} from './ornaments.js'

// Narrow clerestory above the aisles, with a wider crossing. All stonework
// uses the town's existing solids and stained glass atlas.
export function cathedral(part,rank,tiles,style){
 const chalk=style?.lintelColor??0xf2e3c5,wall=style?.wall??0xdac9ab,base=style?.trim??0xb8a183,shadow=0x857664,slate=style?.roof??0x3c5266
 const roof=rank===3?slate:tiles,gold=0xc7933a
 const box=(...v)=>part(0,...v),gable=(...v)=>part(4,...v)
 const panel=(art,x,y,z,w,h,d=.012)=>box(x,y,z,w,h,d,0x334461,0,motif[art])
 const cross=(x,y,z)=>{
  box(x,y,z,.009,.084,.009,gold)
  box(x,y+.053,z,.054,.009,.009,gold)
 }
 const pinnacle=(x,y,z,w,h)=>{
  box(x,y,z,w,.021,w,chalk)
  part(1,x,y+.021,z,w,h,w,wall)
 }
 const rose=(x,y,z,d)=>{
  part(7,x,y-d*.6,z+.009,d*1.2,d*1.2,.081,chalk)
  panel('rose',x,y-d/2,z+.003,d,d)
 }
 const portal=(x,z,w,h)=>{
  for(let k=0;k<3;k++){
   const a=w*(1-k*.146),b=.09+h*(.65-k*.034),v=z+k*.009,c=[base,chalk,shadow][k]
   box(x,.09,v,a,b-.09,.023,c)
   gable(x,b,v,a,h*(.35-.056*k),.023,c)
  }
  panel('door',x,.09,z+.032,w*.6,h*.567)
  gable(x,.09+h*.56,z+.032,w*.6,h*.181,.012,0x59372a)
  box(x,.09,z+.041,.008,h*.58,.01,base)
 }
 // Nave, choir and polygonal chevet.
 box(0,.09,.058,.295,.462,.714,wall)
 box(0,.538,.058,.325,.024,.732,chalk)
 gable(0,.562,.058,.343,.205,.74,roof)
 box(0,.761,.058,.021,.014,.735,base)
 // A metal ridge and two lower eaves tie the nave to the crossing.
 box(0,.774,.058,.013,.01,.737,gold)
 for(const s of [-1,1]){
  box(s*.168,.55,.058,.016,.02,.74,base)
  if(style?.dormers)for(const z of style.doubleDormers?[-.12,.175]:[.05]){
   box(s*.124,.567,z,.098,.093,.078,chalk)
   panel('glass',s*.175,.575,z,.009,.071,.049)
   part(4,s*.125,.659,z,.102,.052,.12,roof,Math.PI/2)
  }
 }
 part(6,0,.09,-.296,.294,.46,.294,wall)
 part(10,0,.55,-.296,.326,.218,.326,roof)
 for(let j=-2;j<=2;j++){
  const a=j*Math.PI/5.33,u=Math.sin(a),v=Math.cos(a)
  box(.149*u,.223,-.296-.149*v,.06,.216,.014,0x334461,-a,motif.glass)
  const edge=a+.29
  box(.159*Math.sin(edge),.09,-.296-.159*Math.cos(edge),.021,.39,.028,base,-edge)
 }
 box(0,.09,-.066,.76,.398,.209,wall)
 gable(0,.488,-.066,.24,.198,.796,roof,Math.PI/2)
 for(const s of [-1,1]){
  const side=(x,y,z,w,h,art='glass')=>panel(art,s*x,y,z,.013,h,w)
  box(s*.211,.09,.027,.137,.197,.604,wall)
  gable(s*.21,.287,.027,.167,.085,.608,roof)
  for(const z of [-.23,.076,.179]){
   side(.28,.128,z,.067,.13)
   side(.149,.377,z,.071,.145)
  }
  // Buttresses bridge the aisle roof and carry the weight of the vault.
  for(const z of [-.283,-.17,.027,.129,.236]){
   box(s*.305,.09,z,.063,.231,.029,base)
   box(s*.305,.321,z,.045,.074,.029,chalk)
   part(0,s*.224,.405,z,.201,.031,.029,wall,0,undefined,-s*.655)
   pinnacle(s*.305,.39,z,.046,.109)
  }
  side(.381,.166,-.066,.132,.178)
  side(.382,.349,-.066,.12,.12,'rose')
  for(const d of [-1,1]){
   box(s*.376,.09,-.066+d*.094,.049,.416,.026,chalk)
   pinnacle(s*.376,.506,-.066+d*.094,.037,.105)
  }
 }
 if(rank===3){
  part(6,0,.642,-.066,.154,.149,.154,base)
  part(6,0,.783,-.066,.166,.023,.166,chalk)
  part(10,0,.806,-.066,.165,.298,.165,slate)
  cross(0,1.104,-.066)
 }
 // West front, with a deep central portal and three levels of tracery.
 box(0,.09,.405,.366,.457,.045,wall)
 gable(0,.547,.412,.366,.211,.046,wall)
 portal(0,.437,.249,.244)
 box(0,.339,.431,.367,.016,.03,chalk)
 rose(0,.461,.443,.176)
 for(const s of [-1,1]){
  box(s*.14,.355,.433,.018,.189,.026,chalk)
  pinnacle(s*.14,.544,.433,.034,.074)
  for(const t of [-1,1])panel('arcade',s*.116,.361+(t+1)*.059,.438,.025,.053)
 }
 for(let j=-3;j<=3;j++){
  const h=.113-Math.abs(j)*.026
  panel('arcade',j*.036,.583,.438,.031,h)
 }
 cross(0,.761,.425)
 for(const s of [-1,1]){
  const x=s*.258
  box(x,.09,.329,.177,.652,.195,wall)
  portal(x,.433,.135,.183)
  panel('glass',x,.307,.43,.111,.182)
  panel('glass',s*.35,.293,.329,.016,.198,.117)
  panel('arcade',s*.35,.574,.329,.016,.139,.127)
  for(const t of [-1,1]){
   box(s*.35,.09,.329+.082*t,.022,.638,.025,base)
   box(x+t*.057,.298,.443,.012,.212,.023,chalk)
   pinnacle(x+t*.057,.51,.443,.021,.055)
  }
  box(x,.302,.44,.123,.014,.024,chalk)
  box(x,.489,.44,.123,.012,.024,chalk)
  for(const y of [.275,.515,.733])box(x,y,.329,.201,.024,.218,chalk)
  for(const t of [-1,1]){
   box(x+t*.077,.09,.432,.023,.645,.032,base)
   panel('arcade',x+t*.031,.565,.431,.052,.149)
   panel('arcade',x+t*.031,.565,.227,.052,.149)
   for(const v of [-1,1])pinnacle(x+t*.086,.758,.329+v*.094,.034,.125)
  }
  box(x,.757,.329,.178,.047,.191,base)
  if(style?.towerType==='square'){
   box(x,.804,.329,.185,.023,.199,roof)
   for(const t of [-1,1]){
    box(x,.82,.329+t*.089,.188,.047,.02,wall)
    box(x+t*.084,.82,.329,.02,.047,.186,wall)
    for(const u of [-1,1])pinnacle(x+t*.083,.85,.329+u*.089,.037,.093)
   }
   continue
  }
  if(style?.towerType==='lantern'){
   part(6,x,.804,.329,.176,.148,.176,wall)
   for(let j=0;j<8;j++){
    const a=j*Math.PI/4
    part(0,x+.087*Math.sin(a),.819,.329+.087*Math.cos(a),.035,.105,.01,shadow,a)
   }
   part(6,x,.95,.329,.192,.024,.192,chalk)
   part(2,x,.95,.329,.192,.201,.192,roof)
   part(5,x,1.125,.329,.036,.048,.036,gold)
   cross(x,1.164,.329)
   continue
  }
  part(10,x,.804,.329,.216,.416,.216,roof)
  for(const t of [-1,1]){
   gable(x,.791,.329+t*.092,.099,.086,.023,chalk)
   panel('arcade',x,.796,.329+t*.108,.046,.047)
   gable(x+t*.092,.791,.329,.099,.086,.023,chalk,Math.PI/2)
   panel('arcade',x+t*.108,.796,.329,.012,.047,.046)
  }
  cross(x,1.22,.329)
 }
}
