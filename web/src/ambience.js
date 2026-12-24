import {shops,usableFloors} from './commerce.js'
import {soundPlayer} from './soundPlayer.js'
import {raster} from './mesh.js'

const clamp=x=>Math.max(0,Math.min(1,x))
const key=(x,z)=>Math.floor(x/6)+512*Math.floor(z/6)
const value={manor:1,castle:2,bank:3,jeweler:2,notary:1}
const timbre={bakery:'wood',saw:'wood',iron:'forge',quarry:'forge',
 cafe:'china',bar:'china',restaurant:'china',jeweler:'silver',bank:'silver',post:'wood',notary:'wood'}

const places={
 parish:'church',abbey:'church',cathedral:'church',clock:'clock',school:'school',college:'school',
 port:'port',marina:'port',quay:'port',grocer:'market',market:'market',plaza:'square',
 saw:'wood',iron:'metal',quarry:'metal',gold:'metal',pasture:'farm',playhouse:'stage',theatre:'stage',
 cafe:'cafe',bar:'pub',restaurant:'cafe',brothel:'private',home:'home',manor:'home',castle:'home',
 avenue:'street',roman:'street',boulevard:'street',pedestrian:'street'
}
// A small local index, built only for listeners. No scan of the town in
// the animation loop. Use the same prestige buildings as the marina.
// Sum polygon moments across the entire footprint, including irregular lots.
export function centroid(grid,lots){
 let x=0,z=0,total=0
 for(const i of lots){
  const lot=grid.lots[i]
  if(!lot)continue
  if(!lot.corners){x+=lot.x;z+=lot.z;total++;continue}
  for(const a of lot.edges){
   const {p,q}=a,w=Math.abs((p.x-lot.x)*(q.z-lot.z)-(p.z-lot.z)*(q.x-lot.x))
   x+=w*(lot.x+p.x+q.x)/3;z+=w*(lot.z+p.z+q.z)/3;total+=w
  }
 }
 return total?{x:x/total,z:z/total}:grid.lots[lots[0]]
}
export function soundMap(grid,camp,sample){
 const bins=new Map();bins.sources=new Map()
 for(const i in camp.cells){
  const cell=camp.cells[i],id=cell.id
  const zone=camp.zones?.[cell.zone],place=places[zone?.kind??id]
  if(!grid.lots[i]||zone&&((zone.done??0)<zone.days||zone.lots&&+i!==+zone.lots[0]))continue
  const p=centroid(grid,zone?.lots||[+i])
  p.y=(sample?.(p.x,p.z)||0)+.26*(cell.h||1)
  p.lot=+i;p.id=zone?.kind??id;bins.sources.set(p.lot,p)
  const k=key(p.x,p.z)
  if(!bins.has(k))bins.set(k,[])
  if(zone?.id==='monument'||id==='monument')bins.monument=true
  bins.get(k).push({id:zone?.kind??id,p,place,tall:cell.h>=3,tone:timbre[id],wealth:(value[id]??0)*(cell.h?Math.max(0,usableFloors(cell)):1),jobs:shops[id]?.jobs??2})
 }
 return bins
}

