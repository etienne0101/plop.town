import {label as t} from './labels.js'
import {translate} from './i18n.js'
import {styles} from './styles.js'
import {newDesign,materialColor,choices,ranges,colors,settingsFor,variantAt,addVariant,maxVariants} from './designs.js'
import {shops} from './commerce.js'
import {catalog} from './game.js'
import {monuments} from './zones.js'
import css from './styleEditor.css?inline'

const groups=[
 ['Facade',['kind','wall','trim','shutters']],
 ['Roof',['roofType','roof','rise','dormers','chimney']],
 ['Windows',['windows','frames','width','height','lintel','lintelColor','thickness']],
 ['Entrance',['doorType','door','doorWidth']],
 ['Gardens',['frontGarden','backGarden','gardenTrees']]
]
const names={frontGarden:'Front garden',backGarden:'Back garden',gardenTrees:'Garden trees',towerType:'Bell towers',dormers:'Dormers',doubleDormers:'Double dormers',kind:'Material',wall:'Wall colour',trim:'Woodwork',shutters:'Shutters',roofType:'Roof shape',roof:'Roof colour',rise:'Pitch',chimney:'Chimney',
 windows:'Window type',frames:'Window frames',width:'Window width',height:'Window height',lintel:'Lintel',lintelColor:'Stone trim',thickness:'Trim thickness',doorType:'Door type',door:'Door colour',doorWidth:'Door width'}
const titles={square:'Square towers',spire:'Spires',lantern:'Lanterns',mansard:'Mansard',flat:'Flat',lime:'Render',stone:'Stone',brick:'Brick',board:'Clapboard',log:'Logs',frame:'Half-timbering',classic:'Divided lights',clear:'Single pane',sliding:'Sliding',tall:'Tall',wide:'Picture window',panel:'Panelled',double:'Double',glass:'Glazed',arched:'Arched',plain:'None',timber:'Timber',pediment:'Pediment',gable:'Gable',hip:'Hip'}
const buildings=['home','manor','castle','fortress','college','school','library','saw','paper','kiln','iron',...Object.keys(shops)]
const planTypes={University:'college',Manor:'manor',Castle:'castle',Fortress:'fortress','Multi-story shops':'bakery','Market square':'market'}
const ranks=['Emerging','Established','Prestigious']
const silhouettes={
 gable:'M3 22 22 5 41 22H37L22 10 7 22Z',
 hip:'M2 22 14 7H30L42 22H2ZM14 7 10 22M30 7 34 22',
 mansard:'M3 22 8 9 22 5 36 9 41 22H3ZM8 9H36M11 22V16L15 13 19 16V22M25 22V16L29 13 33 16V22',
 flat:'M3 13H41V22H3ZM3 17H41'
}
const hex=value=>'#'+value.toString(16).padStart(6,'0')
function field(key,value){
 const title=t(names[key])
 const wrap=el=>`<label class="design-row"><span>${title}</span>${el}</label>`
 const data='data-part="'+key+'"'
 if(key==='roofType')return `<div class="roof-shapes" role="group" aria-label="${title}">${choices.roofType.map(v=>
  `<button data-roof="${v}" aria-pressed="${value===v}"><svg viewBox="0 0 44 27" aria-hidden="true"><path d="${silhouettes[v]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>${t(titles[v])}</button>`).join('')}</div>`
 if(colors.includes(key))return wrap(`<input ${data} type="color" value="${hex(value)}">`)
 if(choices[key])return `<div class="design-choice"><span>${title}</span><div><button data-step="-1" aria-label="${t('Previous')} · ${title}">‹</button>
 <select aria-label="${title}" ${data}>${choices[key].map(v=>`<option value="${v}" ${v===value?'selected':''}>${t(titles[v])}</option>`).join('')}</select>
 <button data-step="1" aria-label="${t('Next')} · ${title}">›</button></div></div>`
 if(ranges[key]){
  const [min,max]=ranges[key]
  return wrap(`<input ${data} type="range" min="${min}" max="${max}" step=".005" value="${value}">`)
 }
 return wrap(`<input ${data} type="checkbox" ${value?'checked':''}>`)
}

