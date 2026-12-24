import * as T from 'three'
import {ids,X,Y,S} from './land.js'
import {raster,sample} from './mesh.js'
import {shoreline} from './coast.js'
import {landscape} from './biomes.js'
import {diorama} from './diorama.js'
import {wireGeometry} from './wireland.js'

// The playable survey is never enlarged or resampled. A second, lower
// resolution survey covers the horizon. Its only use is drawing scenery.
const cached=new WeakMap()
function fallback(camp){
 const field=camp.field,water=new Uint8Array(ids.length),h=new Float32Array(ids.length),ground=water.slice()
 for(const i of ids){
  const x=X(i)*6,y=Y(i)*6
  const r=Math.max(1,Math.max(Math.abs(x),Math.abs(y))/69)
  const d=Math.min(1,(r-1)*.76)
  const a=.53*Math.sin(x*.041+y*.036)+.37*Math.sin(x*.074-y*.08)+.15*Math.sin(y*.16)
  const k=raster(x/r+d*15*a,y/r+d*16*Math.sin(x*.034+a))
  water[i]=field.water[k];ground[i]=field.ground?.[k]??field.cover[k]
  h[i]=field.h[k]+(water[i]?0:d*12*a)
 }
 return {h,water,ground,cover:ground}
}

export function scenery(camp,scene,paint,source,shades,load,draw,shore={}){
 let frame,texture,disposed=false,loading=false
 const model=diorama({scene,source,water:camp.field.water,shades,colors:paint.tones,night:paint.night,...shore})
 function attach(field){
  const scape=landscape({field,center:camp.center}),base=camp.field.h[camp.site.anchor]
  // Blend the two surveys where they meet, a little outside the square.
  const geo=wireGeometry((x,z)=>{
   const far=(sample(field.h,x/6,z/6)-base)/S
   return T.MathUtils.lerp(sample(source,x,z),far,T.MathUtils.smoothstep(Math.max(Math.abs(x),Math.abs(z)),70,90))
  },model.floor)
  if(frame){frame.geometry.dispose();frame.geometry=geo;texture.dispose()}
  else{frame=new T.Mesh(geo,paint.wire);frame.name='frame';scene.add(frame)}
  texture=shoreline(field.water,scape.coast,field)
  paint.wideShore.value=texture
 }
 return {
  update(needed){
   model.update()
   if(frame)frame.visible=needed
   if(!needed||loading)return
   loading=true
   const saved=cached.get(camp.field)
   attach(saved??fallback(camp))
   if(!saved&&load)load().then(field=>{
    if(!field||disposed)return
    cached.set(camp.field,field)
    attach(field);draw()
   }).catch(()=>{/* Keep local scenery when map data is unavailable. */})
  },
  dispose(){disposed=true;model.dispose();if(frame){scene.remove(frame);frame.geometry.dispose();texture.dispose()}}
 }
}
