// Draws the plates of a style: eight SVG views and a five page PDF.
import {folder,put} from './lib/registry.mjs'
import {views} from './lib/plates.mjs'
import {Sheet,pdf,ink,mix,paper} from './lib/sheet.mjs'
const W=2100,H=2970,M=60,soft=mix(ink,paper,.35),em={serif:.45,italic:.42,sans:.52,bold:.57}
const wrap=(text,size,width,font='serif')=>{const lines=[''];for(const w of text.split(' ')){const next=lines.at(-1)?lines.at(-1)+' '+w:w;if(next.length*size*em[font]>width&&lines.at(-1))lines.push(w);else lines[lines.length-1]=next}return lines}
const rgb=h=>parseInt(h.slice(1),16)
function page(style,n,title){
 const s=new Sheet(W,H)
 s.text(M,92,'PLOP TOWN  ·  ARCHITECTURE REGISTRY',{size:24,font:'bold',color:soft});s.text(W-M,92,`${style.name.en}  ·  ${n} / 5`,{size:24,font:'sans',anchor:'end',color:soft})
 s.line([[M,116],[W-M,116]],{w:2});if(title)s.text(M,176,title,{size:46,font:'italic'})
 return s
}
// Lay drawings under one another, all as wide as the space allows.
function stack(s,top,bottom,items){
 const width=W-2*M,gap=74,free=bottom-top-gap*items.length,k=Math.min(width/2000,free/items.reduce((a,[,v])=>a+v.h,0))
 let y=top;for(const [caption,v] of items){s.text(M,y+34,caption,{size:29,font:'italic',color:soft});y+=52;s.add(v,M+(width-v.w*k)/2,y,k);y+=v.h*k+gap-52}
 return y
}
export function drawings(style){return Object.fromEntries(Object.entries(views).map(([name,draw])=>[name,draw(style)]))}
export function plate(style,d=drawings(style)){
 const one=page(style,1);one.text(M,226,style.title,{size:92});one.text(M,286,style.name.fr,{size:42,font:'italic',color:soft})
 let y=352;for(const l of wrap(style.text,34,W-2*M)){one.text(M,y,l,{size:34});y+=46}
 stack(one,y+10,H-330,[['The terrace from the street: five variants side by side',d.front],['The same terrace from the yard',d.back]])
 style.variants.forEach((v,i)=>{const w=(W-2*M)/5,x=M+w*i;['wall','trim','roof','door'].forEach((k,j)=>{const c=(w-24)/4;one.poly([[x+c*j,H-250],[x+c*(j+1),H-250],[x+c*(j+1),H-170],[x+c*j,H-170]],{fill:rgb(v[k]),w:1.4});one.text(x+c*(j+.5),H-142,k,{size:20,font:'sans',anchor:'middle',color:soft})});one.text(x,H-100,`${'ABCDE'[i]}  ${v.wall}  ${v.trim}`,{size:22,font:'sans'})})
 const two=page(style,2,'A façade up close');{const k=Math.min((W-2*M)/2000,(H-310)/d.closeup.h);two.add(d.closeup,(W-2000*k)/2,H-70-d.closeup.h*k,k)}
 const three=page(style,3);stack(three,140,H-50,[['The roofs, seen obliquely',d.roof],['From the roof, over the yards',d.above]])
 const four=page(style,4);stack(four,140,H-50,[['Section from the street to the yard, levels in metres',d.section],['Windows, doors and steps, roofs of the five variants',d.details]])
 const five=page(style,5);y=stack(five,140,H-1050,[[`On its own land: ${style.house.title.toLowerCase()}`,d.house]])+30
 const names=['Variant','Storeys','Roof','Windows','Door','Steps','Ground floor'],at=[M,M+230,M+430,M+740,M+1080,M+1370,M+1640]
 names.forEach((n,i)=>five.text(at[i],y,n,{size:28,font:'bold'}));five.line([[M,y+14],[W-M,y+14]],{w:1.4})
 style.variants.forEach((v,i)=>{y+=50;five.poly([[at[0]+50,y-24],[at[0]+130,y-24],[at[0]+130,y+4],[at[0]+50,y+4]],{fill:rgb(v.wall),w:1});five.poly([[at[0]+130,y-24],[at[0]+170,y-24],[at[0]+170,y+4],[at[0]+130,y+4]],{fill:rgb(v.trim),w:1});['ABCDE'[i],v.storeys,v.form,v.window,v.doorway,v.steps,v.ground].forEach((t,j)=>five.text(at[j],y,t,{size:28,font:'sans'}))})
 y+=90;const w=style.where,where=[...(w.note?[w.note]:[]),...w.regions,...w.countries,...w.cities.map(c=>c.name)];five.text(M,y,'Where',{size:28,font:'bold'});for(const l of wrap(where.join(', ')||'Wherever no regional reference applies',27,W-2*M-230,'sans').slice(0,5)){five.text(M+230,y,l,{size:27,font:'sans'});y+=38}
 y+=24;five.text(M,y,'References',{size:28,font:'bold'});for(const l of [`Wikipedia: ${style.references.wikipedia}`,...style.references.commons.map(c=>'Wikimedia Commons: Category:'+c)]){five.text(M+230,y,l,{size:27,font:'sans'});y+=38}
 for(const l of wrap('An artistic interpretation drawn from the written description of the style. No photograph is copied. Generated from style.json by 3d-models-registries/scripts/draw.mjs.',25,W-2*M,'italic')){y+=34;five.text(M,y,l,{size:25,font:'italic',color:soft})}
 return pdf([one,two,three,four,five],{title:'Plop Town architecture: '+style.title})
}
export function draw(style){
 const d=drawings(style),titles={front:'street front',back:'yard side',roof:'roofs',above:'view from the roof',closeup:'façade up close',section:'section',details:'windows, doors and roofs',house:style.house.title};let bytes=0
 for(const [name,s] of Object.entries(d)){const x=s.svg(`${style.title}: ${titles[name]}`,{width:name==='closeup'?1400:1600});bytes+=x.length;put(folder(style.id)+name+'.svg',x)}
 const p=plate(style,d);put(folder(style.id)+'plate.pdf',p);return bytes+p.length
}
