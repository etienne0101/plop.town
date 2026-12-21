// Pace drives the animated clock only. Economic days still require Next.
// Slow is the default: one minute of town life per second. Normal and
// Fast keep the earlier slow and fast paces; real time follows the clock.
export const paces=['Slow','Normal','Fast',,'Real time']
export function hoursPerSecond(pace,cycle){
 if(pace===4)return 1/3600
 if(pace===1)return .4*16/cycle
 if(pace===2)return 2*16/cycle
 return 1/60
}
export function localTime(camp,now=new Date()){
 if(camp.zone){
  try{
   const parts=new Intl.DateTimeFormat('en-GB',{timeZone:camp.zone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(now)
   const [h,m,s]=parts.split(':').map(Number)
   return h+m/60+s/3600
  }catch{/* Older saves and engines can fall back to longitude. */}
 }
 return (now.getUTCHours()+now.getUTCMinutes()/60+now.getUTCSeconds()/3600+camp.center[0]/15+24)%24
}
export function activitySample(plan,camp,day){
 const row={day,flow:0,cycles:0,deliveries:0,employed:plan.employed,score:0,home:0,shop:0,visit:0,central:0}
 for(const f of plan.flow.values()){
  row.flow+=f.foot+f.carts
  row.cycles+=f.bikes??0
  row.deliveries+=f.carts
 }
 const metrics=['home','shop','visit','central','score']
 let count=0
 for(const [i,area] of plan.urban.areas){
  if(!camp.cells[i])continue
  count++
  for(const k of metrics)row[k]+=area[k]??0
 }
 for(const k of metrics)row[k]=count?Math.round(row[k]/count):0
 return row
}
