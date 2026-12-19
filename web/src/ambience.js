import {shops,usableFloors} from './commerce.js'
import {raster} from './mesh.js'

const clamp=x=>Math.max(0,Math.min(1,x))
const key=(x,z)=>Math.floor(x/6)+512*Math.floor(z/6)
const value={manor:1,castle:2,bank:3,jeweler:2,notary:1}
const timbre={bakery:'wood',saw:'wood',iron:'forge',quarry:'forge',
 cafe:'china',bar:'china',restaurant:'china',jeweler:'silver',bank:'silver',post:'wood',notary:'wood'}

// A small local index, built only for listeners. No scan of the town in
// the animation loop. Use the same prestige buildings as the marina.
export function soundMap(grid,camp){
 const bins=new Map()
 for(const i in camp.cells){
  const cell=camp.cells[i],id=cell.id,p=grid.lots[i]
  if(!p||(!value[id]&&!timbre[id]))continue
  const k=key(p.x,p.z)
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push({p,tone:timbre[id],wealth:(value[id]??0)*(cell.h?Math.max(0,usableFloors(cell)):1),jobs:shops[id]?.jobs??2})
 }
 return bins
}

export function neighbourhoodSound(bins,coast,focus,zoom,actors,paused=false,visible){
 const {x,z}=focus,k=key(x,z),gain=clamp((zoom-.12)*1.26)
 const out={surf:0,voices:0,hooves:0,wood:0,china:0,forge:0,silver:0}
 if(!gain)return out
 if(coast)out.surf=gain*(1-clamp(coast[raster(x,z)]/7))**1.4
 if(paused)return out
 let wealth=0,people=0,trade=0,count=0
 const near=p=>clamp(1-((p.x-x)**2+(p.z-z)**2)/30)**2
 for(const a of actors)if(!a.hidden){
  const w=near(a.p)
  count++;people+=w
  if(!a.stopped&&a.trip.vehicle==='cart')out.hooves+=w*.78
 }
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
  const group=bins.get(k+a+512*b)
  if(!group)continue
  for(const {p,tone,wealth:score,jobs} of group){
   const w=near(p)
   wealth+=score*w
   if(tone){out[tone]+=w;trade+=jobs*w}
  }
 }
 const activity=clamp((people+.23*trade)/8),rich=clamp(wealth/7)
 // Count only actors that survived view culling and collision handling.
 const crowd=visible??count
 out.voices=(1-Math.exp(-crowd/13))*(.86+.14*activity)*(1-.12*rich)
 out.silver+=activity*rich*.65
 for(const id in out)if(id!=='surf')out[id]=gain*clamp(out[id])*(id==='voices'||id==='hooves'?1:.22+.78*activity)
 return out
}

const recorded={voices:.64,surf:.42,wind:.13,rain:.62}
const pitches=[0,3,-2,2,-1,4,1,-3]
export function plopPitch(tool,step){
 const root=({castle:224,fortress:205,manor:286,home:388,wall:278,port:248,bridge:295,
  garden:570,tree:618,path:475,avenue:420,market:450,quarry:243})[tool]??350
 return root*2**(pitches[step%pitches.length]/12)
}

