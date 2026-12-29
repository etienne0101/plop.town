import {isWaterway} from './waterways.js'
import {recordRoutes} from './routeStats.js'
import {manors,units} from './households.js'
import {garrison} from './defence.js'
import {terrace,crossesStreet,boulevardBend} from './roadside.js'
import {bridgeTypes} from './waterfront.js'
import {berth,portOf,seaLink,atSea,remaining,wingAt,portMax,dividesPort} from './ports.js'
import {exchanges,exportSurplus} from './exchanges.js'
import {shops,isShop,usableFloors,clearance} from './commerce.js'
import {work,clearZone} from './zones.js'
import {appendEdge,eraseEdge,planEdge,isLine,hasEdge} from './lines.js'
import {footprint,isStreet} from './streets.js'
import {validSeam} from './seam.js'
export const keys=['Bois','Pierre','Briques','Fer','Or']
const ofResource=k=>['de bois','de pierre','de briques','de fer','d’or'][k]
export const factors={
 Forêt:[1.65,.8,.65,1,.85],Plaine:[1,1,1,1,1],Rocailles:[.65,1.65,.65,1.4,1.2],Alluvions:[.85,.7,1.8,.7,1]
}
export const bounds={goldCost:['Or par extension',1,500,1],woodKm:['Bois par km',0,99,1],stoneKm:['Pierre par km',0,99,1],speed:['Calèche (km / jour)',1,60,1],area:['Surface cible (km²)',.5,1.3,.1],slope:['Pente maximale (%)',3,45,1],range:['Écart vertical au centre (m)',5,150,1],bridgeGrade:['Pente maximale des rampes (%)',1,100,1],stoneLimit:['Pierre jusqu’à (cases)',0,80,1],span:['Portée des ponts (m)',30,1000,10],settlers:['Habitants initiaux',1,50,1],expand:['Population pour une autre cité',0,200,1],housing:['Habitants par maison',1,20,1],floors:['Étages autorisés',1,7,1]}
export const defaults={goldCost:10,woodKm:4,stoneKm:6,speed:12,area:1,slope:30,range:55,bridgeGrade:25,stoneLimit:13,span:500,settlers:6,expand:18,housing:4,floors:7}
const row=(name,cost,pop=0,requires='',yielding=null)=>({name,cost:[...cost,...Array(5-cost.length).fill(0)],pop,requires,yielding,open:false,enabled:true})
export const catalog={
 home:row('Maison',[6,3]), saw:row('Scierie',[4,6],0,'',[0,9]), quarry:row('Carrière',[8],0,'',[1,8]),
 port:row('Port',[14,10]), kiln:row('Briqueterie',[7,4],10,'quarry',[2,8]), school:row('École',[9,5,5],14,'kiln'),
 paper:row('Papeterie',[8,8,4],14,'saw'),library:row('Bibliothèque',[10,8,12],18,'school'),
 iron:row('Forge',[8,13,8],18,'quarry',[3,4]),gold:row('Mine d’or',[10,14,6,6],22,'iron',[4,2]),
 ditch:row('Rigole d’irrigation',[1]),leat:row('Petit canal d’irrigation',[1,1]),smallCanal:row('Petit canal navigable',[1,3]),canal:row('Canal navigable moyen',[2,5]),grandCanal:row('Grand canal navigable',[3,8]),
 doctor:row(shops.doctor.name,[7,7]),playhouse:row(shops.playhouse.name,[12,9,4]),
 pastry:row(shops.pastry.name,[6,5]),butcher:row(shops.butcher.name,[6,4]),cheese:row(shops.cheese.name,[5,5]),
 parish:row(shops.parish.name,[7,11]),abbey:row(shops.abbey.name,[12,15,4]),
 brewery:row(shops.brewery.name,[9,6]),cellar:row(shops.cellar.name,[5,7]),distillery:row(shops.distillery.name,[8,7,2]),
 brothel:row(shops.brothel.name,[8,5]),fence:row(shops.fence.name,[5,3]),
 market:row(shops.market.name,[12,7,10,2],18,'kiln'),
 grocer:row(shops.grocer.name,[6,4]),bakery:row(shops.bakery.name,[7,5]),cafe:row(shops.cafe.name,[6,5]),
 bar:row(shops.bar.name,[8,5]),restaurant:row(shops.restaurant.name,[10,6,3],10,'kiln'),
 post:row(shops.post.name,[8,10,6],20,'school'),notary:row(shops.notary.name,[8,12,8,0,2],30,'library'),
 jeweler:row(shops.jeweler.name,[6,10,6,2,6],30,'market'),bank:row(shops.bank.name,[10,18,12,4,8],40,'market'),
 college:row('Université',[20,15,18,8,4],30,'library'),
 fortress:row('Forteresse',[8,14,4,1]),marina:row('Port de plaisance',[8,6]),
 manor:row('Manoir',[16,18,8,2],500),castle:row('Château',[18,30,14,4,2],500),
 pasture:row('Prairie et élevage',[1]),woodDeck:row('Terrasse en bois',[2]),flowerDeck:row('Terrasse fleurie',[1,1]),garden:row('Jardin',[2]),monument:row('Monument',[3,6,2]),path:row('Chemin de terre',[0,1]),pedestrian:row('Rue piétonne',[0,2,1]),cycleway:row('Piste cyclable',[1,2]),roman:row('Voie romaine',[0,4]),avenue:row('Voie arborée',[3,2]),boulevard:row('Boulevard',[4,6,2]),wall:row('Mur',[0,4]),quay:row('Quai',[2,4]),bridge:row('Pont',[5,3])
}
// Four starter sets of thirty houses, a sawmill, a quarry and twelve paths.
const startingStock=[1200,800,300,0,0]
export function initial(){
 const today=new Date()
 return {startDate:Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()),pace:0,paces:2,starterGiven:true,solarCycle:true,slopeUpdated:true,sevenLevels:true,roads:[],transit:[],mail:[],day:1,stock:[...startingStock],rules:{...defaults},catalog:structuredClone(catalog),camps:[],rates:structuredClone(factors),expandFree:false}
}
export function floors(camp,id){
 if(id!=='home')return Object.values(camp.cells).reduce((n,c)=>n+(c.id===id?usableFloors(c):0),0)
 const groups=manors(camp)
 return Object.entries(camp.cells).reduce((n,[i,c])=>n+units(c,+i,groups),0)
}
export const capacity=(g,c)=>g.rules.settlers+floors(c,'home')*g.rules.housing
export const population=g=>g.camps.reduce((sum,c)=>sum+c.pop,0)
export function reason(g,c,id){
 const item=g.catalog[id]
 if(!item.enabled)return 'Désactivé'
 if(item.open)return ''
 const need=[]
 if(c.pop<item.pop)need.push(item.pop+' hab.')
 if(item.requires&&!floors(c,item.requires)&&!c.plans?.includes(item.requires))need.push(g.catalog[item.requires].name)
 return need.join(' + ')
}
export function production(g,c){
 const income=[2,2,0,0,0]
 for(const [id,b] of Object.entries(g.catalog)){
  if(!b.enabled||!b.yielding)continue
  const [k,n]=b.yielding
  income[k]+=floors(c,id)*n
 }
 return income.map((v,j)=>Math.round(v*g.rates[c.site.region][j]))
}
export function advance(g){
 recordRoutes(g)
 const updated=new Set(),outputs=new Map(),opening=new Map()
 for(const c of g.camps){
  // Completed days only. Today's population can still change with undo.
  c.populationHistory??=[]
  c.populationHistory.push(c.pop)
  const income=production(g,c)
  outputs.set(c,income)
  const stock=c.stock??g.stock
  opening.set(c,stock.slice())
  income.forEach((v,j)=>stock[j]+=v)
  c.books=(c.books??0)+Math.min(floors(c,'paper'),floors(c,'library'))
  c.pop+=Math.max(0,Math.min(2+Number(floors(c,'school')>0),capacity(g,c)-c.pop))
 }
 g.day++
 for(const m of g.mail)if(!m.received&&m.due<=g.day){
  const to=g.camps[m.b]
  m.goods.forEach((v,j)=>to.stock[j]+=v)
  to.books+=m.books
  if(m.plan&&!to.plans.includes(m.plan))to.plans.push(m.plan)
  if(m.visitors)g.transit.push({a:m.b,b:m.a,sea:true,visitors:m.visitors,returning:true,
   goods:[0,0,0,0,0],sent:g.day,due:g.day+(m.due-m.sent)})
  m.received=true
 }
 exchanges(g,days)
 for(const c of g.camps){
  const before=c.stock?.slice()
  if(work(c))updated.add(c)
  exportSurplus(g,c,outputs.get(c),before)
  if(before)c.balance.materials=before.map((v,k)=>({
   made:outputs.get(c)[k],trade:v-opening.get(c)[k]-outputs.get(c)[k],
   works:v-c.stock[k]-c.balance.externalGoods[k],net:c.stock[k]-opening.get(c)[k]
  }))
 }
 return updated
}
// A single supported facade is enough. The neighbouring wings may have
// different uses or heights. Never excavate a shop or house behind it
// unless it belongs to the same continuous, supported wing.
export const canArch=c=>c&&c.id!=='span'&&!terrace(c.id)&&c.zone==null&&!isStreet(c.id)&&!isWaterway(c.id)&&!['pasture','wall','port','marina','quarry','gold','garden','monument'].includes(c.id)
// A university enclosing a court keeps its perimeter, including bays
// already fitted with a porch. Only the explicit tool may drill another.
function closedWing(grid,cells,i){
 const sides=grid.lots[i].neighbors.filter(j=>cells[j]?.id==='college')
 if(sides.length<2)return false
 const seen=new Set([i,sides[0]]),queue=[sides[0]]
 for(const j of queue)for(const k of grid.lots[j].neighbors){
  if(seen.has(k)||cells[k]?.id!=='college')continue
  if(sides.includes(k))return true
  seen.add(k);queue.push(k)
 }
 return false
}
export function passage(grid,cells,i){
 const c=cells[i]
 if(!grid||!canArch(c)||c.h<2||c.porch!=null)return
 if(c.id==='college'&&closedWing(grid,cells,i))return
 const start=grid.lots[i]
 let best
 for(const axis of [1,0]){
  const side=l=>(axis+l.rotation)%2
  const supported=l=>!crossesStreet(l,cells)&&[1,3].every(k=>canArch(cells[l.neighbors[(side(l)+k)%4]]))
  if(!supported(start))continue
  const path=[[i,side(start)]]
  let openings=0,roads=0
  for(const sign of [-1,1])for(let t=sign;;t+=sign){
   const l=grid.lotAt(start.col+(1-axis)*t,start.row+axis*t)
   const next=cells[l?.i]
   if(!next||isStreet(next.id)||next.id==='garden'||next.id==='monument'||next.porch!=null){
    openings++
    if(next&&isStreet(next.id))roads++
    break
   }
   if(next.id!==c.id||next.h<2||!supported(l))break
   path.push([l.i,side(l)])
  }
  if(!openings)continue
  const score=1000*openings+100*roads-path.length
  if(!best||score>best.score)best={path,score}
 }
 return best?.path
}
function portInUse(g,c){
 const a=g.camps.indexOf(c)
 return g.shipping?.some(r=>r.a===a||r.b===a)||atSea(g,a)?'Ferme les lignes et attends la fin des traversées.':''
}
// Preflight the entire edit. The ordinary eraser still removes one level
// and must leave a connected port after each cut.
export function removePort(g,c){
 const error=portInUse(g,c)
 if(error)return error
 const main=portOf(c)
 if(main==null)return 'Case vide'
 const lots=Object.keys(c.cells).filter(i=>c.cells[i].id==='port')
 for(const i of lots){
  const cell=c.cells[i]
  const belongs=+i===main?cell.wing==null:cell.wing===main
  if(!belongs||c.free?.lots?.[i]||cell.fly||cell.group)return 'Retire d’abord les ailes du port.'
 }
 for(const i of lots)delete c.cells[i]
 return ''
}
export function build(g,c,i,id,vertical=false,grid,edge,part=0,demolish=false){
 const line=grid&&isLine(id)
 const plan=line?planEdge(grid,c.cells,edge,id):null
 if(plan?.error)return plan.error
 if(grid&&id==='remove'&&edge){
  for(const k of ['wall','boulevard'])if(hasEdge(c.cells,edge,k)){
   eraseEdge(c.cells,edge,k);return ''
  }
 }
 const prev=c.cells[i]
 if(id==='remove'){
  if(prev?.fly){
   const key=prev.fly
   for(const [j,p] of Object.entries(c.cells))if(p.fly===key){
    if(p.added){
     for(const n of p.oblique??[]){
      const road=c.cells[n]
      if(road?.oblique)road.oblique=road.oblique.filter(i=>i!==+j)
     }
     delete c.cells[j]
    }
    else{delete p.fly;delete p.over;delete p.back;delete p.added}
   }
   return ''
  }
  if(!prev)return 'Case vide'
  for(const j of prev.oblique??[]){
   if(c.cells[j]?.oblique)c.cells[j].oblique=c.cells[j].oblique.filter(n=>n!==i)
  }
  if(prev.group){
   for(const [k,p] of Object.entries(c.cells))if(p.group===prev.group){
    if(p.prior)c.cells[k]=p.prior
    else delete c.cells[k]
   }
   return ''
  }
  if(prev.id==='port'&&prev.h===1&&prev.wing!=null&&grid&&dividesPort(c,grid,i))return 'Retire d’abord les extrémités pour garder le port relié.'
  if(prev.id==='port'&&prev.h===1&&prev.wing==null){
   if(Object.values(c.cells).some(p=>p.wing!=null))return 'Retire d’abord les ailes du port.'
   const error=portInUse(g,c)
   if(error)return error
  }
  if(prev.zone!=null){clearZone(c,prev.zone);return ''}
  if(grid&&isLine(prev.id)){
   const parts=grid.lots[i].edges.filter((_,j)=>prev.edges&(1<<j))
   if(parts.length>1)return 'Vise le bord à retirer.'
   if(parts.length){eraseEdge(c.cells,parts[0],prev.id);return ''}
  }
  const whole=demolish&&canArch(prev)
  const tunnel=!whole&&passage(grid,c.cells,i)
  if(prev.id==='fortress'||prev.id==='wall'||tunnel){
   const draft={...c.cells}
   if(tunnel){for(const [j,porch] of tunnel)draft[j]={...draft[j],porch}}
   else if(whole||prev.h===clearance(prev)+1)delete draft[i]
   else draft[i]={...prev,h:prev.h-1}
   const {error}=garrison(draft)
   if(error)return error
  }
  if(tunnel){
   for(const [j,axis] of tunnel)c.cells[j].porch=axis
   c.pop=Math.min(c.pop,capacity(g,c))
   return ''
  }
  if(prev.mate!=null)delete c.cells[prev.mate]
  if(prev.homes&&!--prev.homes)delete prev.homes
  if(whole||--prev.h===clearance(prev))delete c.cells[i]
  else if(prev.parts)prev.parts=prev.parts.slice(0,prev.h)
  c.pop=Math.min(c.pop,capacity(g,c))
  return ''
 }
 if(id==='marina')return 'Choisis deux points pour le port de plaisance.'
 if(grid&&!prev&&!isStreet(id)&&(boulevardBend(grid.lots[i],c.cells)||['pasture','quarry','gold','port','fortress'].includes(id)&&crossesStreet(grid.lots[i],c.cells)))return 'La rue traverse ce terrain. Décale la zone d’une case.'
 if(prev&&(terrace(id)||id==='pasture'))return "Emplacement occupé"
 if(prev?.zone!=null||id==='monument')return 'Emprise réservée'
 const lots=line?[]:footprint(i,id,vertical)
 for(const j of lots){
  if(id==='port'&&grid&&(grid.lots[j]?.bank||c.field.water[grid.lots[j]?.r])&&(prev?.id==='port'||(portOf(c)==null?berth(c,grid.lots[j]):wingAt(c,grid,grid.lots[j]))))continue
  if(grid?!(grid.lots[j]?.open||grid.lots[j]?.basement&&(canArch({id})||id==='quarry'||id==='gold')||grid.lots[j]?.gentle&&(id==='cycleway'||id==='pasture'||terrace(id)||canArch({id}))):!c.site.mask[j]||c.site.bridges.some(b=>b.includes(j))||c.field.water[j])return 'Emprise non constructible'
  if(isStreet(id)&&c.cells[j])return 'Emplacement déjà occupé'
 }
 let dock=id==='port'&&!prev&&berth(c,grid?.lots[i])
 if(id==='port'&&prev?.id!=='port'){
  if(portOf(c)!=null){
   // Further parcels along the bank become wings of the same harbour.
   dock=grid&&wingAt(c,grid,grid.lots[i])
   if(!dock)return 'Agrandis le port sur une rive voisine d’un quai du port.'
  }else if(!dock)return 'Choisis une rive libre sur la mer ou un fleuve.'
 }
 const upstairs=id==='home'&&isShop(prev?.id)
 if(prev?.homes&&isShop(id)&&prev.id===id)return 'Maison au sommet · Retire les logements avant d’étendre le commerce.'
 if(!line&&prev&&!upstairs&&prev.id!==id)return 'Retire d’abord le bâtiment existant.'
 if(id==='port'&&prev?.h>=portMax)return 'Port au niveau maximal'
 if(!line&&prev&&id!=='port'&&(prev.h>=g.rules.floors||['path','garden','wall'].includes(id)))return 'Hauteur maximale'
 const b=g.catalog[id],lock=reason(g,c,id)
 if(lock)return lock
 const stock=c.stock??g.stock
 const k=b.cost.findIndex((v,j)=>v>stock[j])
 if(k>=0)return 'Il manque '+(b.cost[k]-stock[k])+' '+ofResource(k)
 b.cost.forEach((v,j)=>stock[j]-=v)
 if(line)appendEdge(c.cells,plan,id)
 else if(isStreet(id)){
  for(const j of lots)c.cells[j]={id,h:1,vertical,mate:lots.find(k=>k!==j)}
 }else if(upstairs){prev.h++;prev.homes=(prev.homes??0)+1}
 else c.cells[i]={...prev,...dock,id,h:(prev?.h||0)+1}
 if(id==='fortress')c.cells[i].parts=[...(prev?.parts??Array(prev?.h??0).fill(0)),part]
 return ''
}
export function validate(g){
 for(const id of Object.keys(g.catalog)){
  const seen=new Set()
  for(let k=id;k;k=g.catalog[k].requires){
   if(seen.has(k))return 'Cycle de prérequis pour '+g.catalog[id].name
   seen.add(k)
  }
 }
 return ''
}

