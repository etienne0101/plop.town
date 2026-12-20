import {audioChain,maxBytes,warning,normalize} from './soundRules.js'
import {timeline,assemble} from './audioEdit.js'
import {categories,categoryOf} from './toolbox.js'
import {gardens,monuments} from './zones.js'
import {translate} from './i18n.js'
import {icon} from './hud.js'
import {listSounds,result,sounds} from './cloud.js'
import {library,queue,removeTrack} from './soundDraft.js'
import {tr as t} from './cloudPanel.js'

const preset=()=>({trim:1,volume:1,effects:[],intensity:{},target:'some',ids:['pedestrian'],radius:6,falloff:1,time:'any',hours:[[8,12]],population:0,
 monument:false,min:1.4,max:4,priority:0,occasion:1,hourly:true,once:true,limit:0,strokes:[]})
const formats={mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',flac:'audio/flac',webm:'audio/webm'}
const clock=n=>[Math.floor(n),Math.round(n%1*60)].map(x=>String(x).padStart(2,'0')).join(':')
const hour=s=>{const [h,m]=s.split(':');return +h+m/60}
const info=text=>`<details class="tip"><summary aria-label="${t('Explication','More information')}">i</summary><p>${text}</p></details>`
const btn=(id,text,symbol)=>`<button type="button" data-${id}>${symbol?icon(symbol):''}${text}</button>`
const line=(...items)=>'<div class="cloud-row">'+items.join('')+'</div>'
const slider=(key,text,min,max,step=1)=>`<label class="fader">${text}<input type="range" name="${key}" min="${min}" max="${max}" step="${step}"><span></span></label>`
const box=(name,text)=>`<label class="check"><input type="checkbox" name="${name}">${text}</label>`
const head=(name,symbol,help='')=>`<h2>${icon(symbol,21)}${name}${help?info(help):''}</h2>`
const fx=[['soft',t('Étouffé','Muffled')],['warm',t('Chaleur','Warmth')],['clear',t('Clarté','Clarity')],['echo',t('Écho','Echo')]]
const zoom=x=>4*Math.pow(.009,x/100)
const position=z=>100*Math.log(z/4)/Math.log(.009)
const graph=k=>({home:'home',port:'port',marina:'sail',pedestrian:'pedestrian',bridge:'arch',post:'post',quay:'sail'})[k]||categoryOf(k)

export function studio(host,g,camp,owner='fixture'){
 const $=q=>host.querySelector(q)
 host.className='sound-layout'
 host.innerHTML=`<div class="sound-top"><h2>${t('Atelier sonore','Sound studio')}</h2><select aria-label="${t('Bibliothèque','Library')}"></select>${btn('new',t('Nouveau son','New sound'),'plus')}</div><div class="edit"></div>`
 const list=$('select'),key='plop.studio.'+owner
 let rows=[],cleanup,ctx,disposed=false,serial=0
 const context=()=>ctx??=new AudioContext()
 function menu(id){
  list.replaceChildren()
  for(const item of rows)list.add(new Option(item.name||t('Nouveau son','New sound'),item.id,false,item.id===id))
 }
 function open(item){
  cleanup?.()
  if(!item){
   const empty=rows.find(row=>!row.owner&&!row.name&&!row.path)
   if(empty)return open(empty)
   item={id:crypto.randomUUID(),rules:preset(),name:'',published:false}
   rows.unshift(item)
  }
  menu(item.id);sessionStorage.setItem(key,item.id)
  cleanup=edit(item,++serial)
 }
 $('[data-new]').onclick=()=>open()
 list.onchange=()=>open(rows.find(x=>x.id===list.value))
 async function start(){
  let saved=[]
  try{saved=await listSounds()}catch{if(!disposed)$('.edit').textContent=t('Bibliothèque hors ligne','Library offline')}
  const all=await library(owner,saved)
  if(disposed||serial)return
  rows=all;open(rows.find(x=>x.id===sessionStorage.getItem(key))||rows[0])
 }
 start()
 function edit(item,id){
  const r={...preset(),...structuredClone(item.rules)}
  if(!Object.hasOwn(item.rules,'hourly'))r.hourly=false
  r.effects=[...new Set(r.effects.filter(Boolean))]
  const option=(v,text)=>`<option value="${v}">${text}</option>`
  const optional=t('Facultatif','Optional')
  const root=document.createElement('div'),$=q=>root.querySelector(q)
  host.querySelector('.edit').replaceChildren(root)
  root.innerHTML=`<form class="mix">
   <div class="sound-status"><span role="status"></span>${box('publish',t('Diffuser dans le jeu','Play in game'))}${btn('delete',t('Supprimer','Delete'),'remove')}</div>
   <div class="sound-columns"><div>
   <article>${head(t('Enregistrement','Recording'),'audio')}
   <input name="title" class="sound-name" maxlength="120" placeholder="${t('Nom du son','Sound name')}" aria-label="${t('Nom du son','Sound name')}">
   <label class="drop">${icon('upload',23)}<span></span><input type="file" accept=".mp3,.ogg,.wav,.flac,.m4a,.webm"></label>
   <div class="analysis"></div>
   <div class="transport">${btn('preview',t('Écouter','Play'),'play')}${slider('volume',t('Volume','Volume'),0,2,.01)}</div>
   <details class="editor-fold"><summary>${t('Modifier l’audio','Edit audio')}</summary>
    <div class="montage"></div>
    ${head(t('Effets','Effects'),'settings',t('Le volume est équilibré automatiquement. Vous pouvez combiner les effets et ajuster leur intensité pendant l’écoute.','The level is balanced automatically. Combine effects and adjust their strength while listening.'))}
    <div class="fx">${fx.map(([k,name])=>`<div>${btn('fx="'+k+'"',name,k)}${slider(k,name,0,1,.01)}</div>`).join('')}</div>
   </details>
   </article>
   <article>${head(t('Crédits','Credits'),'people')}
    <div class="byline">${[['author',t('Auteur','Author')],['work',t('Œuvre','Work')],['link',t('Lien','Link')]].map(([k,n])=>`<label>${n}<input name="${k}" type="${k==='link'?'url':'text'}" maxlength="${k==='link'?1024:160}" placeholder="${k==='link'?'https://…':optional}"></label>`).join('')}</div>
    ${box('rights',t('Je garantis que ce son est libre de droits ou que je dispose des droits nécessaires à sa diffusion.','I confirm that this recording is royalty-free or that I have the rights to distribute it.'))}
   </article>
   <article>${head(t('Horaires','Schedule'),'day')}
    <div class="periods">${[['any',t('Toujours','Any time'),'timer'],['day',t('Jour','Day'),'day'],['night',t('Nuit','Night'),'moon'],['hours',t('Plages','Custom'),'dawn']].map(([k,n,i])=>btn('time="'+k+'"',n,i)).join('')}</div>
    <div class="hours"><div></div>${btn('add',t('Ajouter une plage','Add time range'),'plus')}</div>
   </article>
   </div><div>
   <article>${head(t('Lieu de diffusion','Sound location'),'district',t('Choisissez les lieux autour desquels le son peut se déclencher. Un seul lieu correspondant suffit.','Choose places where the sound can play. Only one nearby place needs to match.'))}
   <select name="target" aria-label="${t('Lieux','Places')}">${option('some',t('Lieux sélectionnés','Selected places'))+option('all',t('Tous les bâtiments','All buildings'))+option('none',t('Aucun bâtiment requis','No building required'))}</select>
   <details class="picker"><summary></summary><div class="targets"></div></details>
   <div class="distance">${slider('radius',t('Rayon en cases','Radius in tiles'),1,12)}${slider('falloff',t('Atténuation','Falloff'),.25,4,.25)}</div>
   ${line(btn('map',t('Dessiner sur la carte','Draw on map'),'brush'),'<span class="areas"></span>')}
   <details><summary>${t('Autres conditions','Other conditions')}</summary>
    <label>${t('Population minimale','Minimum population')} <input type="number" name="population" min="0" max="10000000"></label>
    ${box('monument',t('Un monument est construit','Town has a monument'))}
   </details>
   </article>
   <article>${head(t('Champ d’écoute','Listening range'),'focus',t('Le son se joue quand la caméra se situe entre les deux poignées.','The sound plays when the camera is between the two handles.'))}
    <div class="altitude"><span>${icon('home')}${t('Dans la rue','Street level')}</span><span>${t('Depuis le ciel','From the sky')}${icon('clouds')}</span></div>
    <div class="dual"><input aria-label="${t('Vue proche','Near view')}" type="range" name="street" min="0" max="100" step=".1"><input aria-label="${t('Vue éloignée','Far view')}" type="range" name="sky" min="0" max="100" step=".1"></div>
   </article>
   <article>${head(t('Déclenchement','Playback'),'timer',t('Une occasion commence quand toutes les conditions sont réunies. Si vous choisissez la deuxième, il faudra quitter la zone ou changer de vue puis revenir.','An opportunity starts when all the conditions are met. If you choose the second, move away or change the view and return before the sound plays.'))}
   ${slider('occasion',t('À quelle occasion ?','Which opportunity?'),1,5)}
   <select name="repeat" aria-label="${t('Fréquence','Frequency')}">${option('hourly',t('Une fois par heure','Once an hour'))+option('once',t('À chaque entrée','On each entry'))+option('loop',t('En boucle','Loop'))}</select>
   ${line('<label>'+t('Pistes simultanées','Simultaneous tracks')+' <select name="limit">'+option(0,t('Sans limite','Unlimited'))+[2,3,4,5].map(n=>option(n,n)).join('')+'</select></label>',info(t('Cette limite inclut le son en cours. Les pistes prioritaires sont jouées en premier.','The limit includes this recording. Higher priority tracks play first.')))}
   ${slider('priority',t('Priorité','Priority'),0,10)}
   </article></div></div></form>`
  const form=$('form'),f=form.elements,status=$('[role=status]'),analysis=$('.analysis'),picker=$('.picker')
  const fileInput=$('[type=file]'),label=$('.drop span'),play=$('[data-preview]')
  let buffer,original,source,chain,playhead,hideMarker,closeMap,pending,version=0,dead=false,deleting=false
  let file=item.file,ext=file?.name.split('.').pop().toLowerCase()
  const live=()=>!disposed&&!dead&&serial===id
  const numbers=['radius','falloff','population','priority','occasion','volume']
  for(const k of numbers)f[k].value=r[k]
  f.title.value=item.name;f.publish.checked=item.published;f.target.value=r.target
  f.rights.checked=!!r.rights;f.monument.checked=r.monument
  f.repeat.value=r.hourly?'hourly':r.once?'once':'loop'
  f.limit.value=Math.min(5,r.limit);f.street.value=position(r.max);f.sky.value=position(r.min)
  for(const k of ['author','work','link'])f[k].value=r[k]||''
  for(const [k] of fx)f[k].value=r.intensity[k]??.7
  const items={...Object.fromEntries(Object.entries(g.catalog).map(([k,v])=>[k,v.name])),...monuments,...gardens}
  const labels={}
  for(const [group,name] of Object.entries(categories)){
   const details=document.createElement('details')
   details.innerHTML='<summary>'+icon(group)+translate(name)+'</summary>'
   for(const [k,title] of [['@'+group,t('Toute la catégorie','Whole category')],...Object.entries(items).filter(([k])=>categoryOf(k)===group)]){
    const l=document.createElement('label'),i=document.createElement('input')
    i.type='checkbox';i.value=k;i.checked=r.ids.includes(k)
    labels[k]=translate(title)
    l.innerHTML=icon(k.startsWith('@')?group:graph(k))
    l.prepend(i);l.append(labels[k]);details.append(l)
    if(i.checked)details.open=true
   }
   $('.targets').append(details)
  }
  function range([a,b]){
   const d=document.createElement('div');d.className='cloud-row'
   d.innerHTML='<input type="time" aria-label="'+t('Début','Start')+'" required value="'+clock(a)+'"> → <input type="time" aria-label="'+t('Fin','End')+'" required value="'+clock(b)+'"><button type="button">×</button>'
   d.lastChild.onclick=()=>{d.remove();if(!$('.hours input'))r.time='any';dirty()}
   $('.hours>div').append(d)
  }
  r.hours.forEach(range)
  $('[data-add]').onclick=()=>{range([14,18]);dirty()}
  for(const b of form.querySelectorAll('[data-time]'))b.onclick=()=>{
   r.time=b.dataset.time;if(!$('.hours input'))range([8,12]);dirty()
  }
  for(const b of form.querySelectorAll('[data-fx]'))b.onclick=()=>{
   const key=b.dataset.fx
   r.effects=r.effects.includes(key)?r.effects.filter(v=>v!==key):[...r.effects,key]
   dirty()
  }
  function sync(){
   for(const k of numbers)r[k]=+f[k].value
   for(const k of ['author','work','link','target'])r[k]=f[k].value.trim()
   r.hourly=f.repeat.value==='hourly';r.once=f.repeat.value!=='loop'
   r.rights=f.rights.checked;r.limit=+f.limit.value;r.monument=f.monument.checked
   r.max=zoom(+f.street.value);r.min=zoom(+f.sky.value)
   $('.dual').style.setProperty('--start',f.street.value+'%')
   $('.dual').style.setProperty('--end',f.sky.value+'%')
   r.ids=[...form.querySelectorAll('.targets input:checked')].map(i=>i.value)
   picker.hidden=r.target!=='some'
   const summary=picker.querySelector('summary')
   summary.innerHTML=r.ids.length?icon(graph(r.ids[0].replace('@',''))):''
   summary.append(r.ids.map(k=>k.startsWith('@')?translate(categories[k.slice(1)]):labels[k]).join(', ')||t('Choisir un lieu','Choose a place'))
   $('.distance').hidden=r.target==='none'
   $('.areas').textContent=r.strokes.length?t('Zone personnalisée','Custom area'):t('Monde entier','Worldwide')
   $('.hours').hidden=r.time!=='hours'
   for(const b of form.querySelectorAll('[data-time]'))b.setAttribute('aria-pressed',r.time===b.dataset.time)
   r.hours=Array.from($('.hours>div').children,d=>[hour(d.firstChild.value),hour(d.children[1].value)])
   for(const b of form.querySelectorAll('[data-fx]')){
    const k=b.dataset.fx,on=r.effects.includes(k)
    r.intensity[k]=+f[k].value
    b.setAttribute('aria-pressed',on);f[k].parentElement.hidden=!on
   }
   for(const input of form.querySelectorAll('.fader input')){
    input.nextSibling.textContent=input.name==='occasion'?t(['','1re','2e','3e','4e','5e'][input.value],['','1st','2nd','3rd','4th','5th'][input.value]):
     input.step==='.01'||input.step==='0.01'?Math.round(input.value*100)+' %':input.value
   }
   chain?.tone();chain?.update(4,1)
   label.textContent=file?.name||(item.path?t('Remplacer le fichier','Replace recording'):t('Importer un son · 10 Mo max.','Choose a file · 10 MB max.'))
   play.disabled=!buffer&&!item.path&&!file
   f.publish.disabled=(!r.rights&&!f.publish.checked)||play.disabled
  }
  function notify(state,path){
   if(path){item.path=path;item.file=file=null;delete item.owner}
   if(!live())return
   status.textContent=({pending:t('Synchronisation…','Syncing…'),saved:t('Enregistré dans le cloud','Saved to cloud'),
    local:t('Brouillon sur cet appareil','Draft on this device'),error:t('Non synchronisé. Modifiez le son pour réessayer.','Not synced. Edit to retry.')})[state]
   if(path)sync()
  }
  function save(){
   if(deleting)return
   const name=f.title.value.trim()
   const ready=!!(name&&(item.path||file)&&(r.rights||item.path&&!file&&!f.publish.checked)&&form.checkValidity()&&
    (r.target!=='some'||r.ids.length)&&(r.time!=='hours'||r.hours.every(([a,b])=>a!==b))&&(!r.link||/^https?:\/\//i.test(r.link)))
   item={...item,owner,name,file,mime:formats[ext],published:f.publish.checked,rules:structuredClone(r),ready}
   rows[rows.findIndex(row=>row.id===item.id)]=item
   if(live())menu(item.id)
   queue(item,notify)
  }
  function dirty(){
   sync()
   if(pending){status.textContent=t('Préparation du son…','Preparing audio…');return}
   save()
  }
  form.onsubmit=e=>e.preventDefault()
  form.oninput=e=>{
   if(e.target===fileInput||e.target.closest('.montage'))return
   if(e.target===f.street)f.street.value=Math.min(+f.street.value,+f.sky.value-.5)
   if(e.target===f.sky)f.sky.value=Math.max(+f.sky.value,+f.street.value+.5)
   if(e.target===f.rights&&!f.rights.checked){
    if(item.published&&item.path){f.rights.checked=true;status.textContent=t('Désactivez la diffusion avant de retirer cette attestation.','Stop publishing before withdrawing this declaration.');return}
    f.publish.checked=false
   }
   dirty()
  }
  $('[data-map]').onclick=async()=>{
   const {paintMap}=await import('./soundPaint.js')
   if(live())closeMap=paintMap(host,camp?.center||[2,46],r.strokes,strokes=>{r.strokes=strokes;dirty()})
  }
  $('[data-delete]').onclick=async()=>{
   if(!confirm(t('Supprimer définitivement ce son ?','Delete this sound permanently?')))return
   deleting=true
   try{
    await removeTrack(item);rows=rows.filter(v=>v.id!==item.id)
    if(live())open(rows[0])
   }catch{deleting=false;notify('error')}
  }
  function stop(){
   if(source){source.onended=null;source.stop();source=null}
   hideMarker?.();hideMarker=null;chain?.release();chain=null
   play.innerHTML=icon('play')+t('Écouter','Play')
  }
  function correction(){
   r.trim=normalize(buffer)
   analysis.textContent=(file?.size>=warning?t('⚠ 3 Mo ou plus. ','⚠ 3 MB or more. '):'')+
    t('Volume équilibré','Level matched')+' · '+(20*Math.log10(r.trim)).toFixed(1)+' dB · '+buffer.duration.toFixed(1)+' s'
  }
  function loaded(decoded){
   original=buffer=decoded
   playhead=timeline($('.montage'),decoded,t,ranges=>{
    stop()
    buffer=assemble(ctx,original,ranges)
    correction()
    const clip=buffer
    pending=async()=>{
     try{
      const {exportClip}=await import('./audioExport.js')
      const media=await exportClip(clip)
      if(clip!==buffer||deleting)return
      file=media;ext=file.name.split('.').pop()
      pending=null;dirty()
     }catch{if(clip===buffer)status.textContent=t('Montage trop long. Raccourcissez la sélection.','Edit too long. Shorten the selection.')}
    }
    pending();dirty()
   },ranges=>listen(assemble(ctx,original,ranges),ranges))
   sync()
  }
  let loading
  function existing(){
   if(!loading)loading=(async()=>{
    const n=version
    const blob=file||await result(sounds().download(item.path))
    const decoded=await context().decodeAudioData(await blob.arrayBuffer())
    if(n===version&&live()){loaded(decoded);analysis.textContent=decoded.duration.toFixed(1)+' s'}
   })().finally(()=>{loading=null})
   return loading
  }
  $('.editor-fold').ontoggle=e=>{
   if(e.target.open&&!buffer&&(item.path||file))existing().catch(()=>{analysis.textContent=t('Enregistrement indisponible','Recording unavailable')})
  }
  fileInput.onchange=async()=>{
   const candidate=fileInput.files[0]
   if(!candidate)return
   const type=candidate.name.split('.').pop().toLowerCase()
   if(!Object.hasOwn(formats,type)||candidate.size>maxBytes){
    analysis.textContent=t('Format invalide ou fichier supérieur à 10 Mo.','Invalid format or file over 10 MB.');fileInput.value='';return
   }
   stop();const n=++version
   analysis.textContent=t('Analyse…','Analyzing…')
   try{
    const decoded=await context().decodeAudioData(await candidate.arrayBuffer())
    if(n!==version||deleting)return
    pending=null;file=candidate;ext=type
    f.rights.checked=f.publish.checked=false
    if(!f.title.value)f.title.value=candidate.name.replace(/\.[^.]+$/,'').slice(0,120)
    loaded(decoded);correction();dirty()
   }catch{analysis.textContent=t('Son illisible','Unreadable audio')}
  }
  async function listen(clip,selection){
   try{
    await context().resume()
    if(!buffer)await existing()
    if(!live())return
    stop()
    source=ctx.createBufferSource();source.buffer=clip||buffer
    chain=audioChain(ctx,source,ctx.destination,r)
    source.onended=stop;source.start()
    play.innerHTML=icon('pause')+t('Arrêter','Stop')
    hideMarker=playhead?.(source.buffer.duration,selection)
   }catch{status.textContent=t('Lecture impossible','Could not play audio')}
  }
  play.onclick=()=>source?stop():listen()
  function space(e){
   if(e.code!=='Space'||e.ctrlKey||e.metaKey||e.altKey||host.querySelector('.sound-map')||
    e.target.closest('input:not([type=range]),select,textarea,summary,[contenteditable]'))return
   e.preventDefault();if(!e.repeat)play.click()
  }
  document.addEventListener('keydown',space)
  sync()
  if(item.owner&&item.ready)save()
  else if(item.owner)notify('local')
  if(file)existing().catch(()=>notify('error'))
  return ()=>{dead=true;document.removeEventListener('keydown',space);stop();closeMap?.()}
 }
 return ()=>{disposed=true;cleanup?.();ctx?.close()}
}
