import * as T from 'three'
import {ids,X,Y,S} from './land.js'
import {raster,sample} from './mesh.js'
import {shoreline} from './coast.js'
import {soilColor,landscape} from './biomes.js'
import {sliceGeometry} from './wireland.js'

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

export function scenery(camp,scene,material,paint,source,shades,load,draw){
 let mesh,texture,disposed=false,loading=false,frame
 // The town stands on a thick slice of its own ground.
 const near=(x,z)=>sample(source,x,z),tone=new T.Color()
 const slice=new T.Mesh(sliceGeometry(paint.rimField,near,(x,z)=>shades[raster(x,z)]),material)
 slice.name='slice';slice.matrixAutoUpdate=false;scene.add(slice)
 const wide=slice.geometry.attributes.position.array.some((v,i)=>i%3!==1&&Math.abs(v)>72)
 function attach(field){
  const scape=landscape({field,center:camp.center})
  const farShades=ids.map(i=>new T.Color(soilColor(scape,i,field.water[i])).lerp(new T.Color(0x637e73),.26).multiplyScalar(.76))
  // Dense overlap under the old perimeter, sparse quads in the distance.
  const axis=[0]
  for(let r=4;r<=540;r+=r<60?4:r<84?1:r<132?3:8)axis.push(r)
  axis.unshift(...axis.slice(1).reverse().map(x=>-x))
  const width=axis.length,count=width*width
  const pos=new Float32Array(count*3),colors=new Uint8Array(pos.length),indices=[]
  const tint=new T.Color()
  for(let j=0;j<width;j++)for(let i=0;i<width;i++){
   const x=axis[i],z=axis[j],k=i+j*width,r=Math.max(Math.abs(x),Math.abs(z))
   if(r<52)continue
   const a=raster(x,z),b=raster(x/6,z/6)
   const blend=T.MathUtils.smoothstep(r,76,102)
   const high=sample(source,x,z),low=(sample(field.h,x/6,z/6)-camp.field.h[camp.site.anchor])/S
   const dip=.035+.25*Math.max(0,74-r)
   pos[3*k]=x;pos[3*k+1]=T.MathUtils.lerp(high-dip,low,blend);pos[3*k+2]=z
   tint.copy(shades[a]).lerp(farShades[b],blend).multiplyScalar(1-.23*T.MathUtils.smoothstep(r,120,310))
   colors[3*k]=Math.min(255,255*tint.r);colors[3*k+1]=Math.min(255,255*tint.g);colors[3*k+2]=Math.min(255,255*tint.b)
   if(i&&j&&r>=56)indices.push(k-width-1,k-1,k,k-width-1,k,k-width)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('color',new T.BufferAttribute(colors,3,true))
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2),2))
  geo.setAttribute('lotIndex',new T.BufferAttribute(new Float32Array(count).fill(-2),1))
  geo.setIndex(indices);geo.computeVertexNormals()
  if(mesh){mesh.geometry.dispose();mesh.geometry=frame.geometry=geo;texture.dispose()}
  else{
   mesh=new T.Mesh(geo,material);frame=new T.Mesh(geo,paint.wire);frame.name='frame'
   scene.add(mesh,frame)
  }
  if(wide){
   const old=slice.geometry
   slice.geometry=sliceGeometry(paint.rimField,(x,z)=>{
    const r=Math.max(Math.abs(x),Math.abs(z))
    if(r<72)return near(x,z)
    return T.MathUtils.lerp(near(x,z)-.035,(sample(field.h,x/6,z/6)-camp.field.h[camp.site.anchor])/S,T.MathUtils.smoothstep(r,76,102))
   },(x,z)=>tone.copy(shades[raster(x,z)]).lerp(farShades[raster(x/6,z/6)],T.MathUtils.smoothstep(Math.max(Math.abs(x),Math.abs(z)),76,102)))
   old.dispose()
  }
  texture=shoreline(field.water,scape.coast,field)
  paint.wideShore.value=texture
 }
 return {
  update(needed){
   if(mesh)mesh.visible=frame.visible=needed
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
  dispose(){disposed=true;scene.remove(slice);slice.geometry.dispose();if(mesh){scene.remove(mesh,frame);mesh.geometry.dispose();texture.dispose()}}
 }
}