export function styleEditor(root,camp,view,palette,plan,reset,ctx,floorState){
 let variant=0,tier=-1,subject='home'
 let draft,section=0,timer,mapDispose,mapToken=0,scope='default',saved=ctx.designs.slice(),oldPlan,oldStyle,original
 const style=document.createElement('style')
 style.textContent=css
 root.append(style)
 const panel=document.createElement('div')
 panel.className='design-panel'
 panel.translate=false
 panel.hidden=true
 const camera=document.createElement('div')
 camera.className='design-camera'
 camera.hidden=true
 camera.innerHTML=`<button data-turn="left" aria-label="${t('Rotate left')}">↶</button><button data-turn="center">${t('Center view')}</button><button data-turn="right" aria-label="${t('Rotate right')}">↷</button>`
 camera.onclick=e=>{
  const dir=e.target.dataset.turn
  if(dir==='center')view.focus()
  else if(dir)view.cameraStep(dir)
 }
 root.append(panel,camera)
 const $=s=>panel.querySelector(s)
 const start=root.querySelector('[data-design]')
 function dirty(){
  root.dataset.edited='true'
  $('output').textContent=''
 }
 function draw(){
  clearTimeout(timer)
  camp.draftDesign=sampleStyle()
  view.redraw()
 }
 function updateLibrary(){
  for(const option of [...palette.options])if(option.value.startsWith('custom-'))option.remove()
  for(const d of saved)palette.add(new Option(d.name,d.id))
 }
 const current=()=>variantAt(draft,variant)
 const settings=()=>settingsFor(current(),scope,tier)
 // A focused preview is independent of the actual lot's renown and seed.
 function sampleStyle(){
  const p=settings()
  return {id:draft.id,name:draft.name,parts:{default:p,[subject]:p}}
 }
 function overrides(create=false){
  const v=current()
  if(tier<0)return v.parts
  if(create)return (v.levels??={})[tier]??={}
  return v.levels?.[tier]
 }
 function fields(){
  const part=settings()
  const monument=Object.hasOwn(monuments,subject)
  let list=groups[section][1]
  if(monument)list=section===0?['wall','trim','lintelColor']:subject==='cathedral'?['towerType','roof','dormers']:['roof']
  else if(part.roofType==='flat')list=list.filter(k=>k!=='dormers'&&k!=='rise')
  if(part.dormers&&list.includes('dormers')){
   list=list.slice();list.splice(list.indexOf('dormers')+1,0,'doubleDormers')
  }
  const count=1+(draft.variants?.length??0)
  $('.design-variants').innerHTML='<span>'+t('Variant')+'</span>'+Array.from({length:count},(_,i)=>{
   const p=settingsFor(variantAt(draft,i),scope,tier)
   return `<button data-variant="${i}" aria-label="${t('Variant')} ${i+1}" aria-pressed="${i===variant}"><i style="background:linear-gradient(135deg,${hex(p.wall)} 50%,${hex(p.roof)} 50%)"></i>${i+1}</button>`
  }).join('')+(count<maxVariants?`<button data-add aria-label="${t('Add variant')}" title="${t('Add variant')}">+</button>`:'')
  $('[data-drop]').hidden=variant===0
  $('[data-all]').checked=scope==='default'
  $('[data-scope]').hidden=scope==='default'
  $('[data-scope]').value=subject
  for(const b of panel.querySelectorAll('[data-tier]'))b.setAttribute('aria-pressed',String(tier===+b.dataset.tier))
  if(monument)root.querySelector('.floor-controls').hidden=true
  $('.design-fields').innerHTML=list.map(k=>field(k,part[k]??({frontGarden:0,backGarden:.6,gardenTrees:true})[k])).join('')
  for(const b of panel.querySelectorAll('[data-section]')){
   b.hidden=monument&&+b.dataset.section>1
   b.setAttribute('aria-pressed',String(+b.dataset.section===section))
  }
  $('[data-inherit]').hidden=(scope==='default'&&tier<0)||!overrides()?.[scope]
  $('[data-inherit]').textContent=t(tier<0?'Restore shared settings':'Restore automatic details')
  const n=draft.areas.features.length
  $('[data-map]').textContent=n?t('Style regions')+' · '+n:t('Choose a region')
 }
 function display(){
  panel.innerHTML=`<div class="design-title"><b>${t('Style editor')}</b><button data-back>${t('Back to plans')}</button></div>
  <div class="design-scroll">
   <details data-library><summary>${t('My styles')}<strong></strong></summary>
    <input type="search" data-search placeholder="${t('Search styles')}" aria-label="${t('Search styles')}">
    <div class="style-list"></div></details>
   <div class="design-name">
    <input data-name maxlength="48" placeholder="${t('Style name')}" aria-label="${t('Style name')}"></div>
   ${saved.some(d=>d.id===draft.id)?`<button data-delete-style>${t('Delete style')}</button>`:''}
   <div class="design-pair"><button data-map></button>
    <label class="scope-all"><input type="checkbox" data-all>${t('All buildings')}</label></div>
   <select data-scope aria-label="${t('Edit for')}"></select>
   <div class="design-variants"></div>
   <small>${t('Variants alternate between buildings.')}</small>
   <div class="district-title">${t('District renown')}</div>
   <div class="design-tiers" role="group" aria-label="${t('District renown')}">
    ${['Base style',...ranks].map((key,i)=>`<button data-tier="${i-1}" title="${['','0–34','35–59','60–100'][i]}">
     <svg viewBox="0 0 32 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
     <path d="${['M5 12 16 3 27 12H24V21H8V12Z M14 21V14H18V21','M3 21H29 M6 21V13L12 8 18 13V21 M18 15H26V21 M10 21V16H14V21','M3 21H29 M5 21V6H17V21 M17 10H26V21 M8 10H14 M8 14H14 M20 14H23 M10 21V18H12V21','M2 21H30 M5 21V9H27V21 M3 9 16 2 29 9Z M10 12V19 M16 12V19 M22 12V19'][i]}"/></svg>
     ${t(key)}</button>`).join('')}
   </div>
   <small>${t('Details adapt to district renown.')}</small>
   <div class="design-tabs">${groups.map(([title],i)=>`<button data-section="${i}">${t(title)}</button>`).join('')}</div>
   <div class="design-fields"></div>
   <button data-drop>${t('Delete variant')}</button>
   <button data-inherit>${t('Restore shared settings')}</button>
  </div>
  <div class="design-save"><output role="status"></output><button class="gold" data-save>${t('Save style')}</button>${ctx.canApply?`<button data-apply>${t('Save and apply')}</button>`:''}</div>`
  const library=$('.style-list')
  $('[data-library] strong').textContent=saved.find(d=>d.id===draft.id)?.name??t('New style')
  function choice(id,name,p){
   const button=document.createElement('button')
   button.dataset.styleId=id
   button.setAttribute('aria-pressed',String(id===draft.id))
   if(p)for(const key of ['wall','roof','trim']){
    const dot=document.createElement('i')
    dot.style.background=hex(materialColor(key,p[key]))
    button.append(dot)
   }
   button.append(document.createTextNode(id==='paris'?name+' · Paris':name))
   library.append(button)
  }
  choice('blank','+ '+t('Blank style'))
  for(const d of saved)choice(d.id,d.name,d.parts.default)
  const title=document.createElement('b')
  title.textContent=t('Regional styles')
  library.append(title)
  for(const [id,p] of Object.entries(styles))choice(id,p.name,p)
  $('[data-library]').ontoggle=e=>{if(e.target.open)$('[data-search]').focus({preventScroll:true})}
  $('[data-name]').value=draft.name
  const select=$('[data-scope]')
  for(const id of buildings)select.add(new Option(translate(catalog[id].name),id))
  const other=document.createElement('optgroup')
  other.label=t('Monuments')
  for(const [id,title] of Object.entries(monuments))other.append(new Option(translate(title),id))
  select.append(other);select.value=scope
  fields()
 }
 function preview(){
  const id=subject
  const special={castle:'Castle',fortress:'Fortress',college:'University',manor:'Manor'}
  camp.draftDesign=sampleStyle()
  camp.style=draft.id
  // Keep the workshop footprint when editing a house, including user edits.
  if(id===original.id&&original.editable){
   plan.value=oldPlan
   for(const k in camp.cells)delete camp.cells[k]
   Object.assign(camp.cells,structuredClone(original.cells))
   Object.assign(camp,original.scene,{zones:structuredClone(original.scene.zones),previewBuilding:id})
   floorState();view.refresh();view.redraw();view.focus()
   return
  }
  plan.value=Object.hasOwn(monuments,id)?id:special[id]??'House'
  if(Object.hasOwn(monuments,id))root.querySelector('.footprint').value='5x5'
  reset(plan.value==='House'?id:null)
 }
 function open(record){
  clearTimeout(timer)
  draft=record?structuredClone(record):newDesign(t('My style')+' '+(saved.length+1))
  scope='default';section=0;variant=0;tier=-1;subject=original.id
  root.classList.add('designing')
  panel.hidden=camera.hidden=false
  delete root.dataset.edited
  display();preview()
 }
 const discard=()=>!root.dataset.edited||confirm(t('Discard unsaved style changes?'))
 function leave(){
  if(!discard())return
  clearTimeout(timer);mapToken++;mapDispose?.()
  delete root.dataset.edited
  delete camp.draftDesign
  root.classList.remove('designing')
  panel.hidden=camera.hidden=true
  camp.style=palette.value=oldStyle;plan.value=oldPlan
  for(const k in camp.cells)delete camp.cells[k]
  Object.assign(camp.cells,original.cells)
  Object.assign(camp,original.scene)
  root.querySelector('.footprint').hidden=original.sizeHidden
  root.querySelector('.footprint').value=original.size
  root.querySelector('.notes').textContent=original.help
  floorState();view.refresh();view.redraw();view.setView(original.view)
  start.focus()
 }
 start.onclick=()=>{
  oldPlan=plan.value;oldStyle=palette.value
  const size=root.querySelector('.footprint')
  original={cells:{...camp.cells},scene:{zones:camp.zones,pop:camp.pop,demo:camp.demo,previewBuilding:null},sizeHidden:size.hidden,size:size.value,help:root.querySelector('.notes').textContent,view:view.view()}
  const cells=Object.values(original.cells)
  original.id=planTypes[oldPlan]??(monuments[oldPlan]?oldPlan:'home')
  original.editable=cells.length>0&&!camp.demo&&cells.some(cell=>cell.id===original.id)
  original.cells=structuredClone(camp.cells)
  const current=saved.find(d=>d.id===oldStyle)
  open(current??newDesign(t('My style')+' '+(saved.length+1),styles[oldStyle]))
 }
 function change(k,value){
  const p=overrides(true)[scope]??={}
  p[k]=colors.includes(k)?materialColor(k,value):value
  $('[data-inherit]').hidden=scope==='default'&&tier<0
  dirty()
  clearTimeout(timer)
  timer=setTimeout(draw,colors.includes(k)||ranges[k]?50:0)
 }
 panel.oninput=e=>{
  const input=e.target,k=input.dataset.part
  if(input.matches('[data-search]')){
   const query=input.value.trim().toLocaleLowerCase()
   for(const b of panel.querySelectorAll('[data-style-id]'))b.hidden=!(b.textContent+' '+b.dataset.styleId).toLocaleLowerCase().includes(query)
   return
  }
  if(input.matches('[data-name]')){draft.name=input.value;dirty();return}
  if(k)change(k,input.type==='checkbox'?input.checked:colors.includes(k)?parseInt(input.value.slice(1),16):ranges[k]?input.valueAsNumber:input.value)
 }
 panel.onchange=e=>{
  const el=e.target
  if(el.matches('[data-all],[data-scope]')){
   const previous=subject
   if(el.matches('[data-all]')){
    scope=el.checked?'default':subject
    if(el.checked)subject=original.id
   }else subject=scope=el.value
   if(monuments[subject]&&section>1)section=0
   fields()
   if(subject!==previous)preview()
   else draw()
  }
  if(el.matches('[data-part=dormers]')){fields();$('[data-part=dormers]').focus({preventScroll:true})}
  if(el.type==='color')el.value=hex(settings()[el.dataset.part])
  if(el.matches('[data-part=wall],[data-part=roof]')){
   const p=settings()
   $('[data-variant="'+variant+'"] i').style.background='linear-gradient(135deg,'+hex(p.wall)+' 50%,'+hex(p.roof)+' 50%)'
  }
 }
 panel.onclick=async e=>{
  const button=e.target.closest('button')
  if(!button)return
  const action=button.dataset
  if(action.styleId!=null){
   const id=action.styleId
   if(!discard())return
   open(saved.find(d=>d.id===id)??newDesign(t('My style')+' '+(saved.length+1),styles[id]))
   return
  }
  if(action.tier!=null){tier=+action.tier;fields();draw()}
  if(action.deleteStyle!=null){
   if(!confirm(t('Delete this style? Towns using it will revert to their local style.')))return
   if(!ctx.deleteDesign(draft.id)){$('output').textContent=t('Style could not be deleted.');return}
   saved=ctx.designs.slice()
   updateLibrary()
   if(oldStyle===draft.id)oldStyle=styles[ctx.style]?ctx.style:palette.options[0].value
   open()
   return
  }
  if(action.roof){change('roofType',action.roof);fields();$('[data-roof='+action.roof+']').focus()}
  if(action.variant!=null||action.add!=null||action.drop!=null){
   if(action.add!=null){variant=addVariant(draft,variant);dirty()}
   else if(action.drop!=null){
    if(!confirm(t('Delete this variant?')))return
    draft.variants.splice(variant-1,1);variant--;dirty()
   }else variant=+action.variant
   fields();draw()
   $('[data-variant="'+variant+'"]').focus({preventScroll:true})
  }
  if(action.step){
   const el=button.parentNode.querySelector('select')
   el.selectedIndex=(el.selectedIndex+el.length+Number(action.step))%el.length
   el.dispatchEvent(new Event('input',{bubbles:true}))
  }
  if(action.section!=null){
   section=+action.section;fields()
   const tabs=$('.design-tabs'),scroll=$('.design-scroll')
   if($('.design-fields').getBoundingClientRect().bottom>scroll.getBoundingClientRect().bottom)
    scroll.scrollTop+=tabs.getBoundingClientRect().top-scroll.getBoundingClientRect().top
  }
  if(action.inherit!=null){delete overrides()[scope];fields();dirty();draw()}
  if(action.back!=null)leave()
  if(action.map!=null){
   const token=++mapToken
   button.disabled=true
   try{
    const {styleMap}=await import('./styleMap.js')
    if(!root.isConnected||token!==mapToken)return
    mapDispose=styleMap(root,draft.areas,ctx.center,ctx.offline,areas=>{draft.areas=areas;fields();dirty();button.focus()})
   }catch{root.querySelector('.design-map')?.remove();$('output').textContent=t('Map unavailable')}
   finally{button.disabled=false}
  }
  if(action.save!=null||action.apply!=null){
   if(!draft.name.trim()){$('[data-name]').focus();$('output').textContent=t('Enter a style name.');return}
   const record=structuredClone(draft)
   record.name=record.name.trim()
   const apply=action.apply!=null
   const result=ctx.saveDesign(record,apply)
   if(!result.saved){
    const status=$('output')
    status.textContent=t('Style could not be saved.')
    if(result.exportCopy){
     status.textContent=t('Another tab changed the game. This style is unsaved.')+' '
     const backup=document.createElement('button')
     backup.type='button'
     backup.dataset.exportStyle=''
     backup.textContent=t('Export game with this style')
     backup.onclick=result.exportCopy
     status.append(backup)
    }
    return
   }
   saved=[record,...saved.filter(d=>d.id!==record.id)]
   oldStyle=record.id
   delete root.dataset.edited
   updateLibrary();display()
   $('output').textContent=t(apply?'Style applied to this town.':'Style saved in this browser.')
  }
 }
 return ()=>{mapToken++;clearTimeout(timer);mapDispose?.()}
}
