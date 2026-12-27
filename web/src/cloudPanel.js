import {icon} from './hud.js'
import {db,result} from './cloud.js'
import {checkpoints} from './cloudCheckpoints.js'
import {share} from './visits.js'
import {language,cityName} from './labels.js'
import './cloud.css'

export const tr=(fr,en)=>language==='fr'?fr:en
export function cloudPanel(host,g,current,ctx){
 host.translate=false
 let cleanup,epoch=0
 const $=q=>host.querySelector(q)
 const fail=()=>{if($('output'))$('output').textContent=tr('Action impossible. Vérifiez la connexion et les droits.','Check your connection and permissions.')}
 async function render(){
  cleanup?.();cleanup=null
  const n=++epoch
  host.classList.remove('admin-space')
  host.innerHTML='<output role="status">…</output>'
  const {session}=await result(db.auth.getSession())
  if(n!==epoch)return
  if(!session){
   const title=tr('Accès au Cloud','Cloud access')
   host.innerHTML=`<form class="login card">
    <img src="/house.svg" alt="" width="62" height="62">
    <h2>${title}</h2>
    <ul class="cloud-features">
     <li>${icon('network')}<div><strong>${tr('Partager votre ville','Share your town')}</strong>
      ${tr('Invitez vos proches à la visiter en direct, en lecture seule.','Send a link so friends can explore your town live, in read-only mode.')}</div></li>
     <li>${icon('audio')}<div><strong>${tr('Personnaliser son ambiance','Customize its soundscape')}</strong>
      ${tr('Ajoutez vos sons et choisissez où et quand les entendre.','Add your own sounds and choose where and when they play.')}</div></li>
     <li>${icon('stats')}<div><strong>${tr('Suivre l’évolution de votre ville','Track your town’s growth')}</strong>
      ${tr('Retrouvez la population et le trafic de chaque journée de jeu.','Keep a record of population and traffic for each game day.')}</div></li>
     <li class="planned">${icon('people')}<div><strong>${tr('Mode multijoueur','Multiplayer')}</strong>
      <a href="${tr('/fr/roadmap/','/roadmap/')}" target="_blank" rel="noopener">${tr('En développement','In development')} ↗</a></div></li>
    </ul>
    <label>E-mail<input type="email" autocomplete="email" required maxlength="254" placeholder="${tr('vous@exemple.fr','you@example.com')}"></label>
    <button class="gold">${tr('M’inscrire sur la liste d’attente','Join the waitlist')}</button>
    <small>${tr('Vous avez déjà accès au Cloud ? Utilisez la même adresse pour vous connecter.','Already have access? Use the same email to sign in.')}</small>
    <output role="status"></output></form>`
   const offer=document.createElement('details')
   offer.className='card style-offer'
   offer.innerHTML='<summary>'+tr('Proposer un style régional','Suggest a regional style')+'</summary><div></div>'
   host.append(offer)
   offer.ontoggle=async()=>{
    if(!offer.open||cleanup)return
    const {styleCloud}=await import('./styleCloud.js')
    if(n===epoch&&!cleanup)cleanup=styleCloud(offer.lastChild,g,current,false)
   }
   const form=$('form'),email=$('input'),status=$('output'),button=$('button')
   form.onsubmit=async e=>{
    e.preventDefault()
    const address=email.value.trim().toLowerCase()
    button.disabled=email.disabled=true;status.textContent='…'
    try{
     await result(db.functions.invoke('plop-access',{body:{email:address}}))
     if(n!==epoch)return
     form.innerHTML=`<h2>${tr('Confirmez votre adresse','Confirm your email')}</h2>
      <p>${tr('Saisissez les huit chiffres reçus par e-mail pour confirmer votre demande.','Enter the eight digits we emailed you to confirm your request.')}</p>
      <label>${tr('Code à usage unique','One-time code')}<input autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" placeholder="00000000" required></label>
      <button class="gold">${tr('Confirmer','Confirm')}</button>
      <small>${tr('Code valable 10 minutes.','Valid for 10 minutes.')}</small>
      <output role="status"></output><button type="button">${tr('Changer d’adresse ou renvoyer le code','Change email or resend code')}</button>`
     $('button[type=button]').onclick=()=>render().catch(fail)
     form.onsubmit=async event=>{
      event.preventDefault()
      const submit=$('button'),message=$('output')
      submit.disabled=true;message.textContent='…'
      try{
       const login=await result(db.functions.invoke('plop-access',{body:{email:address,token:$('input').value.trim()}}))
       if(login.confirmed){
        form.innerHTML='<h2>'+tr('Merci, vous êtes bien inscrit sur la liste d’attente.','Thank you, you’re on the waitlist.')+'</h2>'
        return
       }
       await result(db.auth.setSession(login))
       ctx.saveNow()
       if(n===epoch)await render()
      }catch{message.textContent=tr('Code invalide ou expiré. Réessayez.','Invalid or expired code. Try again.')}
      finally{submit.disabled=false}
     }
    }catch(err){
     status.textContent=err.context?.status===429?tr('Veuillez patienter une minute avant de réessayer.','Please wait a minute and try again.'):tr('Envoi impossible. Vérifiez votre adresse et réessayez.','Could not submit. Check your address and try again.')
     email.disabled=button.disabled=false
    }
   }
   return
  }
  host.innerHTML='<div class="cloud-row"><strong></strong><button>'+tr('Déconnexion','Sign out')+'</button></div><output role="status"></output><section></section>'
  $('strong').textContent=session.user.email
  $('button').onclick=()=>db.auth.signOut({scope:'local'}).then(render).catch(fail)
  if(!await result(db.rpc('plop_admin'))){
   const {styleCloud}=await import('./styleCloud.js')
   if(n===epoch)cleanup=styleCloud($('section'),g,current,false)
   return
  }
  if(n!==epoch)return
  host.classList.add('admin-space')
  const nav=document.createElement('nav')
  nav.className='cloud-nav'
  host.prepend(nav)
  const account=$('.cloud-row')
  nav.append(account)
  let view=0
  for(const [i,title] of [tr('Sauvegardes et partage','Saves and sharing'),tr('Atelier sonore','Sound studio'),tr('Utilisateurs','Users'),tr('Liste d’attente','Waitlist'),tr('Styles régionaux','Regional styles')].entries()){
   const b=document.createElement('button')
   b.innerHTML=icon(['network','audio','people','post','buildings'][i])+title;account.before(b)
   b.onclick=async()=>{
    if(b.getAttribute('aria-pressed')==='true')return
    sessionStorage.setItem('plop.panel',i)
    b.scrollIntoView({block:'nearest',inline:'nearest'})
    for(const v of nav.children)v.setAttribute('aria-pressed',v===b)
    cleanup?.();cleanup=null
    const area=document.createElement('div'),id=++view
    $('section').replaceChildren(area);$('output').textContent=''
    try{
     if(!i){
      const saves=document.createElement('div'),visits=document.createElement('div')
      area.append(saves,visits)
      checkpoints(saves,session.user.id,ctx,tr)
      await sharing(visits,g,current,ctx.saveNow)
      if(area.isConnected)await otherVisits(area,g)
     }
     if(i===1){
      const {studio}=await import('./soundStudio.js')
      if(n===epoch&&view===id)cleanup=studio(area,g,current||g.camps[0],session.user.id)
     }
     if(i===2)await users(area)
     if(i===3)await waitlist(area)
     if(i===4){
      const {styleCloud}=await import('./styleCloud.js')
      if(n===epoch&&view===id)cleanup=styleCloud(area,g,current,true)
     }
    }catch{fail()}
   }
  }
  ;(nav.querySelectorAll(':scope>button')[+sessionStorage.getItem('plop.panel')]||nav.firstChild).click()
 }
 render().catch(fail)
 return ()=>{epoch++;cleanup?.()}
}

