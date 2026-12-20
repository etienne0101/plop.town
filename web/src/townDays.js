// The save owns the clock and the town ID. Only completed days cross the
// network. Never send terrain, names, visit links or in-progress counters.
const fields=['flow','cycles','deliveries','employed','home','shop','visit','central','score']
const batch=250
function samples(c,today,from){
 const rows=new Map(),p=c.populationHistory??[]
 for(let i=Math.max(0,from-(today-p.length));i<p.length;i++){
  const day=today-p.length+i
  rows.set(day,{town:c.cloudId,day,population:p[i],activity:null})
 }
 const history=c.activityHistory??[]
 for(let i=history.length-1;i>=0;i--){
  const r=history[i],day=r.day
  if(day<from)break
  if(day>=today||!Number.isSafeInteger(day))continue
  const row=rows.get(day)??{town:c.cloudId,day,population:null}
  row.activity=fields.map(k=>r[k])
  rows.set(day,row)
 }
 return rows
}

function restore(c,today,remote){
 const p=c.populationHistory??[],a=c.activityHistory??[]
 const start=today-p.length,earlier=[]
 // Population charts are dense. Stop at a gap instead of inventing residents.
 for(let d=start-1;d>0;d--){
  const value=remote.get(d)?.population
  if(!Number.isSafeInteger(value)||value<0)break
  earlier.push(value)
 }
 if(earlier.length)c.populationHistory=earlier.reverse().concat(p)
 const known=new Set(a.map(r=>r.day))
 let added=false
 for(const {day,activity} of remote.values()){
  if(known.has(day)||!Array.isArray(activity)||activity.length!==fields.length||!activity.every(Number.isFinite))continue
  a.push({day,...Object.fromEntries(fields.map((k,i)=>[k,activity[i]]))})
  added=true
 }
 if(added)c.activityHistory=a.sort((x,y)=>x.day-y.day)
 return added||earlier.length>0
}

export function townDays(read,write,persist){
 const state=new WeakMap()
 return async function sync(game,c){
  const job=state.get(c)??{from:1}
  if(job.pending){job.again=true;return job.pending}
  if(job.from>=game.day)return
  state.set(c,job)
  async function run(){
   do{
    job.again=false
    const today=game.day,local=samples(c,today,job.from)
    if(job.from===1){
     const remote=new Map()
     let after=0
     for(;;){
      const page=await read(c.cloudId,after,today,batch)
      for(const row of page){
       remote.set(row.day,row)
       local.delete(row.day)
      }
      if(page.length<batch)break
      after=page.at(-1).day
     }
     if(!game.camps.includes(c))return
     if(restore(c,game.day,remote))persist()
    }
    const rows=[...local.values()]
    for(let i=0;i<rows.length;i+=batch)await write(rows.slice(i,i+batch))
    job.from=today
   }while(job.again&&game.day>job.from&&game.camps.includes(c))
  }
  job.pending=run().finally(()=>{job.pending=null})
  return job.pending
 }
}
