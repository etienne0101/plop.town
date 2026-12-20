import {db,result} from './cloud.js'
import {audioChain,conditions,chooseTracks,maxBytes,opportunities} from './soundRules.js'

const url=import.meta.env.VITE_SUPABASE_URL+'/storage/v1/object/authenticated/plop-sounds/'
const apikey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export function cloudPlayer(ctx,bus,camp){
 const running=new Map(),once=new Set(),retry=new Map(),near=new Map()
 const opportunity=opportunities()
 const storage=new URLSearchParams(location.search).has('essai')?sessionStorage:localStorage
 function cooling(id){
  try{return Date.now()<Number(storage.getItem('plop.heard.'+id))}catch{return false}
 }
 let tracks=[],poll,sequence=0,channel,disposed=false,loading=0
 async function refresh(){
  const id=++sequence
  try{
   const data=await result(db.from('plop_sounds').select('*').eq('published',true).order('id'))
   if(id===sequence)tracks=data.map(t=>({...t,signature:JSON.stringify(t.rules)}))
  }catch{/* Local audio continues when offline. */}
 }
 function subscribe(){
  refresh();poll=setInterval(refresh,90000)
  channel=db.channel('sounds-'+crypto.randomUUID()).on('postgres_changes',
   {event:'*',schema:'public',table:'plop_sounds'},refresh)
   .subscribe(status=>{if(status==='SUBSCRIBED')refresh()})
 }
 function stop(p){
  running.delete(p.id)
  p.controller.abort()
  if(p.audio){p.chain.update(4,0);setTimeout(p.release,300)}
 }
 async function start(t,state){
  const controller=new AbortController(),{signal}=controller
  const p={id:t.id,controller,track:t}
  running.set(t.id,p);loading++
  const timeout=setTimeout(()=>controller.abort(),30000)
  try{
   const response=await fetch(url+encodeURIComponent(t.path),{headers:{apikey},signal})
   if(!response.ok)throw Error()
   const blob=await response.blob()
   if(signal.aborted||disposed||blob.size>maxBytes)throw Error()
   const audio=p.audio=new Audio(URL.createObjectURL(blob))
   const source=ctx.createMediaElementSource(audio)
   p.chain=audioChain(ctx,source,bus,t.rules,state.zoom,t.gain)
   p.release=()=>{audio.pause();URL.revokeObjectURL(audio.src);p.chain.release()}
   audio.loop=!t.rules.once&&!t.rules.hourly
   audio.onended=()=>{if(running.get(t.id)===p)running.delete(t.id);p.release()}
   await audio.play()
   if(t.rules.hourly&&!signal.aborted){
    try{storage.setItem('plop.heard.'+t.id,Date.now()+3600000)}catch{once.add(t.id)}
   }else if(t.rules.once&&!signal.aborted)once.add(t.id)
  }catch{
   if(running.get(t.id)===p){running.delete(t.id);retry.set(t.id,ctx.currentTime+45)}
   p.release?.()
  }finally{clearTimeout(timeout);loading--}
 }
 function mix(state,slots){
  if(!channel)subscribe()
  if(!tracks.length&&!running.size)return {remaining:Infinity,loading}
  near.clear()
  if(tracks.length){
   const {x,z}=state.focus,k=Math.floor(x/6)+512*Math.floor(z/6)
   for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
    const group=state.bins.get(k+a+512*b)
    if(group)for(const {id,p} of group){
     const distance=Math.hypot(p.x-x,p.z-z)
     if(distance<(near.get(id)??Infinity))near.set(id,distance)
    }
   }
  }
  const eligible=[]
  for(const t of tracks){
   const gain=conditions(t.rules,state,camp,state.focus,near,state.bins.monument)
   const match=gain>0&&(running.has(t.id)||!t.rules.hourly||!cooling(t.id))
   if(!match)once.delete(t.id)
   if(!opportunity(t,match))continue
   if(once.has(t.id)&&!running.has(t.id)||retry.get(t.id)>ctx.currentTime)continue
   t.gain=gain;eligible.push(t)
  }
  const {chosen,limit}=chooseTracks(eligible)
  for(const p of running.values())if(!chosen.some(t=>t.id===p.id&&t.path===p.track.path&&t.signature===p.track.signature))stop(p)
  for(const t of chosen){
   const p=running.get(t.id)
   if(p)p.chain?.update(state.zoom,t.gain)
   else if(loading+slots<2)start(t,state)
  }
  return {remaining:limit-chosen.length,loading}
 }
 function pause(){
  if(channel){clearInterval(poll);tracks=[];db.removeChannel(channel);channel=null;sequence++}
  for(const p of running.values())stop(p)
 }
 return {mix,pause,dispose(){disposed=true;pause()}}
}
