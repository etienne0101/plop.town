import {shops,residences} from './commerce.js'
import {isStreet} from './streets.js'
import {square} from './squares.js'

export const profiles={
 path:['Sentier','Chemin creux','Allée fruitière'],
 pedestrian:['Pavés','Rue marchande','Galerie couverte','Escaliers'],
 roman:['Pierre','Rue marchande','Promenade','Balcon'],
 avenue:['Avenue','Mail fleuri','Cours ombragé'],
 boulevard:['Boulevard','Mail fleuri'],
 cycleway:['Piste cyclable','Grande route cyclable']
}
export const districts=['Les Jardins','Quartier latin','La Marine','Les Halles','Les Ateliers','Les Prés','Les Beaux Quartiers','Le Parvis','Le Faubourg']
const events=['Marché des producteurs','Fête du port','Journée des étudiants','Salon des artisans','Soirée des lanternes','Grande foire','Promenade du dimanche']
const clamp=x=>Math.max(0,Math.min(100,Math.round(x)))
const kind=id=>id==='college'||id==='school'||id==='library'||id==='doctor'?1:id==='port'||id==='marina'||id==='quay'?2:
 ['saw','kiln','iron','quarry','gold','paper','distillery','brewery'].includes(id)?4:id==='pasture'?5:
 shops[id]?.prestige||id==='manor'||id==='castle'?6:shops[id]?3:['monument','playhouse','parish','abbey'].includes(id)?7:id==='garden'||id==='flowerDeck'?0:8

// Compute the local surroundings once per edit, independently of the
// animated crowd. Each source reaches at most two rings of neighbours.
export function urbanPlan(c,grid,day=1){
 const areas=new Map(),anchors=[],cells=c.cells
 // Reuse the same two-ring buffer. A plot reached via two streets
 // contributes once, at the smallest distance.
 const seen=new Uint32Array(grid.lots.length),ring=[]
 let stamp=0
 const lot=i=>{
  let p=areas.get(i)
  if(!p){
   p={i,event:null,votes:new Float32Array(9),green:0,leisure:0,trade:0,noise:0,access:0,water:0,central:0}
   areas.set(i,p)
  }
  return p
 }
 for(const key in cells){
  const i=+key,l=grid.lots[i],cell=cells[i],id=cell.id
  if(!l||id==='span'||id==='wall')continue
  const z=c.zones?.[cell.zone]
  if(z&&z.done<z.days)continue
  const street=isStreet(id),plaza=street&&square(grid,cells,i),type=kind(id)
  const green=id==='garden'||id==='flowerDeck'||id==='avenue'||cell.profile===1&&id==='cycleway'||cell.profile===2&&id==='boulevard'
  const attraction=plaza?14:type===7?16:type===1?9:type===2?8:shops[id]?.terrace?7:0
  if(plaza||id==='market'||id==='port'||id==='college'||type===7||type===0||type===4||type===5)
   anchors.push({i,type,plaza,id})
  const trade=shops[id]?12:residences(cell)?4:id==='port'?8:0
  const foliage=green?9:cell.profile?3:0
  const noise=type===4?13:id==='boulevard'?3:0
  ring.length=0
  seen[i]=++stamp
  ring.push(i)
  let links=0
  for(const j of l.neighbors){
   if(street&&isStreet(cells[j]?.id))links++
   if(grid.lots[j]&&seen[j]!==stamp){seen[j]=stamp;ring.push(j)}
  }
  const direct=ring.length
  for(let k=1;k<direct;k++)for(const n of grid.lots[ring[k]].neighbors){
   if(grid.lots[n]&&seen[n]!==stamp){seen[n]=stamp;ring.push(n)}
  }
  for(let k=0;k<ring.length;k++){
   const p=lot(ring[k]),weight=k===0?1:k<direct?.76:.36
   // A row of street trees is weaker than the buildings it serves.
   if(plaza)p.votes[7]+=weight*.45
   else if(street&&green)p.votes[0]+=weight*.16
   else if(!street||type===2)p.votes[type]+=weight*(type===8?.5:1)
   p.green+=weight*foliage
   p.leisure+=weight*attraction
   p.trade+=weight*trade
   p.noise+=weight*noise
   if(street){
    p.access+=weight*6
    p.central+=weight*(links>=3?11:links*2)
   }
  }
 }
 for(const p of areas.values()){
  const l=grid.lots[p.i]
  const sea=l.neighbors.some(j=>c.field?.ground?.[grid.lots[j]?.r]===9)
  p.water=sea?22:l.neighbors.some(j=>c.field?.water?.[grid.lots[j]?.r])?11:0
  const green=Math.min(23,p.green),leisure=Math.min(30,p.leisure),noise=Math.min(30,p.noise)
  const access=Math.min(22,p.access),trade=Math.min(32,p.trade)
  p.central=clamp(p.central+access)
  p.home=clamp(31+green+p.water+access+leisure*.54-noise)
  p.shop=clamp(14+trade+access+p.central*.32+leisure*.48-noise*.38)
  p.visit=clamp(12+leisure+green*.72+p.water+access*.6+trade*.48-noise*.5)
  p.score=clamp((p.home+p.shop+p.visit)/3)
  p.renown=p.score
  let max=0
  p.type=8
  for(let k=0;k<p.votes.length;k++)if(p.votes[k]>max){max=p.votes[k];p.type=k}
  p.name=districts[p.type]
  p.strength=max
  p.votes=null
 }
 return dailyEvent({areas,anchors},grid,day)
}

