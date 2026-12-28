// A bounded, save-additive cardinal district purchase. The caller must
// persist the staged game successfully before replacing the active game.
import {N,M,C,S,ids,X,Y,overlaps,CUT_HALF as HALF} from './land.js'
import {survey} from './tiles.js'

const cardinal={east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]}
const error=code=>Object.assign(new Error(code),{code})
const at=(x,y)=>C+x+y*N
const adjacent=(x,y)=>[[x+1,y],[x-1,y],[x,y+1],[x,y-1]]
const interior=(x,y)=>Math.abs(x)<M-1&&Math.abs(y)<M-1
const slope=(h,i)=>100*Math.hypot(h[i+1]-h[i-1],h[i+N]-h[i-N])/(2*S)
const wrap=x=>((x+540)%360)-180
const merc=y=>Math.asinh(Math.tan(y*Math.PI/180))
// Match the source survey's Web Mercator local scale at the root latitude.
export function districtOrigin(root,tx,ty){
 const d=2*HALF*S/6378137/Math.cos(root[1]*Math.PI/180)
 const x=wrap(root[0]+tx*d*180/Math.PI)
 const y=Math.atan(Math.sinh(merc(root[1])-ty*d))*180/Math.PI
 if(!Number.isFinite(y)||Math.abs(y)>79)throw error('survey-range')
 return {center:[x,y],latitude:root[1]}
}
export function validDistrict(d){
 return d&&d.v===1&&typeof d.root==='string'&&Array.isArray(d.origin)&&d.origin.length===2&&d.origin.every(Number.isFinite)&&Math.abs(d.origin[1])<=79&&Number.isSafeInteger(d.x)&&Number.isSafeInteger(d.y)&&Math.abs(d.x)<=1000&&Math.abs(d.y)<=1000&&d.root===d.origin.map(n=>n.toFixed(9)).join(',')
}
export function rootMeta(camp){
 if(camp.district&&!validDistrict(camp.district))throw error('invalid-district')
 return camp.district??{v:1,root:camp.center.map(n=>n.toFixed(9)).join(','),origin:[...camp.center],x:0,y:0}
}
export function candidate(game,source,direction){
 if(!game.camps.includes(source)||source.generated||!cardinal[direction])throw error('invalid-source')
 const [dx,dy]=cardinal[direction],meta=rootMeta(source),x=meta.x+dx,y=meta.y+dy
 const key={v:1,root:meta.root,origin:[...meta.origin],x,y}
 if(!validDistrict(key))throw error('survey-range')
 const existing=game.camps.find(c=>c.district?.root===key.root&&c.district.x===x&&c.district.y===y)
 if(existing)throw error('already-claimed')
 if(!Number.isFinite(source.stock?.[4])||source.stock[4]<game.rules.goldCost)throw error('insufficient-gold')
 const contacts=[]
 for(let t=-M+2;t<=M-2;t++){
  const i=at(dx?dx*(M-2):t,dy?dy*(M-2):t)
  if(source.site.mask[i]&&!source.field.water[i])contacts.push(t)
 }
 if(!contacts.length)throw error('boundary-not-reached')
 return {key,contacts,dx,dy,...districtOrigin(meta.origin,x,y)}
}
function prepareSite(source,field,c,rules){
 const vectors=[field.h,field.water,field.cover]
 if(!vectors.every(v=>ArrayBuffer.isView(v)&&v.length===ids.length&&v.every(Number.isFinite)))throw error('invalid-field')
 const {dx,dy}=c,mask=new Uint8Array(ids.length),seen=mask.slice(),queue=[]
 let anchor=-1
 // The gap between the last playable cell and the next tile spans its
 // two retained survey margins; both full-resolution margins must be dry.
 const starts=[]
 for(const t of c.contacts){
  const src=k=>at(dx?dx*k:t,dy?dy*k:t)
  const dst=k=>at(dx?-dx*k:t,dy?-dy*k:t)
  if([M-2,M-1,M].some(k=>source.field.water[src(k)]||field.water[dst(k)]))continue
  if(Math.abs(source.field.h[src(M)]-field.h[dst(M)])>rules.slope*S/100*2)continue
  const i=dst(M-2)
  if(slope(field.h,i)>rules.slope||Math.abs(field.h[i]-source.field.h[source.site.anchor])>rules.range)continue
  starts.push(i)
 }
 if(!starts.length)throw error('no-dry-seam')
 // One connected new 0.20 km² holding, not the whole low-res ring.
 anchor=starts[Math.floor(starts.length/2)]
 const base=field.h[anchor],eligible=i=>!field.water[i]&&slope(field.h,i)<=rules.slope&&Math.abs(field.h[i]-base)<=rules.range
 queue.push(anchor);seen[anchor]=1
 let min=Infinity,max=-Infinity,sum=0,trees=0,stones=0,wet=0,count=0
 while(queue.length&&count<1280){
  const i=queue.shift()
  if(!eligible(i))continue
  mask[i]=1;count++;min=Math.min(min,field.h[i]);max=Math.max(max,field.h[i]);sum+=slope(field.h,i)
  trees+=+(field.cover[i]===1);stones+=+(field.cover[i]===2);wet+=+(field.cover[i]===3)
  for(const [x,y] of adjacent(X(i),Y(i))){
   if(!interior(x,y))continue
   const j=at(x,y)
   if(!seen[j]){seen[j]=1;queue.push(j)}
  }
 }
 if(count!==1280)throw error('insufficient-connected-land')
 const region=trees>count*.22?'Forêt':max-min>35||stones>count*.1?'Rocailles':wet>count*.08||field.water.some(Boolean)?'Alluvions':'Plaine'
 return {mask,bridges:[],anchor,min,max,slope:sum/count,area:count*S*S/1e6,trees:trees/count,region}
}
// The production data adapter uses the existing full-resolution source,
// its metadata and tile cache, not a new provider or a low-res visual field.
export const districtLoader=style=>(center,{latitude})=>survey(center,style,false,null,{latitude})

