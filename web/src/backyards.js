// Gardens of freely drawn houses. Each house of a row gets a garden behind
// it, as deep as the region's habit and the room allow. Two rows standing
// back to back keep a narrow lane between their gardens. Where gardens of
// several rows meet, the player can choose afterwards: separate gardens
// with a lane, separate gardens touching, or one shared court. Courts
// closed on every side start shared. Nothing here changes the lots: the
// gardens are only drawn, so old towns gain them without a migration.
import {closedRows} from './courtDrawing.js'
import {isShop} from './commerce.js'
import {canArch} from './game.js'
import {distance,heading,mix,move,overlaps} from './stroke.js'

const apart=new Set(['castle','manor','fortress','parish','abbey','college','cathedral'])
const housing=c=>canArch(c)&&!apart.has(c.id)
// Front setback and garden depth, in lots (about 12.5 m). Observation:
// detached and terraced houses in English speaking countries stand back
// from the street behind a front garden; in the north of France, the Low
// Countries, Germany and Scandinavia a terrace has a small rear garden
// about the size of the house; further south, a small yard or none.
const regions=[
 [['US','CA','GB','IE','AU','NZ'],{front:.32,back:.9}],
 [['BE','NL','LU','DE','DK','SE','NO','FI','IS','PL','CZ','AT','CH','EE','LV','LT'],{front:0,back:.8}],
 [['ES','PT','IT','GR','MT','CY','MA','TN','DZ','EG','TR'],{front:0,back:.35}]
]
export function gardenStyle(code='',lat=48,style,id='home'){
 const custom=style?.parts?.default
 if(custom){
  const local=gardenStyle(code,lat)
  const p={...custom,...style.parts[id]}
  return {front:p.frontGarden??local.front,back:p.backGarden??local.back,trees:p.gardenTrees!==false}
 }
 if(style?.garden)return {front:0,back:.6,...style.garden}
 const country=String(code).split('-')[0]
 if(country==='FR')return lat>=46.5?{front:0,back:.8}:{front:0,back:.45}
 for(const [list,g] of regions)if(list.includes(country))return g
 return {front:0,back:.6}
}

const lane=.22
function frontEdge(q,space){
 let best=0,d=Infinity
 for(let k=0;k<4;k++){
  const m=mix(q[k],q[(k+1)%4])
  let near=Infinity
  space.near(m,o=>{if(o.road){const e=distance(m,o.l);if(e<near)near=e}})
  if(near<d){d=near;best=k}
 }
 return d<1.4?best:-1
}
// Distance from p along t to the first lot that is not the house itself.
// Gather the few lots along the way once, then walk past them.
function room(space,p,t,self,limit){
 const mid=move(p,t,limit/2),around=[]
 space.near(mid,o=>{
  if(o.l.i===self||!o.road&&!o.l.free)return
  if(distance(o.l,mid)<=limit/2+(o.r??=Math.max(...o.q.map(v=>distance(v,o.l))))+.05)around.push(o)
 })
 if(!around.length)return {d:limit+1,house:false}
 for(let s=.04;s<=limit;s+=.05){
  const x=move(p,t,s)
  const hit=around.find(o=>inside(o.q,x))
  if(hit)return {d:s,house:!hit.road}
 }
 return {d:limit+1,house:false}
}
function inside(q,p){
 let sign=0
 for(let k=0;k<4;k++){
  const a=q[k],b=q[(k+1)%4],c=(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)
  if(Math.abs(c)<1e-9)continue
  if(sign&&Math.sign(c)!==sign)return false
  sign=Math.sign(c)
 }
 return true
}

// Interpret board and log architecture as timber decking. Stone is
// the fallback for masonry and for styles with no material information.
export function forecourtMaterial(style){
 return ['board','log'].includes(style?.parts?.default?.kind??style?.kind)?'wood':'stone'
}

