import {correction,localBank,sceneMix,eventClock} from './soundscape.js'

const pick=items=>items[Math.floor(Math.random()*items.length)]
const ramp=(param,v,t,seconds)=>param.setTargetAtTime(v,t,seconds)

// Short, independent MP3 ranges keep decoding bounded even for half-hour
// recordings. Active buffers belong to their source and die with it.
export function soundPlayer(ctx,master,camp){
 const bus=ctx.createDynamicsCompressor()
 bus.threshold.value=-12;bus.knee.value=9;bus.ratio.value=6
 bus.attack.value=.004;bus.release.value=.32;bus.connect(master)
 // Roll off speech detail in distant streets, leaving a muted murmur.
 const distance=ctx.createBiquadFilter()
 distance.type='lowpass';distance.frequency.value=720;distance.Q.value=-3;distance.connect(bus)
 const playing=new Set(),pending=new Map(),recent=new Map(),offsets=new Map()
 const retry=new Map(),clock=eventClock()
 let cloud,cloudLoading=false,disposed=false
 let bank,loading,after=0,downloads=0,serial=0
 async function read(name,controller){
  const timeout=setTimeout(()=>controller.abort(),15000)
  try{
   const r=await fetch('/ambience/'+name,{signal:controller.signal,priority:'low'})
   if(!r.ok)throw Error('Audio unavailable')
   return await (name==='index.json'?r.json():r.arrayBuffer())
  }finally{clearTimeout(timeout)}
 }
 async function catalog(){
  const controller=loading=new AbortController()
  try{
   const tracks=await read('index.json',controller)
   if(loading===controller)bank=localBank(tracks,camp)
  }catch{if(loading===controller)after=ctx.currentTime+30}
  finally{if(loading===controller)loading=null}
 }
 function release(p){
  if(!playing.delete(p))return
  p.source.disconnect();p.env.disconnect();p.level.disconnect()
 }
 function play(slot,track,buffer,part){
  const now=ctx.currentTime,duration=buffer.duration
  const source=ctx.createBufferSource(),env=ctx.createGain(),level=ctx.createGain()
  const event=!!slot.family,fade=Math.min(duration*.22,event?.38:1.7)
  source.buffer=buffer
  const trim=correction(track)
  level.gain.value=trim*slot.gain
  env.gain.setValueAtTime(0,now)
  env.gain.linearRampToValueAtTime(1,now+(event?.04:fade*.65))
  env.gain.setValueAtTime(1,now+duration-fade)
  env.gain.linearRampToValueAtTime(0,now+duration)
  const distant=['streetBed','distant','skyline','farBell'].includes(track.cue)||track.area==='westernBalkans'
  source.connect(env).connect(level).connect(distant?distance:bus)
  const p={...slot,trim,source,env,level,end:now+duration,fade}
  playing.add(p)
  source.onended=()=>release(p)
  source.start()
  if(event)clock.played(now,slot,duration)
  recent.set(track.key,++serial)
  offsets.set(track.key,(part+1)%track.count)
 }
 async function load(slot){
  const pool=bank.get(slot.cue)
  const options=(slot.alternate?pool.concat(bank.get(slot.alternate)||[]):pool)
   .filter(t=>!(retry.get(t.key)>ctx.currentTime))
  if(!options.length)return
  // Rotate recordings before returning to the same voice or wave.
  const oldest=Math.min(...options.map(t=>recent.get(t.key)||0))
  const available=options.filter(t=>(recent.get(t.key)||0)===oldest)
  const local=available.filter(t=>t.area)
  const track=pick(local.length?local:available)
  const part=offsets.get(track.key)??(slot.family?0:Math.floor(Math.random()*track.count))
  const controller=new AbortController()
  pending.set(slot.id,{controller,slot})
  downloads++
  try{
   const bytes=await read(track.key+'-'+part+'.mp3',controller)
   if(controller.signal.aborted)return
   const buffer=await ctx.decodeAudioData(bytes)
   if(!controller.signal.aborted&&playing.size<4)play(slot,track,buffer,part)
  }catch{
   if(pending.get(slot.id)?.controller===controller)retry.set(track.key,ctx.currentTime+45)
  }finally{
   downloads--
   if(pending.get(slot.id)?.controller===controller)pending.delete(slot.id)
  }
 }
 function pause(){
  cloud?.pause()
  loading?.abort();loading=null
  for(const {controller} of pending.values())controller.abort()
  pending.clear()
  clock.choose(0,[])
 }
 function stop(immediate=false){
  pause()
  for(const p of playing){
   if(immediate){p.source.stop();release(p)}
   else fadeOut(p,ctx.currentTime)
  }
 }
 function fadeOut(p,now){
  if(p.retiring)return
  p.retiring=true
  ramp(p.level.gain,0,now,.16)
  p.source.stop(now+.8)
 }
 function mix(state){
  if(import.meta.env.VITE_SUPABASE_URL&&!cloud&&!cloudLoading){
   cloudLoading=true
   import('./cloudPlayer.js').then(({cloudPlayer})=>{
    if(!disposed)cloud=cloudPlayer(ctx,bus,camp)
   }).catch(()=>{})
  }
  const extra=cloud?.mix(state,downloads)
  if(!bank){
   if(!loading&&ctx.currentTime>=after)catalog()
   return
  }
  const {beds,events,limit}=sceneMix(state,bank)
  const now=ctx.currentTime,ready=clock.choose(now,events)
  const slots=beds.map(b=>({...b,id:b.cue}))
  const current=[...playing].find(p=>p.family&&!p.retiring)
  const accent=current||pending.get('accent')?.slot
  const held=accent&&events.find(e=>e.family===accent.family&&e.cues.includes(accent.cue))
  const event=held||ready
  if(event&&limit>1){
   if(slots.length===limit)slots.pop()
   slots.push({...event,id:'accent',cue:held?accent.cue:pick(event.cues)})
  }
  if(extra&&slots.length>extra.remaining)slots.length=extra.remaining
  for(const [id,{controller,slot}] of pending)if(!slots.some(s=>s.id===id&&s.cue===slot.cue)){
   controller.abort();pending.delete(id)
  }
  for(const p of playing){
   const slot=slots.find(s=>s.id===p.id&&s.cue===p.cue)
   if(!slot)fadeOut(p,now)
   else if(!p.retiring&&p.gain!==slot.gain){
    p.gain=slot.gain
    ramp(p.level.gain,p.trim*p.gain,now,.32)
   }
  }
  for(const slot of slots){
   if(downloads+(extra?.loading||0)>=2||playing.size+pending.size>=4)break
   if(pending.has(slot.id)||[...playing].some(p=>p.id===slot.id&&!p.retiring&&(p.family||p.end-now>p.fade+.38)))continue
   load(slot)
  }
 }
 return {mix,stop,pause,interrupt(hidden){cloud?.interrupt(hidden)},spatial(camera,focus){cloud?.spatial(camera,focus)},dispose(){disposed=true;stop(true);cloud?.dispose()}}
}
