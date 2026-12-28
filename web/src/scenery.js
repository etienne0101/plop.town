import * as T from 'three'
import {ids,X,Y,S} from './land.js'
import {raster,sample} from './mesh.js'
import {shoreline} from './coast.js'
import {surveyRefused} from './tiles.js'
import {landscape} from './biomes.js'
import {contextArtTexture} from './terrainContextArt.js'
import {diorama,HALF} from './diorama.js'
import {wireGeometry,contextHeight,CONTEXT_HALF,CONTEXT_STEPS} from './wireland.js'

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
 let frame,texture,art,outline,disposed=false,visible=false,pending=false,attempts=0
 const claimed=shore.districts??[],opaque=[]
 const model=diorama({scene,source,water:camp.field.water,shades,colors:paint.tones,night:paint.night,...shore})
 function attachClaimed(){
  if(opaque.length)return
  const base=camp.field.h[camp.site.anchor]
  for(const tile of claimed){
   const {field}=tile.camp,step=2*HALF/CONTEXT_STEPS
   const geometry=new T.PlaneGeometry(2*HALF,2*HALF,CONTEXT_STEPS,CONTEXT_STEPS)
   geometry.rotateX(-Math.PI/2)
   const p=geometry.attributes.position,colors=[]
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),k=raster(x,z)
    const u=x+tile.x*2*HALF,v=z+tile.y*2*HALF
    let h=(sample(field.h,x,z)-base)/S
    // Match the central cut exactly on the shared edge; blend only the
    // immediately neighboring margin, never the saved central geometry.
    const r=Math.max(Math.abs(u),Math.abs(v))
    if(r<HALF+step&&shore.sample)h=T.MathUtils.lerp(shore.sample(T.MathUtils.clamp(u,-HALF,HALF),T.MathUtils.clamp(v,-HALF,HALF)),h,T.MathUtils.smoothstep(r,HALF,HALF+step))
    p.setXYZ(i,u,h,v)
    const color=new T.Color(field.water[k]?0x5b91a7:0x738d57)
    colors.push(color.r,color.g,color.b)
   }
   p.needsUpdate=true;geometry.computeVertexNormals()
   geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true}))
   mesh.name='district-'+tile.x+','+tile.y;mesh.raycast=()=>{}
   scene.add(mesh);opaque.push(mesh)
  }
 }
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
  const geo=wireGeometry(contextHeight(local,(x,z)=>(sample(field.h,x/6,z/6)-base)/S),claimed)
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
  paint.wire.uniforms.datum.value=base
 }
 async function request(){
  pending=true
  attempts++
  try{
   const field=await load()
   if(!field||disposed)return
   attach(field)
   cached.set(camp.field,field)
   draw()
  }catch(error){
   // Keep the outline. Re-entering cannot fix access or quota refusals.
   if(surveyRefused(error))attempts=2
  }finally{pending=false}
 }
 return {
  update(needed){
   if(disposed)return
   const entering=needed&&!visible
   model.update()
   visible=needed
   if(frame)frame.visible=needed
   if(needed)attachClaimed()
   for(const mesh of opaque){mesh.visible=needed;mesh.material.color.setScalar(1-.65*paint.night.value)}
   if(outline){outline.visible=needed;outline.material.color.set(paint.night.value>.5?0x8b9f9d:0x77827f)}
   // One retry per view, only after leaving and returning to the wide view.
   if(!entering||frame||pending||attempts>=2)return
   const saved=cached.get(camp.field)
   if(saved)attach(saved)
   // Generated worlds have no external geography. Extend their saved
   // edge samples, without inventing additional real-world elevations.
   else if(camp.generated)attach(generatedContext(camp))
   else{
    neutral()
    if(load)request()
   }
  },
  dispose(){
   disposed=true;model.dispose();releaseOutline()
   for(const mesh of opaque){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}
   if(frame){scene.remove(frame);frame.geometry.dispose();texture.dispose();art.dispose();paint.wire.uniforms.contextArt.value=null}
  }
 }
}
