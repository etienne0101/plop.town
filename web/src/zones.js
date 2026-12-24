import {canGrowVines} from './biomes.js'
import {crossesStreet} from './roadside.js'

export const gardens={crops:'Champ',vineyard:'Vignes',vegetable:'Potager',formal:'Ornemental',wild:'Espace naturel'}
export const monuments={
 cathedral:'Cathédrale',plaza:'Place piétonne',greek:'Temple grec',egyptian:'Temple égyptien',
 mosque:'Mosquée',totem:'Totem',hindu:'Temple hindou',buddhist:'Temple bouddhiste',
 maya:'Temple maya',greatLibrary:'Grande bibliothèque',museum:'Musée',
 theatre:'Amphithéâtre',clock:'Beffroi',palace:'Palais',sky:'Observatoire',arch:'Arc de triomphe'
}
export const isZone=id=>id==='garden'||id==='monument'
const names={
 theatre:['Gradins','Théâtre de plein air','Amphithéâtre','Grand cirque'],
 clock:['Horloge de rue','Tour de l’horloge','Beffroi','Hôtel de ville'],
 palace:['Pavillon','Manoir','Palais','Palais et dépendances'],
 sky:['Cadran solaire','Tour des étoiles','Observatoire','Cité des sciences'],
 arch:['Portique','Porte de ville','Arc de triomphe','Porte monumentale'],
 cathedral:['Chapelle','Église','Cathédrale','Grande cathédrale'],
 plaza:['Placette','Place piétonne','Grande place','Esplanade'],
 greek:['Autel grec','Petit temple grec','Temple grec','Sanctuaire grec'],
 egyptian:['Chapelle égyptienne','Petit temple égyptien','Temple égyptien','Grand temple égyptien'],
 mosque:['Salle de prière','Mosquée de quartier','Mosquée','Grande mosquée'],
 totem:['Mât sculpté','Totem','Grand totem','Ensemble de totems'],
 hindu:['Oratoire hindou','Petit temple hindou','Temple hindou','Grand temple hindou'],
 buddhist:['Petit stūpa','Pagode','Temple bouddhiste','Monastère bouddhiste'],
 maya:['Autel maya','Petit temple maya','Temple maya','Grande pyramide maya'],
 greatLibrary:['Salle de lecture','Bibliothèque','Grande bibliothèque','Bibliothèque monumentale'],
 museum:['Galerie','Musée de quartier','Musée','Grand musée'],
 crops:['Parcelle cultivée','Champ','Grand champ','Domaine agricole'],
 vineyard:['Vignes','Vignoble','Domaine viticole','Grand domaine viticole'],
 vegetable:['Carré potager','Potager','Jardin maraîcher','Domaine maraîcher'],
 formal:['Parterre','Jardin ornemental','Parc ornemental','Grand parc paysager'],
 wild:['Bosquet','Espace naturel','Parc naturel','Réserve naturelle']
}
export const tier=area=>area>=64?3:area>=16?2:area>=6?1:0
export const maxSpan=12
export function zoneName({kind,width,depth}){
 const area=gardens[kind]?width*depth:Math.min(maxSpan,width)*Math.min(maxSpan,depth)
 return names[kind][kind==='arch'&&Math.min(width,depth)===1&&Math.max(width,depth)>=3?Math.max(2,tier(area)):tier(area)]
}
// A larger reservation keeps the main structure at its maximum size.
// Overflow lots form an annex with its own dimensions and tier.
export function monumentSize(w,d){
 const area=Math.min(w,maxSpan)*Math.min(d,maxSpan)
 return {rank:tier(area),height:Math.min(10.5,Math.max(.88,Math.sqrt(area)*1.04))}
}
export function suggestions(code='',style){
 const country=code.split('-')[0]
 const matches={
  egyptian:'EG',greek:'GR CY',mosque:'EG MA TN DZ TR SA IR IQ JO PK BD AE IN ID MY',
  hindu:'IN NP LK KH ID',buddhist:'IN NP TH JP CN LK KH MM VN KR LA BT',
  maya:'MX GT BZ HN SV',cathedral:'FR GB IT DE ES PT PL CH BE AT IE CA'
 }
 const local=Object.keys(matches).filter(k=>matches[k].split(' ').includes(country))
 if(['CA-BC','US-AK','US-WA'].includes(code))local.unshift('totem')
 if(['IT','GR','TR','TN'].includes(country))local.push('theatre')
 if(['BE','NL','DE','GB'].includes(country))local.push('clock')
 if(['FR','AT','IN'].includes(country))local.push('palace')
 if(style==='greek')local.push('greek')
 if(['loire','normand','alsace','brique','quebec','tuscan','breton','fachwerk'].includes(style))local.push('cathedral')
 if(['provence','south','apulia','catalan','ligure'].includes(style))local.push('plaza')
 return [...new Set([...local,'museum','greatLibrary','plaza'])].slice(0,3)
}

