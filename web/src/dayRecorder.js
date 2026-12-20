import {dayInput,measureDays} from './dayActivity.js'

// Keep snapshots until acknowledged so pagehide, exports and explicit
// saves can still finish synchronously, even if a worker fails.
const pending=[]
let worker,idle
export const daysPending=()=>pending.length>0

function finish(rows){
 const {towns}=pending.shift()
 rows.forEach((row,i)=>{
  if(!row)return
  const history=towns[i].activityHistory??=[]
  let at=history.length
  while(at&&history[at-1].day>row.day)at--
  history.splice(at,0,row)
 })
}
function stop(){
 clearTimeout(idle)
 worker?.terminate()
 worker=null
}
export function flushDays(){
 stop()
 if(pending.length)for(const rows of measureDays(pending.map(job=>job.input)))finish(rows)
}
function send(){
 try{
  // Only one batch in flight. Group clicks arriving during computation
  // so a town mesh can serve several days, even with many towns.
  worker.postMessage(pending.slice(0,8).map(job=>job.input))
 }catch{flushDays()}
}
export function recordDay(game,current,activity){
 const recorded=activity?.recordDay()?current:null
 if(game.camps.every(c=>c===recorded))return
 pending.push({towns:game.camps.slice(),input:dayInput(game,recorded)})
 if(pending.length>1)return
 clearTimeout(idle)
 try{
  if(!worker){
   const channel=new Worker(new URL('./dayActivity.worker.js',import.meta.url),{type:'module'})
   worker=channel
   channel.onmessage=({data})=>{
    if(channel!==worker)return
    for(const rows of data)finish(rows)
    if(pending.length)send()
    else idle=setTimeout(stop,1500)
   }
   channel.onerror=()=>{if(channel===worker)flushDays()}
  }
  send()
 }catch{flushDays()}
}