export function neighbourhoodSound(bins,coast,focus,zoom,actors,paused=false,visible,nearby={}){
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
  for(const {p,place,tall,tone,wealth:score,jobs} of group){
   const w=near(p)
   if(!w)continue
   if(place)nearby[place]=Math.max(nearby[place]||0,w)
   if(tall)nearby.tall=(nearby.tall||0)+1
   if(tone||place==='home'||place==='street')nearby.town=true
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

const pitches=[0,3,-2,2,-1,4,1,-3]
export function plopPitch(tool,step){
 const root=({castle:224,fortress:205,manor:286,home:388,wall:278,port:248,bridge:295,
  garden:570,tree:618,path:475,avenue:420,market:450,quarry:243})[tool]??350
 return root*2**(pitches[step%pitches.length]/12)
}

export function ambience(input,grid,camp,coast,focus,camera,climate,water,sample){
 const menu=input.closest('.weather'),weather=menu.querySelector('select'),effects=menu.querySelector('.effects')
 const Audio=window.AudioContext||window.webkitAudioContext
 if(!Audio){input.disabled=effects.disabled=true;return}
 let listener=camera,ctx,master,wall,indoor=false,player,bins,interval,idle,unlocked=false,actors=[],paused=false,visible=0,step=0,last=-Infinity,available=0
 const listeners=new AbortController()
 const signal=listeners.signal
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
 for(const event of ['pointerdown','pointerup','touchend','keydown']){
  window.addEventListener(event,()=>{
   unlocked=true
   if(+input.value&&(!interval||ctx?.state!=='running'))visibility()
   else if(!+input.value&&+effects.value&&ctx?.state!=='running'){
    start();sleepIfMuted()
   }
  },{signal,capture:true})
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
   master=ctx.createGain();master.gain.value=0
   wall=ctx.createBiquadFilter();wall.type='lowpass';wall.frequency.value=indoor?850:20000
   master.connect(wall).connect(ctx.destination)
   ctx.addEventListener('statechange',()=>{
    if(interval&&(ctx.state==='interrupted'||ctx.state==='suspended')&&!document.hidden)start()
   },{signal})
   navigator.mediaDevices?.addEventListener('devicechange',visibility,{signal})
   window.addEventListener('pageshow',visibility,{signal})
   document.addEventListener('visibilitychange',visibility,{signal})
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
 function plop(tool,note){
  if(!+effects.value||document.hidden||signal.aborted)return
  start()
  // The audio clock can stand still during the first gesture on mobile.
  const action=performance.now()
  if(action-last<64)return
  last=action
  const now=Math.max(ctx.currentTime,available)
  available=now+.075
  const bubble=ctx.createOscillator(),env=ctx.createGain()
  const pitch=note==null?plopPitch(tool,step++)*(.975+Math.random()*.05):plopPitch(tool,0)*2**(note/12)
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
 // One stiletto on paving: a dry click, a short hollow knock, then the sole.
 // It keeps the beat of the walk, so a step is never dropped or delayed.
 let grit
 function heel(force=1){
  if(!+effects.value||document.hidden||signal.aborted)return
  start()
  const now=ctx.currentTime+.004,level=.0011*effects.value*force*(.85+Math.random()*.3),tone=.93+Math.random()*.14
  if(!grit){
   grit=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.05),ctx.sampleRate)
   const d=grit.getChannelData(0);for(let k=0;k<d.length;k++)d[k]=(Math.random()*2-1)*Math.exp(-k/(ctx.sampleRate*.0055))
  }
  // The street answers softly, a moment later.
  for(const [wait,gain,pitch] of [[0,1,2900],[.058,.3,1500],[.105,.13,1900]]){
   const noise=ctx.createBufferSource(),band=ctx.createBiquadFilter(),env=ctx.createGain()
   noise.buffer=grit;band.type='bandpass';band.frequency.value=pitch*tone;band.Q.value=1.6;env.gain.value=level*gain*3
   noise.connect(band).connect(env).connect(ctx.destination);noise.start(now+wait)
   noise.onended=()=>{noise.disconnect();band.disconnect();env.disconnect()}
  }
  const knock=ctx.createOscillator(),env=ctx.createGain()
  knock.type='triangle';knock.frequency.setValueAtTime(410*tone,now);knock.frequency.exponentialRampToValueAtTime(170*tone,now+.035)
  env.gain.setValueAtTime(level*.8,now);env.gain.exponentialRampToValueAtTime(.0001,now+.055)
  knock.connect(env).connect(ctx.destination);knock.start(now);knock.stop(now+.06)
  knock.onended=()=>{knock.disconnect();env.disconnect()}
  sleepIfMuted()
 }
 function mix(){
  if(!ctx||ctx.state!=='running'||document.hidden||!+input.value)return
  if(document.querySelector('.studio,dialog[open]:not(.inspecting)')){
   player?.stop()
   return
  }
  bins??=soundMap(grid,camp,sample)
  const near={},zoom=camera.zoom
  const {voices,hooves}=neighbourhoodSound(bins,coast,focus,zoom,actors,paused,visible,near)
  const i=raster(focus.x,focus.z)
  player??=soundPlayer(ctx,master,camp)
  player.mix({near,bins,focus,camera:listener,zoom,voices,hooves,paused,weather:({shower:'rain',drizzle:'rain'})[climate.kind]??climate.kind,town:bins.size>0,
   hour:climate.hour,night:climate.dark.value>.5,sea:clamp(1-coast[i]/7),lake:clamp(1-water[i]/7)})
 }
 function silence(){
  clearTimeout(idle)
  clearInterval(interval);interval=null
  if(!ctx)return
  if(+input.value)player?.interrupt(true);else player?.stop(true)
  master.gain.cancelScheduledValues(ctx.currentTime)
  master.gain.setValueAtTime(0,ctx.currentTime)
  ctx.suspend().catch(()=>{})
 }
 function visibility(){
  if(document.hidden)return silence()
  if(!unlocked||!+input.value)return
  start()
  if(!interval){player?.interrupt(false);mix();interval=setInterval(mix,240)}
  target(master.gain,(indoor?.27:.62)*(+input.value/100)**1.55,.12)
 }
 input.oninput=()=>{
  remember();unlocked=true
  if(+input.value){start();visibility()}
  else if(ctx){player?.stop();target(master.gain,0,.025);clearInterval(interval);interval=null;sleepIfMuted()}
 }
 effects.onchange=()=>{remember();plop('home')}
 return {
  plop,heel,spatial(cam){listener=cam;player?.spatial(cam,focus)},
  muffle(closed){
   indoor=closed
   if(ctx){target(wall.frequency,closed?850:20000,.09);visibility()}
  },
  rebuild(){bins=null},
  listen(group,stopped,count){actors=group;paused=stopped;visible=count},
  dispose(){
   listeners.abort()
   input.oninput=effects.onchange=null
   clearTimeout(idle);clearInterval(interval);player?.dispose();ctx?.close()
  }
 }
}