// Row-major rectangle, independent of the compass orientation of each lot.
export function zonePlan(grid,cells,a,b,id,kind,unit){
 const left=Math.min(a.col,b.col),top=Math.min(a.row,b.row)
 const width=Math.abs(a.col-b.col)+1,depth=Math.abs(a.row-b.row)+1
 const lots=[]
 let error=''
 for(let v=0;v<depth;v++)for(let u=0;u<width;u++){
  const l=grid.lotAt(left+u,top+v)
  if(!(l?.open||id==='monument'&&l?.basement)||cells[l.i])error='La zone doit être entièrement libre et constructible.'
  else if(crossesStreet(l,cells))error='La rue traverse ce terrain. Décale la zone d’une case.'
  if(l)lots.push(l.i)
 }
 const count=width*depth,days=Math.min(100,4+count)
 const cost=unit.map(n=>n*count)
 return {id,kind,width,depth,lots,days,cost,done:0,error}
}
export function reserve(c,plan){
 const {error,...zone}=plan
 if(error)return error
 if(zone.kind==='vineyard'&&!canGrowVines(c))return 'Climat peu adapté à la vigne. Essaie un potager.'
 if(zone.lots.some(i=>c.cells[i]))return 'Zone déjà occupée.'
 const key=zone.lots[0]
 c.zones??={}
 c.zones[key]=zone
 for(const i of zone.lots)c.cells[i]={id:zone.id,zone:key,h:1}
 return ''
}
export function clearZone(c,key){
 for(const i of c.zones[key].lots)delete c.cells[i]
 delete c.zones[key]
}
export function instalment(z){
 return z.cost.map(v=>Math.ceil(v*(z.done+1)/z.days)-Math.ceil(v*z.done/z.days))
}
export function work(c){
 let changed=false
 for(const z of Object.values(c.zones??{})){
  if(z.done>=z.days)continue
  const due=instalment(z)
  if(due.some((n,j)=>n>c.stock[j]))continue
  due.forEach((n,j)=>c.stock[j]-=n)
  z.done++
  changed=true
 }
 return changed
}

export function divisions({id,width,depth}){
 return id==='garden'?[1,1]:[Math.ceil(width/maxSpan),Math.ceil(depth/maxSpan)]
}
export function sections(zone){
 const {width,depth,kind,id}=zone
 const [cols,rows]=divisions(zone),parts=[]
 const boundary=(i,n,length)=>id==='monument'?Math.min(length,i*maxSpan):Math.round(length*i/n)
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const x=boundary(c,cols,width),y=boundary(r,rows,depth)
  const w=boundary(c+1,cols,width)-x,d=boundary(r+1,rows,depth)-y
  const lots=[]
  for(let j=0;j<d;j++)for(let i=0;i<w;i++)lots.push(zone.lots[(y+j)*width+x+i])
  parts.push({w,d,lots,kind})
 }
 return parts
}