// The daily fair changes while district scores and street geometry stay put.
export function dailyEvent(plan,grid,day){
 const {areas,anchors}=plan,event=(day-1)%7
 const preferred=[5,2,1,4,3,3,0][event]
 let host=null,best=-1
 for(const a of anchors){
  const p=areas.get(a.i)
  if(!a.plaza&&a.type!==preferred&&a.id!=='market')continue
  const rank=(a.plaza?50:0)+(a.type===preferred?22:0)+Math.min(30,p.trade+p.access)
  if(rank>best){best=rank;host=a}
 }
 const eventName=host&&(event===1||event===2)&&!anchors.some(a=>a.type===preferred)?events[0]:events[event]
 if(host||plan.host){
  const center=host&&grid.lots[host.i]
  for(const p of areas.values()){
   const l=grid.lots[p.i]
   p.event=center&&(l.x-center.x)**2+(l.z-center.z)**2<2.6**2?eventName:null
  }
 }
 plan.host=host
 plan.event=host?eventName:null
 return plan
}

export function attendance(plan,flow){
 for(const [i,p] of plan.areas){
  const f=flow.get(i)
  p.baseline??=[p.home,p.central,p.shop]
  ;[p.home,p.central,p.shop]=p.baseline
  p.passages=(f?.foot??0)+(f?.carts??0)
  p.home=clamp(p.home-Math.min(16,(f?.carts??0)*.8))
  p.central=clamp(p.central+Math.sqrt(p.passages)*3)
  p.shop=clamp(p.shop+Math.sqrt(p.passages)*2)
  p.score=clamp((p.home+p.shop+p.visit)/3)
 }
}

export function occupiedSeat(seat,hour){
 const peak=Math.max(0,1-Math.abs(hour-12.7)/2.3,1-Math.abs(hour-19.3)/2.6)
 const chance=(.08+.28*seat.score/100+.55*peak+(seat.event?.17:0))*Math.min(1,seat.demand/4)
 return hour>=7&&hour<21.8&&((seat.seed*73)%101)/101<chance
}

// Persist one compact record per edge. Replanning on the same day
// replaces that day's contribution rather than counting it twice.
export function wornPaths(c,grid,trails,day){
 const old=c.footprints??[],next=new Map()
 for(const [a,b,prior,count,last] of old){
  if(!grid.lots[a]||!grid.lots[b])continue
  const strength=day===last?prior:Math.max(0,prior+count-(day-last))
  if(strength)next.set(a*65536+b,[a,b,strength,0,day])
 }
 for(const {path,count} of trails)for(let k=1;k<path.length;k++){
  const a=Math.min(path[k-1],path[k]),b=Math.max(path[k-1],path[k]),id=a*65536+b
  const edge=next.get(id)??[a,b,0,0,day]
  edge[3]=Math.min(14-edge[2],edge[3]+count*2)
  next.set(id,edge)
 }
 const edges=[]
 for(const edge of next.values()){
  const [a,b]=edge
  if([a,b].some(i=>c.cells[i]&&c.cells[i].id!=='garden'))continue
  edges.push(edge)
  if(edges.length>=2048)break
 }
 c.footprints=edges
 return edges.map(([a,b,x,y])=>({path:[a,b],count:x+y}))
}

