import {Vector3} from 'three'
import {districts} from './urban.js'
import {reason} from './game.js'
import {isStreet} from './streets.js'
import {crossesStreet} from './roadside.js'
import {shops} from './commerce.js'
import {label} from './labels.js'
import {icon} from './hud.js'

const tones=['#437241','#60578b','#28738a','#ac542d','#805039','#7b732c','#915574','#87642b','#45665f']
const plans=[
 ['flowerDeck','home','cafe'],['library','school','doctor','cafe'],['grocer','bar','restaurant'],
 ['market','bakery','cafe','grocer','pastry','cheese','butcher'],['saw','quarry','kiln','iron'],['pasture','grocer'],
 ['notary','bank','jeweler','manor'],['cafe','flowerDeck','home'],['home','bakery','flowerDeck']
]
const motives=['Prolonger les jardins','Rapprocher les étudiants des services','Animer le front de mer',
 'Créer une rue commerçante','Regrouper les ateliers','Étendre le bocage','Valoriser les belles adresses',
 'Animer le parvis','Loger de nouveaux habitants']
// A district also suggests buildings that its motive does not describe.
// Those carry a reason of their own so the line matches the building.
const themes={0:['flowerDeck'],5:['pasture'],7:['cafe','flowerDeck'],8:['home']}
const purposes={home:'Loger de nouveaux habitants',cafe:'Offrir un lieu de rencontre',bakery:'Du pain frais près des maisons',
 grocer:'Approvisionner les habitants',flowerDeck:'Fleurir le quartier'}
export const motive=(type,id)=>themes[type]&&!themes[type].includes(id)?purposes[id]??motives[type]:motives[type]
const gap=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
export function guidePlan(game,c,grid,urban){
 const centres=new Map(),counts={},ideas=[],sites=[],hub=grid.lots[grid.hubs[0]]
 const {cells}=c
 let nuisance
 for(const key in cells){
  const id=cells[key].id,p=urban.areas.get(+key)
  counts[id]=(counts[id]??0)+1
  if(!p)continue
  const old=centres.get(p.type)
  if(p.strength>=(p.type===0?.49:.35)&&(!old||old.strength<p.strength))centres.set(p.type,p)
  if(['saw','kiln','quarry','iron'].includes(id)&&cells[key].h===1&&
    !cells[key].fly&&grid.lots[key].neighbors.filter(j=>cells[j]?.id==='home').length>=2)nuisance={...p,type:8}
 }
 const labels=[...centres.values()].sort((a,b)=>b.strength-a.strength)
 const available=i=>grid.lots[i]?.open&&!cells[i]&&!crossesStreet(grid.lots[i],cells)
 const candidates=new Set(urban.areas.keys())
 for(const i of [hub.i,...hub.neighbors])if(i>=0){
  candidates.add(i)
  for(const j of grid.lots[i].neighbors)candidates.add(j)
 }
 for(const i of candidates)if(available(i)){
  const l=grid.lots[i],p=urban.areas.get(i)
  const near=l.neighbors.map(j=>cells[j]?.id)
  sites.push({l,p,street:near.some(isStreet),homes:near.filter(id=>id==='home').length})
 }
 const reserved=new Set()
 function offer(type,id,why=motive(type,id)){
  const spec=game.catalog[id]
  if(ideas.length>=3||!spec||ideas.some(a=>a.id===id)||reason(game,c,id)||spec.cost.some((n,k)=>n>(c.stock??game.stock)[k]))return false
  const centre=grid.lots[centres.get(type)?.i]??hub
  let best=-Infinity,anchor
  for(const s of sites){
   if(reserved.has(s.l.i))continue
   const {p,l}=s
   if(type===4&&s.homes)continue
   const fit=type===4?-(p?.trade??0):(id==='home'?p?.home:shops[id]?p?.shop:p?.visit)??0
   const value=(s.street?26:0)+(p?.type===type?24:0)+fit-Math.min(60,gap(centre,l)*2)
   if(value>best){best=value;anchor=s}
  }
  if(!anchor)return false
  const lots=[anchor.l.i,...anchor.l.neighbors.filter(i=>available(i)&&!reserved.has(i)&&
   (type!==4||!grid.lots[i].neighbors.some(j=>cells[j]?.id==='home'))&&
   (!anchor.street||grid.lots[i].neighbors.some(j=>isStreet(cells[j]?.id))))].slice(0,3)
  lots.forEach(i=>reserved.add(i))
  ideas.push({type,id,lots,why})
  return true
 }
 if(!counts.saw)offer(4,'saw','Produire plus de bois')
 if(!counts.quarry)offer(4,'quarry','Produire plus de pierre')
 if(nuisance&&counts[cells[nuisance.i].id]>1&&ideas.length<3)
  ideas.push({id:'remove',type:nuisance.type,lots:[nuisance.i],why:'Réduire le bruit près des maisons'})
 for(const p of labels){
  if(ideas.length>=3)break
  for(const id of plans[p.type])if(!counts[id]&&offer(p.type,id))break
 }
 for(const p of labels){
  if(ideas.length>=3)break
  if(!ideas.some(a=>a.type===p.type))for(const id of plans[p.type])if(offer(p.type,id))break
 }
 for(const [type,id] of [[8,'home'],[3,'cafe'],[0,'flowerDeck'],[5,'pasture'],[3,'grocer']])offer(type,id)
 return {ideas,labels}
}

