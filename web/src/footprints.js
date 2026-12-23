import {paving} from './squarePaving.js'
import {isStreet} from './streets.js'
import {corners,move,distance,heading,mix,project,overlaps,box,validQuad} from './stroke.js'

export const extraLots=16384
export const roadWidth=id=>({path:.46,pedestrian:.58,cycleway:.52,boulevard:1.48,wall:.13}[id]??.92)
// Ground a building may span on one floor, in metres.
const storey=3
// Castles and other compounds stand on high footings: a knoll must not
// cut one building into two.
const footing=8,compounds=new Set(['castle','manor','fortress','parish','abbey','college'])
const pointKey=p=>Math.round(p.x*10000)+','+Math.round(p.z*10000)
export const centre=q=>mix(mix(q[0],q[2]),mix(q[1],q[3]))
export function axisOf(l,cell){
 if(l.free)return [mix(l.corners[0],l.corners[3]),mix(l.corners[1],l.corners[2])]
 const k=cell.vertical?1:0
 return [mix(l.corners[k],l.corners[(k+3)%4]),mix(l.corners[k+1],l.corners[k+2])]
}
export function validFree(c,base){
 const f=c.free
 if(f===undefined)return Object.keys(c.cells).every(i=>+i<base)
 if(c.gridVersion!==3||f?.v!==1||!f.lots||typeof f.lots!=='object'||Array.isArray(f.lots)||Object.keys(f).length!==2)return false
 for(const [key,q] of Object.entries(f.lots)){
  const i=+key
  if(!Number.isSafeInteger(c.cells[key]?.h)||c.cells[key].h<1||c.cells[key].h>7)return false
  if(!Number.isInteger(i)||String(i)!==key||i<base||i>=base+extraLots||!c.cells[key])return false
  if(!Array.isArray(q)||q.length!==8||!q.every(n=>Number.isFinite(n)&&Math.abs(n)<=73))return false
  const ring=corners(q)
  if(!validQuad(ring,.025,.9999)||ring.some((p,k)=>distance(p,ring[(k+1)%4])>3))return false
 }
 return Object.keys(c.cells).every(i=>+i<base||Object.hasOwn(f.lots,i))
}

// Four-unit bins keep collision tests proportional to the length drawn.
export function spatial(grid,cells){
 const buckets=new Map()
 function insert(key,cell){
  const l=grid.lots[key]
  if(!l||l.empty)return
  const road=isStreet(cell.id),[a,b]=axisOf(l,cell)
  if(road&&!l.free){
   const vertical=l.neighbors.map(i=>isStreet(cells[i]?.id))
   if((vertical[1]||vertical[3])&&!vertical[0]&&!vertical[2]){
    a.x=(l.corners[0].x+l.corners[1].x)/2;a.z=(l.corners[0].z+l.corners[1].z)/2
    b.x=2*l.x-a.x;b.z=2*l.z-a.z
   }
  }
  const item={l,cell,road,a,b,t:heading(a,b),q:l.corners}
  if(road){
   if(!l.free&&roadWidth(cell.id)<.9)item.q=box(l,item.t,1,roadWidth(cell.id))
  }
  const k=Math.floor(l.x/4)+64*Math.floor(l.z/4)
  if(!buckets.has(k))buckets.set(k,[])
  buckets.get(k).push(item)
 }
 function near(p,visit){
  const k=Math.floor(p.x/4)+64*Math.floor(p.z/4)
  for(let j=k-64;j<=k+64;j+=64)for(let i=j-1;i<=j+1;i++){
   const list=buckets.get(i)
   if(list)for(const item of list)if(visit(item))return item
  }
 }
 const at=p=>near(p,o=>o.l.free&&o.q.every((a,i)=>{
  const b=o.q[(i+1)%4]
  return (b.x-a.x)*(p.z-a.z)>=(b.z-a.z)*(p.x-a.x)-.00001
 }))
 for(const key in cells)insert(key,cells[key])
 return {near,at,insert}
}