export function applyRules(game,draft){
 const issue=validate(draft)
 if(issue)return issue
 for(const key of ['rules','catalog','rates','stock','expandFree'])game[key]=draft[key]
 return ''
}

export function migrate(g){
 if(!g.sevenLevels&&g.rules?.floors===5)g.rules.floors=7
 g.sevenLevels=true
 g.rules={...defaults,...g.rules}
 // Upgrade only the previous default once. Keep player-defined limits.
 if(!g.slopeUpdated&&g.rules.slope===18)g.rules.slope=defaults.slope
 g.slopeUpdated=true
 // The earlier five paces become Slow, Normal, Fast and Real time: the
 // old default turns into the new slow default, the old slow into Normal.
 if(!g.paces){g.pace=[1,0,2,2,4][g.pace]??0;g.paces=2}
 if(![0,1,2,4].includes(g.pace))g.pace=0
 g.solarCycle=g.solarCycle!==false
 if(!Number.isSafeInteger(g.startDate)||Math.abs(g.startDate)>8e15)delete g.startDate
 if(!Number.isFinite(g.solarHour)||g.solarHour<0||g.solarHour>=24)delete g.solarHour
 // Bridges were limited to 140 m: lift old saves to the new 500 m span.
 if(!g.longBridges){g.rules.span=Math.max(g.rules.span,defaults.span);g.longBridges=true}
 g.rules.floors=Math.min(7,g.rules.floors)
 g.transit??=[]
 g.catalog={...structuredClone(catalog),...g.catalog}
 if(g.catalog.market.name==='Marché')g.catalog.market.name=shops.market.name
 if(g.catalog.path.name==='Chemin')g.catalog.path.name=catalog.path.name
 g.roads??=[];g.mail??=[];g.trails??=[]
 // Split legacy shared stores exactly once, including the remainders.
 const n=g.camps.length
 // Older browsers autosaved the untouched title screen before founding.
 if(!n&&g.day===1&&['36,30,0,0,0','192,108,0,0,0','768,432,0,0,0'].includes(g.stock?.join(',')))g.stock=[...startingStock]
 g.camps.forEach((c,i)=>{
  c.stock??=g.stock.map(v=>Math.floor(v/n)+Number(i<v%n))
  // A district's street ends at its edge are a summary rebuilt on each visit.
  if(c.seam!==undefined&&!validSeam(c.seam))delete c.seam
  c.books??=0;c.plans??=[]
  // Towns founded before the more generous start get a small reserve of
  // wood, stone and bricks once, during their first year only.
  if(!g.starterGiven&&g.day<=365)[400,300,120].forEach((v,k)=>{c.stock[k]=Math.max(c.stock[k],v)})
  if(c.activityHistory){
   const valid=['day','flow','cycles','deliveries','employed','home','shop','visit','central','score']
   c.activityHistory=Array.isArray(c.activityHistory)?c.activityHistory.filter(r=>
    valid.every(k=>Number.isFinite(r?.[k]))&&r.day>=1&&r.day<g.day):[]
  }
  const series=c.populationHistory
  c.populationHistory=Array.isArray(series)&&series.every(n=>Number.isSafeInteger(n)&&n>=0)
   ?series.slice(Math.max(0,series.length-(g.day-1))):[]
 })
 g.starterGiven=true
 return g
}
export const roadBetween=(g,a,b)=>g.roads.find(r=>r.a===a&&r.b===b||r.a===b&&r.b===a)
export const fare=(g,r)=>[Math.ceil(r.km*g.rules.woodKm),Math.ceil(r.km*g.rules.stoneKm)]
// On foot and by rowing boat, a natural way is a little under half as fast.
export const days=(g,r)=>Math.max(1,Math.ceil(r.km/(r.sea?60:r.natural?g.rules.speed*.45:g.rules.speed)))
export function pave(g,r){
 if(r.a===r.b||roadBetween(g,r.a,r.b)||!r.path?.length||!(r.km>0))return 'Liaison invalide ou déjà ouverte.'
 const charge=fare(g,r),stock=g.camps[r.a].stock
 if(charge.some((v,i)=>v>stock[i]))return 'Réserves de la cité de départ insuffisantes.'
 charge.forEach((v,i)=>stock[i]-=v)
 g.roads.push(r)
 exchanges(g,days,r)
 return ''
}
export function send(g,a,b,goods,books,plan,letter,sea=false,visitors=0){
 const r=sea?seaLink(g,a,b):roadBetween(g,a,b),from=g.camps[a]
 if(!r)return sea?'Ouvre une ligne par bateau.':'Établis une route au préalable.'
 if(goods.length!==keys.length||[...goods,books].some(v=>!Number.isSafeInteger(v)||v<0)||
  goods.some((v,i)=>v>from.stock[i])||books>from.books)return 'Vérifie les quantités disponibles.'
 if(sea){
  const limit=remaining(g,r,a)
  if(goods.reduce((n,v)=>n+v,books)>limit.goods||visitors>limit.people)return 'Capacité journalière du port dépassée.'
 }
 if(visitors){
  const away=[...g.transit,...g.mail].reduce((n,m)=>n+((m.returning?m.b:m.a)===a&&m.due>g.day?m.visitors||0:0),0)
  if(!sea||!Number.isSafeInteger(visitors)||visitors<0||visitors>from.pop-away)return 'Voyageurs indisponibles.'
 }
 if(!visitors&&!goods.some(Boolean)&&!books&&!letter.trim())return 'Ajoute une lettre ou un chargement.'
 if(plan&&(!books||!g.catalog[plan]||(!floors(from,plan)&&!from.plans.includes(plan))))return 'Il faut un livre et un savoir maîtrisé.'
 goods.forEach((v,i)=>from.stock[i]-=v)
 from.books-=books
 const trip={a,b,goods,books,plan,sent:g.day,letter:letter.trim().slice(0,500),due:g.day+days(g,r),...(sea?{sea:true}:null)}
 g.mail.push({...trip,...(visitors?{visitors}:null),received:false})
 return ''
}

