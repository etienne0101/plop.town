import {icon} from './hud.js'
import {catalog} from './game.js'
import {channel,pageProperties} from './audience.js'

// Only allow game constants and counters across the analytics boundary.
// Feedback is a separate, explicitly submitted message with a fresh ID.
const key='mapzero.metrics'
const audienceKey='mapzero.audience'
// PostHog sessions need UUIDv7. Keep the random variant and 74 random
// bits from a v4 UUID, replacing only the timestamp and version fields.
function sessionId(time){
 const hex=time.toString(16).padStart(12,'0')
 return hex.slice(0,8)+'-'+hex.slice(8)+'-7'+crypto.randomUUID().slice(15)
}
async function sendBasic(send,source){
 // Never fall back to a direct request to PostHog if the relay is unavailable.
 try{
  await send('/_audience',{method:'POST',credentials:'omit',referrerPolicy:'origin',
   mode:'same-origin',redirect:'error',keepalive:true,headers:{'X-Plop-Source':source}})
 }catch{}
}
const count=n=>Number.isSafeInteger(n)&&n>=0?n:undefined
const terrain=value=>value==='generated'?'generated':'atlas'
const simple=new Set(['save_failed','save_imported','save_exported','workshop_opened','stats_opened',
 'logistics_opened','architecture_changed','camp_expanded','camp_removed','undo','redo','custom_terrain_selected'])
function properties(event,p){
 if(simple.has(event))return {}
 switch(event){
 case 'game_opened':return {returning:!!p.returning,day:count(p.day)}
 case 'day_advanced':return {day:count(p.day),camps:count(p.camps),population:count(p.population)}
 case 'camp_founded':return {terrain:terrain(p.terrain),number:count(p.number)}
 case 'camp_entered':return {terrain:terrain(p.terrain),load_ms:count(p.load_ms),
  source:['new','restore','expand','switch'].includes(p.source)?p.source:'open'}
 case 'terrain_preview':return {terrain:terrain(p.terrain),result:p.result==='ok'?'ok':'blocked'}
 case 'atlas_failed':return {reason:[401,403].includes(p.status)?'authorization':[402,429].includes(p.status)?'quota':'unavailable'}
 case 'save_import_failed':return {reason:p.reason==='storage'?'storage':'invalid'}
 case 'weather_changed':
  if(['clear','rain','snow','clouds','storm','frost','aurora'].includes(p.weather))return {weather:p.weather}
 }
}

