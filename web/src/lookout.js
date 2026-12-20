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
 if(window)return window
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
 return {x,y,z,dx,dz,finish:.025,trim:styles[camp.style]?.trim||0x68432a}
}

// Recessed timber reveals, brass stays and glazing bars share one draw call.
function casement(pane){
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(70,1,.01,5)
 const geometry=new T.BoxGeometry(),material=new T.MeshLambertMaterial()
 const wood=new T.Color(pane.trim).lerp(new T.Color(0x916540),.28)
 const mesh=new T.InstancedMesh(geometry,material,80),pose=new T.Object3D(),color=new T.Color()
 material.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 grain;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n grain=uv;')
  s.fragmentShader='varying vec2 grain;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float line=grain.x*75.+sin(grain.y*7.+grain.x*8.)*1.3;
   diffuseColor.rgb*=.98+.032*sin(line)+.018*sin(line*2.11);`)
 }
 const key=new T.DirectionalLight(0xffecc7,2.35)
 key.position.set(-3,6,2)
 scene.add(mesh,key,new T.HemisphereLight(0xfff4dc,0xa48a7e,1.6));mesh.frustumCulled=false
 function fit(aspect){
  eye.aspect=aspect;eye.updateProjectionMatrix()
  const w=.62*aspect,h=.61
  mesh.count=0
  function piece(x,y,z,sx,sy,sz,c){
   pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.updateMatrix()
   mesh.setMatrixAt(mesh.count,pose.matrix);mesh.setColorAt(mesh.count++,color.set(c))
  }
  const edge=wood.clone().multiplyScalar(1.55),dark=wood.clone().multiplyScalar(.42)
  for(const s of [-1,1]){
   piece(s*(w+.29),0,-1.02,.58,3,.25,dark)
   piece(0,s*(h+.29),-1.02,w*2,.58,.25,dark)
   for(const [off,z,d,c] of [[.065,-1,.14,wood],[.025,-1.02,.065,edge],[.005,-1.05,.04,dark]]){
    piece(s*(w+off),0,z,d,1.5,d,c)
    piece(0,s*(h+off),z,2*w,d,d,c)
   }
   for(const y of [-.41,.41]){
    piece(s*w,y,-.95,.04,.106,.042,0x70522f)
    for(const dy of [-.033,.033])piece(s*w,y+dy,-.926,.013,.012,.008,0xecc271)
   }
  }
  piece(0,-.67,-.935,w*2+.22,.101,.21,edge)
  if(pane.finish<.08||pane.finish>=.2){
   piece(0,0,-1.03,.032,1.25,.054,wood)
   piece(-.014,0,-1,.005,1.25,.008,edge)
   piece(.004,-.165,-.991,.036,.098,.018,0x8f682f)
   piece(.033,-.16,-.968,.085,.018,.024,0xe3b66a)
  }
  if(pane.finish<.08)for(const sign of [-1,1]){
   piece(0,sign*.214,-1.04,2*w,.018,.036,wood)
   piece(0,sign*.214+.008,-1.025,2*w,.004,.008,edge)
  }
  mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
 }
 return {render(renderer,yaw,pitch,aspect,dark){
  if(eye.aspect!==aspect||mesh.count===80)fit(aspect)
  eye.position.set(yaw*.14*aspect,pitch*.135,0);key.intensity=2.35-dark*1.65
  const auto=renderer.autoClear
  renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,eye);renderer.autoClear=auto
 },dispose(){mesh.dispose();geometry.dispose();material.dispose()}}
}

export function lookout({root,canvas,controls,camera,activity,draw,view,setView}){
 let pane,old,lens,frame,drag,yaw,pitch
 const prompt=document.createElement('button'),bar=document.createElement('div')
 prompt.className='window-prompt';prompt.hidden=true
 prompt.textContent=fr?'Regarder par cette fenêtre':'Look through this window'
 bar.className='window-bar';bar.hidden=true
 bar.innerHTML=(fr?['Gauche','Haut','Bas','Droite']:['Left','Up','Down','Right']).map((name,i)=>'<button aria-label="'+name+'">'+'←↑↓→'[i]+'</button>').join('')+'<button>'+(fr?'Retour à la ville':'Back to town')+'</button>'
 root.append(prompt,bar)
 function turn(x,y){
  yaw=clamp(yaw+x,-1.05,1.05);pitch=clamp(pitch+y,-1.12,.66)
  lens.rotation.set(pitch,Math.atan2(-pane.dx,-pane.dz)+yaw,0,'YXZ')
  lens.updateMatrixWorld();draw()
 }
 const arrows=[[.15,0],[0,.12],[0,-.12],[-.15,0]]
 arrows.forEach((v,i)=>bar.children[i].onclick=()=>turn(...v))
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
  controls.enabled=false;old=view();yaw=0;pitch=-.17
  lens=new T.PerspectiveCamera(72,1,.018,125)
  lens.position.set(pane.x+pane.dx*.096,pane.y,pane.z+pane.dz*.096)
  controls.target.copy(lens.position);camera.zoom=4
  frame=casement(pane)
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
   turn((drag.clientX-e.clientX)*.0045,(e.clientY-drag.clientY)*.0045);drag=e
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
  lens.fov=lens.aspect<1?86:70;lens.updateProjectionMatrix()
 },view:()=>lens?old:null,dispose(){
  listeners.abort();frame?.dispose();document.body.classList.remove('at-window');bar.remove();prompt.remove()
 }}
}