async function sharing(area,g,current,save){
 area.className='card'
 area.innerHTML=`<h2>${tr('Visite en direct','Live visit')}</h2>
 <p>${tr('Toute personne avec le lien pourra explorer cette ville et son emplacement en lecture seule. Les changements sont transmis après chaque sauvegarde tant que vous êtes connecté.','Anyone with the link can explore this town and its location in read-only mode. Saves update the visit while you are signed in.')}</p>
 <select aria-label="${tr('Ville','Town')}"></select><div class="cloud-row"></div><output role="status"></output>`
 const select=area.querySelector('select'),row=area.querySelector('div'),status=area.querySelector('output')
 for(const c of g.camps)select.add(new Option(cityName(c),select.length,false,c===current))
 if(!select.length){status.textContent=tr('Créez une ville pour commencer.','Found a town first.');return}
 async function update(action){
  select.disabled=true;row.replaceChildren();status.textContent='…'
  try{
   const c=g.camps[select.selectedIndex],link=await share(g,c,action)
   if(action)save()
   status.textContent=''
   function button(label,click){
    const b=document.createElement('button');b.textContent=label;b.onclick=click;row.append(b)
   }
   if(link){
    const input=document.createElement('input');input.readOnly=true;input.value=link;row.append(input)
    button(tr('Copier le lien','Copy link'),async()=>{input.select();try{await navigator.clipboard.writeText(link);status.textContent=tr('Lien copié','Copied')}catch{}})
    if(!c.broadcast){
     status.textContent=tr('Le lien est actif, mais les mises à jour sont suspendues.','The link is active, but updates are paused.')
     button(tr('Reprendre le partage','Resume sharing'),()=>update('start'))
    }
    button(tr('Arrêter le partage','Stop sharing'),()=>update('stop'))
   }else button(tr('Créer un lien public en lecture seule','Create public read-only link'),()=>update('start'))
  }catch{status.textContent=tr('Partage indisponible','Sharing unavailable')}
  finally{select.disabled=false}
 }
 select.onchange=()=>update()
 await update()
}

