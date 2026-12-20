// Store daily totals only. Omit days with no departures and reconstruct
// zeroes between the first observed day and today when drawing a chart.
function departures(game){
 const rows=new Map()
 const row=(a,b,sea)=>{
  const key=[Math.min(a,b),Math.max(a,b),+!!sea].join('/')
  if(!rows.has(key))rows.set(key,{a:Math.min(a,b),b:Math.max(a,b),sea:!!sea,values:[0,0,0]})
  return rows.get(key)
 }
 for(const links of [game.roads,game.shipping,game.trails])for(const r of links??[])row(r.a,r.b,r.sea)
 for(const trips of [game.transit,game.mail])for(const m of trips??[]){
  if(m.sent!==game.day||m.a===m.b||!game.camps[m.a]||!game.camps[m.b])continue
  const {values}=row(m.a,m.b,m.sea)
  values[0]++
  values[1]+=(m.food??0)+(m.books??0)+m.goods.reduce((a,b)=>a+b,0)
  values[2]+=m.visitors??0
 }
 return rows
}
const match=(a,b,sea)=>s=>s.sea===sea&&s.a===Math.min(a,b)&&s.b===Math.max(a,b)
export function recordRoutes(game){
 for(const {a,b,sea,values} of departures(game).values()){
  const series=game.routeStats??=[]
  let entry=series.find(match(a,b,sea))
  if(!entry){
   entry={a,b,sea,first:game.day,rows:[]}
   series.push(entry)
  }
  if(values[0])entry.rows.push([game.day,...values])
 }
}
export function linkStats(game,a,b,sea){
 const same=match(a,b,sea),entry=game.routeStats?.find(same)
 const now=[...departures(game).values()].find(same)?.values??[0,0,0]
 const first=entry?.first??game.day,totals=now.slice()
 // A sparse import can span many more days than there are samples.
 // In that case keep the actual day labels and the edges of every gap.
 const span=game.day-first+1
 let days,index
 if(span>100000){
  const marks=new Set([first,game.day-1,game.day])
  for(const [day] of entry.rows){
   marks.add(Math.max(first,day-1));marks.add(day);marks.add(day+1)
  }
  days=[...marks].sort((a,b)=>a-b)
  index=new Map(days.map((day,i)=>[day,i]))
 }
 const trends=totals.map(n=>{
  const data=new Float64Array(days?.length??span)
  data[data.length-1]=n
  return data
 })
 for(const [day,...values] of entry?.rows??[])for(let k=0;k<3;k++){
  totals[k]+=values[k];trends[k][index?index.get(day):day-first]=values[k]
 }
 const active=m=>m.due>game.day&&!!m.sea===sea&&(m.a===a&&m.b===b||m.a===b&&m.b===a)
 const travelling=(game.transit??[]).filter(active).length+game.mail.filter(active).length
 return {first,totals,trends,travelling,days}
}
