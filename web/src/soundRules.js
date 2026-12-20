import {categoryOf} from './toolbox.js'
import {project} from './land.js'

export const maxBytes=10*1024*1024,warning=3*1024*1024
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
 for(const {points,r,closed,outline} of strokes){
  p[0]+=Math.round(points[0][0]-p[0])
  for(let i=0;i<points.length;i++)if(separation(p,points[i],points[i-1])<=r)return true
  if(!closed)continue
  const ring=outline||points
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[i],b=ring[j]
   if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside
  }
  if(inside)return true
 }
 return false
}
export function conditions(r,{night,hour,zoom},camp,focus,near,monument){
 if(camp.pop<(r.population||0)||r.monument&&!monument||zoom<r.min||zoom>r.max)return 0
 if(r.time==='day'&&night||r.time==='night'&&!night)return 0
 if(r.time==='hours'&&!r.hours.some(([a,b])=>a<b?hour>=a&&hour<b:hour>=a||hour<b))return 0
 let gain=1
 if(r.target!=='none'){
  let distance=Infinity
  for(const [id,d] of near)if(r.target==='all'||r.ids.includes(id)||r.ids.includes('@'+categoryOf(id)))distance=Math.min(distance,d)
  if(distance>=r.radius)return 0
  gain=(1-distance/r.radius)**r.falloff
 }
 if(r.strokes?.length&&!contains(r.strokes,project(camp.center,focus.x,focus.z)))return 0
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
 for(const effect of r.effects){
  if(effect==='soft')filter('lowpass',1050)
  if(effect==='warm')filter('lowshelf',320,5)
  if(effect==='clear')filter('highshelf',2800,5)
  if(effect==='echo'){
   const delay=ctx.createDelay(),wet=ctx.createGain(),sum=ctx.createGain()
   delay.delayTime.value=.18;wet.gain.value=.27
   tail.connect(delay).connect(wet).connect(sum);tail.connect(sum)
   nodes.push(delay,wet,sum);tail=sum
  }
 }
 const roll=filter('lowpass',20000),bass=filter('lowshelf',280),level=ctx.createGain()
 level.gain.value=0;tail.connect(level).connect(out);nodes.push(level)
 function update(z,g){
  const close=Math.min(1,z/4),time=ctx.currentTime
  roll.frequency.setTargetAtTime(950+19050*close,time,.1)
  bass.gain.setTargetAtTime(3*(1-close),time,.1)
  level.gain.setTargetAtTime(r.trim*r.volume*g,time,.08)
 }
 update(zoom,gain)
 return {update,release:()=>nodes.forEach(n=>n.disconnect())}
}
