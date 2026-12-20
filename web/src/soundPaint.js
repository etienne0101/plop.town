import {icon} from './hud.js'
import {keySlot,personalStyle} from './atlasKey.js'
import {json} from './tiles.js'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {ring} from './styles.js'
import {mercator,separation,joinStroke} from './soundRules.js'
import {tr} from './cloudPanel.js'
import {places} from './places.js'

export function paintMap(host,center,initial,apply){
 const el=document.createElement('div')
 el.className='sound-map';el.role='dialog'
 const button=(id,symbol,title)=>`<button type="button" data-${id} title="${title}" aria-label="${title}">${icon(symbol)}</button>`
 el.innerHTML=`<div class="cloud-row"><b>${tr('Périmètre sonore','Sound area')}</b>
 ${button('undo','undo',tr('Annuler','Undo'))}${button('redo','redo',tr('Rétablir','Redo'))}
 <button type="button" data-clear>${tr('Tout effacer','Clear all')}</button>
 <button type="button" data-ok class="gold">${tr('Terminé','Done')}</button></div>
 <div class="geo"><div></div><canvas></canvas><i hidden></i>
 <section><button type="button" data-brush>${icon('brush')}${tr('Pinceau','Brush')}</button>
 ${button('erase','eraser',tr('Gomme','Eraser'))}
 ${button('center','focus',tr('Recentrer','Recenter'))}</section></div>
 <div class="cloud-row"><span role="status"></span></div>`
 host.append(el)
 const $=s=>el.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d')
 const map=new maplibregl.Map({container:$('.geo>div'),center,zoom:4.7,minZoom:1,maxZoom:15,maxPitch:0,attributionControl:false,dragRotate:false,touchPitch:false,
  style:{version:8,sources:{},layers:[{id:'sea',type:'background',paint:{'background-color':'#aad3e9'}}]}})
 map.touchZoomRotate.disableRotation();map.keyboard.disableRotation()
 map.addControl(new maplibregl.NavigationControl({showCompass:false}))
 map.addControl(new maplibregl.AttributionControl({compact:true}))
 const geo=$('.geo'),cursor=$('.geo i'),tip=$('[role=status]')
 let tool='',highlight
 const future=[]
 let strokes=structuredClone(initial),line,pointer,closed=false,frame=0
 const history=[],size=()=>512*2**map.getZoom()
 const observer=new ResizeObserver(()=>{map.resize();draw()})
 observer.observe($('.geo'))
 map.once('load',async()=>{
  try{
   const data=await Promise.all(['/regions.json','/region-coverage.json'].map(url=>fetch(url).then(r=>r.json())))
   if(closed)return
   const features=[...data[0].map(r=>r[5]),...data[1]].map(path=>{
    const xy=ring(path),points=[]
    for(let i=0;i<xy.length;i+=2)points.push([xy[i],xy[i+1]])
    points.push(points[0])
    return {type:'Feature',geometry:{type:'Polygon',coordinates:[points]},properties:{}}
   })
   map.addSource('land',{type:'geojson',data:{type:'FeatureCollection',features}})
   map.addLayer({id:'land',source:'land',type:'fill',paint:{'fill-color':'#f2efd8','fill-outline-color':'#9aae8f'}})
   for(const [name,x,y] of places){
    const element=document.createElement('small');element.textContent=name;element.style.color='#1f3453'
    new maplibregl.Marker({element}).setLngLat([x,y]).addTo(map)
   }
   new maplibregl.Marker({scale:.65}).setLngLat(center).addTo(map)
   const key=sessionStorage.getItem(keySlot),url=import.meta.env.VITE_MAPTILER_STYLE
   const style=key?personalStyle(key):url?await json(url):null
   const source=style?.sources.maptiler_planet_v4
   if(!source||closed)return
   map.addSource('atlas',source)
   for(const [id,type,paint] of [
    ['landcover','fill',{'fill-color':'#c3d5ad'}],['water','fill',{'fill-color':'#94c6eb'}],
    ['waterway','line',{'line-color':'#74b5da'}],['transportation','line',{'line-color':'#ccc1ab'}],
    ['building','fill',{'fill-color':'#c6beb2'}]
   ])map.addLayer({id,source:'atlas','source-layer':id,type,paint,minzoom:id==='transportation'?10:6})
  }catch{/* The regional outlines remain available offline. */}
 })
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,s=size(),c=mercator(map.getCenter().toArray())
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.clearRect(0,0,w,h)
  if(!strokes.length&&!line)return
  ctx.fillStyle='#081535';ctx.fillRect(0,0,w,h)
  ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fillStyle='black';ctx.lineCap=ctx.lineJoin='round'
  function paint({points,r,closed,outline,erase}){
   ctx.globalCompositeOperation=erase?'source-over':'destination-out'
   ctx.fillStyle=ctx.strokeStyle='#081535'
   const offset=Math.round(c[0]-points[0][0])
   const path=list=>{
    ctx.beginPath()
    for(const [x,y] of list)ctx.lineTo(w/2+(x+offset-c[0])*s,h/2+(y-c[1])*s)
   }
   path(points);ctx.lineWidth=r*2*s
   if(points.length===1)ctx.lineTo(w/2+(points[0][0]+offset-c[0])*s+.01,h/2+(points[0][1]-c[1])*s)
   ctx.stroke()
   if(closed){if(outline)path(outline);ctx.fill('evenodd')}
  }
  strokes.forEach(paint);if(line)paint(line)
  ctx.restore()
 }
 map.on('move',draw)
 function move(e){
  if(!line||pointer!==e.pointerId)return
  const rect=canvas.getBoundingClientRect()
  const p=mercator(map.unproject([e.clientX-rect.left,e.clientY-rect.top]).toArray())
  if(line.points.length)p[0]+=Math.round(line.points.at(-1)[0]-p[0])
  if(!line.points.length||separation(p,line.points.at(-1))*size()>3)line.points.push(p)
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})
 }
 function update(){
  $('[data-undo]').disabled=!history.length
  $('[data-redo]').disabled=!future.length
  $('[data-clear]').disabled=!strokes.length
  apply(structuredClone(strokes));draw()
 }
 function save(){
  future.length=0;history.push(structuredClone(strokes))
  if(history.length>30)history.shift()
 }
 function travel(back){
  const from=back?history:future
  if(line||!from.length)return
  ;(back?future:history).push(strokes);strokes=from.pop();update()
 }
 function mode(next){
  if(line)return
  tool=next
  canvas.style.pointerEvents=tool?'auto':'none'
  cursor.hidden=true
  for(const type of ['brush','erase'])$('[data-'+type+']').setAttribute('aria-pressed',tool===type)
  tip.textContent=tool?tr('Refermez le tracé pour le remplir. Le clic droit efface. Désactivez l’outil pour déplacer la carte.','Close a shape to fill it. Right-click to erase, or turn the tool off to pan.'):
   tr('Déplacez la carte et zoomez, puis activez le pinceau pour dessiner une zone.','Pan and zoom, then select the brush to draw an area.')
  if(tool){clearTimeout(highlight);$('[data-brush]').classList.remove('spotlight')}
 }
 function point(e){
  cursor.hidden=!line&&!tool
  cursor.classList.toggle('erasing',line?.erase??tool==='erase')
  const rect=geo.getBoundingClientRect()
  cursor.style.transform='translate('+(e.clientX-rect.left-16)+'px,'+(e.clientY-rect.top-16)+'px)'
  move(e)
 }
 function lock(on){
  for(const b of el.querySelectorAll('button'))b.disabled=on
  if(on)map.keyboard.disable()
  else{map.keyboard.enable();map.keyboard.disableRotation()}
 }
 geo.oncontextmenu=e=>e.preventDefault()
 geo.addEventListener('pointerdown',e=>{
  if(line||e.target.closest('button,.geo>section,.maplibregl-control-container')||e.button!==2&&(!tool||e.button!==0))return
  const erase=e.button===2||tool==='erase'
  if(erase&&!strokes.length)return
  e.preventDefault();e.stopPropagation()
  map.stop();pointer=e.pointerId;geo.setPointerCapture(pointer);lock(true)
  line={r:16/size(),points:[],erase};point(e)
 },true)
 geo.onpointermove=point
 geo.onpointerleave=()=>{cursor.hidden=true}
 geo.onpointerup=e=>{
  if(!line||pointer!==e.pointerId)return
  move(e);save()
  if(line.erase)strokes.push(line)
  else joinStroke(strokes,line)
  line=null;lock(false);cursor.hidden=!tool;update()
 }
 geo.onlostpointercapture=geo.onpointercancel=e=>{
  if(line&&pointer===e.pointerId){line=null;lock(false);draw()}
 }
 geo.addEventListener('wheel',e=>{
  if(line||tool){
   e.preventDefault();e.stopPropagation()
   if(!line)map.zoomTo(map.getZoom()-Math.sign(e.deltaY)*.5,{duration:0})
  }
 },{capture:true,passive:false})
 for(const type of ['brush','erase'])$('[data-'+type+']').onclick=()=>mode(tool===type?'':type)
 mode('')
 highlight=setTimeout(()=>{if(!tool)$('[data-brush]').classList.add('spotlight')},1000)
 $('[data-center]').onclick=()=>map.jumpTo({center,zoom:4.7})
 $('[data-undo]').onclick=()=>travel(true);$('[data-redo]').onclick=()=>travel(false)
 $('[data-clear]').onclick=()=>{if(strokes.length){save();strokes=[];update()}}
 function keys(e){
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!line)dispose()}
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
   e.preventDefault();e.stopPropagation();travel(!e.shiftKey&&e.key.toLowerCase()==='z')
  }
 }
 function dispose(){
  if(closed)return
  closed=true;clearTimeout(highlight)
  document.removeEventListener('keydown',keys,true)
  observer.disconnect();cancelAnimationFrame(frame);map.remove();el.remove()
 }
 document.addEventListener('keydown',keys,true)
 $('[data-ok]').onclick=dispose
 return dispose
}