export function backyards(grid,cells,{back=.8,trees=true}={},choices={},forecourts=false){
 const space=grid.space
 if(!space)return {plots:[],courts:[],fronts:[],paving:[]}
 const plots=[],fronts=[],paving=[],closed=closedRows(grid,cells,choices)
 for(const key in cells){
  const i=+key,l=grid.lots[i],c=cells[key]
  if(!l?.free||!housing(c))continue
  const q=l.corners,shop=isShop(c.id)
  if(shop&&!forecourts)continue
  let k=shop&&space.near(l,o=>o.road&&o.l.i===l.neighbors[3])?0:frontEdge(q,space)
  if(k<0){
   if(!shop)continue
   k=2
  }
  const front=[q[k],q[(k+1)%4]],dir=heading(l,mix(...front))
  const ahead=room(space,mix(...front),dir,i,.7)
  if(shop){
   // A single decorative apron ends at the kerb or outside the service
   // door. Never reserve land, even while this layer is visible.
   const edge=(k+2)%4
   if(!closed.members.has(i))for(const j of [k,edge]){
    const a=q[j],b=q[(j+1)%4],m=mix(a,b)
    const u=heading(q[(j+3)%4],a),v=heading(q[(j+2)%4],b)
    const depth=j===k?Math.min(.36,ahead.d-.03):.32
    if(depth<.06||j===k&&(ahead.house||ahead.d>.7))continue
    for(let d=depth;d>.055;d-=.035){
     const quad=[b,a,move(a,u,d),move(b,v,d)]
     if(space.near(m,o=>o.l.i!==i&&overlaps(quad,o.q)))continue
     paving.push({i,quad});break
    }
   }
   continue
  }
  if(ahead.d>.12&&ahead.d<.7&&!ahead.house)fronts.push({i,quad:[move(front[1],dir,ahead.d-.03),move(front[0],dir,ahead.d-.03),...front]})
  if(closed.members.has(i))continue
  // A house with a street along one of its sides stands on a corner.
  const sides=[(k+1)%4,(k+3)%4].map(s=>{const m=mix(q[s],q[(s+1)%4]);return space.near(m,o=>o.road&&distance(m,o.l)<.75&&inside(o.q,move(m,heading(mix(q[k],q[(k+1)%4]),m),.12)))})
  if(sides.some(Boolean))continue
  const b0=q[(k+3)%4],b1=q[(k+2)%4],f0=q[k],f1=q[(k+1)%4]
  const t0=heading(f0,b0),t1=heading(f1,b1),tm=heading(mix(f0,f1),mix(b0,b1))
  const reach=[room(space,b0,t0,i,back*2+lane),room(space,mix(b0,b1),tm,i,back*2+lane),room(space,b1,t1,i,back*2+lane)]
  const facing=reach.some(r=>r.house&&r.d<back*2+lane)
  // Facing another row: share the room, leaving the lane between. Depth
  // is measured at each back corner, which neighbours share, so the far
  // hedges run on in one line without steps.
  const deep=r=>r.house&&r.d<back*2+lane?Math.min(back,(r.d-lane)/2):Math.min(back,r.d-.06)
  const mid=deep(reach[1])
  const d0=Math.min(deep(reach[0]),mid+.12),d1=Math.min(deep(reach[2]),mid+.12)
  const depth=Math.min(d0,d1)
  if(depth<.22)continue
  plots.push({i,quad:[b0,b1,move(b1,t1,d1),move(b0,t0,d0)],t:tm,facing,depth})
 }
 // Gardens meeting across a lane form a court.
 const parent=plots.map((_,k)=>k)
 const find=k=>parent[k]===k?k:parent[k]=find(parent[k])
 const buckets=new Map()
 const grow=g=>[g[0],g[1],move(g[2],heading(g[1],g[2]),lane*.75),move(g[3],heading(g[0],g[3]),lane*.75)]
 for(const [a,p] of plots.entries()){
  const {x,z}=p.quad[0],k=Math.floor(x/4)+64*Math.floor(z/4)
  for(let row=k-64;row<=k+64;row+=64)for(let key=row-1;key<=row+1;key++){
   const candidates=buckets.get(key)
   if(!candidates)continue
   for(const b of candidates){
    const r=plots[b]
    if(Math.abs(x-r.quad[0].x)>4||Math.abs(z-r.quad[0].z)>4)continue
    const cos=Math.cos(p.t-r.t)
    const side=cos>.5&&p.quad.some(u=>r.quad.some(v=>distance(u,v)<.02))
    if(side||cos<.2&&overlaps(grow(p.quad),grow(r.quad)))parent[find(b)]=find(a)
   }
  }
  if(!buckets.has(k))buckets.set(k,[])
  buckets.get(k).push(a)
 }
 const groups=new Map()
 plots.forEach((p,k)=>{const g=find(k);if(!groups.has(g))groups.set(g,[]);groups.get(g).push(p)})
 const courts=[]
 for(const list of groups.values()){
  if(list.length<2||!list.some(p=>p.facing))continue
  let x=0,z=0
  for(const p of list){const m=mix(p.quad[2],p.quad[3]);x+=m.x;z+=m.z}
  x/=list.length;z/=list.length
  // Closed on every side: the houses turn their backs to the court from
  // all round, not from two opposite rows only.
  const angles=list.map(p=>Math.atan2(Math.sin(p.t),Math.cos(p.t))).sort((a,b)=>a-b)
  let gap=0
  for(let k=0;k<angles.length;k++)gap=Math.max(gap,((angles[(k+1)%angles.length]-angles[k])+2*Math.PI)%(2*Math.PI)||2*Math.PI)
  const round=list.length>=5&&gap<1.9
  const key=Math.round(x)+','+Math.round(z)
  const kind=choices[key]??(round?'shared':'lane')
  for(const p of list)p.court=kind
  courts.push({key,x,z,kind,round,count:list.length})
 }
 // Separate gardens touching, or one court: reach the middle of the lane.
 for(const p of plots)if(p.court&&p.court!=='lane'){
  const s=Math.min(lane/2,.11)
  p.quad=[p.quad[0],p.quad[1],move(p.quad[2],heading(p.quad[1],p.quad[2]),s),move(p.quad[3],heading(p.quad[0],p.quad[3]),s)]
 }
 for(const plot of closed.plots){
  if(!isShop(cells[plot.i].id))plots.push(plot)
  else if(forecourts)paving.push(plot)
 }
 return {plots,paving,courts:[...courts,...closed.courts],fronts,trees}
}
export const courtKinds=['lane','joined','shared']