export function insights({token,region,language,compact,store,privacy,send=fetch,gameState,
 production=false,search='',referrer='',now=Date.now}){
 const configured=/^phc_[a-zA-Z0-9_-]+$/.test(token)&&['eu','us'].includes(region)
 const canMeasure=configured&&!privacy&&!!globalThis.crypto?.randomUUID
 const id=()=>crypto.randomUUID()
 const pending=new Set(),errors=new Set()
 let user,session,started,last,first,queue=[],timer
 let audience=false,undecided=false
 function message(event,distinct_id,props,time=now()){
  return {uuid:id(),event,timestamp:new Date(time).toISOString(),properties:{
   distinct_id,$geoip_disable:true,$ip:'0.0.0.0',$process_person_profile:false,app:'plop.town',schema_version:2,
   environment:production?'production':'development',language:language==='fr'?'fr':'en',
   layout:compact?'compact':'wide',...props
  }}
 }
 async function post(batch,signal){
  const r=await send('https://'+region+'.i.posthog.com/batch/',{
   method:'POST',body:JSON.stringify({api_key:token,batch}),keepalive:true,credentials:'omit',
   headers:{'Content-Type':'application/json'},referrerPolicy:'no-referrer',signal
  })
  if(!r.ok)throw Object.assign(Error('PostHog'),{permanent:r.status>=400&&r.status<500&&![408,429].includes(r.status)})
 }
 // A single bounded retry reuses event UUIDs and timestamps for deduplication.
 async function deliver(job){
  const controller=new AbortController()
  job.controller=controller
  const timeout=setTimeout(()=>controller.abort(),10000)
  try{
   await post(job.batch,controller.signal)
  }catch(error){
   if(pending.has(job)&&!job.retry&&!error?.permanent){
    job.retry=setTimeout(()=>deliver(job),5000)
    return
   }
  }finally{clearTimeout(timeout)}
  pending.delete(job)
 }
 function flush(){
  clearTimeout(timer);timer=null
  if(!user||!queue.length)return
  const job={batch:queue}
  queue=[]
  if(pending.size>=4)return
  pending.add(job)
  return deliver(job)
 }
 function activity(){
  const time=now()
  if(!session||time<last||time-last>=1800000||time-started>=86400000){
   session=sessionId(time);started=time;first=false;errors.clear()
  }
  last=time
 }
 function enqueue(event,props){
  queue.push(message(event,user,{$session_id:session,session_id:session,...props},last))
  timer??=setTimeout(flush,20000)
  if(queue.length>=24)flush()
 }
 function track(event,props={}){
  if(!user)return
  const safe=properties(event,props)
  if(!safe)return
  activity()
  enqueue(event,safe)
 }
 function reset(){
  user=session=null;queue=[];errors.clear()
  clearTimeout(timer);timer=null
  for(const job of pending){
   clearTimeout(job.retry)
   job.controller.abort()
  }
  pending.clear()
 }
 function start(value,consent){
  user=value
  activity()
  if(consent)enqueue('metrics_enabled',{})
  if(gameState)track('game_opened',gameState())
 }
 function sync(){
  if(!canMeasure)return
  let value
  try{
   value=store.getItem(key)
   undecided=value==null
   audience=production&&store.getItem(audienceKey)==null
  }catch{audience=false}
  if(value===user)return
  reset()
  if(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value))start(value,false)
 }
 sync()
 // Count the document once. Giving consent later cannot retroactively
 // link the opening to gameplay, or add a second page view.
 if(audience&&gameState){
  const source=channel(search,referrer)
  if(user)enqueue('$pageview',{...pageProperties(source),measurement:'consented'})
  else void sendBasic(send,source)
 }
 return {
  configured,canMeasure,enabled:()=>!!user,undecided:()=>undecided,flush,track,
  production,audienceEnabled:()=>audience,
  setAudience(enabled){
   if(!canMeasure||!production)return
   try{
    if(enabled)store.removeItem(audienceKey)
    else store.setItem(audienceKey,'off')
    audience=enabled
   }catch{}
  },
  storageChanged(event){
   if(event.storageArea===store&&(event.key===key||event.key===audienceKey||event.key===null))sync()
  },
  optIn(yes){
   if(!canMeasure||!undecided&&!!user===yes)return
   if(!yes){
    reset()
    try{store.setItem(key,'off');undecided=false}catch{}
    return
   }
   const value=id()
   try{store.setItem(key,value);undecided=false}catch{return}
   start(value,true)
  },
  build(tool,success,day,mode='grid'){
   if(!user||tool!=='remove'&&!Object.hasOwn(catalog,tool))return
   activity()
   const result=success?'ok':'blocked'
   mode=mode==='free'?'free':'grid'
   if(success&&!first&&tool!=='remove'){
    first=true
    enqueue('first_build',{day:count(day),tool,elapsed_ms:count(last-started)})
   }
   const previous=queue.at(-1),p=previous?.properties
   if(previous?.event==='build_action'&&p.$session_id===session&&p.tool===tool&&p.result===result&&p.mode===mode){
    p.count++;return
   }
   enqueue('build_action',{tool,result,mode,count:1})
  },
  exception(source,error){
   if(!user||!['script','promise','workshop','webgl'].includes(source))return
   activity()
   const type=error instanceof TypeError?'TypeError':error instanceof RangeError?'RangeError':
    error instanceof ReferenceError?'ReferenceError':'Error'
   const fingerprint=source+'-'+type
   if(errors.has(fingerprint))return
   errors.add(fingerprint)
   enqueue('$exception',{$exception_list:[{type,value:'Plop Town '+source+' error',
    mechanism:{type:source,handled:source==='workshop'}}],$exception_fingerprint:fingerprint})
  },
  async feedback(kind,text){
   if(!configured||!text.trim()||!['bug','idea'].includes(kind))throw Error('Invalid feedback')
   await post([message(kind==='bug'?'bug_reported':'feature_requested',id(),{message:text.trim().slice(0,1500)})],AbortSignal.timeout(10000))
  }
 }
}