export function neighbourhoodGuide(root,game,camp,grid,camera,sample,select,focus,draw){
 const panel=document.createElement('section'),layer=document.createElement('div')
 panel.className='ideas'
 panel.innerHTML='<button class="ideas-title" aria-expanded="false">'+icon('idea',17)+'<span>'+label('Game tips')+'</span><b>+</b></button><div hidden></div>'
 const title=panel.firstChild,list=panel.lastChild
 layer.className='neighbourhoods'
 layer.innerHTML='<svg width="100%" height="100%"><path fill="#0b24294d" fill-rule="evenodd"/><path stroke-width="2.5" stroke-linejoin="round"/></svg><div></div>'
 const svg=layer.firstChild,[shade,glow]=svg.children
 root.append(layer,panel)
 let active=null,labels=[],latest
 const v=new Vector3()
 function layout(){
  if(list.hidden||!active&&!labels.length)return
  camera.updateMatrixWorld()
  const w=root.clientWidth,h=root.clientHeight
  const point=({x,z},lift=0)=>{
   v.set(x,sample(x,z)+lift,z).project(camera)
   return [Math.round((1+v.x)*w/2),Math.round((1-v.y)*h/2)]
  }
  if(active){
   const path=active.lots.map(i=>'M'+grid.lots[i].corners.map(p=>point(p)).join('L')+'Z').join('')
   shade.setAttribute('d','M0 0H'+w+'V'+h+'H0Z'+path)
   glow.setAttribute('d',path)
  }
  const used=[]
  for(const {node,i} of labels){
   const [x,y]=point(grid.lots[i],.43+(camp.cells[i]?.h??0)*.5)
   node.hidden=!!active||camera.zoom>1.45||y<108||y>h-155||x<80||x>w-88||x<295&&y<330||
    used.some(([a,b])=>Math.abs(x-a)<155&&Math.abs(y-b)<40)
   if(!node.hidden){node.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)';used.push([x,y])}
  }
 }
 function clear(){
  active=null;svg.style.display='none'
  for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed','false')
 }
 title.onclick=()=>{
  list.hidden=!list.hidden;title.lastChild.textContent=list.hidden?'+':'−'
  title.setAttribute('aria-expanded',String(!list.hidden))
  if(active)select('nav')
  if(list.hidden){clear();layer.hidden=true}
  else update(latest)
  draw()
 }
 function update(urban){
  latest=urban
  clear()
  layer.hidden=list.hidden
  if(list.hidden)return
  const data=guidePlan(game,camp,grid,urban)
  layer.lastChild.replaceChildren()
  labels=data.labels.map(({i,type,name})=>{
   const node=document.createElement('span')
   node.style.setProperty('--tone',tones[type]);node.textContent=name
   layer.lastChild.append(node)
   return {i,node}
  })
  list.replaceChildren()
  panel.hidden=false
  if(!data.ideas.length){
   const note=document.createElement('small')
   note.textContent='Aucun projet disponible pour le moment'
   list.append(note)
  }
  for(const idea of data.ideas){
   const {id,type,lots,why}=idea,remove=id==='remove'
   const b=document.createElement('button')
   b.style.setProperty('--tone',tones[type])
   const name=game.catalog[remove?camp.cells[lots[0]].id:id].name
   b.innerHTML='<i>'+icon(remove?'remove':shops[id]?'shops':type===4?'workshop':type===0||type===5?'garden':'buildings',18)+'</i><span><small></small><strong></strong><em></em></span>'+icon('more',15)
   b.querySelector('small').textContent=districts[type]
   b.querySelector('strong').textContent=(remove?'Retirer':'Construire')+' · '+name
   b.querySelector('em').textContent=why
   b.setAttribute('aria-pressed','false')
   b.onclick=()=>{
    if(active===idea){clear();select('nav');draw();return}
    select(id);clear();active=idea
    b.setAttribute('aria-pressed','true')
    svg.style.display='block'
    glow.setAttribute('stroke',remove?'#ff7653':'#fff5aa')
    glow.setAttribute('fill',remove?'#ff573744':'#ffdc473d')
    focus(grid.lots[lots[0]])
   }
   list.append(b)
  }
 }
 return {update,layout,clear,get removal(){return active?.id==='remove'?active.lots[0]:null},dispose(){panel.remove();layer.remove()}}
}
