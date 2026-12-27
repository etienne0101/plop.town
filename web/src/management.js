import {localNames,setLocalNames} from './streetNames.js'
import {calendar} from './solar.js'
import {cityName,language,label as t} from './labels.js'
import {icon} from './hud.js'
import {feedbackControls} from './insights.js'
import {statistics} from './stats.js'
import {population} from './game.js'
import './management.css'

const tabs=[
 ['general','grid','General'],['settings','settings','Game settings'],
 ...(import.meta.env.VITE_SUPABASE_URL?[['cloud','clouds','Cloud']]:[]),
 ['city','stats','Town stats'],['empire','monument','My empire stats'],
 ['connections','network','Connections'],['workshop','studio','Workshop'],['gameplay','nav','Gameplay'],
]
function general(host,ctx){
 host.innerHTML=`<div class="desk-columns">
  <div><a class="about-link" href="${language==='fr'?'/fr':''}/about/">${language==='fr'?'À propos de':'About'} Plop Town ↗</a><h2>${icon('back')}${t('Language')}</h2>
   <div id="language">${[['en','English'],['fr','Français']].map(([id,title])=>`<button lang="${id}" data-lang="${id}" aria-pressed="${id===language}">${title}</button>`).join('')}</div>
   <h2>${icon('buildings')}${t('Saved game')}</h2>
   <div class="save-tools" translate="no"><button id="export">${icon('download')}${t('Export game')}</button>
    <button data-act="restore">${icon('upload')}${t('Open a save')}</button></div>
   ${ctx.atlasHelp}
   <nav>${ctx.guideLink}<a href="${language==='fr'?'/fr':''}/roadmap/">${t('Roadmap')}</a><a href="${language==='fr'?'/fr':''}/updates/">${t('What’s new')}</a><a href="${language==='fr'?'/fr':''}/technical/">${t('Technical specifications')}</a></nav>
  </div>
  <div><h2>${icon('post')}${t('Feedback')}</h2>
   <div class="news"><h2>${icon('day')}${t('News')}</h2>
    <p>${t('Get notified about new features. No spam, promise.')}</p>
    <button type="button" disabled>${t('Subscribe')} <small>${t('Soon')}</small></button></div>
  </div></div>`
 for(const button of host.querySelectorAll('[data-lang]'))button.onclick=()=>{
  if(button.dataset.lang!==language&&!ctx.languageChanged(button.dataset.lang))alert(ctx.saveError())
 }
 host.querySelector('#export').onclick=ctx.download
 if(ctx.resumeDamagedLocal){
  const button=document.createElement('button')
  button.type='button';button.textContent=language==='fr'?'Continuer la partie affichée':'Continue the displayed game'
  button.onclick=()=>{if(ctx.resumeDamagedLocal()){button.remove();ctx.resumeDamagedLocal=null}}
  host.querySelector('.save-tools').append(button)
 }
 if(ctx.recoverLocalCopy){
  const button=document.createElement('button')
  button.type='button';button.textContent=language==='fr'?'Ouvrir la copie locale conservée':'Open the preserved local copy'
  button.onclick=ctx.recoverLocalCopy
  host.querySelector('.save-tools').append(button)
 }
 if(import.meta.env.VITE_SUPABASE_URL)import('./cloud.js').then(async({db,result})=>{
  if(!(await result(db.auth.getSession())).session||!await result(db.rpc('plop_admin'))||!host.isConnected)return
  const tools=host.querySelector('.save-tools'),backup=document.createElement('details')
  backup.innerHTML='<summary>'+(language==='fr'?'Copies de secours':'Backup files')+'</summary>'
  const button=document.createElement('button')
  button.className='gold'
  button.textContent=language==='fr'?'Sauvegardes cloud':'Cloud saves'
  button.onclick=()=>{sessionStorage.setItem('plop.panel','0');document.querySelector('#tab-cloud').click()}
  tools.before(button,backup);backup.append(tools)
 }).catch(()=>{})
 if(ctx.forget){
  const button=document.createElement('button')
  button.textContent=t('Forget MapTiler key')
  button.onclick=()=>{ctx.forget();button.remove();ctx.forget=null}
  host.querySelector('.save-tools').after(button)
 }
 feedbackControls(host.querySelector('.news').previousElementSibling,ctx.metrics,language)
 const choice=host.querySelector('.feedback-tools label')
 if(choice)choice.insertAdjacentHTML('beforebegin','<h2>'+icon('settings')+t('Privacy')+' · PostHog</h2>')
}
function gameplay(host,g,current,ctx){
 host.innerHTML=`<div class="desk-columns"><div>
  ${ctx.sun?`<label class="sun-option">${icon('day')}${t('Day and night cycle')}<input type="checkbox" name="solarCycle" ${g.solarCycle?'checked':''}></label>
   <details class="info"><summary aria-label="${t('More information')}">i</summary><p>${t('Sunlight follows local solar time. Next day advances the season by one day.')}</p></details>`:''}
  <label class="sun-option">${icon('nav')}${t('Street names as written locally')}<input type="checkbox" name="localNames" ${localNames()?'checked':''}></label>
   <details class="info"><summary aria-label="${t('More information')}">i</summary><p>${t('New streets take the names of real streets nearby, in the local language and alphabet. Turn this off to read them in your language when the map has a translation.')}</p></details>
  ${current?`<h2>${icon('district')}${ctx.esc(cityName(current))} · ${ctx.num(current.site.area)} km²</h2>${ctx.expand()}${ctx.projects()}`:''}
  <h2>${icon('buildings')}${t('My towns')}</h2>
  ${g.camps.map((c,i)=>`<button class="visit" data-act="camp:${i}" ${current===c?'disabled':''}>${ctx.esc(cityName(c))} <span>${icon('people',16)} ${ctx.num(c.pop)} ↗</span></button>`).join('')}
  </div><div><h2>${icon('nav')}${t('Controls')}</h2>
  ${[['C','Center view'],['Q','Next district'],['T','Town'],['A / D','Rotate'],['+ / −','Zoom'],['Ctrl / ⌘ Z','Undo']].map(([key,title])=>`<div class="shortcut">${t(title)}<kbd>${key}</kbd></div>`).join('')}
  <p>${language==='fr'?'Pour regarder par une fenêtre, choisis Explorer (Échap), puis touche une façade. Fais glisser pour regarder autour de toi.':'To look through a window, choose Explore (Esc), then tap a facade. Drag to look around.'}</p>
  <nav>${ctx.guide}</nav></div></div>`
 if(ctx.sun)host.querySelector('[name=solarCycle]').onchange=e=>ctx.sun(e.target.checked)
 host.querySelector('[name=localNames]').onchange=e=>setLocalNames(e.target.checked)
}