// Fetch one full terrain survey through the existing authorised source.
// Results are only staged. A stale/cancelled operation never touches game.
export async function stageDistrict(game,source,direction,load,{signal,revision}={}){
 const c=candidate(game,source,direction)
 const cost=game.rules.goldCost,mask=source.site.mask,stock=source.stock
 if(signal?.aborted)throw error('cancelled')
 const field=await load(c.center,{latitude:c.latitude,signal})
 if(signal?.aborted)throw error('cancelled')
 // Re-evaluate after asynchronous survey; caller may have loaded a save,
 // changed the rules, purchased the tile or expanded in the meantime.
 const current=candidate(game,source,direction)
 if(source.site.mask!==mask||source.stock!==stock||cost!==game.rules.goldCost||current.key.root!==c.key.root)throw error('stale')
 const site=prepareSite(source,field,c,game.rules)
 if(game.camps.some(other=>!other.generated&&other!==source&&overlaps(c.center,site,other)))throw error('overlap')
 const index=game.camps.indexOf(source)
 const transferred=source.stock.map((v,i)=>i<3?Math.min(v,[60,30,10][i]):0)
 const district={name:source.name+' '+direction,center:c.center,field,site,style:source.style,code:source.code,
  district:c.key,contourGrid:1,gridVersion:3,stock:transferred,books:0,plans:[],pop:0,cells:{},era:source.era}
 const nextSource={...source,district:rootMeta(source),stock:source.stock.map((v,i)=>v-(i===4?cost:transferred[i]))}
 // Existing camps and their stable cell numbering remain unchanged.
 const camps=[...game.camps];camps[index]=nextSource;camps.push(district)
 return {game:{...game,camps},district,cost,revision}
}

// The real save coordinator must implement one atomic versioned write
// (including the active slot). A failed write leaves the old game active.
// This adapter deliberately does not mutate the game or emulate storage.
export async function commitDistrict(staged,store){
 if(staged.revision==null||typeof store?.compareAndSwap!=='function')throw error('transaction-required')
 const committed=await store.compareAndSwap(staged.revision,staged.game)
 if(committed!==true)throw error('stale')
 return staged.game
}

export function adjacentDistricts(game,source){
 if(!validDistrict(source.district))return []
 const root=rootMeta(source)
 return game.camps.flatMap((camp,index)=>{
  const d=camp.district
  if(!validDistrict(d)||camp===source||d.root!==root.root)return []
  const x=d.x-root.x,y=d.y-root.y
  return Math.abs(x)<=1&&Math.abs(y)<=1?[{camp,index,x,y}]:[]
 })
}

// North-up, relative to the active town. Never pick an arbitrary destination
// for a duplicate coordinate in an imported save.
export function districtGrid(game,source){
 const cells=Array(9).fill(undefined)
 for(const n of adjacentDistricts(game,source)){
  const i=4+3*n.y+n.x
  if(i!==4)cells[i]=cells[i]===undefined?n:null
 }
 return cells.map(n=>n??null)
}
