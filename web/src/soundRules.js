import {categoryOf} from './toolbox.js'
import {project} from './land.js'

export const maxBytes=10*1024*1024,warning=3*1024*1024
// Older recordings defaulted to a loop and did not record an explicit
// frequency. Use the quiet default until the curator chooses another mode.
export function playbackRules(rules){
 return typeof rules.hourly==='boolean'?rules:{...rules,hourly:true,once:true}
}
const heard=new Map()
export function hourlyLimit(storage){
 return {
  active(id,now=Date.now()){
   if(heard.get(id)>now)return true
   try{return Number(storage().getItem('plop.heard.'+id))>now}catch{return false}
  },
  started(id,now=Date.now()){
   const until=now+3600000
   heard.set(id,until)
   try{storage().setItem('plop.heard.'+id,until)}catch{/* Keep the in-memory limit. */}
  }
 }
}
export function normalize(buffer){
 let energy=0,peak=0,count=0
 for(let ch=0;ch<buffer.numberOfChannels;ch++){
  const samples=buffer.getChannelData(ch)
  for(let i=0;i<samples.length;i++){
   const v=samples[i]
   peak=Math.max(peak,Math.abs(v))
   if(Math.abs(v)>.001){energy+=v*v;count++}
  }
 }
 return count?Math.min(.79/peak,.071/Math.sqrt(energy/count),16):1
}
export const mercator=([lon,lat])=>[(lon+180)/360,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2]
export const separation=(p,a,b=a)=>{
 const dx=b[0]-a[0],dy=b[1]-a[1]
 const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)))
 return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)
}
export function joinStroke(strokes,line){
 const points=line.points
 for(let i=strokes.length-1;i>=0;i--){
  const prior=strokes[i]
  if(prior.erase)break
  if(prior.closed||prior.fill)continue
  const a=prior.outline||prior.points,r=prior.r+line.r
  if(separation(a.at(-1),points.at(-1))<r||separation(a[0],points.at(-1))<r)points.reverse()
  if(separation(a[0],points[0])<r)a.reverse()
  if(separation(a.at(-1),points[0])<r){
   if(!prior.outline&&prior.r===line.r){points.unshift(...a);strokes.splice(i,1)}
   else line.outline=[...(prior.outline||a),...points]
   break
  }
 }
 const ring=line.outline||points
 line.closed=ring.length>3&&separation(ring[0],ring.at(-1))<=2*line.r
 strokes.push(line)
}
export function contains(strokes,location){
 if(!strokes?.length)return true
 const p=mercator(location)
 for(let index=strokes.length-1;index>=0;index--){
  const {points,r,closed,outline,erase}=strokes[index]
  p[0]+=Math.round(points[0][0]-p[0])
  for(let i=0;i<points.length;i++)if(separation(p,points[i],points[i-1])<=r)return !erase
  if(!closed)continue
  const ring=outline||points
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[i],b=ring[j]
   if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside
  }
  if(inside)return !erase
 }
 return false
}
export function matchesPlace(r,id){
 return r.target==='all'||r.ids.includes(id)||r.ids.includes('@'+categoryOf(id))
}
export function inArea(r,camp,p){
 return !r.strokes?.length||contains(r.strokes,project(camp.center,p.x,p.z))
}
export function conditions(r,{night,hour,zoom},camp,focus,near,monument,origin){
 if(camp.pop<(r.population||0)||r.monument&&!monument||zoom<r.min||zoom>r.max)return 0
 if(r.time==='day'&&night||r.time==='night'&&!night)return 0
 if(r.time==='hours'&&!r.hours.some(([a,b])=>a<b?hour>=a&&hour<b:hour>=a||hour<b))return 0
 let gain=1
 if(r.target!=='none'){
  let distance=Infinity
  if(origin)distance=Math.hypot(origin.x-focus.x,origin.z-focus.z)
  else for(const [id,d] of near)if(matchesPlace(r,id))distance=Math.min(distance,d)
  if(distance>=r.radius)return 0
  gain=(1-distance/r.radius)**r.falloff
 }
 if(!inArea(r,camp,origin||focus))return 0
 return gain*(.16+.84*Math.min(1,Math.sqrt(zoom/4)))
}
export function chooseTracks(eligible){
 const chosen=[]
 let limit=Infinity
 for(const t of eligible.sort((a,b)=>b.rules.priority-a.rules.priority)){
  const cap=Math.min(limit,t.rules.limit||Infinity)
  if(chosen.length>=cap)continue
  limit=cap;chosen.push(t)
 }
 return {chosen,limit}
}
export function audioChain(ctx,source,out,r,zoom=4,gain=1){
 const nodes=[source]
 let tail=source
 const filter=(type,hz,db=0)=>{
  const f=ctx.createBiquadFilter()
  f.type=type;f.frequency.value=hz;f.gain.value=db
  tail.connect(f);nodes.push(f);tail=f
  return f
 }
 // Clean up rumble, then control peaks before and after the tone controls.
 const compressor=(db,ratio)=>{
  const node=ctx.createDynamicsCompressor()
  node.threshold.value=db;node.knee.value=5;node.ratio.value=ratio
  node.attack.value=.004;node.release.value=.16
  tail.connect(node);tail=node;nodes.push(node)
 }
 const pre=ctx.createGain()
 pre.gain.value=r.trim
 tail.connect(pre);tail=pre;nodes.push(pre)
 filter('highpass',38)
 compressor(-18,2.4)
 const soft=filter('lowpass',20000),warm=filter('lowshelf',240)
 const air=filter('highshelf',4000),voice=filter('peaking',2450)
 const delay=ctx.createDelay(),wet=ctx.createGain(),sum=ctx.createGain(),feedback=ctx.createGain()
 delay.delayTime.value=.235;feedback.gain.value=.34
 tail.connect(delay).connect(wet).connect(sum);tail.connect(sum);delay.connect(feedback).connect(delay)
 nodes.push(delay,wet,sum,feedback);tail=sum
 function tone(){
  const strength=id=>r.effects.includes(id)?r.intensity?.[id]??.65:0
  const set=(param,value)=>param.setTargetAtTime(value,ctx.currentTime,.018)
  set(soft.frequency,20000*Math.pow(.018,strength('soft')))
  set(warm.gain,13*strength('warm'))
  set(air.gain,8*strength('clear'));set(voice.gain,6*strength('clear'))
  set(wet.gain,.84*strength('echo'))
 }
 wet.gain.value=0;tone()
 const roll=filter('lowpass',20000),bass=filter('lowshelf',280),level=ctx.createGain()
 level.gain.value=0;tail.connect(level);nodes.push(level);tail=level;compressor(-3,18);tail.connect(out)
 function update(z,g){
  const close=Math.min(1,z/4),time=ctx.currentTime
  roll.frequency.setTargetAtTime(950+19050*close,time,.1)
  bass.gain.setTargetAtTime(3*(1-close),time,.1)
  level.gain.setTargetAtTime(r.volume*g,time,.08)
 }
 update(zoom,gain)
 return {update,tone,release:()=>nodes.forEach(n=>n.disconnect())}
}

// An opportunity is a transition into the audible area, never a mixer tick.
export function opportunities(){
 const entries=new Map()
 return (track,match)=>{
  const {id,rules}=track
  let state=entries.get(id)
  if(!state){state={inside:false,count:0};entries.set(id,state)}
  if(!match){state.inside=false;return false}
  if(!state.inside){
   state.inside=true
   state.ready=++state.count>=(rules.occasion||1)
   if(state.ready)state.count=0
  }
  return state.ready
 }
}
