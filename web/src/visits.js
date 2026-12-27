import {initial} from './game.js'

// Only terrain, construction and the selected style travel with the link.
const fields='name center code style zone generated gridVersion contourGrid field site meshAngle meshSeed gridBlend hubs corners cells free canals squares yards zones pop freeLines lines bridges paths'.split(' ')
function publicStyle(d){
 const variant=({parts,levels})=>({parts,levels})
 return {id:d.id,name:'Custom',...variant(d),variants:d.variants?.map(variant),
  areas:{type:'FeatureCollection',features:[]}}
}
export function snapshot(g,c){
 const town={}
 for(const k of fields)if(Object.hasOwn(c,k))town[k]=c[k]
 const view={...initial(),camps:[town],day:g.day,startDate:g.startDate,southernStart:g.southernStart,solarHour:g.solarHour,solarCycle:g.solarCycle,pace:g.pace,
  designs:g.designs?.filter(d=>d.id===c.style).map(publicStyle)}
 return JSON.stringify(view,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
}

const jobs=new WeakMap(),sent=new WeakMap()
export async function share(g,c,action,connect=()=>import('./cloud.js')){
 const {db,result}=await connect()
 if(!c.cloudId){
  if(action!=='start')return
  c.cloudId=crypto.randomUUID()
 }
 const town=c.cloudId
 const token=await result(db.rpc('plop_share',{town,stop:action==='stop',payload:action==='start'?snapshot(g,c):null}))
 if(token&&action==='start')c.broadcast=true
 else if(!token||action==='stop')delete c.broadcast
 return token?location.origin+'/#visit='+token:null
}

// Serialize writes per town. A revoked link can only be recreated explicitly.
export function broadcast(g,c,connect=()=>import('./cloud.js')){
 if(!c.broadcast||!c.cloudId)return
 if(jobs.has(c)){jobs.get(c).again=true;return}
 const job={again:false}
 jobs.set(c,job)
 connect().then(async({db,result})=>{
  if(!c.broadcast||!g.camps.includes(c)||!(await db.auth.getSession()).data.session)return
  const payload=snapshot(g,c)
  if(sent.get(c)===payload)return
  const updated=await result(db.rpc('plop_refresh',{town:c.cloudId,payload}))
  if(updated)sent.set(c,payload)
  if(!updated)delete c.broadcast
 }).catch(()=>window.dispatchEvent(new Event('plop-sync-failed'))).finally(()=>{
  jobs.delete(c)
  if(job.again)broadcast(g,c,connect)
 })
}
