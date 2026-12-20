import {N,M,S,X,Y} from './land.js'
import {ICE} from './biomes.js'

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

// Sculpt only the display height field. Never move surveyed banks, building
// plots or the adjacent samples used to interpolate their foundations.
export function escarpments(source,{h,water},mask,scape){
 let ice,rocky=false
 for(let i=0;i<h.length;i++){
  const x=X(i),z=Y(i)
  if(Math.abs(x)>=M-1||Math.abs(z)>=M-1||water[i])continue
  const grade=Math.hypot(h[i+1]-h[i-1],h[i+N]-h[i-N])/(2*S)
  const glacier=scape.ground[i]===ICE
  if(!glacier&&grade<.32&&h[i]<scape.line+900)continue
  const mean=(h[i-1]+h[i+1]+h[i-N]+h[i+N])*.25
  // Wide, concave snowfields can feed a short tongue below the snow line.
  const basin=(h[i-2]+h[i+2]+h[i-2*N]+h[i+2*N])*.25-h[i]
  const frozen=glacier?1:smooth((h[i]-scape.line-900)/180)*smooth((basin+1)/5)*(1-smooth((grade-.18)/.42))
  if(frozen>0){
   ice??=new Uint8Array(h.length)
   ice[i]=Math.round(255*frozen)
  }
  if(mask[i]||scape.near[i]<2)continue
  if(mask[i-1]||mask[i+1]||mask[i-N]||mask[i+N]||mask[i-N-1]||mask[i-N+1]||mask[i+N-1]||mask[i+N+1])continue
  const strength=smooth((grade-.32)/.46)*(1-frozen)
  if(strength>0){
   rocky=true
   // Tilt the beds and change their hardness over several neighbouring
   // plots. Hard beds form ledges, softer sections keep a rounded profile.
   const hardness=.5+.25*Math.sin(x*.21+z*.14)+.25*Math.cos(z*.27-.12*x)
   const bed=(h[i]/S+.65*Math.sin(.25*x+.13*z)+.31*Math.cos(.61*z-.3*x))/3.75
   const phase=bed-Math.floor(bed)
   const width=.44-.31*hardness
   const ledge=smooth(.5+(phase-.5)/(2*width))-phase
   source[i]+=strength*(.78+1.72*hardness)*ledge
  }
  if(frozen>0)source[i]+=frozen*Math.min(.28,Math.max(-.14,(mean-h[i])*.65/S+.075))
 }
 return {ice,rocky}
}
