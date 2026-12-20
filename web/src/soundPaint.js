import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {ring} from './styles.js'
import {mercator,separation,joinStroke} from './soundRules.js'
import {tr} from './cloudPanel.js'
import {places} from './places.js'

export function paintMap(host,center,initial,apply){
 const el=document.createElement('div')
 el.className='sound-map';el.role='dialog'
 el.innerHTML=`<div class="cloud-row"><b>${tr('Périmètre sonore','Sound area')}</b>
 <button data-brush aria-pressed="true">${tr('Pinceau','Brush')}</button><button data-move>${tr('Déplacer','Move')}</button>
 <button data-minus>−</button><button data-plus>+</button><button data-center>◎</button></div>
 <div class="geo"><div></div><canvas></canvas></div>
 <div class="cloud-row"><span>${tr('Referme un tracé pour le remplir.','Close a stroke to fill it.')}</span>
 <button data-undo>${tr('Annuler le trait','Undo stroke')}</button><button data-clear>${tr('Tout effacer','Clear')}</button>
 <button data-cancel>${tr('Annuler','Cancel')}</button><button data-ok class="gold">${tr('Appliquer','Apply')}</button></div>`
 host.append(el)
 const $=s=>el.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d')
 const map=new maplibregl.Map({container:$('.geo>div'),center,zoom:4.7,minZoom:1,maxZoom:15,maxPitch:0,dragRotate:false,touchPitch:false,
  style:{version:8,sources:{},layers:[{id:'sea',type:'background',paint:{'background-color':'#aad3e9'}}]}})
 map.touchZoomRotate.disableRotation();map.keyboard.disable()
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
  }catch{$('span').textContent=tr('Carte indisponible','Map unavailable')}
 })
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,s=size(),c=mercator(map.getCenter().toArray())
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.clearRect(0,0,w,h)
  if(!strokes.length&&!line)return
  ctx.fillStyle='#081535aa';ctx.fillRect(0,0,w,h)
  ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fillStyle='black';ctx.lineCap=ctx.lineJoin='round'
  function paint({points,r,closed,outline}){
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
 function lock(on){for(const b of el.querySelectorAll('.cloud-row button'))b.disabled=on}
 canvas.onpointermove=move
 canvas.onpointerdown=e=>{
  if(line||e.button!==0)return
  map.stop();pointer=e.pointerId;canvas.setPointerCapture(pointer);lock(true)
  line={r:16/size(),points:[]};move(e)
 }
 function save(){history.push(structuredClone(strokes));if(history.length>30)history.shift()}
 canvas.onpointerup=e=>{
  if(!line||pointer!==e.pointerId)return
  move(e);save();joinStroke(strokes,line);line=null;lock(false);draw()
 }
 canvas.onpointercancel=e=>{if(pointer===e.pointerId){line=null;lock(false);draw()}}
 canvas.onwheel=e=>{e.preventDefault();if(!line)map.zoomTo(map.getZoom()-Math.sign(e.deltaY)*.5,{duration:0})}
 function mode(brush){
  canvas.style.pointerEvents=brush?'auto':'none'
  $('[data-brush]').setAttribute('aria-pressed',brush);$('[data-move]').setAttribute('aria-pressed',!brush)
 }
 $('[data-brush]').onclick=()=>mode(true);$('[data-move]').onclick=()=>mode(false)
 $('[data-plus]').onclick=()=>map.zoomIn({duration:0});$('[data-minus]').onclick=()=>map.zoomOut({duration:0})
 $('[data-center]').onclick=()=>map.jumpTo({center,zoom:4.7})
 $('[data-undo]').onclick=()=>{if(history.length)strokes=history.pop();draw()}
 $('[data-clear]').onclick=()=>{save();strokes=[];draw()}
 function escape(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dispose()}}
 function dispose(){
  if(closed)return
  closed=true;document.removeEventListener('keydown',escape,true);observer.disconnect();cancelAnimationFrame(frame);map.remove();el.remove()
 }
 document.addEventListener('keydown',escape,true)
 $('[data-cancel]').onclick=dispose
 $('[data-ok]').onclick=()=>{apply(strokes);dispose()}
 return dispose
}