// Survey vertices are immutable. Only the appended portion is projected
// into local coordinates, sharing vertices and edges for continuous roofs.
export function attachFree(grid,c,raster,added){
 const {lots,base}=grid
 grid.intersections=null
 if(grid.space)grid.space.rings=null
 grid.wet=(x,z)=>c.field.water[raster(x,z)]
 // New strokes only touch their own bins and the doors along their
 // edges. Undo, demolition and corrections can split an existing run.
 if(!added||!grid.space){
  grid.topology=null
  lots.length=base
  added=null
 }
 const {vertices,edges,levels}=grid.topology??={vertices:new Map(),edges:new Map(),levels:new Map()}
 // Each connected floor carries its elevation range. Appending a bay
 // touches its neighbours, even on a long terrace. Removal resets topology.
 function floor(i){
  let f=levels.get(i)
  if(!f){
   const h=c.field.h[lots[i].r]
   levels.set(i,f={low:h,high:h,size:1})
  }
  while(f.parent){
   if(f.parent.parent)f.parent=f.parent.parent
   f=f.parent
  }
  return f
 }
 function level(a,b){
  const limit=c.cells[a]?.id===c.cells[b]?.id&&compounds.has(c.cells[a]?.id)?footing:storey
  let x=floor(a),y=floor(b)
  if(x===y)return true
  const low=Math.min(x.low,y.low),high=Math.max(x.high,y.high)
  if(high-low>=limit)return false
  if(x.size<y.size)[x,y]=[y,x]
  y.parent=x;x.size+=y.size;x.low=low;x.high=high
  return true
 }
 const keys=Object.keys(added??c.free?.lots??{}).map(Number)
 for(const key of keys){
  const i=+key,q=corners(c.free.lots[key]),{x,z}=centre(q),r=raster(x,z)
  const l=lots[i]={i,x,z,r,free:true,open:true,col:i,row:0,rotation:0,neighbors:[-1,-1,-1,-1],edges:[]}
  l.corners=q.map(p=>{
   const k=pointKey(p)
   if(!vertices.has(k))vertices.set(k,{...p,id:50000+vertices.size,faces:[],edges:[]})
   const v=vertices.get(k)
   v.faces.push(i)
   return v
  })
  const layer=c.cells[i].tunnel?'t:':''
  if(layer)grid.topology.hasTunnel=true
  for(let s=0;s<4;s++){
   const p=l.corners[(s+1)%4],q=l.corners[(s+2)%4],k=layer+p.id+':'+q.id
   let e=edges.get(layer+q.id+':'+p.id)
   if(e&&e.b===-1){
    e.b=i;e.t=s
    // A building stays one piece, with one floor and one roof, while the
    // ground under it falls by less than a storey; past that it steps to
    // a new floor with a closed end wall. A field simply follows the slope.
    if(isStreet(c.cells[i].id)||c.cells[i].id==='pasture'||c.cells[e.a]?.id==='pasture'||c.cells[i].zone!=null||level(e.a,i)){
     lots[e.a].neighbors[e.s]=i;l.neighbors[s]=e.a
    }
   }else{
    e={p,q,a:i,s,b:-1,t:-1,id:grid.edges.length+edges.size}
    edges.set(k,e);p.edges.push(e);q.edges.push(e)
   }
   l.edges.push(e)
  }
 }
 // Match portal ends only after both levels have their own edges. Reused
 // lot IDs can put a surface street before the bore when a save is loaded.
 if(grid.topology.hasTunnel)for(const i of keys){
  if(!isStreet(c.cells[i].id))continue
  const l=lots[i],other=c.cells[i].tunnel?'':'t:'
  for(const s of [0,2]){
   const e=l.edges[s]
   if(e.b!==-1||l.neighbors[s]>=0)continue
   const end=edges.get(other+e.q.id+':'+e.p.id)
   if(!end||end.b!==-1||end.s%2||!isStreet(c.cells[end.a].id))continue
   if(lots[end.a].neighbors[end.s]>=0)continue
   // A demolished bore can end underneath an unrelated surface road.
   const bore=c.cells[i].tunnel?i:end.a
   const side=bore===i?s:end.s,at=mix(e.p,e.q)
   if(grid.surface(at.x,at.z)>portalHeight(bore,side,at)+.025)continue
   l.neighbors[s]=end.a
   lots[end.a].neighbors[end.s]=i
  }
 }
 function portalHeight(i,side,at){
  const p=c.cells[i].point
  if(!p)return Infinity
  if(Number.isFinite(p.halfRise))return p.deck+(side===0?p.halfRise:-p.halfRise)
  // Older saves only stored the centre elevation. Follow the axis around
  // bends, allowing the maximum climb if no second bay survives.
  const l=lots[i],back=c.cells[l.neighbors[2-side]],span=distance(p,at)
  if(!back?.tunnel||!back.point)return p.deck+.55*span
  const e=l.edges[2-side],joint=mix(e.p,e.q)
  const run=distance(p,joint)+distance(joint,back.point)
  return run?p.deck+(p.deck-back.point.deck)*span/run:p.deck
 }
 if(added){
  for(const i of keys)grid.space.insert(i,c.cells[i])
 }else{
  for(let i=base;i<lots.length;i++)lots[i]??={...lots[0],i,empty:true,open:false}
  grid.space=spatial(grid,c.cells)
 }
 function doors(l,a,b,id,i){
  if(c.cells[i].tunnel)return
  for(let j=0;j<4;j++)if(l.neighbors[j]<0){
   const p=mix(l.corners[(j+1)%4],l.corners[(j+2)%4])
   if(distance(p,project(p,a,b))<=roadWidth(id)/2+.27)l.neighbors[j]=i
  }
 }
 const squares=new Set()
 for(const i of keys){
  const l=lots[i]
  const cell=c.cells[i],road=isStreet(cell.id),[a,b]=axisOf(l,cell)
  if(cell.plaza)squares.add(l)
  grid.space.near(l,o=>{
   if(added&&o.cell.plaza&&distance(o.l,l)<3.6)squares.add(o.l)
   if(o.l===l||distance(l,o.l)>2)return
   if(!o.road){
    if(added&&road&&o.l.free)doors(o.l,a,b,cell.id,i)
    return
   }
   if(road){
    // Portal edges already connect through neighbors. A plan-view overlap
    // between a surface street and a tunnel is not a junction.
    if(!!cell.tunnel!==!!o.cell.tunnel)return
    if(!l.neighbors.includes(o.l.i)&&(overlaps(l.corners,o.q)||Math.min(distance(a,project(a,o.a,o.b)),distance(b,project(b,o.a,o.b)))<.075)){
     l.links??=[];l.links.push(o.l.i)
     if(added&&o.l.free&&!added[o.l.i])(o.l.links??=[]).push(i)
    }
   }else doors(l,o.a,o.b,o.cell.id,o.l.i)
  })
 }
 for(const l of squares)l.paving=paving(grid,l.corners)
 return keys
}

