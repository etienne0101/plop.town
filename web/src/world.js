import {label,language} from './labels.js'
import {keySlot,personalStyle} from './atlasKey.js'
import {voyages} from './fleet.js'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {outline,project,X,Y,N} from './land'
import {json} from './tiles'
// A small sailing boat seen from above, bow up: hull, deck, sail and pennant.
function boatIcon(){
 const w=44,h=60,c=new OffscreenCanvas(w,h),x=c.getContext('2d')
 x.lineJoin='round'
 x.beginPath();x.moveTo(22,3);x.bezierCurveTo(33,14,34,40,30,56);x.lineTo(14,56);x.bezierCurveTo(10,40,11,14,22,3);x.closePath()
 x.fillStyle='#6e3b24';x.fill();x.lineWidth=2.4;x.strokeStyle='#2a1a12';x.stroke()
 x.beginPath();x.moveTo(22,9);x.bezierCurveTo(29,18,29,40,27,51);x.lineTo(17,51);x.bezierCurveTo(15,40,15,18,22,9);x.closePath()
 x.fillStyle='#d99a57';x.fill()
 x.beginPath();x.moveTo(7,30);x.quadraticCurveTo(22,20,37,30);x.lineTo(35,35);x.quadraticCurveTo(22,27,9,35);x.closePath()
 x.fillStyle='#fff6e2';x.fill();x.lineWidth=1.6;x.strokeStyle='#5b4a3a';x.stroke()
 x.fillStyle='#c24730';x.fillRect(20,14,4,7)
 return x.getImageData(0,0,w,h)
}
export async function globe(onPick,onError,onCamp){
 const key=sessionStorage.getItem(keySlot)
 const preset=import.meta.env.VITE_MAPTILER_STYLE
 if(!key&&!preset)throw Error('No atlas configured')
 const style=key?personalStyle(key):await json(preset)
 if(key)await Promise.all(Object.values(style.sources).map(source=>json(source.url)))
 const keep=['Background','Glacier','Scrub','Wood','Forest','Grass','Sand','Hillshade','Contour','Contour index','Waterway','Waterway intermittent','Water','Water intermittent','Reef']
 style.layers=style.layers.filter(l=>keep.includes(l.id))
 for(const l of style.layers){
  if(l.id==='Background')l.paint['background-color']='#e2dfc6'
  if(l.id==='Water')l.paint['fill-color']=['interpolate',['linear'],['zoom'],1,'#679ede',7,'#73ade2',13,'#88c6eb']
  if(l.id==='Hillshade')Object.assign(l.paint,{'hillshade-shadow-color':'#243934','hillshade-highlight-color':'#fff3d5','hillshade-exaggeration':.56})
  if(['Forest','Wood'].includes(l.id))l.paint['fill-color']='#91a467'
 }
 delete style.sprite
 delete style.glyphs
 delete style.terrain
 delete style.sources.maptiler_attribution
 delete style.sources.landform
 delete style.sources['ocean-rgb']
 style.projection={type:'globe'}
 style.sky={'atmosphere-blend':['interpolate',['linear'],['zoom'],0,1,5,0],'sky-color':'#f8f0dd','horizon-color':'#fff3ce','fog-color':'#d3dfd4','horizon-fog-blend':.35,'fog-ground-blend':.18}
 style.sources.elevation={...style.sources.terrain_rgb}
 const home=[4,42]
 const regionalZoom=5
 let opening=1.3
 const map=new maplibregl.Map({container:'map',style,center:home,zoom:opening,minZoom:0,maxZoom:16,maxPitch:0,dragRotate:false,touchPitch:false,doubleClickZoom:false,attributionControl:false,
  locale:language==='fr'?{'NavigationControl.ZoomIn':'Zoom avant','NavigationControl.ZoomOut':'Zoom arrière','Map.Title':'Carte','AttributionControl.ToggleAttribution':'Afficher les crédits'}:{},
  pixelRatio:Math.min(devicePixelRatio,1.6)})
 map.addControl(new maplibregl.AttributionControl({compact:true,}))
 map.touchZoomRotate.disableRotation()
 map.keyboard.disableRotation()
 map.addControl(new maplibregl.NavigationControl({showCompass:false}),'bottom-right')
 function approach(center){
  map.flyTo({center,zoom:6.5,duration:950})
 }
 function reset(){
  quiet()
  map.stop().jumpTo({center:home,zoom:1.3,bearing:0,pitch:0})
  frame()
 }
 // Estimate the projected limb along an eastward great circle. This
 // follows MapLibre's camera, including its padding, without private APIs.
 const halo=document.createElement('div')
 halo.className='halo'
 map.getCanvasContainer().append(halo)
 function orbital(){
  const z=map.getZoom()
  if(z>=3.6||map.getPitch()>2){halo.hidden=true;return 0}
  const center=map.getCenter(),pt=map.project(center),lat=center.lat*Math.PI/180
  let r=0
  for(let a=.65;a<=1.58;a+=.04){
   const lon=center.lng+Math.atan2(Math.sin(a),Math.cos(lat)*Math.cos(a))*180/Math.PI
   const pole=Math.asin(Math.sin(lat)*Math.cos(a))*180/Math.PI
   const p=map.project([lon,pole])
   r=Math.max(r,Math.hypot(p.x-pt.x,p.y-pt.y))
  }
  halo.hidden=false
  Object.assign(halo.style,{left:pt.x+'px',top:pt.y+'px',width:r*2+'px',height:r*2+'px',opacity:Math.min(1,3.6-z)})
  return r
 }
 let overview=null
 function frame(){
  if(overview)return
  const {clientWidth:w,clientHeight:h}=map.getContainer()
  if(!w||!h)return
  const stacked=w<=760&&h>500
  const padding={left:stacked?0:Math.min(346,Math.round(w*.41)),top:70,right:stacked?0:48,bottom:stacked?Math.min(286,Math.round(h*.41)):32}
  const target=Math.min(h-padding.top-padding.bottom,w-padding.left-padding.right)*.46
  map.setPadding(padding)
  if(map.getZoom()>2.1)return
  for(let j=0;j<3;j++){
   const r=orbital()
   if(!r)break
   opening=Math.max(0,Math.min(2.05,map.getZoom()+Math.log2(target/r)*.8))
   map.setZoom(opening)
  }
 }
 // At high altitudes perspective can hide most of the survey behind
 // a ridge. Keep hillshading but use the flat map for the metric overlay.
 let surveying=false
 function preview(center){
  surveying=true
  if(map.getTerrain())map.setTerrain(null)
  const {clientWidth:w,clientHeight:h}=map.getContainer()
  const {left,right,top,bottom}=map.getPadding()
  const reserved=left===0?Math.max(0,h*.52+34-bottom):0
  const span=Math.max(120,Math.min(w-left-right,h-top-bottom-reserved))
  const circumference=40075*Math.cos(center[1]*Math.PI/180)
  const zoom=Math.min(14,Math.log2(span*circumference/(512*1.96)))
  map.flyTo({center,zoom,offset:[0,-reserved/2],duration:map.getZoom()<10?1000:450})
 }
 map.on('move',orbital)
 map.on('resize',frame)
 let old=[],active=false,settlements=[],roads=[],shipping=[],natural=[]
 function quiet(){for(const m of old)m.getElement().classList.remove('named')}
 const click=e=>{
  quiet()
  if(overview)return
  // Ignore clicks on the sky, where unprojection snaps to the horizon.
  if(map.project(e.lngLat).dist(e.point)>3)return
  // A tap inside a suggested spot previews its middle, where it fits best.
  const spot=map.getLayer('room-fill')&&map.queryRenderedFeatures(e.point,{layers:['room-fill']})[0]
  onPick(spot?JSON.parse(spot.properties.at):e.lngLat.wrap().toArray(),style)
 }
 map.on('click',click)
 map.on('zoomend',()=>{
  if(overview)return
  if(active&&!surveying&&map.getZoom()>8&&!map.getTerrain())map.setTerrain({source:'elevation',exaggeration:1})
  if(active&&map.getZoom()<7&&map.getTerrain())map.setTerrain(null)
 })
 map.on('error',e=>{if([401,402,403,429].includes(e.error?.status))queueMicrotask(()=>onError(e.error.status))})
 const empty={type:'FeatureCollection',features:[]}
 map.once('load',()=>{
  active=true
  frame()
  map.addSource('links',{type:'geojson',data:empty})
  for(const [id,width,color] of [['bed',6.6,'#50493d'],['verge',5.2,'#e1d2b1'],['lane',3.1,'#ac9678']])
   map.addLayer({id,type:'line',source:'links',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-opacity':id==='bed'?.65:.96,'line-blur':id==='bed'?.85:.2,'line-width':['interpolate',['linear'],['zoom'],6,width*.29,13,width,17,width*1.65]}})
  // Natural ways: a dotted footpath, and a short dashed blue stroke where
  // travellers take a rowing boat across water without a bridge.
  map.addSource('natural',{type:'geojson',data:empty})
  map.addLayer({id:'footpath',type:'line',source:'natural',filter:['==',['get','boat'],0],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#f3dcae','line-opacity':.9,'line-width':['interpolate',['linear'],['zoom'],6,1,13,3],'line-dasharray':[.4,1.8]}})
  map.addLayer({id:'rowing',type:'line',source:'natural',filter:['==',['get','boat'],1],layout:{'line-cap':'round'},paint:{'line-color':'#bff4ff','line-width':['interpolate',['linear'],['zoom'],6,1.2,13,3.5],'line-dasharray':[1.2,1.2]}})
  map.addSource('sailing',{type:'geojson',data:empty})
  map.addLayer({id:'channel',type:'line',source:'sailing',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#9af2eb','line-width':3,'line-dasharray':[2,1.6]}})
  map.addImage('boat',boatIcon(),{pixelRatio:2})
  map.addSource('fleet',{type:'geojson',data:empty})
  map.addLayer({id:'wake',type:'circle',source:'fleet',filter:['==',['get','docked'],0],paint:{'circle-radius':['interpolate',['linear'],['zoom'],5,3,12,9],'circle-color':'#e9fffb','circle-opacity':.35,'circle-blur':.8}})
  map.addLayer({id:'boats',type:'symbol',source:'fleet',layout:{'icon-image':'boat','icon-rotate':['get','bearing'],'icon-rotation-alignment':'map','icon-allow-overlap':true,'icon-ignore-placement':true,'icon-size':['interpolate',['linear'],['zoom'],4,.55,9,.85,14,1.3]}})
  map.addSource('settled',{type:'geojson',data:empty})
  map.addLayer({id:'holdings',type:'line',source:'settled',minzoom:8,paint:{'line-color':'#2049b2','line-width':2.3}})
  borders()
  // Nearby spots with enough room, offered after a cramped preview.
  map.addSource('room',{type:'geojson',data:empty})
  map.addLayer({id:'room-fill',type:'fill',source:'room',filter:['==','$type','Polygon'],paint:{'fill-color':'#b9e3bd','fill-opacity':.34,'fill-antialias':false}})
  map.addLayer({id:'room-line',type:'line',source:'room',filter:['==','$type','LineString'],layout:{'line-join':'round'},paint:{'line-color':'#3d7a55','line-width':2.2,'line-dasharray':[2,1.4]}})
  map.on('mouseenter','room-fill',()=>{map.getCanvas().style.cursor='pointer'})
  map.on('mouseleave','room-fill',()=>{map.getCanvas().style.cursor=''})
  map.addSource('boundary',{type:'geojson',data:empty})
  map.addLayer({id:'claim',type:'fill',source:'boundary',filter:['==','$type','Polygon'],paint:{'fill-color':'#98c5ff','fill-opacity':.27,'fill-antialias':false}})
  map.addLayer({id:'line',type:'line',source:'boundary',filter:['==','$type','LineString'],paint:{'line-color':'#2049b2','line-width':2.5}})
  map.addLayer({id:'bridge',type:'line',source:'boundary',filter:['has','bridge'],paint:{'line-color':'#122f7a','line-width':5}})
 })
 let suggestion
 function showSuitability(center,{colors,alternative}){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=N
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(N,N)
  const palette=[null,[11,143,100,165],[190,52,28,151],[255,197,51,164],[16,94,166,200]]
  for(let i=0;i<colors.length;i++)if(colors[i])image.data.set(palette[colors[i]],4*i)
  ctx.putImageData(image,0,0)
  const r=N/2,coordinates=[[-r,-r],[r,-r],[r,r],[-r,r]].map(([x,y])=>project(center,x,y))
  map.addSource('suitability',{type:'canvas',canvas,coordinates,animate:false})
  map.addLayer({id:'suitability',type:'raster',source:'suitability',paint:{'raster-resampling':'nearest','raster-fade-duration':0}},'holdings')
  if(alternative){
   const el=document.createElement('button')
   el.className='suggestion'
   el.setAttribute('aria-label',label('Try the marked spot'))
   el.onclick=e=>{e.stopPropagation();onPick(alternative,style)}
   suggestion=new maplibregl.Marker({element:el}).setLngLat(alternative).addTo(map)
  }
 }
 function show(site,center,guide){
  if(!site&&!guide)surveying=false
  const src=map.getSource('boundary')
  if(!src){map.once('load',()=>show(site,center,guide));return}
  map.getSource('room')?.setData(empty)
  suggestion?.remove();suggestion=null
  if(map.getLayer('suitability')){map.removeLayer('suitability');map.removeSource('suitability')}
  if(guide)showSuitability(center,guide)
  if(!site)return src.setData(empty)
  const rings=outline(site,center)
  const features=rings.map(r=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r}}))
  if(!guide)features.push({type:'Feature',properties:{},geometry:{type:'MultiPolygon',coordinates:rings.map(r=>[r])}})
  for(const b of site.bridges)features.push({type:'Feature',properties:{bridge:true},geometry:{type:'LineString',coordinates:b.map(i=>project(center,X(i),Y(i)))}})
  src.setData({type:'FeatureCollection',features})
 }
 // Outline each suggested spot and widen the view gently to include them.
 function spots(list=[],center){
  const src=map.getSource('room')
  if(!src){if(list.length)map.once('load',()=>spots(list,center));return}
  const features=[],xs=[center?.[0]],ys=[center?.[1]]
  for(const {site,at} of list){
   const rings=outline(site,center),middle=project(center,...at)
   for(const r of rings){
    features.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r}})
    for(const [x,y] of r){xs.push(x);ys.push(y)}
   }
   features.push({type:'Feature',properties:{at:JSON.stringify(middle)},geometry:{type:'MultiPolygon',coordinates:rings.map(r=>[r])}})
  }
  src.setData({type:'FeatureCollection',features})
  if(features.length){
   const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
   map.fitBounds([[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]],{padding:40,maxZoom:map.getZoom(),duration:reduce?0:700})
  }
 }
 function borders(){
  map.getSource('sailing')?.setData({type:'FeatureCollection',features:shipping.filter(r=>r.path).map(r=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r.path}}))})
  map.getSource('natural')?.setData({type:'FeatureCollection',features:natural.filter(r=>r.path?.length>1).flatMap(r=>{
   // Split each way into walking and rowing stretches.
   const out=[],boat=new Set((r.boats??[]).flatMap(([a,b])=>Array.from({length:b-a},(_,k)=>a+k+1)))
   let run=[r.path[0]],kind=boat.has(1)?1:0
   for(let k=1;k<r.path.length;k++){
    const next=boat.has(k)?1:0
    if(next!==kind){out.push({kind,run});run=[r.path[k-1]];kind=next}
    run.push(r.path[k])
   }
   out.push({kind,run})
   return out.filter(p=>p.run.length>1).map(p=>({type:'Feature',properties:{boat:p.kind},geometry:{type:'LineString',coordinates:p.run}}))
  })})
  map.getSource('links')?.setData({type:'FeatureCollection',features:roads.map(r=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r.path}}))})
  map.getSource('settled')?.setData({type:'FeatureCollection',features:settlements.map(c=>({
   type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:outline(c.site,c.center)}
  }))})
 }
 function pins(camps,paths=roads,lines=shipping,ways=natural){
  shipping=lines;natural=ways
  roads=paths
  settlements=camps.filter(c=>!c.generated)
  borders()
  old.forEach(m=>m.remove())
  old=settlements.map(c=>{
   const i=camps.indexOf(c)
   const el=document.createElement('button')
   el.className='pin';el.setAttribute('aria-label',c.name)
   const name=document.createElement('span')
   name.textContent=c.name;el.append(name)
   el.onclick=e=>{
    e.stopPropagation()
    if(overview)return overview.pick(i)
    if(e.detail&&matchMedia('(hover:none)').matches&&!el.classList.contains('named')){
     quiet();el.classList.add('named');return
    }
    quiet()
    onCamp(i)
   }
   return new maplibregl.Marker({element:el}).setLngLat(project(c.center,X(c.site.anchor),Y(c.site.anchor))).addTo(map)
  })
  overview?.layout()
 }
 // Boats sail along their channel through the game day: one day lasts
 // fourteen seconds on the globe. Redraw at about ten frames a second.
 let game=null,sailing=0
 function fleet(source){
  game=source
  cancelAnimationFrame(sailing)
  let last=0
  const step=now=>{
   if(document.hidden||map.getContainer().hidden||!active){
    sailing=setTimeout(()=>fleet(game),700)
    return
   }
   sailing=requestAnimationFrame(step)
   if(now-last<95)return
   last=now
   const g=game?.()
   const boats=g?voyages(g,(now/14000)%1):[]
   map.getSource('fleet')?.setData({type:'FeatureCollection',features:boats})
   if(!boats.length){cancelAnimationFrame(sailing);sailing=setTimeout(()=>fleet(game),2000)}
  }
  sailing=requestAnimationFrame(step)
 }
 // Borrow the live atlas, including its existing routes, tiles and credits.
 function network(host,pick){
  const node=map.getContainer(),marker=document.createComment('atlas')
  const previous={center:map.getCenter(),zoom:map.getZoom(),padding:map.getPadding()}
  const hidden=node.hidden
  node.before(marker)
  // Place nearby labels on opposite sides of their markers after a move.
  function layout(){
   const occupied=[]
   const labels=old.map(m=>{
    const name=m.getElement().firstElementChild
    const {x,y}=map.project(m.getLngLat())
    return {name,x,y,w:name.offsetWidth}
   })
   const width=node.clientWidth
   for(const {name,x,y,w} of labels){
    if(x<0||x>width||y<0||y>node.clientHeight)continue
    const left=Math.max(2,Math.min(width-w-2,x-w/2))
    name.style.marginLeft=(left-x+w/2)+'px'
    const top=[y-40,y+14].find(top=>!occupied.some(r=>left<r.right+3&&left+w+3>r.left&&Math.abs(top-r.top)<30))
    name.classList.toggle('below',top>y)
    name.classList.toggle('crowded',top==null)
    if(top!=null)occupied.push({top,left,right:left+w})
   }
  }
  map.on('moveend',layout)
  overview={pick,restore,layout}
  host.append(node);node.hidden=false
  map.stop().setPadding({left:0,right:0,top:0,bottom:0})
  map.resize()
  function fit(points){
   if(!overview||!points.length)return
   const bounds=new maplibregl.LngLatBounds()
   const origin=points[0][0]
   for(const [lon,lat] of points)bounds.extend([origin+((lon-origin+540)%360)-180,lat])
   if(bounds.getNorth()===bounds.getSouth()&&bounds.getEast()===bounds.getWest())
    map.jumpTo({center:points[0],zoom:11})
   else map.fitBounds(bounds,{padding:Math.min(56,Math.floor(node.clientWidth/6)),maxZoom:13,duration:0})
  }
  function restore(){
   if(!overview)return
   map.off('moveend',layout)
   for(const pin of old){
    const name=pin.getElement().firstElementChild
    name.style.marginLeft=''
    name.classList.remove('below','crowded')
   }
   overview=null
   marker.replaceWith(node);node.hidden=hidden
   map.stop().resize().jumpTo(previous)
  }
  return {fit,restore}
 }
 return {network,get overviewActive(){return !!overview},map,pins,show,spots,style,fleet,reset,approach,preview,get regional(){return map.getZoom()>=regionalZoom},dispose(){overview?.restore();clearTimeout(sailing);cancelAnimationFrame(sailing);map.remove()},get opening(){return opening}}
}
