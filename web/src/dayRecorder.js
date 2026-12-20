import {dayInput,measureDay} from './dayActivity.js'

// Keep one immutable snapshot per outstanding day. A synchronous save
// (including pagehide) must never outrun the final worker message.
const pending=new Set()
let worker
function finish(job,rows){
 if(!pending.delete(job))return
 rows.forEach((row,i)=>{
  if(!row)return
  const history=job.towns[i].activityHistory??=[]
  let at=history.length
  while(at&&history[at-1].day>row.day)at--
  history.splice(at,0,row)
 })
 if(!pending.size){worker?.terminate();worker=null}
}
export function flushDays(){
 for(const job of pending)finish(job,measureDay(job.input))
}
export function recordDay(game,current,activity){
 const recorded=activity?.recordDay()?current:null
 if(game.camps.every(c=>c===recorded))return
 if(pending.size>=4)flushDays()
 const job={towns:game.camps.slice(),input:dayInput(game,recorded)}
 pending.add(job)
 try{
  if(!worker){
   const channel=new Worker(new URL('./dayActivity.worker.js',import.meta.url),{type:'module'})
   worker=channel
   channel.onmessage=({data})=>{
    if(channel===worker)finish(pending.values().next().value,data)
   }
   channel.onerror=()=>{if(channel===worker)flushDays()}
  }
  worker.postMessage(job.input)
 }catch{flushDays()}
}
