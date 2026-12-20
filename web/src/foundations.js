import {X,Y} from './land.js'
import {archway} from './estates.js'
import {clearance} from './commerce.js'

// The terrain mesh is a fan from the lot centre to its four corners.
// Keep the shared floor level, but measure each threshold on its own edge.
export function groundProfile(i,height,grid,sample){
 const centre=height[i]
 const corners=sample?grid.lots[i].corners.map(p=>sample(p.x,p.z)):[centre,centre,centre,centre]
 const edge=(side,a=0)=>corners[(side+1)%4]*(.5+a)+corners[(side+2)%4]*(.5-a)
 return {centre,edge,low:Math.min(centre,...corners),high:Math.max(centre,...corners)}
}

export function foundation(put,i,c,base,ground,neighbor,wall,stone,light,trim,horseshoe=false){
 const x=X(i),z=Y(i),bottom=ground.low-.14,axis=c.porch
 if(axis==null){
  put(0,x,bottom,z,1,base-bottom,1,wall)
  return
 }
 const mouths=[-1,1].filter(s=>neighbor(axis+(s<0?2:0))?.porch==null)
 const floors=Math.max(0,Math.floor((base-ground.high-.42)*2))
 const crown=base+clearance(c)*.5-floors*.5
 // Carry both piers past the lowest corner. Only the arch head is level.
 archway(put,x,z,bottom,axis,wall,stone,light,trim,mouths,(crown-bottom)*2,horseshoe)
 if(!floors)return
 put(0,x,crown,z,1,floors*.5,1,wall)
 for(let k=0;k<4;k++){
  if(neighbor(k)?.id===c.id)continue
  const u=[1,0,-1,0][k],v=[0,1,0,-1][k]
  const at=(shape,a,y,w,t,d,color,out)=>put(shape,x+u*out+v*a,y,z+v*out-u*a,w,t,d,color,Math.atan2(u,v))
  lowerFacade(at,crown+floors*.5,crown,light,wall,false)
 }
}

// Complete the downhill elevation in the same material as the floor above.
// Fit the remainder into the lowest bay so its door meets the pavement.
export function lowerFacade(at,base,ground,edge,wall,door,width=1,pattern=0){
 const depth=base-ground
 if(depth<.4){
  if(depth>.22&&width>.7)for(const a of [-.231,.231]){
   at(15,a,base-.167,.194,.112,.025,edge,.525)
   at(0,a,base-.185,.217,.019,.072,edge,.53)
  }
  return false
 }
 const count=Math.max(1,Math.floor((depth+.1)*2))
 for(let n=1;n<=count;n++){
  const top=base-(n-1)*.5,last=n===count,y=last?ground:top-.5
  const h=top-y
  if(pattern)at(15,0,y,width,h-.03,pattern,wall,.508)
  at(0,0,top-.032,width,.032,.066,edge,.51)
  const entry=last&&door
  if(entry){
   const w=Math.min(width*.45,.245),t=Math.min(.35,h-.06)
   at(0,0,y,w+.062,t+.024,.058,edge,.523)
   at(9,0,y,w,t,.02,0x593325,.556)
   for(const s of [-1,1])at(9,s*w*.235,y+.042,w*.39,t-.116,.018,0x865136,.562)
   at(9,0,y+t-.062,w*.85,.044,.015,0x263e49,.564)
   at(0,0,y-.14,w+.098,.158,.118,edge,.55)
  }
  for(const a of width>.81?[-.29,.29]:entry?[]:[0]){
   const t=Math.min(.262,h-.16),sill=top-t-.087
   at(15,a,sill,.174,t,.025,edge,.528)
   at(0,a,sill-.025,.211,.026,.087,edge,.536)
  }
 }
 return true
}