// A click on an existing road changes its cross-section as far as the
// next junction. Preserve the network, diagonal links and bridge supports.
export function restyle(cells,grid,i,profile){
 const first=cells[i]
 if(!profiles[first?.id]?.[profile]||first.fly||first.plaza)return []
 const connected=j=>[...grid.lots[j].neighbors,...grid.lots[j].links??[],...(cells[j].oblique??[])].filter(k=>isStreet(cells[k]?.id))
 const changed=new Set([i])
 for(const j of changed){
  const links=connected(j)
  if(links.length>2&&first.id!=='boulevard')continue
  for(const n of links){
   if(cells[n].id!==first.id||cells[n].fly||cells[n].plaza||changed.has(n))continue
   if(first.id!=='boulevard'&&connected(n).length>2)continue
   changed.add(n)
  }
 }
 for(const j of changed)cells[j].profile=profile
 return [...changed]
}

export function streetscape(i,grid,cells,urban,put,grade,tree,lamp){
 const cell=cells[i],{id,profile=0}=cell,l=grid.lots[i],area=urban.areas.get(i)
 const road=j=>isStreet(cells[j]?.id)||cells[j]?.porch!=null
 const links=l.neighbors.map(road)
 const side=links.findIndex(Boolean)
 const vertical=side<0?cell.vertical:side%2===1
 const angle=vertical?-Math.PI/2:0
 const local=(a,b)=>vertical?[-b,a]:[a,b]
 const at=(a,b,h,w,t,d,color,shape=0,roll=0)=>{
  const [x,z]=local(a,b)
  put(shape,x,grade(x,z)+h,z,w,t,d,color,angle,roll)
 }
 const clear=s=>!links[vertical?(s>0?2:0):(s>0?1:3)]
 const full=links.filter(Boolean).length>2||square(grid,cells,i)
 const cycle=id==='cycleway'&&profile===1
 if(cell.oblique?.length){
  if(cycle){
   const axis=l.corners.findIndex(v=>v.faces.some(j=>cell.oblique.includes(j)))
   if(axis>=0){
    const j=(axis+1)%4
    if(!l.corners[j].faces.some(n=>cell.oblique.includes(n)))tree(j===1||j===2?.32:-.32,j>=2?.32:-.32,.76)
   }
  }
  return
 }
 if(!full){
  if(cycle||id==='path'&&profile||id==='avenue'&&profile===2){
   for(const s of [-1,1])if(clear(s)){
    const b=s*(id==='path'?.366:.444)
    at(0,b,-.032,.99,.057,.071,0x70894b)
    if((l.row+l.col+(s>0?1:0))%2===0)tree(...local(0,b),cycle?.94:.82)
    else if(id==='path'&&profile===1)at(0,b,.016,.94,.153,.158,0x637f39,5)
   }
  }
  if(id==='pedestrian'&&profile===2){
   for(const s of [-1,1]){
    at(-.4,.208*s,-.056,.052,.52,.048,0x354d46)
    at(0,.208*s,.413,1.01,.066,.06,0x35544b)
   }
   at(0,0,.469,1.012,.036,.546,0x537880)
   for(const k of [-.44,-.18,.08,.34])at(k,0,.49,.025,.033,.568,0xb89b66)
  }
  if(id==='roman'&&profile===3){
   const s=grade(...local(0,.5))<grade(...local(0,-.5))?1:-1
   if(clear(s)){
    for(const a of [-.44,0,.44])at(a,.457*s,-.122,.055,.372,.055,0xa99b83)
    at(0,.457*s,.211,1.01,.046,.075,0xe6d1ac)
    at(0,.457*s,.09,1.01,.024,.034,0x4b5249)
   }
  }
  if(id==='pedestrian'&&profile===3){
   const delta=grade(...local(.5,0))-grade(...local(-.5,0))
   const steps=Math.min(12,Math.ceil(Math.abs(delta)/.052))
   if(steps>1)for(let k=0;k<steps;k++){
    const a=(k+.5)/steps-.5
    const top=Math.max(grade(...local(a-.5/steps,0)),grade(...local(a+.5/steps,0)))
    const low=Math.min(grade(...local(a-.5/steps,0)),grade(...local(a+.5/steps,0)))-.075
    at(a,0,low-grade(...local(a,0)),1/steps+.003,top-low+.012,.48,k%2?0xcebe9e:0xbaa98c)
   }
  }
 }
 // District colours repeat along the street on banners and flower boxes.
 const hue=[0x77a353,0x764e97,0x276e92,0xbc502f,0x98502c,0x8d972f,0x994971,0xba843c,0x47816d][area?.type??8]
 if(area?.strength>=1&&!full&&clear(1)&&profile===0&&i%3===0&&id!=='path'&&id!=='boulevard'){
  const b=id==='pedestrian'?.316:.423
  at(.27,b,-.045,.024,.585,.024,0x374138)
  at(.18,b,.489,.235,.02,.023,0x374138)
  at(.162,b,.246,.153,.243,.017,hue)
  at(.162,b,.273,.157,.02,.022,0xffe9b2)
  at(.162,b,.368,.056,.057,.021,0xffe9b2)
 }
 const decorated=area?.score>51||profile===1
 if(decorated&&!full&&id!=='cycleway'&&clear(-1)){
  const b=id==='pedestrian'||id==='path'?-.32:-.422
  at(-.32,b,-.018,.206,.096,.096,0xb88359)
  at(-.32,b,.054,.234,.099,.125,0x577443,5)
  for(const n of [-1,0,1])at(-.32+n*.059,b,.126,.065,.053,.061,n?hue:0xffdfa2,5)
  if(i%3===1)lamp(.32,b)
 }
 if((id==='roman'||id==='pedestrian')&&profile===1&&!full&&clear(1)){
  for(const a of [-.35,.35])at(a,.395,0,.027,.307,.027,0x715434)
  for(let j=-3;j<=3;j++)at(j*.103,.365,.294,.106,.034,.256,j%2?0xb04634:0xf7dbac)
  at(0,.399,0,.716,.134,.127,0x946039)
 }
 if(id==='roman'&&profile===2&&!full&&clear(1))tree(...local(.18,.437),.83)
}

