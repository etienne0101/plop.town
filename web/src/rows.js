// Chooses a plate for each home and lays it on its plot. Rows step down with
// the slope: every front door meets its own pavement, and the height left up
// to the eaves decides how many storeys fit.
import {plateOf} from './houses.js'
import {clearance} from './commerce.js'

export const chance=(i,k=0)=>(Math.imul(i+k*7919+211,0x9e3779b1)>>>16)/65536
// A plot cut by an oblique street keeps four corners: the missing one moves to
// the middle of the cut. Returns null when no house of four walls fits.
export function rowCorners(ring){
 const out=[],rest=[]
 for(const p of ring){
  const k=[[-1,-1],[1,-1],[1,1],[-1,1]].findIndex(([x,z])=>Math.hypot(p[0]-x*.5,p[1]-z*.5)<.02)
  if(k>=0)out[k]=p;else rest.push(p)
 }
 const open=[0,1,2,3].filter(k=>!out[k])
 if(open.length===1&&rest.length===2)out[open[0]]=[(rest[0][0]+rest[1][0])/2,(rest[0][1]+rest[1][1])/2]
 else if(open.length===rest.length)for(const p of rest){
  const k=open.filter(k=>!out[k]).sort((a,b)=>Math.hypot(p[0]-[-.5,.5,.5,-.5][a],p[1]-[-.5,-.5,.5,.5][a])-Math.hypot(p[0]-[-.5,.5,.5,-.5][b],p[1]-[-.5,-.5,.5,.5][b]))[0]
  out[k]=p
 }else return null
 // Too thin a wedge stays a garden wall.
 const side=k=>Math.hypot(out[k][0]-out[(k+1)%4][0],out[k][1]-out[(k+1)%4][1])
 return [0,1,2,3].every(k=>out[k]&&side(k)>.38)?out:null
}
const turn=[[1,0],[0,1],[-1,0],[0,-1]]
// Some plates suit small houses, others tall ones: those come up more often at
// their own height, and still turn up now and then at the other.
const fits=(v,c)=>!v.levels?1:(v.levels==='low')===((c?.h??1)<3)?3:1
function draw(plate,c,r,skip=-1){
 const weights=plate.variants.map((v,k)=>k===skip?0:fits(v,c)),sum=weights.reduce((a,b)=>a+b)
 let left=r*sum;const k=weights.findIndex(w=>(left-=w)<0);return k<0?weights.length-1:k
}
// Neighbouring homes never share the same plate.
export function plateIndex(i,grid,cells,plate){
 const mixed=plate?.variants.some(v=>v.levels),pick=j=>mixed?draw(plate,cells[j],chance(j)):Math.floor(chance(j)*5),own=pick(i)
 if(!grid.lots[i].neighbors.some(j=>j>=0&&j<i&&cells[j]?.id==='home'&&pick(j)===own))return own
 return mixed?draw(plate,cells[i],chance(i,3),own):(own+1+Math.floor(chance(i,3)*3))%5
}
// Bays and width in metres of the house drawn on a plot of a given width.
// The model is fitted to the plot in the shader, so a house much narrower
// than its plot would have its windows, doors and walls stretched: such a
// plot gets more bays at their usual size instead.
export function frontage(width,v){
 const bays=width<.72?Math.max(1,v.bays-1):Math.min(3,v.bays),size=Math.min(6.9,Math.max(5.1,bays*1.85+.9))
 if(width<=1.55&&width*6.1<=size*1.12)return {bays,size}
 // The bays keep the spacing of the usual house.
 const wide=Math.round(width*6.1*2)/2
 return {bays:Math.min(9,Math.max(bays,Math.round((wide-.9)*bays/(size-.9)))),size:wide}
}
export const rowable=(c,ring)=>c.porch==null&&clearance(c)===0&&(!ring||!!rowCorners(ring))