// Accumulate arms at actual intersections of the drawn centre lines.
// A road can end at a joint between two bays. Merge those hits before
// deciding whether the junction is a T, a crossing or a small square.
export function crossings(grid,cells){
 if(grid.intersections)return grid.intersections.slice()
 const nodes=new Map()
 for(let i=grid.base;i<grid.lots.length;i++){
  const l=grid.lots[i]
  if(!l.links)continue
  for(const j of l.links){
   if(j>=i||j<grid.base)continue
   const [a,b]=axisOf(l,cells[i]),[c,d]=axisOf(grid.lots[j],cells[j])
   const t=heading(a,b),u=heading(c,d),det=Math.sin(u-t)
   if(Math.abs(det)<.45)continue
   const s=((c.x-a.x)*Math.sin(u)-(c.z-a.z)*Math.cos(u))/det
   const p=move(a,t,s)
   if(s<-.03||s>distance(a,b)+.03||distance(p,project(p,c,d))>.03)continue
   // Merge by distance: rounding alone splits a crossing on a boundary.
   let node=[...nodes.values()].find(n=>distance(n.p,p)<.06)
   if(!node)nodes.set(nodes.size,node={p,arms:[]})
   const arms=node.arms
   function arm(q,id){
    const t=heading(p,q)
    if(distance(p,q)<.02||arms.some(a=>Math.cos(t-a.t)>.96))return
    arms.push({t,width:roadWidth(id)/2,path:id==='path',id})
   }
   arm(a,cells[i].id);arm(b,cells[i].id)
   arm(c,cells[j].id);arm(d,cells[j].id)
  }
 }
 grid.intersections=[...nodes.values()].filter(n=>n.arms.length>2)
 return grid.intersections.slice()
}
