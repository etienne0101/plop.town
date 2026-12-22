import {distance,heading,mix,move,overlaps,validQuad,box,flatten,turn} from './stroke.js'
import {centre} from './footprints.js'
import {raster} from './mesh.js'
import {canArch} from './game.js'

// A cycle of shared party walls survives reload, rotations and drawings
// made one side at a time. Only simple cycles can be reshaped safely.
export function closedRows(grid,cells,choices){
 const seen=new Set(),courts=[],plots=[],members=new Set()
 const eligible=i=>grid.lots[i]?.free&&canArch(cells[i])&&!cells[i].detached
 for(const id in cells){
  const first=+id
  if(seen.has(first)||!eligible(first))continue
  const lots=[]
  let next=first,last=-1
  while(!seen.has(next)){
   seen.add(next)
   const l=grid.lots[next]
   const adjacent=l.neighbors.filter(j=>eligible(j)&&cells[j].id===cells[first].id)
   if(adjacent.length!==2)break
   lots.push(l)
   const i=adjacent.find(i=>i!==last)
   last=next;next=i
  }
  if(next!==first||lots.length<7||lots.at(-1).i!==last)continue
  const n=lots.length,at=k=>lots[(k+n)%n]
  const m=lots.reduce((o,l)=>({x:o.x+l.x/n,z:o.z+l.z/n}),{x:0,z:0})
  let corners=0
  const sides=[]
  for(let k=0;k<n;k++){
   const l=at(k)
   const a=l.neighbors.indexOf(at(k-1).i),b=l.neighbors.indexOf(at(k+1).i)
   if(Math.abs(a-b)!==2){corners++;continue}
   const q=l.corners
   const other=[0,1,2,3].filter(j=>j!==a&&j!==b).map(j=>[q[(j+1)%4],q[(j+2)%4]])
   const [u,v]=other.sort((e,f)=>distance(m,mix(...e))-distance(m,mix(...f)))[0]
   sides.push({u,v,i:l.i})
  }
  if(sides.length<4)continue
  const round=corners<3,key='court'+Math.min(...lots.map(l=>l.i))
  const kind=choices[key]??(round?'shared':'lane')
  const radius=Math.min(...sides.map(({u,v})=>distance(m,mix(u,v))))
  if(radius<.35)continue
  const ratio=kind==='shared'?0:Math.max(.25,1-.86/radius)
  const group=new Set(lots)
  for(const {i,u,v} of sides){
   const quad=[v,u,mix(u,m,1-ratio),mix(v,m,1-ratio)]
   const o=mix(u,v)
   if(grid.space.near(centre(quad),item=>!group.has(item.l)&&overlaps(quad,item.q)))continue
   plots.push({i,quad,court:kind,t:heading(o,m),depth:distance(o,m)*(1-ratio)})
  }
  for(const l of lots)members.add(l.i)
  const entries=[]
  const t=heading(m,mix(sides[0].u,sides[0].v))
  for(let j=0;j<4;j++){
   const target=t+j*Math.PI/2
   let end,score=Infinity
   for(const side of sides){
    const p=mix(side.u,side.v)
    const error=Math.abs(turn(heading(m,p)-target))
    if(error<score){score=error;end=p}
   }
   if(score<.7)entries.push(end)
  }
  courts.push({...m,key,kind,round,lots,count:n,radius,entries,clear:!grid.space.at(m)})
 }
 return {courts,plots,members}
}

// Preserve the number of bays, their IDs, their contents and the budget.
// A shape change is all or nothing, including on a bank or beside a road.
export function reshapeCourt(c,grid,court,sample){
 const {lots,round}=court,n=lots.length
 if(n<8||n>240)return
 const members=new Set(lots.map(l=>l.i))
 const d=lots.reduce((s,l,k)=>s+distance(l,lots[(k+1)%n]),0)
 const quads=[],right=Math.PI/2,depth=.88
 if(round){
  const t=heading(lots[0],lots[1]),side=d/4
  for(let j=0;j<4;j++){
   const a=t+j*right,p=move(move(court,a,-side/2),a-right,side/2)
   quads.push(box(p,a,depth,depth))
   const count=Math.floor((j+1)*n/4)-Math.floor(j*n/4)-1
   const width=(side-depth)/count
   for(let k=0;k<count;k++)quads.push(box(move(p,a,depth/2+(k+.5)*width),a,width,depth))
  }
 }else{
  const r=d/(2*Math.PI),t=heading(court,lots[0])
  const line=k=>[move(court,t+4*right*k/n,r+depth/2),move(court,t+4*right*k/n,r-depth/2)]
  for(let k=0;k<n;k++){
   const [a,b]=line(k),[x,y]=line(k+1)
   quads.push([a,x,y,b])
  }
 }
 const out={}
 const dir=Math.sign(turn(heading(court,lots[1])-heading(court,lots[0])))
 let start=0
 for(let j=1;j<n;j++)if(distance(lots[0],centre(quads[j]))<distance(lots[0],centre(quads[start])))start=j
 for(let j=0;j<n;j++){
  const q=quads[(start+dir*j+n)%n]
  if(!validQuad(q,.2,.71)||distance(q[0],q[1])<.48||q.some((p,k)=>distance(p,q[(k+1)%4])>3))return
  const h=[]
  for(const p of [...q,centre(q)]){
   const r=raster(p.x,p.z)
   if(Math.max(Math.abs(p.x),Math.abs(p.z))>72||c.field.water[r]||grid.reserved?.has(r))return
   h.push(sample(p.x,p.z))
  }
  if(Math.max(...h)-Math.min(...h)>.45||grid.space.near(centre(q),o=>!members.has(o.l.i)&&overlaps(q,o.q)))return
  out[lots[j].i]=flatten(q)
 }
 return out
}
