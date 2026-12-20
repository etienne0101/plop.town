import {db,result} from './cloud.js'
import {share} from './visits.js'
import {language,cityName} from './labels.js'
import './cloud.css'

export const tr=(fr,en)=>language==='fr'?fr:en
export function cloudPanel(host,g,current,save){
 host.translate=false
 let cleanup,epoch=0
 const $=q=>host.querySelector(q)
 const fail=()=>{if($('output'))$('output').textContent=tr('Action impossible. Vérifie la connexion et les droits.','Check your connection and permissions.')}
 async function render(){
  cleanup?.();cleanup=null
  const n=++epoch
  host.innerHTML='<output role="status">…</output>'
  const {session}=await result(db.auth.getSession())
  if(n!==epoch)return
  if(!session){
   const title=tr('Accès cloud en avant-première','Early cloud access')
   host.innerHTML=`<form class="login card">
    <img src="/house.svg" alt="" width="62" height="62">
    <h2>${title}</h2>
    <p>${tr('Partagez vos villes, personnalisez leur ambiance et accédez au mode multijoueur.','Share your towns, customize their soundscapes and play together in multiplayer mode.')}</p>
    <label>E-mail<input type="email" autocomplete="email" required maxlength="254" placeholder="${tr('vous@exemple.fr','you@example.com')}"></label>
    <button class="gold">${tr('M’inscrire sur la liste d’attente','Join the waitlist')}</button>
    <small>${tr('Ces fonctionnalités sont à venir. Votre adresse servira à vous prévenir de l’ouverture ou à vous connecter si vous avez déjà accès.','These features are coming soon. We’ll use your email to notify you at launch or sign you in if you already have access.')}</small>
    <output role="status"></output></form>`
   const form=$('form'),email=$('input'),status=$('output'),button=$('button')
   form.onsubmit=async e=>{
    e.preventDefault()
    const address=email.value.trim().toLowerCase()
    button.disabled=email.disabled=true;status.textContent='…'
    try{
     await result(db.functions.invoke('plop-access',{body:{email:address}}))
     if(n!==epoch)return
     form.innerHTML=`<h2>${tr('Demande enregistrée','Request received')}</h2>
      <p>${tr('Si vous avez déjà accès, entrez le code envoyé par e-mail. Sinon, vous êtes sur la liste d’attente.','If you have access, enter the code sent by email. Otherwise, you’re on the waitlist.')}</p>
      <label>${tr('Code à usage unique','One-time code')}<input autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" placeholder="00000000" required></label>
      <button class="gold">${tr('Me connecter','Sign in')}</button>
      <small>${tr('Code valable 10 minutes. La session restera ouverte sur cet appareil.','Valid for 10 minutes. You’ll stay signed in on this device.')}</small>
      <output role="status"></output><button type="button">${tr('Changer d’adresse ou renvoyer le code','Change email or resend code')}</button>`
     $('button[type=button]').onclick=()=>render().catch(fail)
     form.onsubmit=async event=>{
      event.preventDefault()
      const submit=$('button'),message=$('output')
      submit.disabled=true;message.textContent='…'
      try{
       await result(db.auth.verifyOtp({email:address,token:$('input').value.trim(),type:'email'}))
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
  if(!await result(db.rpc('plop_admin'))){$('output').textContent=tr('Accès privé.','Private access.');return}
  if(n!==epoch)return
  const nav=document.createElement('div');nav.className='cloud-row'
  $('section').before(nav)
  let view=0
  for(const [i,title] of [tr('Partager une ville','Share a town'),tr('Atelier sonore','Sound studio'),tr('Utilisateurs','Users'),tr('Liste d’attente','Waitlist')].entries()){
   const b=document.createElement('button');b.textContent=title;nav.append(b)
   b.onclick=async()=>{
    if($('[data-edited]')&&!confirm(tr('Abandonner les modifications ?','Discard edits?')))return
    for(const v of nav.children)v.setAttribute('aria-pressed',v===b)
    cleanup?.();cleanup=null
    const area=document.createElement('div'),id=++view
    $('section').replaceChildren(area);$('output').textContent=''
    try{
     if(!i)await sharing(area,g,current,save)
     if(i===1){
      const {studio}=await import('./soundStudio.js')
      if(n===epoch&&view===id)cleanup=studio(area,g,current||g.camps[0])
     }
     if(i===2)await users(area)
     if(i===3)await waitlist(area)
    }catch{fail()}
   }
  }
  nav.firstChild.click()
 }
 render().catch(fail)
 return ()=>{epoch++;cleanup?.()}
}

async function sharing(area,g,current,save){
 area.className='card'
 area.innerHTML=`<h2>${tr('Visite en direct','Live visit')}</h2>
 <p>${tr('Toute personne avec le lien pourra explorer cette ville et son emplacement en lecture seule. Les changements sont transmis après chaque sauvegarde tant que tu es connecté.','Anyone with the link can explore this town and its location in read-only mode. Saves update the visit while you are signed in.')}</p>
 <select aria-label="${tr('Ville','Town')}"></select><div class="cloud-row"></div><output role="status"></output>`
 const select=area.querySelector('select'),row=area.querySelector('div'),status=area.querySelector('output')
 for(const c of g.camps)select.add(new Option(cityName(c),select.length,false,c===current))
 if(!select.length){status.textContent=tr('Crée une ville pour commencer.','Found a town first.');return}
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
    button(tr('Arrêter le partage','Stop sharing'),()=>update('stop'))
   }else button(tr('Créer un lien de visite','Create visit link'),()=>update('start'))
  }catch{status.textContent=tr('Partage indisponible','Sharing unavailable')}
  finally{select.disabled=false}
 }
 select.onchange=()=>update()
 await update()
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
   try{await call({action,id:u.id,email:email.value,name:name.value});await users(area,page)}
   catch{status.textContent=tr('Modification refusée','Change rejected')}
  }
  if(u.owner){for(const f of form.elements)f.disabled=true;continue}
  form.onsubmit=e=>{e.preventDefault();act(u.id?'edit':'add')}
  if(u.id){
   const del=document.createElement('button');del.type='button';del.textContent=tr('Supprimer','Delete')
   del.onclick=()=>{if(confirm(tr('Supprimer définitivement ','Permanently delete ')+u.email+' ?'))act('delete')}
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
