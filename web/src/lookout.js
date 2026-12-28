import * as T from 'three'
import {language} from './labels.js'
import {styles} from './styles.js'
import {isStreet} from './streets.js'

const fr=language==='fr'
const clamp=T.MathUtils.clamp
// Recover the plane of the selected pane after the same bilinear lot
// deformation used by the vertex shader. No extra pick mesh in normal play.
export function opening(hit,grid,buildings,glass,ray,base,cell,camp){
 if(!cell||isStreet(cell.id)||['garden','pasture','wall','bridge','quay'].includes(cell.id))return
 const {i,edge}=hit,lot=grid.lots[i]
 let best=Infinity,window
 const v=new T.Vector3(),tint=new T.Color()
 buildings.traverse(m=>{
  if(m.material!==glass||!m.isInstancedMesh||!ray.intersectsSphere(m.boundingSphere))return
  const ids=m.geometry.attributes.lotIndex.array,a=m.instanceMatrix.array
  for(let j=0;j<ids.length;j++){
   if(ids[j]!==i)continue
   const k=j*16,finish=Math.hypot(a[k+8],a[k+10])
   if(finish>.5)continue
   const [x,z]=grid.at(i,a[k+12],a[k+14])
   const [right,south]=grid.at(i,a[k+12]+a[k],a[k+14]+a[k+2])
   const span=Math.hypot(right-x,south-z)
   if(!span)continue
   const dx=(z-south)/span,dz=(right-x)/span
   const facing=-dx*ray.direction.x-dz*ray.direction.z
   if(facing<.01)continue
   v.set(x,a[k+13],z)
   const score=ray.distanceSqToPoint(v)+.003*(1-facing)
   if(score<best){
    best=score;m.getColorAt(j,tint)
    window={x,z,y:v.y,dx,dz,finish,trim:tint.getHex(),span}
   }
  }
 })
 if(window)return {...window,kind:cell.id}
 const zone=camp.zones?.[cell.zone]
 if(zone&&zone.done<zone.days)return
 const {p,q}=edge||lot.edges[0]
 let x=(p.x+q.x)/2,z=(p.z+q.z)/2
 const d=Math.hypot(x-lot.x,z-lot.z)||1
 let dx=(x-lot.x)/d,dz=(z-lot.z)/d
 let y=base+.24+clamp(hit.level||0,0,Math.max(0,(cell.h||1)-1))*.5
 if(hit.surface){
  const n=hit.surface
  if(Math.abs(n.y)<.8){
   x=hit.x;z=hit.z;y=hit.y
   const sign=n.dot(ray.direction)>0?-1:1
   dx=n.x*sign;dz=n.z*sign
  }else{x=hit.x;z=hit.z;y=hit.y+.12;dx=-ray.direction.x;dz=-ray.direction.z}
 }
 return {kind:zone?.kind||cell.id,x,y,z,dx,dz,finish:.025,trim:styles[camp.style]?.trim||0x68432a}
}

import {room} from './room.js'

import {promenade,procession} from './procession.js'

