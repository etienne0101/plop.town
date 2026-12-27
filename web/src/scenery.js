import * as T from 'three'
import {ids,X,Y,S} from './land.js'
import {raster,sample} from './mesh.js'
import {shoreline} from './coast.js'
import {landscape} from './biomes.js'
import {contextArtTexture} from './terrainContextArt.js'
import {diorama,HALF} from './diorama.js'
import {wireGeometry,contextHeight,CONTEXT_HALF} from './wireland.js'

// The playable survey is never enlarged or resampled. The existing lower
// resolution atlas survey supplies the 3×3 visual context without extra
// tile requests, simulation districts, saved data or picking surfaces.
const cached=new WeakMap()
function generatedContext(camp){
 const field=camp.field,water=new Uint8Array(ids.length),h=new Float32Array(ids.length),ground=water.slice()
 for(const i of ids){
  const x=X(i)*6,y=Y(i)*6
  const k=raster(x,y)
  water[i]=field.water[k];ground[i]=field.ground?.[k]??field.cover[k]
  h[i]=field.h[k]
 }
 return {h,water,ground,cover:ground}
}

export function scenery(camp,scene,paint,source,shades,load,draw,shore={}){
 let frame,texture,art,outline,disposed=false,loading=false,visible=false
 const model=diorama({scene,source,water:camp.field.water,shades,colors:paint.tones,night:paint.night,...shore})
 function neutral(){
  // An outline is only a guide while the source is missing, not a
  // fabricated terrain survey. The existing cut model stays visible.
  if(outline)return
  const vertices=[],y=model.floor
  for(const x of [-CONTEXT_HALF,-HALF,HALF,CONTEXT_HALF]){
   vertices.push(x,y,-CONTEXT_HALF,x,y,CONTEXT_HALF,-CONTEXT_HALF,y,x,CONTEXT_HALF,y,x)
  }
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  outline=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x77827f,transparent:true,opacity:.35}))
  outline.name='context-outline';outline.raycast=()=>{};scene.add(outline)
 }
 function releaseOutline(){
  if(!outline)return
  scene.remove(outline);outline.geometry.dispose();outline.material.dispose();outline=null
 }
 function attach(field){
  const scape=landscape({field,center:camp.center}),base=camp.field.h[camp.site.anchor]
  const local=shore.sample??((x,z)=>sample(source,x,z))
  const geo=wireGeometry(contextHeight(local,(x,z)=>(sample(field.h,x/6,z/6)-base)/S))
  releaseOutline()
  if(frame){frame.geometry.dispose();frame.geometry=geo;texture.dispose();art.dispose()}
  else{
   frame=new T.Mesh(geo,paint.wire);frame.name='frame'
   // A scenery mesh must never become an expansion or construction hit.
   frame.raycast=()=>{}
   scene.add(frame)
  }
  frame.visible=visible
  texture=shoreline(field.water,scape.coast,field)
  paint.wideShore.value=texture
  art=contextArtTexture(field,camp.center[1])
  paint.wire.uniforms.contextArt.value=art
 }
 return {
  update(needed){
   model.update()
   visible=needed
   if(frame)frame.visible=needed
   if(outline){outline.visible=needed;outline.material.color.set(paint.night.value>.5?0x8b9f9d:0x77827f)}
   if(!needed||loading)return
   loading=true
   const saved=cached.get(camp.field)
   if(saved)attach(saved)
   // Generated worlds have no external geography. Extend their saved
   // edge samples, without inventing additional real-world elevations.
   else if(camp.generated)attach(generatedContext(camp))
   else{
    neutral()
    if(load)load().then(field=>{
     if(!field||disposed)return
     attach(field)
     cached.set(camp.field,field)
     draw()
    }).catch(()=>{/* Keep the schematic outline without atlas data. */})
   }
  },
  dispose(){disposed=true;model.dispose();releaseOutline();if(frame){scene.remove(frame);frame.geometry.dispose();texture.dispose();art.dispose();paint.wire.uniforms.contextArt.value=null}}
 }
}
