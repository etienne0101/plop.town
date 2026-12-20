import {ids,shape} from './land.js'
import {defaults} from './game.js'
import {db,result} from './cloud.js'
import {regionalDesign,invalidateStyles} from './regionStyles.js'
import {language,label} from './labels.js'
import {translate} from './i18n.js'
import {styles} from './styles.js'
import {newDesign} from './designs.js'

const t=(fr,en)=>language==='fr'?fr:en
export function styleCloud(area,g,current,owner){
 let dispose,closed=false
 const add=(parent,tag,text)=>{
  const node=document.createElement(tag)
  if(text)node.textContent=text
  parent.append(node)
  return node
 }
 const row=parent=>{const node=add(parent,'div');node.className='cloud-row';return node}
 const action=(parent,text,run)=>{
  const button=add(parent,'button',text)
  button.type='button'
  button.onclick=async()=>{
   button.disabled=true
   status.textContent=''
   try{await run()}catch{status.textContent=t('Action impossible. Vérifie la connexion et les droits.','Check your connection and permissions.')}
   finally{button.disabled=false}
  }
  return button
 }
 const form=add(area,'div')
 add(form,'h2',t('Styles régionaux','Regional styles'))
 add(form,'p',owner?t('Le dernier style par défaut publié dans une zone est proposé en premier pour les nouvelles villes. Les autres styles restent au choix.','The latest default in a region comes first for new towns. Other styles remain optional.'):
  t('Propose un style de l’atelier. Après validation, il sera disponible en option dans les zones tracées.','Suggest a workshop style. Once approved, it will be optional in the regions you draw.'))
 const list=row(form),select=add(list,'select')
 select.setAttribute('aria-label',label('Architecture'))
 const library=g.designs??[]
 for(const d of library)select.add(new Option(d.name,d.id))
 if(owner)for(const d of Object.values(styles))select.add(new Option(translate(d.name),d.id))
 const status=add(area,'output')
 status.setAttribute('role','status')
 const review=add(area,'div')
 let draft
 // One disposable sample at a time, independent of the player's town.
 async function preview(d){
  const {village}=await import('./village.js')
  if(closed)return
  dispose?.()
  const pane=add(area,'div')
  pane.className='style-sample'
  const head=row(pane)
  add(head,'strong',d.name)
  const scene=add(pane,'div')
  const field={water:new Uint8Array(ids.length),h:new Float32Array(ids.length),cover:new Uint8Array(ids.length)}
  const c={center:[2,47],gridVersion:3,cells:{},field,site:shape(field,defaults),style:d.id,draftDesign:d.parts?d:null}
  const view=village(scene,c,()=>{},true)
  const hub=view.grid.lots[view.grid.hubs[0]]
  for(let x=-1;x<=1;x++)c.cells[view.grid.lotAt(hub.col+x,hub.row).i]={id:'home',h:2,...(x?{}:{porch:1,gap:1})}
  view.redraw();view.focus()
  const camera=view.view()
  view.setView({...camera,zoom:camera.zoom*1.4})
  dispose=()=>{view.dispose();pane.remove();dispose=null}
  action(head,t('Fermer','Close'),dispose).focus()
 }
 function summary(d){
  return d.areas.features.map(f=>{
   const [x,y]=f.geometry.coordinates[0][0]
   return y.toFixed(2)+'°, '+x.toFixed(2)+'°'
  }).join(' / ')
 }
 function reset(){
  const d=library.find(d=>d.id===select.value)
  draft=d?structuredClone(d):newDesign(select.selectedOptions[0].text,styles[select.value])
  update()
 }
 function update(){
  map.textContent=label('Style regions')+' · '+draft.areas.features.length
  for(const b of buttons)b.disabled=!draft.areas.features.length
  info.textContent=summary(draft)||t('Trace au moins une région sur la carte.','Draw at least one region on the map.')
 }
 const map=action(list,label('Style regions'),async()=>{
  const {styleMap}=await import('./styleMap.js')
  if(closed)return
  dispose?.()
  dispose=styleMap(area,draft.areas,current?.center,true,areas=>{draft.areas=areas;update()})
 })
 map.dataset.map=''
 const info=add(form,'small')
 const controls=row(form),buttons=[]
 const optional=t('Publier en option','Publish as option')
 async function publish(state){
  const design=regionalDesign({id:draft.id.slice(7),design:draft})
  if(!design)throw Error('Invalid design')
  delete design.id
  if(owner&&Object.hasOwn(styles,select.value))design.builtIn=select.value
  await result(db.from('plop_styles').insert(owner?{design,state,official:true}:{design}))
  invalidateStyles()
  status.textContent=owner?t('Style publié.','Style published.'):t('Proposition envoyée.','Proposal sent.')
  if(owner)await refresh()
 }
 if(select.length){
  action(controls,t('Aperçu','Preview'),()=>preview(styles[select.value]??draft))
  add(form,'small',t('Seuls le style, son nom et les régions seront transmis.','Only the design, its name and regions will be shared.'))
  buttons.push(action(controls,owner?optional:t('Proposer ce style','Suggest this style'),()=>publish(owner?'option':'pending')))
  if(owner)buttons.push(action(controls,t('Publier par défaut','Publish as default'),()=>publish('default')))
  select.onchange=reset;reset()
 }else{
  list.remove()
  info.textContent=t('Enregistre d’abord un style dans l’atelier.','Save a style in the workshop first.')
 }
 async function refresh(){
  const rows=await result(db.from('plop_styles').select('*').order('changed',{ascending:false}))
  if(closed)return
  review.replaceChildren()
  add(review,'h3',t('Propositions et publications','Submissions and publications'))
  for(const r of rows){
   const d=regionalDesign(r),line=row(review)
   const title=add(line,'strong',d?.name??t('Proposition invalide','Invalid proposal'))
   if(d){
    const {wall,roof,trim}=d.parts?.default??d
    const hex=c=>'#'+c.toString(16).padStart(6,'0')
    title.style.borderLeft='12px solid '+hex(wall)
    title.style.paddingLeft='8px'
    title.style.borderImage='linear-gradient('+[roof,wall,trim].map(hex).join(',')+') 1'
    add(title,'small',' · '+summary(d))
    action(line,t('Aperçu','Preview'),()=>preview(d))
    action(line,t('Voir les zones','View regions'),async()=>{
     const {styleMap}=await import('./styleMap.js')
     if(closed)return
     dispose?.()
     dispose=styleMap(area,d.areas,null,true,null)
    })
   }
   const pending=r.state==='pending'
   add(line,'span',pending?t('À valider','Pending'):r.state==='default'?label('Regional default'):t('En option','Optional'))
   const change=async state=>{
    const table=db.from('plop_styles')
    await result((state?table.update({state}):table.delete()).eq('id',r.id).select('id').single())
    invalidateStyles()
    await refresh()
   }
   if(d&&pending)action(line,optional,()=>change('option'))
   if(d&&r.official)action(line,r.state==='default'?t('Rendre facultatif','Make optional'):t('Définir par défaut','Set as default'),()=>change(r.state==='default'?'option':'default'))
   action(line,pending?t('Refuser','Reject'):t('Retirer','Unpublish'),()=>{
    if(confirm(t('Retirer ce style du Cloud ?','Remove this style from Cloud?')))return change(null)
   })
  }
 }
 if(owner)refresh().catch(()=>{status.textContent=t('Catalogue Cloud indisponible.','Cloud catalogue unavailable.')})
 return ()=>{closed=true;dispose?.()}
}
