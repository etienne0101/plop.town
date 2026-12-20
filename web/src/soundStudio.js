import {timeline,assemble} from './audioEdit.js'
import {audioChain,maxBytes,warning,normalize} from './soundRules.js'
import {categories,categoryOf} from './toolbox.js'
import {gardens,monuments} from './zones.js'
import {translate} from './i18n.js'
import {db,listSounds,result,sounds} from './cloud.js'
import {tr as t} from './cloudPanel.js'

const preset=()=>({trim:1,volume:1,effects:['',''],target:'none',ids:[],radius:6,falloff:1,time:'any',hours:[[8,12]],population:0,
 monument:false,min:.036,max:4,priority:0,once:false,limit:0,strokes:[]})
const formats={mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',flac:'audio/flac',webm:'audio/webm'}
const clock=n=>[Math.floor(n),Math.round(n%1*60)].map(x=>String(x).padStart(2,'0')).join(':')
const hour=s=>{const [h,m]=s.split(':');return +h+m/60}

export function studio(host,g,camp){
 const $=q=>host.querySelector(q)
 host.className='sound-layout'
 host.innerHTML='<div class="library"></div><div class="edit"></div>'
 let ctx,source,hideMarker,closeMap,serial=0,disposed=false
 function stop(){source?.stop();source=null;hideMarker?.();hideMarker=null}
 async function library(){
  const rows=await listSounds()
  if(disposed)return
  const menu=$('.library');menu.replaceChildren()
  for(const row of [null,...rows]){
   const b=document.createElement('button')
   b.textContent=row?(row.published?'● ':'○ ')+row.name:t('＋ Nouveau son','＋ New sound')
   b.onclick=()=>{if(!$('[data-edited]')||confirm(t('Abandonner les modifications ?','Discard edits?')))edit(row)}
   menu.append(b)
  }
 }
 function edit(row){
  stop()
  const id=++serial,r=structuredClone(row?.rules||preset())
  let buffer,original,playhead,file,ext,version=0,notice=''
  const effects=[['',t('Original','Original')],['soft',t('Étouffé','Muffled')],['warm',t('Basses chaudes','Warm bass')],['clear',t('Présence','Presence')],['echo',t('Écho','Echo')]]
  const select=(k,title,items,value=r[k])=>`<label>${title} <select name="${k}">${items.map(([v,label])=>`<option value="${v}" ${value===v?'selected':''}>${label}</option>`).join('')}</select></label>`
  const num=(k,label,min,max,step=1)=>`<label>${label} <input required type="number" name="${k}" min="${min}" max="${max}" step="${step}" value="${r[k]}"></label>`
  const check=(k,title,on=r[k])=>`<label><input type="checkbox" name="${k}" ${on?'checked':''}> ${title}</label>`
  const field=(title,html)=>`<fieldset><legend>${title}</legend>${html}</fieldset>`
  const button=(key,title)=>`<button type="button" data-${key}>${title}</button>`
  const rowOf=(...items)=>'<div class="cloud-row">'+items.join('')+'</div>'
  $('.edit').innerHTML='<form>'+field(t('Enregistrement','Recording'),
   rowOf('<input name="title" required maxlength="120" placeholder="'+t('Nom du son','Sound name')+'">','<input type="file" accept=".mp3,.ogg,.wav,.flac,.m4a,.webm">')+
   '<small>'+t('Volume normalisé automatiquement · 10 Mo maximum','Automatic volume normalization · 10 MB maximum')+'</small><output class="analysis"></output>'+
   '<div class="montage"></div>'+
   rowOf(select('first',t('Effet','Effect'),effects,r.effects[0]),select('second',t('Second effet','Second effect'),effects,r.effects[1]),num('volume',t('Volume ×','Level ×'),0,2,.05))+
   rowOf(button('preview',t('Écouter','Preview')),button('stop','Stop')))+
   field(t('Lieu et distance','Place and distance'),select('target',t('Bâtiments','Buildings'),[['none',t('Aucun requis','None required')],['all',t('Tous','All')],['some',t('Choisir…','Choose…')]])+
    '<div class="targets"></div><div class="range">'+rowOf(num('radius',t('Rayon en cases','Radius in tiles'),1,12),num('falloff',t('Atténuation','Falloff'),.25,4,.25))+'</div>'+
    rowOf(num('population',t('Habitants minimum','Minimum residents'),0,10000000),check('monument',t('Monument construit','Completed monument')))+
    rowOf(button('map',t('Peindre la zone','Paint area')),'<span class="areas"></span>'))+
   field(t('Horaires et écoute','Schedule and playback'),
    select('time',t('Période','Period'),[['any',t('Tout le temps','Any time')],['day',t('Jour','Day')],['night',t('Nuit','Night')],['hours',t('Plages horaires','Time ranges')]])+
    '<div class="hours"><div></div>'+button('add',t('Ajouter une plage','Add time range'))+'</div>'+
    rowOf(num('min','Zoom min',.036,4,'any'),num('max','Zoom max',.036,4,'any'),num('priority',t('Priorité','Priority'),0,10))+
    rowOf(check('once',t('Une fois par déclenchement','Once per trigger')),check('cap',t('Limiter les pistes simultanées','Limit simultaneous tracks'),!!r.limit),num('limit',t('Pistes','Tracks'),2,1000)))+
   rowOf(check('publish',t('Publier dans le jeu','Publish in game'),row?.published),'<button class="gold">'+t('Enregistrer','Save')+'</button>',row?button('delete',t('Supprimer','Delete')):'')+
   '<output role="status"></output></form>'
  const form=$('form'),f=form.elements,status=$('output[role]'),analysis=$('.analysis')
  const dirty=()=>form.dataset.edited='true'
  form.oninput=dirty
  f.title.value=row?.name||'';f.title.setAttribute('aria-label',f.title.placeholder)
  f.limit.value=r.limit||2
  const targets=$('.targets')
  const items={...Object.fromEntries(Object.entries(g.catalog).map(([k,v])=>[k,v.name])),...monuments,...gardens}
  for(const [group,name] of Object.entries(categories)){
   const details=document.createElement('details'),summary=document.createElement('summary'),box=document.createElement('div')
   summary.textContent=translate(name);details.append(summary,box);box.className='checks';targets.append(details)
   for(const [k,title] of [['@'+group,t('Toute la catégorie','Entire category')],...Object.entries(items).filter(([k])=>categoryOf(k)===group)]){
    const label=document.createElement('label'),input=document.createElement('input')
    input.type='checkbox';input.value=k;input.checked=r.ids.includes(k)
    if(input.checked)details.open=true
    label.append(input,translate(title));box.append(label)
   }
  }
  function sync(){
   targets.hidden=f.target.value!=='some';$('.range').hidden=f.target.value==='none'
   $('.hours').hidden=f.time.value!=='hours';f.limit.disabled=!f.cap.checked
   $('.areas').textContent=r.strokes.length?r.strokes.length+t(' tracés',' strokes'):t('Monde entier','Worldwide')
  }
  f.target.onchange=f.time.onchange=f.cap.onchange=sync;sync()
  function range([a,b]){
   const d=document.createElement('div');d.className='cloud-row'
   d.innerHTML='<input type="time" required value="'+clock(a)+'"> → <input type="time" required value="'+clock(b)+'"><button type="button">×</button>'
   d.lastChild.onclick=()=>{d.remove();dirty()}
   $('.hours>div').append(d)
  }
  r.hours.forEach(range)
  $('[data-add]').onclick=()=>{range([14,18]);dirty()}
  $('[data-map]').onclick=async()=>{
   const {paintMap}=await import('./soundPaint.js')
   if(serial===id&&!disposed)closeMap=paintMap(host,camp?.center||[2,46],r.strokes,strokes=>{r.strokes=strokes;sync();dirty()})
  }
  const audio=()=>ctx??=new AudioContext()
  function mix(){r.effects=[f.first.value,f.second.value];r.volume=+f.volume.value}
  const upload=$('[type=file]')
  const montage=$('.montage')
  function correction(){
   r.trim=normalize(buffer)
   analysis.textContent=notice+t('Correction ','Adjustment ')+(20*Math.log10(r.trim)).toFixed(1)+' dB'
  }
  function loaded(decoded){
   original=buffer=decoded
   playhead=timeline(montage,original,t,ranges=>{
    stop();buffer=assemble(ctx,original,ranges);correction();dirty()
   },ranges=>listen(assemble(ctx,original,ranges),ranges))
  }
  async function existing(){
   const n=++version
   analysis.textContent=t('Chargement…','Loading…')
   try{
    const decoded=await audio().decodeAudioData(await (await result(sounds().download(row.path))).arrayBuffer())
    if(n!==version||id!==serial||disposed)return
    loaded(decoded);analysis.textContent=''
   }catch{if(n===version)analysis.textContent=t('Chargement impossible','Could not load recording')}
  }
  function loadButton(){
   if(!row)return
   montage.innerHTML=button('load',t('Modifier l’extrait','Edit clip'))
   $('[data-load]').onclick=existing
  }
  loadButton()
  upload.onchange=async()=>{
   stop();const candidate=upload.files[0],n=++version
   file=original=buffer=null;analysis.textContent=notice='';montage.replaceChildren()
   if(!candidate){r.trim=row?.rules.trim??1;loadButton();return}
   ext=candidate.name.split('.').pop().toLowerCase()
   if(!Object.hasOwn(formats,ext)||candidate.size>maxBytes){
    analysis.textContent=t('Format invalide ou fichier supérieur à 10 Mo.','Invalid format or file over 10 MB.');return
   }
   notice=candidate.size>=warning?t('⚠ 3 Mo ou plus, chargement plus long. ','⚠ 3 MB or more, slower to load. '):''
   analysis.textContent=notice+t('Analyse…','Analyzing…')
   try{
    const decoded=await audio().decodeAudioData(await candidate.arrayBuffer())
    if(n!==version||serial!==id||disposed)return
    loaded(decoded);file=candidate;correction()
    if(!f.title.value)f.title.value=candidate.name.replace(/\.[^.]+$/,'').slice(0,120)
   }catch{analysis.textContent=t('Son illisible','Unreadable audio')}
  }
  async function listen(clip,selection){
   try{
    const ready=audio().resume()
    if(!clip&&!buffer&&row&&!upload.files.length)await existing()
    await ready
    if(id!==serial||disposed)return
    if(!buffer)throw Error()
    stop();mix();source=ctx.createBufferSource();source.buffer=clip||buffer
    const chain=audioChain(ctx,source,ctx.destination,r)
    const active=source
    source.onended=()=>{
     if(active===source){hideMarker?.();hideMarker=null;source=null}
     setTimeout(chain.release,240)
    }
    source.start()
    hideMarker=playhead?.(source.buffer.duration,selection)
   }catch{status.textContent=t('Choisis un son lisible','Choose playable audio')}
  }
  $('[data-preview]').onclick=()=>listen()
  $('[data-stop]').onclick=stop
  if(row)$('[data-delete]').onclick=async()=>{
   if(!confirm(t('Supprimer ce son ?','Delete this sound?')))return
   try{
    await result(db.from('plop_sounds').delete().eq('id',row.id).select().single())
    await result(sounds().remove([row.path]));edit();await library()
   }catch{status.textContent=t('Suppression impossible','Could not delete')}
  }
  form.onsubmit=async e=>{
   e.preventDefault();stop();mix()
   for(const key of ['radius','population','falloff','min','max','priority'])r[key]=+f[key].value
   r.once=f.once.checked;r.monument=f.monument.checked;r.limit=f.cap.checked?+f.limit.value:0
   r.time=f.time.value;r.target=f.target.value
   r.ids=[...targets.querySelectorAll(':checked')].map(i=>i.value)
   r.hours=Array.from($('.hours>div').children,d=>[hour(d.firstChild.value),hour(d.children[1].value)])
   if(!file&&(!row||upload.files.length)||r.min>r.max||r.target==='some'&&!r.ids.length||r.time==='hours'&&!r.hours.length||!f.title.value.trim()){
    status.textContent=t('Vérifie le son, les bâtiments, les plages et le zoom.','Check audio, buildings, hours and zoom.');return
   }
   if(form.inert)return
   form.inert=true
   status.textContent=t('Enregistrement…','Saving…')
   let path=row?.path,uploaded=false
   try{
    let media=file
    if(buffer&&buffer!==original){
     const {exportClip}=await import('./audioExport.js')
     media=await exportClip(buffer)
     ext=media.name.split('.').pop()
    }
    if(disposed||serial!==id)return
    if(media){
     path=crypto.randomUUID()+'.'+ext
     await result(sounds().upload(path,media,{contentType:formats[ext]}));uploaded=true
    }
    const record={name:f.title.value.trim(),path,rules:r,published:f.publish.checked}
    const table=db.from('plop_sounds')
    const saved=await result((row?table.update(record).eq('id',row.id):table.insert(record)).select().single())
    uploaded=false
    if(row&&media)await sounds().remove([row.path])
    if(id===serial&&!disposed){edit(saved);$('output[role]').textContent=t('Enregistré','Saved');await library()}
   }catch(error){
    status.textContent=error instanceof RangeError?t('Montage supérieur à 10 Mo. Raccourcissez la sélection.','Edit over 10 MB. Shorten the selection.'):t('Échec de la sauvegarde','Save failed')
    if(uploaded)await sounds().remove([path])
   }finally{form.inert=false}
  }
 }
 edit();library().catch(()=>{$('output[role]').textContent=t('Bibliothèque indisponible','Library unavailable')})
 return ()=>{disposed=true;serial++;stop();closeMap?.();ctx?.close()}
}