export function ambience(input,grid,camp,coast,focus,camera){
 const menu=input.closest('.weather'),weather=menu.querySelector('select'),effects=menu.querySelector('.effects')
 const Audio=window.AudioContext||window.webkitAudioContext
 if(!Audio){input.disabled=effects.disabled=true;return}
 let ctx,master,worker,bins,interval,idle,levels={},actors=[],paused=false,visible=0,step=0,last=-Infinity,available=0
 const downloads=new AbortController(),tracks=new Map()
 const signal=downloads.signal
 const store=location.search.includes('essai')?sessionStorage:localStorage
 const key='plop.sound'
 try{
  const settings=JSON.parse(store.getItem(key))
  if(settings&&Number.isFinite(settings.effects)&&Number.isFinite(settings.ambient)){
   effects.value=settings.effects
   input.value=settings.ambient
  }
 }catch{/* Use the controls' defaults if preferences are unavailable. */}
 function remember(){
  try{store.setItem(key,JSON.stringify({ambient:+input.value,effects:+effects.value}))}catch{}
 }
 // Resume an existing preference only after a gesture, never during preload.
 if(+input.value)for(const event of ['pointerdown','keydown']){
  window.addEventListener(event,()=>{if(!interval&&+input.value){start();visibility()}},{signal,once:true})
 }
 const target=(param,value,fade=.17)=>{
  param.cancelScheduledValues(ctx.currentTime)
  param.setTargetAtTime(value,ctx.currentTime,fade)
 }
 function sleepIfMuted(){
  clearTimeout(idle)
  if(!+input.value)idle=setTimeout(silence,250)
 }
 function prepare(){
  clearTimeout(idle)
  if(!ctx){
   ctx=new Audio()
   master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
   document.addEventListener('visibilitychange',visibility,{signal})
   window.addEventListener('blur',silence,{signal})
   window.addEventListener('focus',visibility,{signal})
  }
 }
 // Open the device during scene preparation, outside the placement handler.
 // Playback still requires a gesture and remains suspended between effects.
 if(+effects.value){prepare();ctx.suspend().catch(()=>{})}
 function start(){
  prepare()
  if(ctx.state!=='running'&&!document.hidden)ctx.resume().catch(()=>{})
 }
 function plop(tool){
  if(!+effects.value||document.hidden||signal.aborted)return
  start()
  // The audio clock can stand still during the first gesture on mobile.
  const action=performance.now()
  if(action-last<64)return
  last=action
  const now=Math.max(ctx.currentTime,available)
  available=now+.075
  const bubble=ctx.createOscillator(),env=ctx.createGain()
  const pitch=plopPitch(tool,step++)*(.975+Math.random()*.05)
  bubble.frequency.setValueAtTime(pitch*.69,now)
  bubble.frequency.exponentialRampToValueAtTime(pitch*1.64,now+.039)
  bubble.frequency.exponentialRampToValueAtTime(pitch*1.23,now+.115)
  env.gain.setValueAtTime(0,now)
  env.gain.linearRampToValueAtTime(.00135*effects.value,now+.007)
  env.gain.exponentialRampToValueAtTime(.0001,now+.139)
  bubble.connect(env).connect(ctx.destination)
  bubble.start(now);bubble.stop(now+.14)
  bubble.onended=()=>{bubble.disconnect();env.disconnect()}
  sleepIfMuted()
 }
 function play({data:{kind,data,rate,buffer}}){
  if(signal.aborted||tracks.get(kind)!==null)return
  const source=ctx.createBufferSource(),level=ctx.createGain()
  source.buffer=buffer??ctx.createBuffer(1,data.length,rate)
  if(!buffer)source.buffer.copyToChannel(data,0)
  source.loop=true;level.gain.value=0
  // Vary the short leaf recording slowly, without modulating speech.
  if(kind==='wind'){
   const drift=ctx.createOscillator(),amount=ctx.createGain()
   drift.frequency.value=.057;amount.gain.value=.095
   drift.connect(amount).connect(source.playbackRate);drift.start()
  }
  source.connect(level).connect(master)
  source.start(0,Math.random()*source.buffer.duration)
  tracks.set(kind,level)
  target(level.gain,levels[kind]||0,.36)
 }
 async function recording(kind){
  try{
   const response=await fetch('/sounds/'+kind+'.mp3',{signal})
   if(!response.ok)return
   const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
   play({data:{kind,buffer}})
  }catch{/* A missing optional recording must not trigger repeated requests. */}
 }
 function mix(){
  if(!ctx||document.hidden||!+input.value)return
  bins??=soundMap(grid,camp)
  const next=neighbourhoodSound(bins,coast,focus,camera.zoom,actors,paused,visible)
  const mode=weather.value
  next.rain=mode==='rain'?.82:mode==='storm'?1:0
  next.wind=mode==='snow'?.7:mode==='storm'?.85:mode==='frost'?.3:0
  for(const kind in next){
   const volume=next[kind]*=(recorded[kind]??.28)
   if((!volume&&!tracks.has(kind))||volume===levels[kind])continue
   if(!tracks.has(kind)){
    tracks.set(kind,null)
    if(recorded[kind])recording(kind)
    else{
     if(!worker){
      worker=new Worker(new URL('./soundWorker.js',import.meta.url),{type:'module'})
      worker.onmessage=play
     }
     worker.postMessage(kind)
    }
   }else if(tracks.get(kind))target(tracks.get(kind).gain,volume,.32)
  }
  levels=next
 }
 function silence(){
  clearTimeout(idle)
  clearInterval(interval);interval=null
  if(!ctx)return
  master.gain.cancelScheduledValues(ctx.currentTime)
  master.gain.setValueAtTime(0,ctx.currentTime)
  ctx.suspend().catch(()=>{})
 }
 function visibility(){
  if(document.hidden)return silence()
  if(!ctx||!+input.value)return
  start()
  // Reuse the same sources after focus changes. Never multiply their gains.
  if(!interval){mix();interval=setInterval(mix,350)}
  target(master.gain,.62*(+input.value/100)**1.55,.12)
 }
 input.oninput=()=>{
  remember()
  if(+input.value){start();visibility()}
  else if(ctx){target(master.gain,0,.025);clearInterval(interval);interval=null;sleepIfMuted()}
 }
 effects.onchange=()=>{remember();plop('home')}
 return {
  plop,rebuild(){bins=null},
  listen(group,stopped,count){actors=group;paused=stopped;visible=count},
  dispose(){
   downloads.abort()
   input.oninput=effects.onchange=null
   clearTimeout(idle);clearInterval(interval);worker?.terminate();ctx?.close()
  }
 }
}