export function quoteLine(g,c,id,plan,commit=false){
 const unit=(plan.deck||id==='bridge')&&bridgeTypes[plan.kind]?bridgeTypes[plan.kind].cost:g.catalog[id].cost
 const cost=unit.map((v,j)=>v*(plan.count||0)+(plan.approaches||0)*g.catalog[id].cost[j])
 const stock=c.stock??g.stock
 const k=cost.findIndex((n,j)=>n>stock[j])
 const error=plan.error||(id==='wall'&&Object.values(plan.patch??{}).some(cell=>cell.spans?.some(([p])=>p.fortified))&&garrison({...c.cells,...plan.patch}).error)||reason(g,c,id)||(k<0?'':'Il manque '+(cost[k]-stock[k])+' '+ofResource(k))
 if(commit&&!error){
  cost.forEach((v,j)=>stock[j]-=v)
  Object.assign(c.cells,plan.patch)
  if(plan.deck&&plan.lots)Object.assign((c.free??={v:1,lots:{}}).lots,plan.lots)
 }
 return {cost,error}
}

// Delete one camp. Lines, roads and trips that touch it are dropped and
// every other reference is renumbered, since camps are addressed by index.
export function removeCamp(g,k){
 const [gone]=g.camps.splice(k,1)
 const shift=i=>i>k?i-1:i
 const keep=list=>(list??[]).filter(r=>r.a!==k&&r.b!==k).map(r=>Object.assign(r,{a:shift(r.a),b:shift(r.b)}))
 if(g.routeStats)g.routeStats=keep(g.routeStats)
 g.roads=keep(g.roads);g.shipping=keep(g.shipping);g.transit=keep(g.transit);g.mail=keep(g.mail);g.trails=keep(g.trails)
 return gone
}