export function rows({group,cells,grid,terrain,sample,style,camp,house,put,select,shop,streetDoor,clipped,bases,sign}){
 const rest=[],plate=plateOf(style)
 for(const i of group){
  const c=cells[i],lot=grid.lots[i]
  if(!rowable(c,clipped.get(i))){rest.push(i);continue}
  const cut=clipped.has(i)?rowCorners(clipped.get(i)):null
  const ground=terrain.get(i),base=Math.max(ground.centre+.03,ground.high+.018),top=base+c.h*.5
  bases.set(i,base)
  const near=k=>lot.neighbors[(k+4)%4],built=j=>j>=0&&cells[j]?.h>0,street=streetDoor(grid,cells,i)
  let k=street!=null?lot.neighbors.indexOf(street):-1
  // Without a street the front looks at the open side, away from a neighbour.
  if(k<0)k=[1,0,2,3].find(n=>!built(near(n))&&built(near(n+2)))??[1,0,2,3].find(n=>!built(near(n)))??1
  const [dx,dz]=turn[k],taller=j=>built(j)&&cells[j].porch==null&&cells[j].h>=c.h
  // dirs run east, south, west, north: seen from the street, the right hand
  // is the neighbour before the front in that order.
  const right=near(k-1),left=near(k+1),behind=near(k+2)
  const alone=!built(right)&&!built(left)&&!built(behind),gap=alone?.045:0
  const at=(a,out)=>{
   const x=dx*out+a*dz,z=dz*out-a*dx
   if(!cut)return grid.at(i,x,z)
   const s=x+.5,t=z+.5,m=q=>(1-t)*((1-s)*cut[0][q]+s*cut[1][q])+t*((1-s)*cut[3][q]+s*cut[2][q])
   return grid.at(i,m(0),m(1))
  }
  const quad=[at(-.5+gap,.5-gap),at(.5-gap,.5-gap),at(-.5+gap,-.5+gap),at(.5-gap,-.5+gap)]
  const width=Math.hypot(quad[1][0]-quad[0][0],quad[1][1]-quad[0][1])||1,deep=Math.hypot(quad[2][0]-quad[0][0],quad[2][1]-quad[0][1])||1
  const door=sample(...at(0,.5)),low=Math.min(ground.low,...quad.map(p=>sample(...p)))-.03
  // One unit of the town is about six metres of a house.
  const level=Math.min(base,door+.012),tall=top-level
  const storeys=Math.max(c.h,Math.min(9,Math.round((tall/.163-3.25)/2.86)+1))
  const p=plateIndex(i,grid,cells,plate),v=plate.variants[p]
  const {bays,size}=frontage(width,v),depth=Math.max(4,Math.min(12,Math.round(deep*6.4)))
  const form=c.h>5&&['gable','gambrel','thatch','curved','cone','cross','shed','horsehead','barrel','chhatri'].includes(v.form)?'flat':v.form==='tower'&&c.h<2?'mansard':v.form
  const sides=[!taller(left),!taller(right)],rear=!taller(behind)
  const open=shop&&!shop.discreet&&street!=null,variant={...v,bays,...(open?{door:shop.color}:{}),ground:open?'shop':v.ground==='shop'?'door':v.ground,steps:storeys>c.h&&v.steps==='stoop'?'step':v.steps}
  // Two low homes side by side often share one long roof.
  const party=!(c.h<2&&cells[right]?.id==='home'&&cells[right].h===c.h&&cells[right].porch==null&&chance(i,29)<.6)
  const options={variant,...(plate.build.details.includes('gablestack')?{party}:{}),width:size,depth,reach:Math.min(10,Math.max(depth,8.6)),storeys,sides,rear,villa:alone&&c.h<=3&&!shop,...(open?{awning:shop.color}:{}),...(form!==v.form?{form}:{})}
  if(options.villa)options.form=plate.form
  select(i)
  // The outline used to point at the house and to tell it apart.
  put(-1,i,low,top)
  house({i,x:lot.x,z:lot.z,style:{id:plate.id},k:p,options,quad,level,low,top,seed:chance(i,11),tone:chance(i,17),
   key:[plate.id,p,size,depth,storeys,+sides[0],+sides[1],+rear,+options.villa,bays,options.form??v.form,variant.steps,open?shop.color:'',options.party===false?'long':''].join()})
  if(open)sign?.(i,dx,dz,level+2.98*(tall/(3.25+2.86*(storeys-1))),shop)
 }
 return rest
}
