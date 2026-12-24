// Who is who in the crowd: a model, its colours and what it wears or carries,
// always the same for the same person. The movement itself lives in cast.js.
import {crowd,metre} from './cast.js'

const skins=[0xf7c08d,0xb9794c,0x82482e,0xe49a68,0xcd8654,0xf3cda6,0x9a5f3c,0x5f3622]
const hairs=[0x2a1d18,0x4a2f20,0x7a4a26,0xb5803f,0xd9b36a,0x8c8a86,0xa3431f,0x17131a]
const hues=[0xb54730,0x315c72,0x387465,0xc88427,0x765473,0x486399,0x802f38,0xd9a441,0x5b7f4b,0xa8576d,0x2f4858,0xcf6f4a,0xeadfc8,0x8fa9bd]
const legs=[0x374459,0x4a3b33,0x2c3440,0x5d5445,0x3d4f45,0x6b5a49,0x2b4a6b]
const shoes=[0x2b211d,0x472b22,0x5c3a26,0x23272f,0xe4ded2]
const linens=[0xfff3dc,0xf2e2c4,0xe9edf2,0xf7d9c9,0xdde8d4]
const finery=[0x1f2a44,0x4a1f2b,0x2c3b2e,0x5e4a86,0x7a2f3f,0x3b3f4a]
const canopies=[0x1d1f24,0x233a5c,0x6e2232,0x2f5a3c,0x1d1f24,0xc9902f,0xb7412f,0x4b3f6b]
const leather=0x472b22,brass=0xf1c66d
export const luck=(id,k)=>{let h=Math.imul(id+17,0x9e3779b1)^Math.imul(k+3,0x85ebca6b);h=Math.imul(h^h>>>15,0x2c1b3c6d);return ((h^h>>>13)>>>0)/4294967296}
const pick=(list,id,k)=>list[Math.floor(luck(id,k)*list.length)]

export function wardrobe(id,purpose,cold=false){
 const notable=!purpose&&id>=300000,rare=luck(id,11),things=[]
 const wear=(name,main,second)=>things.push([name,main,second??main])
 const woman=purpose!=='guard'&&purpose!=='sailor'&&luck(id,7)<.5
 let model=woman?(luck(id,8)<.45?'dress':'blouse'):pick(['suit','farmer','hoodie','tee','tee','hoodie'],id,8)
 let top=pick(hues,id,3),bottom=pick(legs,id,5),boots=pick(shoes,id,6),accent=pick(linens,id,4),hatted=false
 const hat=(...a)=>{wear(...a);hatted=true}
 if(!purpose&&!notable&&rare<.03){model='punk';hatted=true}
 if(purpose==='guard'){model='suit';top=0x9c3036;bottom=0x232b3a;boots=0x17171b;accent=brass;hat('kepi',0x384652,brass)}
 else if(purpose==='sailor'){model=rare<.5?'tee':'hoodie';top=0x214766;bottom=0xe9e4d6;hat('sailor',0x214766,0xbd3e36)}
 else if(purpose==='artisan'){model=woman?'blouse':'farmer';top=pick([0xa96736,0xd9c9a4,0x7d8f9a],id,3);bottom=0x3b5577;boots=leather;hat('cap',0x423c32)}
 else if(purpose==='student'){model=woman?'blouse':'hoodie';if(rare<.35)hat('mortar',0x253956,0xd8b060);wear('pack',pick([0x98532b,0x315c72,0x802f38,0x5b7f4b],id,9),0x4a2f20)}
 else if(purpose==='tourist'){model=woman?'blouse':rare<.5?'hoodie':'tee';hat('straw',0xe6c98a,pick(hues,id,9));if(rare<.6)wear('pack',pick(hues,id,10),0x4a2f20)}
 else if(purpose==='furtive'){model='hoodie';top=0x3e3847;bottom=0x2a2731;hat('hood',0x332e39)}
 else if(notable||purpose==='promenade'){
  model=woman?'dress':'suit';top=pick(finery,id,3);bottom=woman?top:rare<.6?top:0x2b2d33;boots=0x17171b
  if(!woman)hat('topHat',0x17171b,0x802f38);else if(rare<.6)hat('straw',0xf2e6c9,top)
  if(woman&&rare>.4)wear('bag',0x5a2a2a,brass)
 }else if(!hatted){
  if(rare<.12)hat('cap',pick(legs,id,9))
  else if(rare<.2)hat('beret',pick([0x17171b,0x802f38,0x233a5c],id,9))
  else if(rare<.27)hat('straw',0xe6c98a,pick(hues,id,9))
  else if(rare<.33&&woman)hat('kerchief',pick(hues,id,9))
  if(rare>.82)wear('basket',0xb07a3c,pick([0xc9402e,0xe39433,0x709e46],id,10))
  else if(rare>.68)wear('bag',pick([0x7d5226,0x2f4858,0xc9b18a],id,10),brass)
  else if(rare>.62)wear('book',pick(hues,id,10))
 }
 if(model==='dress')bottom=top
 if(cold&&purpose!=='guard'){
  if(!hatted)wear('beanie',pick(hues,id,12),pick(linens,id,13))
  wear('scarf',pick(hues,id,13),pick(linens,id,12))
 }
 return {model,ink:[pick(skins,id,1),pick(hairs,id,2),top,bottom,boots,accent],things,
  hands:things.some(t=>t[0]==='basket'||t[0]==='bag'||t[0]==='book'),parasol:notable&&woman&&rare<.4?pick([0xf2e6c9,0xd98aa0,0x9cc3d5],id,9):0,
  canopy:pick(canopies,id,14),beat:luck(id,15),calm:.8+.4*luck(id,16)}
}