export function management(root,g,current,initial,ctx){
 if(root.open)return
 // One history entry for the whole desk, including map inspection.
 const mark=()=>history.pushState({...history.state,plopDesk:true},'')
 if(!history.state?.plopDesk)mark()
 function previous(){
  if(!root.open||history.state?.plopDesk)return
  if(discard()){release();root.close()}
  else mark()
 }
 window.addEventListener('popstate',previous)
 const {esc,num,metrics}=ctx
 const available=tabs.filter(([id])=>id!=='city'||current)
 const title=t('Management')
 root.className='management'
 root.setAttribute('aria-label',title)
 root.innerHTML=`<div class="desk-top">
  <strong><img src="/house.svg" width="32" height="32" alt=""><img class="wordmark" src="/plop-town.svg" width="180" height="41" alt="Plop Town"></strong>
  <span>${title}</span><i></i>
  <span class="dateline">${calendar(g,language)} · ${esc(current?cityName(current):t('My empire'))} ${icon('people',16)} ${num(current?.pop??population(g))}</span>
  <button id="close" aria-label="${t('Return to game')}">${t('Return to game')}${icon('close',19)}</button></div>
  <div class="desk-tabs" role="tablist" aria-label="${title}">${available.map(([id,graph,name])=>`<button role="tab" id="tab-${id}" aria-controls="desk-panel" data-tab="${id}">${icon(graph)}${t(name)}</button>`).join('')}</div>
  <div id="desk-panel" role="tabpanel" tabindex="0"></div>`
 const panel=root.querySelector('#desk-panel'),buttons=[...root.querySelectorAll('[role=tab]')]
 let dispose,active,inspector
 function inspect(button){
  const scroll=panel.scrollTop
  const side=document.createElement('div')
  side.className='indicator-bar'
  side.innerHTML='<div><strong>'+t('Indicators')+'</strong><button class="exit-indicators" aria-label="'+t('Close map')+'">'+icon('close',18)+'</button></div>'+
   '<nav></nav><div class="indicator-scale">'+t('Low')+'<i></i>'+t('High')+'</div><button class="back-stats">← '+t('Back to stats')+'</button>'
  const nav=side.querySelector('nav')
  function choose(id){
   side.dataset.mode=id
   ctx.activity.overlay(id)
   for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.indicator===id))
  }
  for(const b of button.parentElement.children){
   const item=b.cloneNode(true)
   item.dataset.indicator=b.dataset.map
   item.removeAttribute('data-map')
   item.lastChild.textContent=item.lastChild.textContent.replace(' ↗','')
   item.onclick=()=>choose(item.dataset.indicator)
   nav.append(item)
  }
  const escape=e=>{if(e.key==='Escape'){e.preventDefault();close()}}
  inspector=()=>{
   document.removeEventListener('keydown',escape)
   ctx.activity.overlay('')
   root.classList.remove('inspecting')
   root.setAttribute('aria-label',title)
   side.remove()
   inspector=null
  }
  side.querySelector('.exit-indicators').onclick=close
  side.querySelector('.back-stats').onclick=()=>{
   inspector()
   root.close();root.showModal()
   panel.scrollTop=scroll
   button.focus({preventScroll:true})
  }
  // Let pointer and touch gestures reach the map while preserving the report.
  root.append(side)
  root.classList.add('inspecting')
  root.setAttribute('aria-label',t('Indicators'))
  root.close();root.show()
  choose(button.dataset.map)
  nav.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  document.addEventListener('keydown',escape)
 }
 function release(){
  inspector?.()
  dispose?.();dispose=null
  panel.replaceChildren()
 }
 function discard(){
  if(panel.querySelector('.studio[data-edited]'))return confirm(t('Discard unsaved style changes?'))
  const settings=panel.querySelector('form.rules[data-edited]')
  return !settings||settings.flush()
 }
 function close(){
  if(!discard())return
  release()
  root.close()
 }
 root.querySelector('#close').onclick=close
 root.oncancel=e=>{e.preventDefault();close()}
 root.onclose=()=>{
  if(root.open)return
  window.removeEventListener('popstate',previous)
  if(history.state?.plopDesk)history.back()
  release()
  root.className='';root.removeAttribute('aria-label');root.replaceChildren()
  root.onclose=root.oncancel=root.onclick=null
 }
 root.onclick=e=>{
  const act=e.target.closest('[data-act]')?.dataset.act
  if(act==='expand'||act?.startsWith('promoteDistrict:')||act?.startsWith('camp:'))close()
 }
 panel.addEventListener('click',e=>{
  if(!e.target.closest('[data-advance]'))return
  const y=panel.scrollTop,index=available.findIndex(([id])=>id===active)
  const scope=panel.querySelector('.scope select')?.value
  ctx.nextDay()
  root.querySelector('.dateline').innerHTML=dateline()
  if(active==='connections'&&dispose?.updateDay){dispose.updateDay();panel.scrollTop=y;return}
  active=null
  select(index).then(()=>{
   const picker=panel.querySelector('.scope select')
   if(picker&&scope!=null){picker.value=scope;picker.onchange()}
   panel.scrollTop=y
  })
 })
 function dateline(){
  const date=['city','empire'].includes(active)?t('Day')+' '+g.day:calendar(g,language)
  return date+' · '+esc(current?cityName(current):t('My empire'))+' '+icon('people',16)+' '+num(current?.pop??population(g))
 }
 async function select(index){
  const [id,,name]=available[index]
  if(active===id)return
  if(!discard())return
  release()
  active=id
  root.querySelector('.dateline').innerHTML=dateline()
  buttons.forEach((button,i)=>{
   button.tabIndex=i===index?0:-1
   button.setAttribute('aria-selected',i===index)
  })
  buttons[index].focus({preventScroll:true})
  buttons[index].scrollIntoView({block:'nearest',inline:'nearest'})
  panel.setAttribute('aria-labelledby',buttons[index].id)
  panel.className=id
  panel.scrollTop=0
  const host=document.createElement('div')
  host.className='desk-page'
  if(id!=='workshop'){
   const heading=document.createElement('h1')
   heading.textContent=id==='city'?cityName(current)+' · '+t(name):t(name)
   panel.append(heading)
  }
  panel.append(host)
  if(id==='cloud'){
   try{
    const {cloudPanel}=await import('./cloudPanel.js')
    if(host.isConnected)dispose=cloudPanel(host,g,current,ctx)
   }catch{host.textContent=t('Cloud unavailable')}
  }
  if(id==='general')general(host,ctx)
  if(id==='settings')ctx.settings(host,close)
  if(id==='gameplay')gameplay(host,g,current,ctx)
  if(id==='city'||id==='empire'){
   metrics.track('stats_opened')
   statistics(g,host,id==='city'?current:null,esc,num,id==='city'?ctx.activity:null,close,inspect)
  }
  if(id==='connections'||id==='workshop'){
   host.textContent=t('Loading…')
   try{
    let cleanup
    if(id==='workshop'){
     const {workshop}=await import('./workshop.js')
     if(!host.isConnected)return
     host.textContent=''
     cleanup=await workshop(ctx.style,host,ctx)
     metrics.track('workshop_opened')
    }else{
     metrics.track('logistics_opened')
     cleanup=await ctx.connections(host)
    }
    if(host.isConnected)dispose=cleanup
    else cleanup?.()
   }catch(error){
    if(id==='workshop')metrics.exception('workshop',error)
    host.textContent=t(id==='workshop'?'Workshop unavailable':'Map unavailable')
   }
  }
 }
 buttons.forEach((button,i)=>{
  button.onclick=()=>select(i)
  button.onkeydown=e=>{
   const next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:buttons.length-1}[e.key]
   if(next!=null){e.preventDefault();select((next+buttons.length)%buttons.length)}
  }
 })
 root.showModal()
 select(available.findIndex(([id])=>id===initial))
}
