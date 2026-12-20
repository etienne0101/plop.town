import {N,M,X,Y,dirs} from './land.js'

// Flood from the survey boundary through water with a navigable core.
// Cache only the next step per pixel. Tiny inland pools have no outlet.
const surveys=new WeakMap()
function channels(water){
 if(surveys.has(water))return surveys.get(water)
 const next=new Int32Array(N*N).fill(-1),queue=[]
 for(let i=0;i<next.length;i++){
  if(!water[i]||Math.abs(X(i))>=M||Math.abs(Y(i))>=M||!dirs.every(d=>water[i+d]))continue
  next[i]=-2
  if(Math.max(Math.abs(X(i)),Math.abs(Y(i)))===M-1){next[i]=i;queue.push(i)}
 }
 for(const i of queue)for(const d of dirs)if(next[i+d]===-2){
  next[i+d]=i;queue.push(i+d)
 }
 surveys.set(water,next)
 return next
}
// A port needs open water in front of it leading to navigable water. The
// channel may lie a few cells out: a narrow arm or a shallow edge is fine.
export function berth(c,lot,blocked){
 if(!lot?.open&&!lot?.bank)return
 const {water}=c.field,next=channels(water),r=lot.r
 for(const d of [...dirs,...dirs.map((d,k)=>d+dirs[(k+1)%4])]){
  if(!water[r+d]||blocked?.has(r+d))continue
  for(let k=2;k<=5;k++){
   const j=r+k*d
   if(!water[j]||blocked?.has(j))break
   if(next[j]!=null&&next[j]>=0)return {shore:r+d,channel:j}
  }
 }
}
// The main port; wings along the bank are drawn and counted with it.
export function portOf(c){
 let wing
 for(const i in c.cells)if(c.cells[i].id==='port'){if(c.cells[i].wing==null)return +i;wing??=+i}
 return wing
}
export const portMax=8
export const portLevel=c=>Object.values(c.cells).reduce((n,p)=>n+(p.id==='port'?p.h:0),0)
// A wing extends the harbour along the bank, next to a port parcel.
export function wingAt(c,grid,lot,main=portOf(c)){
 if(main==null||!lot||c.cells[lot.i])return null
 const water=c.field.water
 if(!lot.open&&!lot.bank&&!water[lot.r])return null
 const near=new Set(lot.corners.flatMap(p=>p.faces??[]))
 if(![...near].some(j=>c.cells[j]?.id==='port'))return null
 // Keep the fairway clear, even when building out over the water.
 const base=c.cells[main]
 if(water[lot.r]){
  if(lot.r===base.shore||lot.r===base.channel)return null
  return {wing:main,shore:lot.r}
 }
 for(let r=1;r<=3;r++)for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++){
  const j=lot.r+x+N*y
  if(water[j])return {wing:main,shore:j}
 }
 return null
}
// Compare the neighbours of the removed wing, so a legacy disconnected
// area never prevents repairs elsewhere in the same port.
export function dividesPort(c,grid,i){
 const adjacent=j=>grid.lots[j].corners.flatMap(v=>v.faces).filter(k=>k!==i&&c.cells[k]?.id==='port')
 const around=new Set(adjacent(i))
 if(around.size<2)return false
 const seen=new Set([around.values().next().value])
 for(const j of seen){
  around.delete(j)
  if(!around.size)return false
  for(const k of adjacent(j))seen.add(k)
 }
 return true
}

export function approach(c,i){
 const {channel,shore}=c.cells[i],next=channels(c.field.water)
 const path=[shore,channel]
 while(path.length<16){
  const j=next[path.at(-1)]
  if(j<0||j===path.at(-1))break
  path.push(j)
 }
 return path.map(j=>({x:X(j),z:Y(j)}))
}
export const seaLink=(g,a,b)=>g.shipping?.find(r=>r.a===a&&r.b===b||r.a===b&&r.b===a)
export function openLine(g,a,b,route=null){
 if(a===b||seaLink(g,a,b))return 'Ligne invalide ou déjà ouverte.'
 const from=g.camps[a],to=g.camps[b]
 if(portOf(from)==null||portOf(to)==null)return 'Il faut un port dans chaque cité.'
 const rad=Math.PI/180,[x,y]=from.center,[u,v]=to.center
 const h=Math.sin((y-v)*rad/2)**2+Math.cos(y*rad)*Math.cos(v*rad)*Math.sin((x-u)*rad/2)**2
 const km=12742*Math.asin(Math.min(1,Math.sqrt(h)))
 g.shipping??=[]
 g.shipping.push({a,b,km,sea:true,...route})
 return ''
}
export function atSea(g,a){
 return [...g.transit,...g.mail].some(m=>m.sea&&(m.a===a||m.b===a)&&m.due>=g.day)
}

// Only a completed level at both ends can increase the line's throughput.
export function portCapacity(g,r){
 const level=Math.min(...[r.a,r.b].map(k=>{
  const c=g.camps[k]
  return portOf(c)==null?0:portLevel(c)
 }))
 return {level,goods:40*level,people:12*level}
}
export function remaining(g,r,a){
 const limit=portCapacity(g,r)
 for(const m of [...g.transit,...g.mail])if(m.sea&&m.sent===g.day&&m.a===a&&!m.returning){
  limit.people-=m.visitors||0
  limit.goods-=(m.food||0)+m.goods.reduce((n,v)=>n+v,0)+(m.books||0)
 }
 limit.goods=Math.max(0,limit.goods-(g.camps[a].balance?.river??0))
 return limit
}