// Temporary scenery uses its own batch so a change of day does not
// regenerate all roads, houses and port buildings.
export function fair(urban,grid,cells,put,sample,day){
 const host=urban.host
 if(!host)return
 const l=grid.lots[host.i]
 const palette=[0xaf4b35,0x27657a,0x627243,0xb47632,0x813850,0x327564,0x82759a]
 const hue=palette[(day-1)%7]
 const places=[l,...l.neighbors.map(j=>grid.lots[j])].filter(q=>q&&square(grid,cells,q.i))
 if(!places.length){
  // Pennants on a market, workshop or public building, above its eaves.
  if(cells[l.i].zone!=null||cells[l.i].id==='pasture')return
  const h=sample(l.x,l.z)+cells[l.i].h*.5+.8
  put(0,l.x,h-.92,l.z,.022,1.19,.022,0x765237)
  put(0,l.x+.155,h+.107,l.z,.308,.148,.021,hue)
  return
 }
 for(const [n,p] of places.entries()){
  const side=p.neighbors.findIndex(j=>square(grid,cells,j))
  if(side<0)continue
  const angle=[Math.PI/2,0,-Math.PI/2,Math.PI][side]
  const item=(a,b,y,w,t,d,c,k=0)=>{
   const [x,z]=grid.at(p.i,a*Math.cos(angle)+b*Math.sin(angle),b*Math.cos(angle)-a*Math.sin(angle))
   put(k,x,sample(x,z)+y,z,w,t,d,c,angle)
  }
  const lanterns=day%7===5||day%7===0
  for(const s of [-1,1])item(.26*s,.359,-.045,.028,.472,.028,0x745039)
  if(lanterns){
   item(0,.36,.413,.58,.018,.018,0x624f3e)
   for(let k=-2;k<=2;k++)item(k*.115,.36,.314,.087,.104,.087,k%2?hue:0xffdd85,5)
  }else{
   item(0,.36,.024,.555,.122,.172,0xa87446)
   for(let k=-2;k<=2;k++){
    item(k*.115,.36,.393,.116,.052,.268,k%2?hue:0xffecc7)
    item(k*.093,.36,.15,.092,.078,.128,[0xb45333,0x8caa47,0xe6b550][(n+k+3)%3],5)
   }
  }
 }
}
