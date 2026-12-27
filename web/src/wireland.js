import * as T from 'three'
import {HALF} from './diorama.js'
import {terrainContextMaterial} from './terrainContextArt.js'

// The centre remains the exact playable model. The eight adjacent squares
// are one visual-only ring, with a single shared edge between each pair.
export const CONTEXT_HALF=3*HALF, CONTEXT_STEPS=24
// At the overview limit, even a portrait viewport can fit the whole ring.
export const contextMinZoom=(width,height)=>Math.min(.036,8*Math.min(1,width/height)/(2*CONTEXT_HALF+12))
export const wirelandGLSL=`
 uniform bool framed;
 bool beyond(vec2 p){return max(abs(p.x),abs(p.y))>${HALF.toFixed(2)};}
`
// The original 145-cell survey and the existing wide survey (6× the
// spacing) meet at the model edge. Blend only outside the playable square;
// do not flatten the surveyed relief or shift its vertical datum.
export function contextHeight(local,wide){
 return (x,z)=>{
  const r=Math.max(Math.abs(x),Math.abs(z))
  const edge=local(T.MathUtils.clamp(x,-HALF,HALF),T.MathUtils.clamp(z,-HALF,HALF))
  return T.MathUtils.lerp(edge,wide(x,z),T.MathUtils.smoothstep(r,HALF,HALF+18))
 }
}
export function wireGeometry(height,claimed=[]){
 const total=3*CONTEXT_STEPS,w=total+1
 const axis=Array.from({length:w},(_,i)=>i===CONTEXT_STEPS?-HALF:i===2*CONTEXT_STEPS?HALF:(i/CONTEXT_STEPS-1.5)*2*HALF)
 const pos=[],indices=[],used=new Map()
 function vertex(i,j){
  const k=j*w+i
  if(!used.has(k)){
   const x=axis[i],z=axis[j]
   used.set(k,pos.length/3)
   pos.push(x,height(x,z),z)
  }
  return used.get(k)
 }
 for(let j=0;j<total;j++)for(let i=0;i<total;i++){
  // No centre triangles, even at oblique camera angles.
  if(i>=CONTEXT_STEPS&&i<2*CONTEXT_STEPS&&j>=CONTEXT_STEPS&&j<2*CONTEXT_STEPS)continue
  if(claimed.some(t=>t.x===Math.floor(i/CONTEXT_STEPS)-1&&t.y===Math.floor(j/CONTEXT_STEPS)-1))continue
  const a=vertex(i,j),b=vertex(i,j+1),c=vertex(i+1,j+1),d=vertex(i+1,j)
  indices.push(a,b,c,a,c,d)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}
export function wireMaterial(paint,shore){
 return terrainContextMaterial(paint,shore,HALF,CONTEXT_HALF)
}
