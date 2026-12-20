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
  for(let j=0;j<m.count;j++){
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

export function lookout({root,canvas,controls,camera,activity,draw,view,setView}){
 let pane,old,lens,frame,drag,yaw,pitch
 const prompt=document.createElement('button'),bar=document.createElement('div')
 prompt.className='window-prompt';prompt.hidden=true
 prompt.textContent=fr?'Regarder par cette fenêtre':'Look through this window'
 bar.className='window-bar';bar.hidden=true
 bar.innerHTML='<button aria-pressed="false"></button><button>'+(fr?'Retour à la ville':'Back to town')+'</button>'
 const toggle=bar.firstChild
 function reflect(open){
  toggle.textContent=open?(fr?'Fermer la fenêtre':'Close window'):(fr?'Ouvrir la fenêtre':'Open window')
  toggle.setAttribute('aria-pressed',open)
 }
 toggle.onclick=()=>{
  const open=frame.toggle()
  reflect(open);activity.muffle?.(!open);draw()
 }
 root.append(prompt,bar)
 function turn(x,y){
  yaw=clamp(yaw+x,-.22,.22);pitch=clamp(pitch+y,-.19,.13)
  lens.rotation.set(pitch-.18,Math.atan2(-pane.dx,-pane.dz)+yaw,0,'YXZ')
  lens.updateMatrixWorld();draw()
 }
 const arrows=[[.07,0],[0,.06],[0,-.06],[-.07,0]]
 function exit(){
  prompt.hidden=true
  if(!lens)return
  bar.hidden=true;document.body.classList.remove('at-window')
  controls.enabled=true;activity.lens(null)
  frame.dispose();frame=lens=drag=null
  setView(old)
 }
 bar.lastChild.onclick=exit
 prompt.onclick=()=>{
  prompt.hidden=true;bar.hidden=false;document.body.classList.add('at-window')
  controls.enabled=false;old=view();yaw=pitch=0;reflect(false)
  lens=new T.PerspectiveCamera(72,1,.018,125)
  lens.position.set(pane.x+pane.dx*.096,pane.y,pane.z+pane.dz*.096)
  controls.target.copy(lens.position);camera.zoom=4;camera.updateProjectionMatrix()
  frame=room(pane,draw)
  activity.lens(lens,(renderer,dark)=>frame.render(renderer,yaw,pitch,lens.aspect,dark))
  turn(0,0);bar.lastChild.focus({preventScroll:true})
 }
 const listeners=new AbortController(),opts={signal:listeners.signal,capture:true}
 window.addEventListener('keydown',e=>{
  if(!lens)return
  if(e.key==='Tab'||e.key==='Enter'||e.key===' ')return
  if(e.key==='Escape'){e.stopImmediatePropagation();exit();return}
  const i=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].indexOf(e.key)
  if(i>=0){e.preventDefault();turn(...arrows[i])}
  e.stopImmediatePropagation()
 },opts)
 for(const type of ['pointerdown','pointerup','pointermove','pointercancel','wheel','contextmenu'])canvas.addEventListener(type,e=>{
  if(!lens){if(type==='pointerdown'||type==='wheel')prompt.hidden=true;return}
  e.preventDefault();e.stopImmediatePropagation()
  if(type==='pointerdown'){drag=e;canvas.setPointerCapture(e.pointerId)}
  if(drag&&type==='pointermove'&&drag.pointerId===e.pointerId){
   turn((e.clientX-drag.clientX)*.0014,(e.clientY-drag.clientY)*.0014);drag=e
  }
  if(type==='pointerup'||type==='pointercancel')drag=null
 },opts)
 return {offer(next,e){
  pane=next;prompt.hidden=!pane
  if(!pane)return
  prompt.style.left=clamp(e.clientX,130,innerWidth-130)+'px'
  prompt.style.top=clamp(e.clientY-60,65,innerHeight-130)+'px'
 },get active(){return !!lens},resize(){
  lens.aspect=root.clientWidth/root.clientHeight
  lens.fov=65;lens.updateProjectionMatrix()
 },view:()=>lens?old:null,dispose(){
  listeners.abort();frame?.dispose();document.body.classList.remove('at-window');bar.remove();prompt.remove()
 }}
}
