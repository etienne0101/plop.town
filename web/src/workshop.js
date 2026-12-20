import {styleEditor} from './styleEditor.js'
import {label} from './labels.js'
import {gardens,monuments,zonePlan,reserve,zoneName} from './zones.js'
import {turn,appendEdge,planEdge} from './lines.js'
import {ids,shape} from './land.js'
import {defaults,initial as newGame,build} from './game.js'
import {styles} from './styles.js'

const plans={
 'Hedgerow farm':null,'Flower courtyard':['11111','1...1','1...1','1...1','11111'],'Shaded terrace':['22222','21112','21112','21112','22222'],'University':['2222222','2.....2','2.....2','2223222'],'Multi-story shops':['23232'],'House with archway':['222'],'Manor':['22222','32223'],'Fortress':['42223','2...2','2...2','32323'],'Castle':['32223','2...2','2...2','32323'],'Rush hour':null,'Market square':null,'Streets and blocks':null,'House':['1'],'Corner':['11','1.'],'Square':['11','11'],'T-shaped house':['111','.1.','.1.'],
 'Longhouse':['1111'],'U-shaped wings':['1.1','1.1','111'],'Central hall':['121','121'],
 'Terrace':['111','111','111'],'Patio':['222','212','222'],'Cross':['.1.','111','.1.'],
 'Townhouse':['2222','2222'],'Tower and wings':['311','1..','11.']
}
export async function workshop(initial,host,ctx={designs:[]}){
 const {village}=await import('./village.js')
 if(!host.isConnected)return
 const root=document.createElement('div')
 root.className='studio'
 const options=Object.keys(plans).map(k=>'<option value="'+k+'">' +label(k)+'</option>').join('')+
  [[label('Gardens'),gardens],[label('Monuments'),monuments]].map(([name,list])=>'<optgroup label="'+name+'">'+Object.entries(list).map(([id,title])=>'<option value="'+id+'">'+title+'</option>').join('')+'</optgroup>').join('')
 root.innerHTML=`<div class="preview"></div><header><h1>${label('Architecture workshop')}</h1>
 <select aria-label="Style">${Object.entries(styles).map(([id,t])=>'<option value="'+id+'">'+t.name+'</option>').join('')}</select>
 <select aria-label="Plan">${options}</select>
 <select class="footprint" aria-label="${label('Footprint')}" hidden><option value="compare">${label('Compare sizes')}</option>${[[1,1],[2,2],[2,3],[3,4],[4,4],[5,5],[8,8],[10,10],[12,12],[15,12]].map(([w,d])=>'<option value="'+w+'x'+d+'">'+w+' × '+d+' · '+w*d+' '+label(w*d>1?'plots':'plot')+'</option>').join('')}</select><button class="gold" data-design>${label('Style editor')}</button></header>
 <div class="notes">${label("Free preview · Left-click to build or add a floor · Right-click to remove · Drag to pan or rotate · Scroll to zoom")}</div>`
 const floors=document.createElement('div')
 floors.className='floor-controls'
 floors.innerHTML=`<button data-floor="-1" aria-label="${label('Remove floor')}" title="${label('Remove floor')}">−</button><span></span><button data-floor="1" aria-label="${label('Add floor')}" title="${label('Add floor')}">+</button>`
 root.append(floors)
 let view,disposeEditor
 function close(){
  try{disposeEditor?.();view?.dispose()}finally{root.remove()}
 }
 host.append(root)
 try{
 const [palette,plan,size]=root.querySelectorAll('select')
 const notes=root.querySelector('.notes'),help=notes.textContent
 size.value='5x5'
 for(const d of ctx.designs)palette.add(new Option(d.name,d.id))
 palette.value=initial;plan.value='Townhouse'
 const field={water:new Uint8Array(ids.length),h:new Float32Array(ids.length),cover:new Uint8Array(ids.length)}
 const camp={name:"Workshop",stock:[0,0,0,0,0],books:0,plans:[],pop:0,gridVersion:3,center:[7.5,48.5],cells:{},field,site:shape(field,defaults),style:initial}
 const game=newGame();game.camps.push(camp)
 const storeys=()=>Object.values(camp.cells).filter(c=>c.zone==null&&c.h>0&&c.id!=='pasture')
 function floorState(){
  const list=storeys()
  floors.hidden=camp.demo||!list.length
  if(floors.hidden)return
  const max=Math.max(...list.map(c=>c.h))
  floors.querySelector('span').textContent=label('Floors')+' · '+max
  floors.firstElementChild.disabled=max===1
  floors.lastElementChild.disabled=max>=7
 }
 function adjust(c,delta){
  c.h=Math.max(c.porch!=null?2:1,Math.min(7,c.h+delta))
  if(c.parts){
   const cap=c.parts.at(-1)
   c.parts=Array(c.h).fill(0);c.parts[c.h-1]=cap
  }
 }
 floors.onclick=e=>{
  const delta=Number(e.target.dataset.floor)
  if(!delta)return
  for(const cell of storeys())adjust(cell,delta)
  floorState();view.refresh();view.redraw();view.focus()
 }
 view=village(root.firstChild,camp,(i,grid,edge,_,erase)=>{
  if(camp.demo||i<0||!view.grid.lots[i]?.open||camp.cells[i]?.zone!=null)return
  const cell=camp.cells[i]
  if(camp.draftDesign&&!cell)return
  if(cell&&cell.id!=='pasture'&&(!erase||cell.h>1||camp.draftDesign))adjust(cell,erase?-1:1)
  else if(erase)build(game,camp,i,'remove',false,grid,edge)
  else if(!cell)camp.cells[i]={id:camp.previewBuilding??({'Hedgerow farm':'pasture',University:'college',Fortress:'fortress',Castle:'castle',Manor:'manor'}[plan.value]??'home'),h:1}
  floorState();view.redraw()
  return true
 },true,()=>({}),{game,save(){},demo:true})
 function reset(building){
  if(typeof building!=='string')building=null
  camp.previewBuilding=building
  const layout=building?['2']:plans[plan.value]
  for(const k in camp.cells)delete camp.cells[k]
  const grid=view.grid,{lots}=grid
  camp.zones={}
  const kind=plan.value
  notes.textContent=help;size.hidden=true
  const square=kind==='Market square'
  camp.demo=square||kind==='Rush hour';camp.pop=camp.demo?36:0
  if(kind==='Hedgerow farm'){
   const l=lots[grid.hubs[0]]
   for(let x=-4;x<=4;x++)for(let z=-3;z<=3;z++)
    camp.cells[grid.lotAt(l.col+x,l.row+z).i]={id:z===2?'path':'pasture',h:1}
   notes.textContent=label("Hedgerow farm · Click to extend pasture · Right-click to split a field")
  }else if(camp.demo){
   const hub=lots[grid.hubs[0]]
   const place=(x,z,id,h=1)=>camp.cells[grid.lotAt(hub.col+x,hub.row+z).i]={id,h}
   if(square){
    for(let x=-5;x<=5;x++){
     for(let z=-1;z<=1;z++)place(x,z,x< -2?'avenue':x<=2?'roman':'pedestrian')
     if(x< -2||x>2)place(x,2,'home',2)
    }
    for(let x=-1;x<=1;x++)for(let z=-4;z<=-2;z++)place(x,z,'market')
    for(const [x,id] of [[-5,'grocer'],[-4,'bakery'],[-3,'cafe'],[-2,'bar'],[2,'restaurant'],[3,'cafe'],[4,'bar'],[5,'saw']]){
     place(x,-2,id)
     if(x===-3||x===3||x===4)Object.assign(camp.cells[grid.lotAt(hub.col+x,hub.row-2).i],{h:2,homes:1})
    }
    notes.textContent=label("Grand market halls · Food market · Cafes, restaurants and homes above")
   }else{
    for(let j=-5;j<=5;j++)place(j,0,'roman')
    for(let j=-3;j<=3;j++)place(0,j,'avenue')
    for(let j=-5;j<0;j++){place(j,-1,'home',2);place(j,1,'home')}
    for(const [n,id] of ['saw','quarry','kiln','paper','market'].entries())place(n+1,-1,id,2)
    place(4,1,'market');place(3,1,'library')
    notes.textContent=label("Commuting and deliveries · Click the time to advance · Traffic for density")
   }
  }else if(gardens[kind]||monuments[kind]){
   size.hidden=false
   const center=lots[grid.hubs[0]]
   function add(w,d,col,row){
    const x=center.col+col,y=center.row+row
    const project=zonePlan(grid,camp.cells,grid.lotAt(x,y),grid.lotAt(x+w-1,y+d-1),gardens[kind]?'garden':'monument',kind,[])
    project.done=project.days
    reserve(camp,project)
    return project
   }
   if(size.value==='compare'){
    const projects=[add(1,1,-9,3),add(2,3,-7,1),add(4,4,-4,0),add(8,8,1,-4)]
    notes.textContent=projects.map(z=>zoneName(z)+' · '+z.lots.length).join('　 /　 ')+' '+label('plots')
   }else{
    const [w,d]=size.value.split('x').map(Number)
    const project=add(w,d,-Math.floor(w/2),-Math.floor(d/2))
    notes.textContent=zoneName(project)+' · '+project.days+' '+label('work days · Change footprint to compare')
   }
  }else if(!layout){
   function trace(id,x,z,actions){
    let edge=lots[grid.nearest(x,z)].edges[3],tip=edge.p
    for(const kind of ['start',...actions]){
     if(kind!=='start'){
      const next=turn(edge,tip,kind)??turn(edge,tip,'straight')
      if(!next)break
      edge=next.edge;tip=next.tip
     }
     const plan=planEdge(grid,camp.cells,edge,id)
     if(plan.error)break
     appendEdge(camp.cells,plan,id)
    }
   }
   trace('boulevard',-3,1,['straight','straight','straight','left','straight','straight','right','straight'])
   trace('wall',-3,-3,['straight','straight','right','straight','straight'])
   for(const [k,id] of ['path','roman','avenue','pedestrian','cycleway'].entries()){
    let i=grid.nearest(-4+k*2.1,3,l=>!camp.cells[l.i])
    for(let j=0;j<3;j++){
     if(i<0||camp.cells[i])break
     camp.cells[i]={id,h:1,vertical:true}
     i=lots[i].neighbors[1]
    }
   }
   for(const x of [-3,0,3])camp.cells[grid.nearest(x,-1,l=>!camp.cells[l.i])]={id:'home',h:1}
  }else{
   if(kind==='University')notes.textContent=label("University · Faculty courtyard, galleries and lecture hall under the dome")
   if(kind==='Multi-story shops')notes.textContent=label("Bakehouse · Restaurant · Pantry · Tavern · Tea room")
   // Use a local patch of the real mesh with the requested adjacencies.
   const w=layout[0].length,h=layout.length
   const starts=lots.filter(l=>Math.hypot(l.x,l.z)<23).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))
   for(const l of starts){
    const patch=[l.i]
    let ok=true
    for(let i=1;i<w*h;i++){
     const left=i%w?lots[patch[i-1]].neighbors[0]:null
     const above=i>=w?lots[patch[i-w]].neighbors[1]:null
     if(left!=null&&above!=null&&left!==above){ok=false;break}
     patch.push(left??above)
    }
    if(!ok||new Set(patch).size!==patch.length)continue
    layout.forEach((row,j)=>[...row].forEach((h,i)=>{
     if(+h)camp.cells[patch[i+j*w]]={id:building?building:kind==='University'?'college':kind==='Multi-story shops'?['bakery','restaurant','grocer','bar','cafe'][i]:kind==='Manor'?'manor':kind==='Fortress'?'fortress':kind==='Castle'?'castle':'home',h:+h}
     if(kind==='House with archway'&&i===1||['Castle','Fortress'].includes(kind)&&i===2&&j===3)camp.cells[patch[i+j*w]].porch=1
     if(kind==='Fortress'&&+h){
      const cell=camp.cells[patch[i+j*w]]
      cell.parts=Array(+h).fill(0)
      cell.parts[h-1]=h>=3?1:!j&&i===2?2:i===4?3:0
     }
    }))
    if(kind==='University'){
     const garden=zonePlan(grid,camp.cells,lots[patch[w+1]],lots[patch[3*w-2]],'garden','formal',[])
     if(!garden.error){garden.done=garden.days;reserve(camp,garden)}
    }
    break
   }
  }
  floorState();view.refresh();view.redraw();view.focus()
 }
 plan.onchange=()=>{
  if(gardens[plan.value])size.value='8x8'
  reset()
 }
 size.onchange=reset
 palette.onchange=()=>{camp.style=palette.value;view.redraw()}
 reset()
 disposeEditor=styleEditor(root,camp,view,palette,plan,reset,ctx,floorState)
 return close
 }catch(error){close();throw error}
}
