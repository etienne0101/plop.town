import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {label as t} from './labels.js'
import {places} from './places.js'
import {flat,maxAreas,maxPoints,polygon} from './designs.js'
import {ring} from './styles.js'
import {keySlot,personalStyle} from './atlasKey.js'
import {json} from './tiles.js'

const collection=features=>({type:'FeatureCollection',features})
function regionData(rows){
 return collection(rows.map(row=>{
  const xy=ring(row[5]),points=[]
  for(let i=0;i<xy.length;i+=2)points.push([xy[i],xy[i+1]])
  if(points[0].join()!==points.at(-1).join())points.push(points[0])
  return {type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[points]}}
 }))
}
// Regional outlines ship with the game. Optional atlas detail is added
// only while the regional editor is open.
export function styleMap(root,areas,center,offline,commit){
 const node=document.createElement('div')
 node.className='design-map'
 node.innerHTML=`<div class="area-bar"><b>${t('Style regions')}</b><span>${t('Select three or more points. Drag to move the map.')}</span>
 <button data-cancel>${t('Cancel')}</button><button data-accept class="gold">${t('Apply regions')}</button></div>
 <div class="map-pane"></div>
 <div class="area-bar"><select aria-label="${t('Region')}"></select>
 <button data-delete>${t('Remove region')}</button><button data-start>${t('Add region')}</button>
 <button data-point>${t('Add centre point')}</button><button data-undo>${t('Undo point')}</button>
 <button data-finish>${t('Close outline')}</button><output role="status"></output></div>`
 root.append(node)
 const $=s=>node.querySelector(s)
 if(!commit){
  node.classList.add('read-only')
  $('[data-cancel]').textContent=t('Close map')
 }
 const saved=structuredClone(areas.features)
 const edited=!!root.dataset.edited
 let changed=false
 let points=[],drawing=!saved.length,closed=false,ready=false
 const panel=root.querySelector('.design-panel'),camera=root.querySelector('.design-camera')
 const map=new maplibregl.Map({container:$('.map-pane'),center:center??[2,46],zoom:center?8:3,minZoom:1,maxZoom:16,
  attributionControl:false,dragRotate:false,maxPitch:0,doubleClickZoom:false,pixelRatio:Math.min(devicePixelRatio,1.6),
  style:{version:8,sources:{},layers:[{id:'base',type:'background',paint:{'background-color':'#bedcf2'}}]}})
 map.addControl(new maplibregl.NavigationControl({showCompass:false}))
 map.addControl(new maplibregl.AttributionControl({compact:true}))
 if(panel)panel.inert=camera.inert=true
 $('[data-cancel]').focus()
 const observer=new ResizeObserver(()=>map.resize())
 observer.observe($('.map-pane'))
 const select=$('select'),status=$('output')
 function escape(e){
  if(e.key!=='Escape')return
  e.preventDefault();e.stopPropagation();dispose()
 }
 document.addEventListener('keydown',escape,true)
 function dispose(){
  document.removeEventListener('keydown',escape,true)
  if(closed)return
  closed=true;observer.disconnect();map.remove();node.remove()
  if(!edited)delete root.dataset.edited
  if(panel)panel.inert=camera.inert=false
  if(root.isConnected)root.querySelector('[data-map]')?.focus()
 }
 function focus(all=false){
  if(!saved.length)return
  const bounds=new maplibregl.LngLatBounds()
  for(const f of all?saved:[saved[+select.value]])for(const p of flat(f.geometry.coordinates[0]))bounds.extend(p)
  map.fitBounds(bounds,{maxZoom:14,padding:40,duration:0})
 }
 function update(){
  const features=saved.map(f=>({...f,geometry:{type:'Polygon',coordinates:[flat(f.geometry.coordinates[0])]}}))
  if(points.length>1)features.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:flat(points)}})
  for(const coordinates of points)features.push({type:'Feature',properties:{},geometry:{type:'Point',coordinates}})
  if(ready)map.getSource('ink').setData(collection(features))
  $('[data-delete]').hidden=select.hidden=!saved.length||drawing
  $('[data-start]').hidden=drawing||saved.length>=maxAreas
  for(const key of ['finish','undo','point'])$('[data-'+key+']').hidden=!drawing
  $('[data-undo]').disabled=!points.length
  $('[data-point]').disabled=points.length>=maxPoints
  $('[data-finish]').disabled=points.length<3
  $('[data-accept]').disabled=!!points.length
  status.textContent=drawing?points.length+' '+t('points'):saved.length+' / '+maxAreas
  $('.map-pane').classList.toggle('drawing',drawing)
  if(points.length)root.dataset.edited='true'
  else if(!edited&&!changed)delete root.dataset.edited
 }
 function list(){
  select.replaceChildren(...saved.map((_,i)=>new Option(t('Region')+' '+(i+1),i)))
  select.selectedIndex=saved.length-1
  update()
 }
 function point(pos){
  if(!drawing||points.length>=maxPoints)return
  const p=pos.wrap().toArray().map(v=>+v.toFixed(6))
  if(points.length>=3&&map.project(points[0]).dist(map.project(p))<10)return finish()
  if(points.at(-1)?.join()===p.join())return
  points.push(p);update()
 }
 function finish(){
  const area=polygon(points)
  if(!area){status.textContent=t('Invalid outline. Check for crossing edges.');return}
  root.dataset.edited='true';changed=true
  saved.push(area);points=[];drawing=false;list()
 }
 map.on('click',e=>point(e.lngLat))
 select.onchange=()=>focus()
 $('[data-undo]').onclick=()=>{points.pop();update()}
 const centre=$('[data-point]')
 centre.onfocus=()=>$('.map-pane').classList.add('keyboard')
 centre.onblur=()=>$('.map-pane').classList.remove('keyboard')
 centre.onclick=()=>point(map.getCenter())
 $('[data-start]').onclick=()=>{drawing=true;update()}
 $('[data-finish]').onclick=finish
 $('[data-delete]').onclick=()=>{root.dataset.edited='true';changed=true;saved.splice(+select.value,1);drawing=!saved.length;list()}
 $('[data-cancel]').onclick=dispose
 $('[data-accept]').onclick=()=>{dispose();commit(collection(saved))}
 list()
 map.once('load',async()=>{
  if(closed)return
  map.addSource('regions',{type:'geojson',data:collection([])})
  map.addLayer({id:'land',type:'fill',source:'regions',paint:{'fill-color':'#f2efdc','fill-outline-color':'#96a28c'}})
  map.addSource('ink',{type:'geojson',data:collection([]),tolerance:0})
  for(const [id,type,geometry,paint] of [
   ['areas','fill','Polygon',{'fill-color':'#2049b2','fill-opacity':.22}],
   ['edge','line','Polygon',{'line-color':'#2049b2','line-width':3}],
   ['sketch','line','LineString',{'line-color':'#163880','line-width':3,'line-dasharray':[2,1]}],
   ['nodes','circle','Point',{'circle-color':'#2049b2','circle-radius':5,'circle-stroke-color':'white','circle-stroke-width':2}]
  ])map.addLayer({id,type,source:'ink',filter:['==',['geometry-type'],geometry],paint})
  ready=true;update()
  if(saved.length)focus(true)
  const labels=[]
  for(const [name,x,y] of places){
   const element=document.createElement('span')
   element.textContent=t(name)
   element.className='map-label'
   labels.push({element,min:({London:2.3,Amsterdam:3.6,Montréal:1.6})[name]??1})
   new maplibregl.Marker({element}).setLngLat([x,y]).addTo(map)
  }
  const showLabels=()=>{for(const {element,min} of labels)element.hidden=map.getZoom()<min}
  showLabels()
  map.on('zoomend',showLabels)
  try{
   const [rows,missing]=await Promise.all([json('/regions.json'),json('/region-coverage.json').catch(()=>[])])
   for(const path of missing)rows.push([null,0,0,0,0,path])
   if(closed)return
   map.getSource('regions').setData(regionData(rows))
   if(offline)return
   const key=sessionStorage.getItem(keySlot),url=import.meta.env.VITE_MAPTILER_STYLE
   const style=key?personalStyle(key):url?await json(url):null
   const source=style?.sources.maptiler_planet_v4
   if(!source||closed)return
   map.addSource('atlas',source)
   for(const [id,type,paint] of [
    ['landcover','fill',{'fill-color':'#c3d5ad'}],['water','fill',{'fill-color':'#94c6eb'}],
    ['waterway','line',{'line-color':'#74b5da'}],['transportation','line',{'line-color':'#ccc1ab'}],
    ['building','fill',{'fill-color':'#c6beb2'}]
   ])map.addLayer({id,source:'atlas','source-layer':id,type,paint,minzoom:id==='transportation'?10:0},'areas')
  }catch{if(!closed)status.textContent=t('Map unavailable')}
 })
 return dispose
}