export function syncControls(metrics){
 for(const box of document.querySelectorAll('.metrics-choice input'))box.checked=metrics.enabled()||metrics.undecided()
 for(const button of document.querySelectorAll('.confirm-sharing'))button.hidden=!metrics.undecided()
 for(const box of document.querySelectorAll('.audience-choice input'))box.checked=metrics.audienceEnabled()
}
export function consentControl(container,metrics,language){
 if(!metrics.canMeasure)return
 const label=document.createElement('label'),box=document.createElement('input')
 label.className='metrics-choice'
 // Preselect sharing as a proposal only. Never transmit details until confirmed.
 box.type='checkbox';box.checked=metrics.enabled()||metrics.undecided()
 box.onchange=()=>{
  metrics.optIn(box.checked)
  syncControls(metrics)
 }
 label.append(box,language==='fr'?'Partager mes actions de jeu et les erreurs techniques avec PostHog (identifiant aléatoire).':
  'Share gameplay actions and technical errors with PostHog (random ID).')
 const confirm=document.createElement('button')
 confirm.type='button';confirm.className='confirm-sharing'
 confirm.hidden=!metrics.undecided()
 confirm.textContent=language==='fr'?'Confirmer le partage':'Confirm sharing'
 confirm.onclick=()=>{metrics.optIn(box.checked);syncControls(metrics)}
 container.append(label,confirm)
}

export function feedbackControls(container,metrics,language){
 const t=(fr,en)=>language==='fr'?fr:en
 const bar=document.createElement('div')
 bar.className='feedback-tools'
 bar.innerHTML='<button type="button" data-feedback="bug">'+icon('bug')+t('Signaler un bug','Report a bug')+'</button><button type="button" data-feedback="idea">'+icon('idea')+t('Proposer une idée','Request a feature')+'</button>'
 container.after(bar)
 if(metrics.canMeasure&&metrics.production){
  const label=document.createElement('label'),box=document.createElement('input')
  label.className='audience-choice'
  box.type='checkbox';box.checked=metrics.audienceEnabled()
  box.onchange=()=>{metrics.setAudience(box.checked);syncControls(metrics)}
  label.append(box,t('Compter les ouvertures du jeu et leur provenance dans PostHog. Sans suivi détaillé, chaque ouverture est indépendante.',
   'Count game opens and traffic sources in PostHog. Without detailed tracking, each open is independent.'))
  bar.append(label)
 }
 consentControl(bar,metrics,language)
 for(const button of bar.querySelectorAll('[data-feedback]'))button.onclick=()=>{
  const kind=button.dataset.feedback,modal=document.createElement('dialog')
  modal.className='feedback';modal.setAttribute('aria-labelledby','feedback-title')
  const prompt=kind==='bug'?t('Que s’est-il passé ? Comment le reproduire ?','What happened? How can we reproduce it?'):t('Que veux-tu pouvoir faire ?','What would you like to do?')
  modal.innerHTML=`<form><h1 id="feedback-title">${button.textContent}</h1>
   <label>${prompt}<textarea required maxlength="1500" rows="6" autofocus></textarea></label>
   <small>${metrics.configured?t('PostHog recevra le texte, la langue et le format d’écran. Évite les informations personnelles.','PostHog receives your message, language and screen category. Leave out personal details.'):t('Envoi indisponible. Copie le message pour le partager.','Sending is unavailable. Copy your message to share it.')}</small>
   <p role="status"></p><div><button type="button">${t('Fermer','Close')}</button>
   <button class="gold">${metrics.configured?t('Envoyer','Send'):t('Copier','Copy')}</button></div></form>`
  document.body.append(modal)
  const area=modal.querySelector('textarea'),status=modal.querySelector('p'),submit=modal.querySelector('.gold')
  modal.onclose=()=>modal.remove()
  modal.querySelector('button').onclick=()=>modal.close()
  modal.querySelector('form').onsubmit=async e=>{
   e.preventDefault()
   if(submit.disabled||!area.value.trim())return
   submit.disabled=true;area.readOnly=true
   try{
    if(metrics.configured){
     await metrics.feedback(kind,area.value)
     status.textContent=t('Merci, message envoyé.','Thanks, message sent.')
    }else{
     await navigator.clipboard.writeText(button.textContent+'\n'+area.value)
     status.textContent=t('Copié. Aucun envoi.','Copied. Nothing was sent.')
     submit.disabled=area.readOnly=false
    }
   }catch{
    submit.disabled=area.readOnly=false;area.select()
    status.textContent=t('Échec. Réessaie ou copie ton texte.','Failed. Retry or copy your text.')
   }
  }
  modal.showModal()
 }
}