export function townsfolk(scene,data){
 const people=crowd(scene,data),closets=[new Map(),new Map()],gaits=new WeakMap()
 let wet=false,cold=false,now=0
 function closet(id,purpose){
  const map=closets[+cold],key=purpose?purpose+id:id
  let w=map.get(key)
  if(!w){if(map.size>4000)map.clear();map.set(key,w=wardrobe(id,purpose,cold))}
  return w
 }
 // A person who stops comes to rest over a third of a second, and sets off
 // again from the same foot.
 function gait(trip,stride){
  let g=gaits.get(trip)
  if(!g){g={stride,now,rest:0};gaits.set(trip,g);return g}
  const dt=(now-g.now)/1000
  if(dt<=0)return g
  const still=Math.abs(stride-g.stride)/Math.min(dt,.25)<.03
  g.rest=dt>1?+still:Math.max(0,Math.min(1,g.rest+(still?dt:-dt)*3.4))
  g.stride=stride;g.now=now;return g
 }
 function dress(w,near,x,y,z,yaw,size,clip,cycles,other,turns,mix){
  people.put(w.model,near,x,y,z,yaw,size,clip,cycles,other,turns,mix,w.ink)
 }
 const pace=clip=>data.rigs[clip].stride*metre
 return {
  begin(rain,snow){wet=rain;cold=snow;now=performance.now();people.begin()},
  finish:people.finish,dispose:people.dispose,
  walker(trip,id,p,x,y,z,yaw,size,{near=false,purpose,pushing=false,dry=false,signal=0,standing=false}={}){
   const w=closet(id,purpose),rig=people.rigOf[w.model]
   const canopy=wet&&!pushing&&!signal&&!p.sit&&purpose!=='guard'&&purpose!=='sailor'&&id%5!==3
   const open=canopy&&!dry||!wet&&w.parasol&&!p.sit,time=now*.00026*w.calm+w.beat
   const hold=pushing?'Push':open||signal&&!standing?'Hold':''
   const g=standing?null:gait(trip,p.stride),rest=g?g.rest:1
   const walk=p.stride/(pace(rig)*size)+w.beat
   people.shade(x,y,z,.062*size)
   if(p.sit>0)dress(w,near,x,y,z,yaw,size,'walk',walk,'sit',time,p.sit)
   else if(signal&&rest>.5)dress(w,near,x,y,z,yaw,size,'wave',now*.0009+w.beat)
   else if(rest>=1)dress(w,near,x,y,z,yaw,size,'idle'+hold,time)
   else dress(w,near,x,y,z,yaw,size,'walk'+hold,walk,'idle'+hold,time,rest*rest*(3-2*rest))
   for(const [name,main,second] of w.things)if(!pushing&&!(canopy&&name==='book'))people.wear(name,main,second)
   if(open)people.wear('umbrella',wet?w.canopy:w.parasol,0x6d4528)
   else if(canopy&&!w.hands)people.wear('furled',w.canopy,0x6d4528)
  },
  rider(id,x,y,z,yaw,size,turns,near){
   const w=closet(id)
   dress(w,near,x,y,z,yaw,size,'ride',turns)
   for(const [name,main,second] of w.things)if(name!=='basket'&&name!=='bag'&&name!=='book')people.wear(name,main,second)
  },
  // Someone sitting: a driver on the box, or a guest at a table.
  seated(id,x,y,z,yaw,size,clip,near,rich=false,seed=0){
   const w=closet(rich?300000+id:id,undefined)
   dress(w,near,x,y,z,yaw,size,clip,now*(clip==='table'?.00012:.0002)*w.calm+w.beat+seed)
   for(const [name,main,second] of w.things)if(!['basket','bag','book','pack'].includes(name)&&(clip!=='table'||name==='scarf'))people.wear(name,main,second)
   if(clip==='table')people.wear('cup',0xfff8ea,0x5a3626)
  }
 }
}