// A device can hold a game from before a link was created. Keep those
// links revocable without restoring or publishing any more towns.
async function otherVisits(area,g){
 const active=await result(db.rpc('plop_active_visits'))
 for(const {city,link} of active){
  if(g.camps.some(c=>c.cloudId===city))continue
  const row=document.createElement('div')
  row.className='cloud-row'
  const input=document.createElement('input'),button=document.createElement('button')
  input.readOnly=true;input.value=location.origin+'/#visit='+link
  button.textContent=tr('Révoquer ce lien','Revoke link')
  row.append(tr('Autre ville partagée','Other shared town'),input,button)
  area.append(row)
  button.onclick=async()=>{
   button.disabled=true
   try{
    await result(db.rpc('plop_share',{town:city,stop:true}))
    row.remove()
   }catch{button.disabled=false;button.textContent=tr('Réessayer','Retry')}
  }
 }
}

async function users(area,page=1){
 const call=body=>result(db.functions.invoke('plop-users',{body}))
 const rows=await call({action:'list',page})
 area.replaceChildren()
 const status=document.createElement('output');area.append(status)
 for(const u of [{},...rows]){
  const form=document.createElement('form');form.className='cloud-row';area.append(form)
  form.innerHTML='<input type="email" required placeholder="E-mail"><input placeholder="'+tr('Nom','Name')+'"><button></button>'
  const [email,name]=form.querySelectorAll('input')
  email.value=u.email||'';email.readOnly=!!u.id;name.value=u.name||''
  form.querySelector('button').textContent=u.owner?'Super admin':u.id?tr('Enregistrer','Save'):tr('Ajouter','Add')
  async function act(action){
   try{
    const value=name.value
    await call({action,id:u.id,email:email.value,name:value})
    if(action==='edit'){u.name=value;status.textContent=tr('Enregistré','Saved')}
    else await users(area,page)
   }
   catch{status.textContent=tr('Modification refusée','Change rejected')}
  }
  if(u.owner){for(const f of form.elements)f.disabled=true;continue}
  if(u.id){
   form.querySelector('button').remove()
   let timer
   const flush=()=>{clearTimeout(timer);if(name.value!==(u.name||''))act('edit')}
   name.oninput=()=>{clearTimeout(timer);timer=setTimeout(flush,800)}
   name.onchange=flush
   form.onsubmit=e=>{e.preventDefault();flush()}
  }else form.onsubmit=e=>{e.preventDefault();act('add')}
  if(u.id){
   const del=document.createElement('button');del.type='button';del.textContent=tr('Supprimer','Delete')
   del.onclick=()=>{if(confirm(tr('Supprimer définitivement ','Permanently delete ')+u.email+tr(' ?','?')))act('delete')}
   form.append(del)
  }
 }
 for(const delta of [-1,1])if(delta<0?page>1:rows.length===50){
  const b=document.createElement('button');b.textContent=delta<0?'←':'→';b.onclick=()=>users(area,page+delta);area.append(b)
 }
}

async function waitlist(area,page=0){
 const size=50,start=page*size
 const {data,count,error}=await db.rpc('plop_waitlist',{}, {count:'exact'}).range(start,start+size-1)
 if(error)throw error
 const title=document.createElement('h2'),nav=document.createElement('div')
 nav.className='cloud-row'
 title.textContent=tr('Liste d’attente','Waitlist')+' · '+count
 area.replaceChildren(title)
 for(const entry of data){
  const row=document.createElement('div'),address=document.createElement('strong'),date=document.createElement('time')
  row.className='cloud-row'
  address.textContent=entry.email
  date.dateTime=entry.joined_at
  date.textContent=new Date(entry.joined_at).toLocaleDateString(language)
  row.append(address,date);area.append(row)
 }
 area.append(nav)
 for(const step of [-1,1])if(step<0?page>0:start+size<count){
  const button=document.createElement('button')
  button.textContent=step<0?tr('Précédente','Previous'):tr('Suivante','Next')
  button.onclick=()=>waitlist(area,page+step).catch(()=>{button.textContent=tr('Réessayer','Retry')})
  nav.append(button)
 }
}
