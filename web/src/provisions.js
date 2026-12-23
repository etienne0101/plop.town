import {portOf,portLevel} from './ports.js'
import {pastureYield} from './pastures.js'
import {shops,usableFloors} from './commerce.js'
import {irrigatedLots} from './waterways.js'

// Quantities are daily portions. Food is kept apart from the five building
// materials so legacy recipes, prices and saves retain their indices.
export const portionsPerLot=8
export const kitchenDemand=p=>shops[p.id]?.terrace?usableFloors(p)*(p.id==='restaurant'?2:1):0
export function district(c){
 const sights=[],schools=[],kitchens=[]
 let yieldToday=0,meals=0,livestock=0
 for(const key in c.cells){
  const p=c.cells[key]
  if(p.id==='pasture'){livestock+=pastureYield;continue}
  if(p.id!=='garden'&&p.id!=='monument'&&p.id!=='college'&&!shops[p.id]?.terrace)continue
  const i=+key,z=c.zones?.[p.zone]
  if(z&&(z.lots[0]!==i||z.done<z.days))continue
  const size=z?.lots.length??1
  if(p.id==='garden'&&(!z||['crops','vineyard','vegetable'].includes(z.kind))){
   // A field near a ditch or a canal gives a quarter more.
   yieldToday+=size*portionsPerLot+Math.round(irrigatedLots(c,z?.lots??[i])*portionsPerLot/4)
  }
  if(p.id==='monument')sights.push({i,weight:Math.ceil(Math.sqrt(size))})
  if(p.id==='college')schools.push({i,weight:2*usableFloors(p)})
  const weight=kitchenDemand(p)
  if(weight>0){
   kitchens.push({i,weight});meals+=weight
  }
 }
 const tourists=sights.concat(kitchens)
 const weight=list=>list.reduce((n,s)=>n+s.weight,0)
 return {tourists,schools,yieldToday:yieldToday+livestock,livestock,meals,appeal:weight(tourists),places:weight(schools)}
}

// Choose actual lots now. A save, a redraw and the return trip must all
// refer to the same destinations. Rotate equal attractions across days.
export function guests(profile,count,seed){
 const {tourists,schools,places,appeal}=profile
 if(!count||!places&&!appeal)return {}
 let students=Math.min(places,count)
 if(places&&appeal){
  const share=count*places/(places+appeal)
  students=count===1?Number(seed%(places+appeal)<places):Math.min(places,count-1,Math.max(1,Math.round(share)))
 }
 const targets=[]
 for(let j=0;j<count;j++){
  const studying=j<students
  let slot=(seed+j)%(studying?places:appeal)
  const target=(studying?schools:tourists).find(t=>(slot-=t.weight)<0)
  targets.push(target?.i??null)
 }
 return {students,tourists:appeal?count-students:0,targets}
}
export function provision(g,profiles){
 const ledger=profiles.map((p,i)=>({harvest:p.yieldToday,livestock:p.livestock,imported:0,exported:0,consumed:0,students:0,tourists:0,need:g.camps[i].pop+p.meals}))
 for(const m of g.transit){
  if(m.due!==g.day||m.returning)continue
  const l=ledger[m.b]
  l.imported+=m.food||0
  l.tourists+=m.tourists||0
  l.students+=m.students||0
  l.need+=m.visitors||0
  ledger[m.a].need-=m.visitors||0
 }
 for(const m of g.mail)if(m.due===g.day&&m.visitors){
  ledger[m.b].need+=m.visitors
  ledger[m.a].need-=m.visitors
 }
 for(const [i,c] of g.camps.entries()){
  const l=c.balance=ledger[i]
  l.need=Math.max(0,l.need)
  // Visiting ships are local ledger entries, never synthetic camps.
  const port=portOf(c)
  if(port!=null&&c.cells[port].channel!=null){
   const profile=profiles[i],level=portLevel(c)
   const incoming=[...g.transit,...g.mail].filter(m=>m.sea&&m.b===i&&m.due===g.day)
   if(!incoming.length){
    const room=12*level
    const tourists=Math.min(room,8,2*level,Math.ceil(Math.sqrt(profile.appeal)))
    const goods=[0,0,0,0,0]
    const stock=c.stock??g.stock
    const shortage=[14,12,6,4].map((q,k)=>q-stock[k])
    const k=shortage.indexOf(Math.max(...shortage))
    const space=40*level
    goods[k]=Math.max(0,Math.min(space,shortage[k],level*2))
    stock[k]+=goods[k]
    const food=Math.max(0,Math.min(4*level,space-goods[k],l.need+tourists-l.harvest-l.imported-(c.food??0)))
    if(tourists||food||goods[k]){
     const {targets}=guests({...profile,places:0},tourists,g.day+i)
     l.arrival={tourists,targets,goods,food}
     l.need+=tourists;l.tourists+=tourists;l.imported+=food
    }
   }
  }
  c.food=(c.food??0)+l.harvest+l.imported
  l.consumed=Math.min(c.food,l.need)
  c.food-=l.consumed
 }
}
export function manifest(m){
 const parts=[]
 if(m.students)parts.push(m.students+' étudiant'+(m.students>1?'s':''))
 if(m.tourists)parts.push(m.tourists+' touriste'+(m.tourists>1?'s':''))
 const other=(m.visitors||0)-(m.students||0)-(m.tourists||0)
 if(other)parts.push(other+' en visite')
 if(m.returning&&parts.length)parts.push('retour')
 if(m.food)parts.push(m.food+' portions')
 return parts.join(' · ')
}
