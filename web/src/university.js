import {customRoof} from './customRoof.js'
import {customFacade} from './customFacade.js'
import {X,Y,dirs} from './land.js'
import {roofCell} from './roof.js'
import {foundation,lowerFacade} from './foundations.js'
import {clearance} from './commerce.js'
import {isStreet} from './streets.js'

// A college has a single great hall, flanked by galleries. The widest
// exposed frontage determines where the portico and clock belong.
export function university(group,cells,base,terrain,grid,put,set,face,style,clipped,cornerBay){
 const neighbor=(i,k)=>grid?grid.lots[i].neighbors[k]:i+dirs[k]
 const has=i=>cells[i]?.id==='college'
 const front=group.filter(i=>!clipped.has(i)&&!has(neighbor(i,1)))
 const visible=new Set(front),wings=[]
 for(const i of front)if(visible.delete(i)){
  const row=[i]
  for(let k=0;k<row.length;k++)for(const d of [0,2]){
   const j=neighbor(row[k],d)
   if(visible.delete(j))row.push(j)
  }
  row.sort((a,b)=>grid?grid.lots[a].x-grid.lots[b].x:X(a)-X(b))
  wings.push(row)
 }
 const centre=r=>r[Math.floor(r.length/2)]
 const score=r=>r.length*1000+(grid?grid.lots[centre(r)].z:Y(centre(r)))
 const main=wings.sort((a,b)=>score(b)-score(a))[0]??group
 const accessible=i=>cells[i].porch==null&&(!cells[neighbor(i,1)]||isStreet(cells[neighbor(i,1)].id))
 const middle=Math.floor(main.length/2)
 let hall=centre(main)
 for(let d=0;d<main.length;d++){
  const bay=[main[middle-d],main[middle+d]].find(i=>i!=null&&accessible(i))
  if(bay!=null){hall=bay;break}
 }
 const large=group.length>=5
 const limestone=style.custom?style.wall:0xf4dfb0,stone=0xb19b79,brick=style.custom||style.kind==='brick'?style.wall:0xb87551
 const dark=0x263b49,copper=0x367369,brass=0xeaba57,banner=0x862d3e
 const roof=style.custom||style.kind==='brick'?style.roof:0x3a4959
 for(const i of group){
  set(i)
  const x=X(i),z=Y(i),h=cells[i].h,principal=i===hall
  const pavilion=large&&main.length>2&&(i===main[0]||i===main.at(-1))
  const extra=principal?.32:pavilion?.16:0
  const top=base+h*.5+.18+extra
  const block=(a,b,c,w,t,d,color,angle=0,roll=0)=>put(0,x+a,b,z+c,w,t,d,color,angle,roll)
  const round=(b,w,t,c)=>put(6,x,b,z,w,t,w,c)
  const ground=terrain.get(i),porch=cells[i].porch,cut=.5*clearance(cells[i])
  const wall=principal?limestone:brick
  if(clipped.has(i)){
   cornerBay(i,top,.274,roof,brick,limestone)
   continue
  }
  foundation(put,i,cells[i],base,ground,k=>cells[neighbor(i,k)],wall,stone,limestone,brass)
  block(0,base+cut,0,1,top-base-cut,1,wall)
  for(let side=0;side<4;side++){
   const next=neighbor(i,side),other=has(next)?cells[next].h:0
   const u=[1,0,-1,0][side],v=[0,1,0,-1][side],angle=Math.atan2(u,v)
   const at=(shape,a,b,w,t,d,color,out=.53,roll=0)=>put(shape,x+u*out+v*a,b,z+v*out-u*a,w,t,d,color,angle,roll)
   const grade=ground.edge(side),entry=principal&&side===1&&accessible(i)
   const grand=entry&&large&&h>=2&&base-grade<.4
   const landing=entry?Math.min(base,grade+.078):base
   if(!other&&porch==null){
    if(!entry)lowerFacade(at,base,grade,limestone,wall,isStreet(cells[next]?.id)||!cells[next]&&side===1,1,principal?4:3)
    else if(base-landing>1.53)lowerFacade(at,base,landing+1.13,limestone,wall,false)
    at(0,0,base,1,.089,.086,stone,.512)
    for(const a of [-.454,.454])at(0,a,base,.084,top-base,.078,limestone,.515)
   }
   for(let j=Math.max(other,cut*2);j<h;j++){
    const y=base+j*.5+(j?.18:0),height=j?.5:.68
    if(!style.custom&&grand&&j===1)continue
    if(style.custom){
     customFacade(style,(shape,a,b,w,t,d,color,out,roll)=>at(shape,a,y+b,w,t,d,color,out,roll),entry&&!j)
     continue
    }
    if(entry&&!j){
     const cap=Math.min(base+(grand?1.18:.68),landing+(grand?1.25:.94))
     const foot=ground.low-.16
     // Each tread is a solid plinth embedded below the downhill corner.
     for(let k=0;k<3;k++){
      const level=landing-k*.026
      at(0,0,foot,.91+k*.04,level-foot,.223+k*.051,k?stone:limestone,.61+k*.0255)
      at(0,0,level-.016,.925+k*.035,.016,.037,limestone,.72+k*.051)
     }
     const w=large?.376:.292,t=grand?.535:large?.416:.365
     at(9,0,landing,w+.095,t+.051,.03,dark,.53)
     at(7,0,landing+t-w*.5,w+.071,w,.084,stone,.55)
     at(2,0,landing+t-w*.45,w,.9*w,.049,dark,.55)
     for(const s of [-1,1]){
      at(9,s*w*.25,landing,w*.48,t,.024,0x603423,.574)
      for(const f of [.095,.52])at(9,s*w*.25,landing+t*f,w*.37,t*.36,.02,0x904e32,.581)
      at(0,s*.029,landing+t*.41,.012,.065,.018,brass,.594)
     }
     const beam=cap-.103
     for(const a of [-.392,-.254,.254,.392]){
      at(0,a,landing,.111,.052,.116,stone,.665)
      at(6,a,landing+.05,.094,.027,.094,limestone,.665)
      at(6,a,landing+.077,.073,beam-landing-.134,.073,limestone,.665)
      at(6,a,beam-.057,.093,.024,.093,stone,.665)
      at(0,a,beam-.033,.115,.033,.12,limestone,.665)
     }
     at(0,0,beam,.95,.092,.253,limestone,.62)
     at(0,0,beam+.023,.961,.041,.027,dark,.748)
     for(let k=-6;k<=6;k++)at(0,k*.072,beam+.031,.019,.024,.024,brass,.768)
     at(0,0,cap-.019,1,.034,.293,limestone,.628)
     if(grand&&h===2){
      at(7,0,beam-.27,.166,.166,.051,brass,.545)
      at(2,0,beam-.254,.135,.135,.039,dark,.553)
      at(9,0,beam-.215,.053,.053,.022,brass,.577,Math.PI/4)
     }else if(grand||cap<base+.65){
      at(4,0,cap+.013,.982,.184,.263,stone,.631)
      at(4,0,cap+.021,.794,.134,.026,limestone,.769)
      at(6,0,cap+.066,.056,.05,.056,brass,.785)
     }
     continue
    }
    const arcade=!j&&!principal
    for(const a of arcade?[-.205,.205]:[-.272,0,.272]){
     if(arcade){
      at(9,a,y+.073,.316,.296,.027,dark,.516)
      at(7,a,y+.199,.368,.355,.055,limestone,.538)
      at(2,a,y+.23,.301,.293,.044,dark,.524)
      for(const k of [-1,1])at(0,a+k*.165,y+.063,.042,.322,.074,limestone,.527)
      at(15,a,y+.134,.187,.226,.025,stone,.565)
     }else{
      at(15,a,y+.075,.179,.314,.025,limestone)
      at(0,a,y+.397,.207,.024,.069,limestone)
     }
    }
    at(0,0,y+height-.056,1,.056,.079,limestone,.513)
   }
   if(other<=h&&(other<h||extra)){
    at(0,0,top-.081,1.05,.081,.119,limestone,.512)
    at(0,0,top-.114,1.024,.029,.082,stone,.514)
   }
   if(side===1&&(principal||pavilion)&&!other&&(!principal||h>1&&!grand||h>2)){
    for(const a of [-.44,.44]){
     at(0,a,top-.499,.108,.377,.026,banner,.566)
     at(0,a,top-.473,.113,.024,.019,brass,.583)
     at(0,a,top-.309,.055,.055,.018,brass,.584,Math.PI/4)
    }
   }
  }
  if(principal){
   // Gilt clock, pediment, copper dome, drum and lantern.
   block(0,top-.054,.584,1.08,.062,.359,limestone)
   put(4,x,top,z+.593,1.07,.327,.319,limestone)
   for(const s of [-1,1])block(s*.267,top+.151,.756,.641,.04,.055,stone,0,-s*.548)
   put(7,x,top+.05,z+.772,.217,.217,.096,brass)
   put(2,x,top+.066,z+.761,.187,.187,.046,dark)
   block(.018,top+.12,.795,.015,.074,.012,limestone,0,-.46)
   block(-.03,top+.146,.794,.068,.013,.012,limestone,0,.2)
   const w=large?1.065:.863
   round(top,.994,.081,stone)
   round(top+.078,w*.86,.283,limestone)
   for(let j=0;j<12;j++){
    const a=j*Math.PI/6
    block(Math.sin(a)*w*.425,top+.131,Math.cos(a)*w*.425,.091,.171,.033,dark,a)
   }
   round(top+.337,w,.064,brass)
   put(2,x,top+.288,z,w*.994,.596,w*.994,copper)
   round(top+.855,.26,.06,brass)
   round(top+.907,.166,.18,limestone)
   put(10,x,top+1.081,z,.277,.176,.277,copper)
   put(5,x,top+1.231,z,.084,.094,.084,brass)
  }else{
   const join=j=>has(j)&&!clipped.has(j)&&j!==hall&&cells[j].h===h&&!pavilion&&!(large&&main.length>2&&(j===main[0]||j===main.at(-1)))
   if(style.custom)customRoof(style,x,z,top,roofCell(i,join,style.gable,grid),dirs.map((_,k)=>!join(neighbor(i,k))),face,put,i===group[0])
   else for(const t of roofCell(i,join,false,grid).triangles)face(t,top,.274,roof)
   if(pavilion){
    block(0,top+.201,0,.033,.44,.033,brass)
    block(.142,top+.469,0,.272,.157,.021,banner)
    block(.117,top+.519,.015,.052,.014,brass,0,Math.PI/4)
   }
  }
 }
}
