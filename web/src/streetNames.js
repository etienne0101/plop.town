// Streets take the names of real streets nearby. When a new street follows
// a real one closely, it takes that name; otherwise it takes the nearest
// real name not yet used in town. A name covers at most four blocks, and a
// ring or a small loop takes the name of the nearest square. Names are
// chosen once, when the street is built, and kept in the save, so a town
// keeps its names offline. By default the name is written as it is on
// the spot, in the local language and alphabet.
import {nearestStreet} from './streetNet.js'
import {S} from './land.js'
import {isStreet} from './streets.js'
import {distance,heading,mix,project} from './stroke.js'
import {json,load} from './tiles.js'

const roadClass=/^(primary|secondary|tertiary|minor|residential|living_street|service|pedestrian|street|road|track|path|footway|unclassified|trunk|motorway|busway|cycleway|steps)/
const squareClass=/^(square|plaza|marketplace|place|piazza|platz)/
const clean=s=>typeof s==='string'?s.replace(/[<>"\x00-\x1f]/g,'').trim().slice(0,40):''

export const localNames=()=>globalThis.localStorage?.getItem('mapzero.localStreetNames')!=='0'
export function setLocalNames(on){globalThis.localStorage?.setItem('mapzero.localStreetNames',on?'1':'0')}

// Named street lines and squares around a town centre, in town units.
// Any layer of the vector tiles that carries named roads is read, so a
// schema change only loses names, never the town.
export async function realStreets(center,style,locale='en'){
 const source=style?.sources?.maptiler_planet_v4
 if(!source)return {streets:[],squares:[]}
 const vector=await json(source.url),z=Math.min(14,vector.maxzoom??14),tiles=2**z
 const lat=center[1]*Math.PI/180
 const cx=(center[0]+180)/360*tiles,cy=(1-Math.asinh(Math.tan(lat))/Math.PI)*tiles/2
 const scale=40075016.69*Math.cos(lat)/tiles/S,margin=80/scale
 const streets=new Map(),squares=[]
 const names=p=>({local:clean(p.name),other:clean(p['name:'+locale]||p['name:latin']||p.name_en||p.name)})
 const tasks=[]
 for(let x=Math.floor(cx-margin);x<=cx+margin;x++)for(let y=Math.floor(cy-margin);y<=cy+margin;y++)tasks.push(load(vector.tiles[0],x,y,false,z).then(tile=>{
  const at=(f,{x:a,y:b})=>({x:(x-cx+a/f.extent)*scale,z:(y-cy+b/f.extent)*scale})
  for(const [layerName,layer] of Object.entries(tile.layers)){
   if(/water|boundary|aeroway|rail|transit|mountain|housenumber/.test(layerName))continue
   for(let k=0;k<layer.length;k++){
    const f=layer.feature(k),p=f.properties,n=names(p)
    if(!n.local)continue
    const kind=String(p.class??p.subclass??p.type??'')
    if(squareClass.test(kind)||squareClass.test(String(p.subclass??''))){
     const g=f.loadGeometry().flat()
     if(g.length)squares.push({...n,p:at(f,g.reduce((s,q)=>({x:s.x+q.x/g.length,y:s.y+q.y/g.length}),{x:0,y:0}))})
     continue
    }
    if(f.type!==2||!(roadClass.test(kind)||/road|street|transport/.test(layerName)))continue
    const key=n.local
    if(!streets.has(key))streets.set(key,{...n,lines:[]})
    for(const line of f.loadGeometry())if(line.length>1)streets.get(key).lines.push(line.map(q=>at(f,q)))
   }
  }
 }).catch(()=>{}))
 await Promise.all(tasks)
 return {streets:[...streets.values()].filter(s=>s.lines.some(l=>l.some(p=>Math.abs(p.x)<90&&Math.abs(p.z)<90))),squares}
}

// Distance and direction from a point to a real street.
function nearest(street,p){
 let best={d:Infinity,t:0}
 for(const line of street.lines)for(let i=1;i<line.length;i++){
  const q=project(p,line[i-1],line[i]),d=distance(p,q)
  if(d<best.d)best={d,t:heading(line[i-1],line[i])}
 }
 return best
}
function samples(points,step=.5){
 const out=[points[0]]
 for(let i=1;i<points.length;i++){
  const n=Math.ceil(distance(points[i-1],points[i])/step)
  for(let k=1;k<=n;k++)out.push(mix(points[i-1],points[i],k/n))
 }
 return out
}

// Pick a name for a new street given its centre line. taken counts the
// blocks already named after each real street; follows names the street
// it continues, if any. Returns {local,other} or undefined.
export function chooseName(points,real,{taken=new Map(),follows,blocks=1,ring=false}={}){
 if(!real||!points?.length)return
 if(ring){
  const c=points.reduce((s,p)=>({x:s.x+p.x/points.length,z:s.z+p.z/points.length}),{x:0,z:0})
  const square=real.squares.filter(s=>!taken.has(s.local)).sort((a,b)=>distance(a.p,c)-distance(b.p,c))[0]
  if(square&&distance(square.p,c)<40)return square
 }
 if(follows&&(taken.get(follows.local)??0)+blocks<=4)return follows
 // Compare the full stroke. Keep a matched street within its four blocks.
 const ps=samples(points)
 let match,score=Infinity
 for(const s of real.streets){
  let sum=0,along=0
  for(const [k,p] of ps.entries()){
   const o=nearest(s,p)
   sum+=o.d
   if(o.d<1.6&&Math.abs(Math.cos(o.t-heading(ps[Math.max(0,k-1)],ps[Math.min(ps.length-1,k+1)])))>.75)along++
  }
  const mean=sum/ps.length
  if(along>=ps.length*.6&&mean<1.6&&mean<score&&(taken.get(s.local)??0)+blocks<=4){score=mean;match=s}
 }
 if(match)return match
 // Otherwise the nearest real name not yet used in town.
 const mid=ps[Math.floor(ps.length/2)]
 let best,d=36
 for(const s of real.streets){
  if(taken.has(s.local))continue
  const o=nearest(s,mid)
  if(o.d<d){d=o.d;best=s}
 }
 return best
}

// Name the street lots just built. A stroke crossing other streets is
// cut into blocks at each junction and takes a new name every four blocks.
export function nameStreets(c,grid,lots,real,square){
 if(!real||!lots.length&&!square)return false
 c.streetNames??=[]
 const index=n=>{
  let k=c.streetNames.findIndex(([a])=>a===n.local)
  if(k<0){k=c.streetNames.length;c.streetNames.push(n.other&&n.other!==n.local?[n.local,n.other]:[n.local])}
  return k
 }
 const taken=new Map()
 const seen=new Set(),newLots=new Set(lots)
 for(const [i,cell] of Object.entries(c.cells)){
  if(cell.sn==null||!isStreet(cell.id)||newLots.has(+i))continue
  const name=c.streetNames[cell.sn]?.[0]
  const l=grid.lots[+i]
  // Count blocks: one per lot that meets another street.
  if(name&&!seen.has(name))taken.set(name,taken.get(name)??0),seen.add(name)
  if(name&&l?.links?.length)taken.set(name,(taken.get(name)??0)+1)
 }
 for(const [k,v] of taken)taken.set(k,Math.max(1,Math.ceil(v/2)))
 for(const [key,sn] of Object.entries(c.squareNames??{})){
  if(c.squares?.[key]&&c.streetNames[sn])taken.set(c.streetNames[sn][0],4)
 }
 if(square){
  if(!c.squares?.[square.key]||c.squareNames?.[square.key]!=null)return false
  const best=real.squares.filter(n=>!taken.has(n.local)).sort((a,b)=>distance(a.p,square)-distance(b.p,square))[0]
  if(!best)return false
  ;(c.squareNames??={})[square.key]=index(best)
  return true
 }
 // Order the new lots along their chain.
 const fresh=lots.filter(i=>isStreet(c.cells[i]?.id)&&grid.lots[i])
 if(!fresh.length)return false
 const set=new Set(fresh)
 const chains=[]
 const used=new Set()
 // Visit endpoints first, then closed rings that have no endpoint.
 const ends=fresh.filter(i=>grid.lots[i].neighbors.filter(j=>set.has(j)).length<2)
 for(const start of [...ends,...fresh]){
  if(used.has(start))continue
  const chain=[start];used.add(start)
  let cur=start
  for(;;){
   const next=grid.lots[cur].neighbors.find(j=>set.has(j)&&!used.has(j))
   if(next==null)break
   chain.push(next);used.add(next);cur=next
  }
  chains.push(chain)
 }
 let changed=false
 for(const chain of chains){
  // What the chain continues, at either end.
  let follows
  for(const end of [chain[0],chain.at(-1)])for(const j of grid.lots[end].neighbors){
   if(j<0||set.has(j))continue
   const sn=c.cells[j]?.sn
   if(sn!=null&&c.cells[j].id===c.cells[end].id){const [local,other]=c.streetNames[sn];follows={local,other:other??local}}
  }
  // Blocks: split where the chain meets another street.
  const blocks=[[]]
  for(const i of chain){
   blocks.at(-1).push(i)
   if(grid.lots[i].links?.length&&blocks.at(-1).length>1)blocks.push([])
  }
  if(!blocks.at(-1).length)blocks.pop()
  const ring=chain.length>4&&grid.lots[chain[0]].neighbors.includes(chain.at(-1))
  for(let k=0;k<blocks.length;k+=4){
   const part=blocks.slice(k,k+4).flat()
   const points=part.map(i=>({x:grid.lots[i].x,z:grid.lots[i].z}))
   const n=chooseName(points,real,{taken,follows:k?undefined:follows,blocks:Math.min(4,blocks.length-k),ring})
   if(!n)continue
   const sn=index(n)
   for(const i of part){c.cells[i].sn=sn;changed=true}
   taken.set(n.local,(taken.get(n.local)??0)+Math.min(4,blocks.length-k))
  }
 }
 return changed
}

// Street names along the streets, drawn as small HTML captions that turn
// with the street. Only the longest named runs in view are labelled.
export function streetLabels(root){
 const layer=document.createElement('div')
 layer.className='street-labels'
 root.append(layer)
 const nodes=[],runs=[]
 let dirty=true
 function rebuild(c,grid){
  runs.length=0
  for(const [key,sn] of Object.entries(c.squareNames??{})){
   const names=c.streetNames?.[sn],[x,z]=key.split(',').map(v=>+v/10)
   if(names&&c.squares?.[key]&&grid.space&&nearestStreet(grid.space,{x,z},.12))runs.push({names,x,z,t:0})
  }
  const by=new Map()
  for(const [i,cell] of Object.entries(c.cells??{})){
   if(cell.sn==null||!isStreet(cell.id)||!grid.lots[+i])continue
   if(!by.has(cell.sn))by.set(cell.sn,[])
   by.get(cell.sn).push(+i)
  }
  for(const [sn,lots] of by){
   const names=c.streetNames?.[sn]
   if(!names)continue
   // One caption per four lots, on the lot nearest each group's middle.
   for(let k=0;k<lots.length;k+=6){
    const group=lots.slice(k,k+6),l=grid.lots[group[Math.floor(group.length/2)]]
    const [a,b,,d]=l.corners
    runs.push({names,x:l.x,z:l.z,t:Math.atan2(b.z-a.z,b.x-a.x),w:distance(a,d)})
   }
  }
  dirty=true
 }
 function layout(camera,sample,enabled){
  layer.hidden=!enabled||!runs.length
  if(layer.hidden)return
  const w=root.clientWidth,h=root.clientHeight,boxes=[]
  const local=localNames()
  let count=0
  for(const r of runs){
   if(count>=18)break
   const y=sample(r.x,r.z)+.06
   const p=project3(camera,r.x,y,r.z),q=project3(camera,r.x+Math.cos(r.t)*.5,y,r.z+Math.sin(r.t)*.5)
   if(!p||Math.abs(p[0])>1||Math.abs(p[1])>1)continue
   const sx=(1+p[0])*w/2,sy=(1-p[1])*h/2
   let angle=Math.atan2(-(q[1]-p[1])*h,(q[0]-p[0])*w)
   if(angle>Math.PI/2)angle-=Math.PI;else if(angle<-Math.PI/2)angle+=Math.PI
   if(boxes.some(([x,y])=>Math.abs(x-sx)<90&&Math.abs(y-sy)<22))continue
   boxes.push([sx,sy])
   let node=nodes[count]
   if(!node){node=document.createElement('span');layer.append(node);nodes.push(node)}
   const text=local?r.names[0]:r.names[1]??r.names[0]
   if(node.textContent!==text)node.textContent=text
   node.hidden=false
   node.style.transform=`translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-50%) rotate(${(angle*180/Math.PI).toFixed(1)}deg)`
   count++
  }
  for(let i=count;i<nodes.length;i++)nodes[i].hidden=true
  dirty=false
 }
 return {rebuild,layout,get dirty(){return dirty},dispose(){layer.remove()}}
}
function project3(camera,x,y,z){
 const e=camera.matrixWorldInverse.elements,m=camera.projectionMatrix.elements
 const vx=e[0]*x+e[4]*y+e[8]*z+e[12],vy=e[1]*x+e[5]*y+e[9]*z+e[13],vz=e[2]*x+e[6]*y+e[10]*z+e[14]
 const px=m[0]*vx+m[4]*vy+m[8]*vz+m[12],py=m[1]*vx+m[5]*vy+m[9]*vz+m[13],pw=m[3]*vx+m[7]*vy+m[11]*vz+m[15]
 return pw?[px/pw,py/pw]:null
}
