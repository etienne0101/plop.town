import {Vector3,Matrix3} from 'three'
import {db,result} from './cloud.js'
import {audioChain,conditions,chooseTracks,maxBytes,opportunities,inArea,matchesPlace,playbackRules,hourlyLimit} from './soundRules.js'

const url=import.meta.env.VITE_SUPABASE_URL+'/storage/v1/object/authenticated/plop-sounds/'
const apikey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export function cloudPlayer(ctx,bus,camp){
 const running=new Map(),once=new Set(),retry=new Map(),near=new Map()
 const opportunity=opportunities(),sites=new Map(),local=[],point=new Vector3(),rotation=new Matrix3()
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 function position(p,camera,focus){
  if(!camera||!p.pan)return
  const o=p.origin
  point.set(o.x,o.y,o.z).sub(focus)
  if(!camera.isPerspectiveCamera)point.y-=1.25/camera.zoom
  point.applyMatrix3(rotation.setFromMatrix4(camera.matrixWorldInverse))
  const time=ctx.currentTime
  p.pan.positionX.setTargetAtTime(point.x,time,.06)
  p.pan.positionY.setTargetAtTime(point.y,time,.06)
  p.pan.positionZ.setTargetAtTime(point.z,time,.06)
  if(!p.marker)return
  const el=p.marker
  point.set(o.x,o.y,o.z).project(camera)
  el.hidden=camera.isPerspectiveCamera||camera.zoom<.42||Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1
  if(el.hidden)return
  el.style.left=(point.x+1)*50+'%';el.style.top=(1-point.y)*50+'%'
  p.meter.getFloatTimeDomainData(p.samples)
  let sum=0
  for(let i=0;i<p.samples.length;i++)sum+=p.samples[i]**2
  const power=Math.min(1,Math.sqrt(sum/p.samples.length)*12)
  p.level=Math.max(power,p.level*.84)
  el.style.opacity=Math.min(.92,p.level*2.6)
  if(!still&&power>.025&&(power>p.mean*1.15||time>p.next+.58)&&time>p.next){
   p.next=time+.3
   const ring=el.children[p.index++%4]
   ring.animate([{transform:'scale(.04)',opacity:.88},{transform:'scale('+Math.min(1.8,(.76+power)*Math.sqrt(camera.zoom))+')',opacity:0}],{duration:1150,easing:'ease-out'})
  }
  p.mean=.85*p.mean+.15*power
 }
 function spatial(camera,focus){
  for(const p of running.values())position(p,camera,focus)
 }
 const demo=new URLSearchParams(location.search).has('essai')
 const limitPlayback=hourlyLimit(()=>demo?sessionStorage:localStorage)
 let tracks=[],poll,sequence=0,channel,disposed=false,loading=0
 async function refresh(){
  const id=++sequence
  try{
   const data=await result(db.from('plop_sounds').select('*').eq('published',true).order('id'))
   if(id===sequence)tracks=data.map(t=>({...t,rules:playbackRules(t.rules),signature:JSON.stringify(t.rules)}))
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
  if(p.audio){p.marker?.remove();p.chain?.update(4,0);setTimeout(p.release,300)}
 }
 async function start(t,state){
  const controller=new AbortController(),{signal}=controller
  const p={id:t.id,controller,track:t,origin:t.origin}
  running.set(t.id,p);loading++
  const timeout=setTimeout(()=>controller.abort(),30000)
  try{
   const response=await fetch(url+encodeURIComponent(t.path),{headers:{apikey},signal})
   if(!response.ok)throw Error()
   const blob=await response.blob()
   if(signal.aborted||disposed||blob.size>maxBytes)throw Error()
   const audio=p.audio=new Audio(URL.createObjectURL(blob))
   p.release=()=>{
    audio.onended=null;audio.pause();URL.revokeObjectURL(audio.src)
    p.chain?.release();p.marker?.remove();p.pan?.disconnect();p.meter?.disconnect()
   }
   const source=ctx.createMediaElementSource(audio)
   if(p.origin){
    p.pan=ctx.createPanner()
    p.pan.panningModel=running.size<=6?'HRTF':'equalpower'
    p.pan.rolloffFactor=0
    p.pan.connect(bus)
    if(running.size<=6){
     p.meter=ctx.createAnalyser();p.meter.fftSize=512
     p.samples=new Float32Array(512)
     p.meter.connect(p.pan)
     p.mean=p.level=p.next=p.index=0
     p.marker=document.createElement('div');p.marker.className='sound-origin'
     p.marker.innerHTML='<i></i>'.repeat(4)
     document.getElementById('village')?.append(p.marker)
    }
    position(p,state.camera,state.focus)
   }
   p.chain=audioChain(ctx,source,p.meter||p.pan||bus,t.rules,state.zoom,t.gain)
   audio.loop=!t.rules.once&&!t.rules.hourly
   audio.onended=()=>{if(running.get(t.id)===p)running.delete(t.id);p.release()}
   await audio.play()
   p.started=true
   if(t.rules.hourly)limitPlayback.started(t.id)
   else if(t.rules.once&&!signal.aborted)once.add(t.id)
  }catch{
   if(running.get(t.id)===p){running.delete(t.id);retry.set(t.id,ctx.currentTime+45)}
   p.release?.()
  }finally{clearTimeout(timeout);loading--}
 }
 function mix(state,slots){
  if(!channel)subscribe()
  if(!tracks.length&&!running.size)return {remaining:Infinity,loading}
  near.clear();sites.clear();local.length=0
  if(tracks.length){
   const {x,z}=state.focus,k=Math.floor(x/6)+512*Math.floor(z/6)
   for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
    const group=state.bins.get(k+a+512*b)
    if(group)for(const {id,p} of group){
     const distance=Math.hypot(p.x-x,p.z-z)
     if(distance<12)local.push(p)
     if(distance<(near.get(id)??Infinity)){near.set(id,distance);sites.set(id,p)}
    }
   }
  }
  const eligible=[]
  for(const t of tracks){
   // A playing voice belongs to one building, even when another gets closer.
   let origin=running.get(t.id)?.origin
   if(origin){
    const current=state.bins.sources.get(origin.lot)
    if(!current||current.id!==origin.id){stop(running.get(t.id));continue}
    running.get(t.id).origin=origin=current
   }
   if(!origin&&t.rules.target!=='none'){
    let closest=t.rules.radius
    for(const [id,d] of near)if(d<closest&&matchesPlace(t.rules,id)){
     closest=d;origin=sites.get(id)
    }
    if(origin&&!inArea(t.rules,camp,origin)){
     origin=null;closest=t.rules.radius
     for(const p of local){
      const d=Math.hypot(p.x-state.focus.x,p.z-state.focus.z)
      if(d<closest&&matchesPlace(t.rules,p.id)&&inArea(t.rules,camp,p)){origin=p;closest=d}
     }
    }
    if(!origin){once.delete(t.id);opportunity(t,false);continue}
   }
   t.origin=origin
   const gain=conditions(t.rules,state,camp,state.focus,near,state.bins.monument,origin)
   const match=gain>0&&(running.has(t.id)||!t.rules.hourly||!limitPlayback.active(t.id))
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
 // A device or tab interruption is not a new entry into the sound area.
 function interrupt(hidden){
  for(const p of running.values()){
   if(hidden){
    if(!p.started){stop(p);continue}
    p.audio.pause()
   }else if(p.started&&p.audio.paused){
    p.audio.play().catch(()=>{if(running.get(p.id)===p)stop(p)})
   }
  }
  if(hidden)clearInterval(poll)
  else if(channel){refresh();clearInterval(poll);poll=setInterval(refresh,90000)}
 }
 function pause(){
  if(channel){clearInterval(poll);tracks=[];db.removeChannel(channel);channel=null;sequence++}
  for(const p of running.values())stop(p)
 }
 return {mix,pause,spatial,interrupt,dispose(){disposed=true;pause()}}
}