export function lookout({root,canvas,controls,camera,activity,draw,view,setView,scene,grid,cells,sample}){
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 let pane,old,lens,frame,drag,yaw,pitch,walk,party,approach=0,request=0,last=0,heading=0
 const keys=new Set(),prompt=document.createElement('button'),bar=document.createElement('div')
 prompt.className='window-prompt';prompt.hidden=true
 bar.className='window-bar';bar.hidden=true
 const button=(text,action)=>{
  const b=document.createElement('button')
  b.textContent=text;b.onclick=action;bar.append(b);return b
 }
 const toggle=button('',()=>{
  const open=frame.toggle()
  reflect(open);activity.muffle?.(!open);draw()
 })
 const closer=button('',()=>zoom(approach>.5?-1:1))
 const descend=button(fr?'Descendre':'Street',()=>enterStreet())
 const street=document.createElement('div');bar.append(street)
 street.className='walking'
 for(const [key,icon,name] of [['ArrowLeft','↶',fr?'Gauche':'Left'],['ArrowUp','↑',fr?'Avancer':'Forward'],['ArrowDown','↓',fr?'Reculer':'Back'],['ArrowRight','↷',fr?'Droite':'Right']]){
  const b=button(icon,()=>{})
  street.append(b);b.title=b.ariaLabel=name
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);hold(key)}
  b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>keys.delete(key)
  b.onclick=e=>{if(!e.detail){hold(key);setTimeout(()=>keys.delete(key),280)}}
 }
 const petals=button(fr?'Lancer des pétales':'Throw petals',()=>{party?.cheer(performance.now());spin()})
 const afoot=button('',()=>{party?.toggle();describe();spin()})
 const front=button(fr?'De face':'Front',()=>{
  yaw=Math.abs(yaw)<1.57?Math.PI:0;turn(0,0)
 })
 const back=button(fr?'Retour à la ville':'Back to town',exit)
 // The queen leaves her chair, or takes her seat again.
 function describe(){
  afoot.textContent=party?.afoot?(fr?'Remonter':'Back to the chair'):(fr?'Marcher':'Walk')
  afoot.title=party?.afoot?(fr?'La reine reprend place sur les épaules de ses porteurs (M)':'The queen takes her seat on her bearers\' shoulders again (M)'):(fr?'La reine descend et marche dans la rue (M)':'The queen steps down and walks the street (M)')
 }
 function reflect(open){
  toggle.textContent=open?(fr?'Fermer la fenêtre':'Close window'):(fr?'Ouvrir la fenêtre':'Open window')
  toggle.setAttribute('aria-pressed',open)
 }
 root.append(prompt,bar)
 function zoom(delta){
  approach=clamp(approach+delta,0,1)
  closer.textContent=approach>.5?(fr?'Reculer':'Step back'):(fr?'Approcher':'Step closer')
  turn(0,0)
 }
 function turn(x,y){
  if(party){
   yaw=Math.atan2(Math.sin(yaw+x),Math.cos(yaw+x));pitch=clamp(pitch+y,-.22,.81)
   party.update(walk.state,performance.now())
   // The lens follows the queen, whether she rides or walks.
   const q=party.queen,p={x:q.x,z:q.z,y:walk.state.y,yaw:q.yaw,bike:walk.state.bike},a=heading+yaw
   const reach=clearance(p,a,clamp(.43/lens.aspect,.465,.71)-.096*Math.sin(a-p.yaw)**2)
   controls.target.set(p.x,p.y+.163+Math.max(0,q.y-p.y-.05)*.55,p.z)
   lens.position.set(p.x-Math.sin(a)*reach,controls.target.y+reach*Math.tan(.32+pitch),p.z-Math.cos(a)*reach)
   lens.lookAt(controls.target)
   const title=Math.cos(yaw)>0?(fr?'De face':'Front'):(fr?'De dos':'Behind')
   if(front.textContent!==title)front.textContent=title
  }else{
   yaw=clamp(yaw+x,-.57,.57);pitch=clamp(pitch+y,-.35,.34)
   lens.rotation.set(pitch-.18,Math.atan2(-pane.dx,-pane.dz)+yaw,0,'YXZ')
   lens.position.set(pane.x+pane.dx*(.096+.12*approach),pane.y,pane.z+pane.dz*(.096+.12*approach))
   controls.target.copy(lens.position)
  }
  lens.updateMatrixWorld();draw()
 }
 // Keep the lens on this side of the walls around a bend or a square.
 function clearance(p,a,reach){
  const at={x:0,z:0}
  for(let d=.16;d<=reach+.05;d+=.045){
   at.x=p.x-Math.sin(a)*d;at.z=p.z-Math.cos(a)*d
   const wall=grid.space?.near(at,o=>!o.road&&o.cell.h>0&&!o.cell.tunnel&&o.cell.porch==null&&o.q.every((u,k)=>{
    const v=o.q[(k+1)%4];return (v.x-u.x)*(at.z-u.z)-(v.z-u.z)*(at.x-u.x)>-.03*Math.hypot(v.x-u.x,v.z-u.z)
   }))
   if(wall)return Math.max(.19,d-.06)
  }
  return reach
 }
 function enterStreet(){
  if(!walk)return
  frame?.dispose();frame=null
  toggle.hidden=closer.hidden=descend.hidden=true;street.hidden=front.hidden=petals.hidden=afoot.hidden=false
  party=procession(activity.stage??scene,activity.heel,activity.paved);describe();lens.userData.chair=walk.state
  heading=walk.state.yaw;yaw=.45;pitch=-.07
  // The chair breathes with the town: life redraws this lens on its own.
  activity.lens(lens,()=>{if(!still&&!request)party?.update(walk.state,performance.now())});activity.muffle?.(false)
  turn(0,0)
 }
 function move(t){
  request=0
  if(!party||!keys.size&&!party.busy||document.hidden)return
  const dt=Math.min(.06,(t-last)/1000);last=t
  const spin=Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight'))
  const step=Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))
  if(step&&party.free){
   // Heels take the street at a stroll; the bearers trot.
   const pace=party.afoot?(walk.state.bike?.3:.58):1
   walk.step(dt,heading+(Math.cos(yaw)<-.9?0:yaw)+(step<0?Math.PI:0),step>0,pace)
   const diff=walk.state.yaw-heading
   if(step>0){
    const change=Math.atan2(Math.sin(diff),Math.cos(diff))*dt*4
    heading+=change
    if(Math.cos(yaw)>0)yaw=(yaw-change)*Math.exp(-dt*1.9)
   }
  }
  turn(spin*dt*2.1,0)
  request=requestAnimationFrame(move)
 }
 function spin(){if(!request){last=performance.now()-30;request=requestAnimationFrame(move)}}
 function hold(key){
  keys.add(key);spin()
 }
 function release(){
  keys.clear();cancelAnimationFrame(request);request=0
  frame?.dispose();party?.dispose();walk=frame=party=lens=drag=null
  document.body.classList.remove('at-window')
 }
 function exit(){
  prompt.hidden=true
  if(!lens)return
  bar.hidden=true;controls.enabled=true;activity.lens(null)
  release();setView(old)
 }
 prompt.onclick=enter
 function enter(){
  prompt.hidden=true;bar.hidden=false;document.body.classList.add('at-window')
  controls.enabled=false;old=view();yaw=pitch=approach=0;reflect(false)
  lens=new T.PerspectiveCamera(65,root.clientWidth/root.clientHeight,.013,125)
  camera.zoom=4;camera.updateProjectionMatrix()
  walk=promenade(grid,cells,sample,pane)
  if(pane.street&&walk)enterStreet()
  else{
   toggle.hidden=closer.hidden=false;descend.hidden=!walk;street.hidden=front.hidden=petals.hidden=afoot.hidden=true
   frame=room(pane,draw)
   activity.lens(lens,(renderer,dark)=>frame.render(renderer,yaw,pitch,lens.aspect,dark,approach))
   zoom(0)
  }
  back.focus({preventScroll:true})
 }
 const listeners=new AbortController(),opts={signal:listeners.signal,capture:true}
 const key=e=>({w:'ArrowUp',z:'ArrowUp',s:'ArrowDown',a:'ArrowLeft',q:'ArrowLeft',d:'ArrowRight'})[e.key.toLowerCase()]||e.key
 window.addEventListener('blur',()=>keys.clear(),opts)
 window.addEventListener('keyup',e=>keys.delete(key(e)),opts)
 window.addEventListener('keydown',e=>{
  if(!lens||e.key==='Tab'||e.key==='Enter'||e.key===' ')return
  e.stopImmediatePropagation()
  if(e.key==='Escape'){exit();return}
  const k=key(e)
  if(party&&k==='p'){petals.click();return}
  if(party&&k==='m'){if(!e.repeat)afoot.click();return}
  if(k.startsWith('Arrow')){
   e.preventDefault()
   if(party)hold(k)
   else if(k==='ArrowUp'||k==='ArrowDown')zoom(k==='ArrowUp'?.14:-.14)
   else turn(k==='ArrowLeft'?.08:-.08,0)
  }
 },opts)
 for(const type of ['pointerdown','pointerup','pointermove','pointercancel','wheel','contextmenu'])canvas.addEventListener(type,e=>{
  if(!lens){if(type==='pointerdown'||type==='wheel')prompt.hidden=true;return}
  e.preventDefault();e.stopImmediatePropagation()
  if(type==='wheel'&&!party)zoom(-e.deltaY*.002)
  if(type==='pointerdown'){drag=e;canvas.setPointerCapture(e.pointerId)}
  if(drag&&type==='pointermove'&&drag.pointerId===e.pointerId){
   turn((e.clientX-drag.clientX)*(party?.007:.002),(e.clientY-drag.clientY)*.002);drag=e
  }
  if(type==='pointerup'||type==='pointercancel')drag=null
 },opts)
 return {start(next){if(lens)return;pane=next;enter()},offer(next,e){
  pane=next;prompt.hidden=!pane
  if(!pane)return
  prompt.textContent=pane.street?(fr?'Se promener':'Walk here'):(fr?'Regarder par cette fenêtre':'Look through this window')
  prompt.style.left=clamp(e.clientX,130,innerWidth-130)+'px'
  prompt.style.top=clamp(e.clientY-60,65,innerHeight-130)+'px'
 },get active(){return !!lens},resize(){
  const aspect=root.clientWidth/root.clientHeight
  if(lens.aspect===aspect)return
  lens.aspect=aspect;lens.updateProjectionMatrix()
  if(party)turn(0,0)
 },view:()=>lens?old:null,dispose(){
  listeners.abort();release();bar.remove();prompt.remove()
 }}
}
