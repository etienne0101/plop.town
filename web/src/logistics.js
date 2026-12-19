import {label} from './labels.js'
import {manifest} from './provisions.js'
import {navigateWater} from './navigation.js'
import {seaLink,portOf,openLine} from './ports.js'
import {route} from './routes.js'
import {days,fare,pave,roadBetween,keys} from './game.js'
import {icon} from './hud.js'

export function logistics(g,world,current,{host,esc,num,commit}){
 host.replaceChildren()
 if(!g.camps.length){host.textContent=label('No camps yet.');return}
 let a=Math.max(0,g.camps.indexOf(current))
 const controls=document.createElement('div')
 const chart=document.createElement('div')
 chart.className='route-chart'
 controls.className='route-controls'
 host.append(chart,controls)
 const sites=g.camps.filter(c=>!c.generated)
 const atlas=sites.length&&world?world.network(chart,selectPin):null
 if(!atlas)chart.textContent=label(sites.length?'Map unavailable':'Custom terrain has no globe location.')
 const network=()=>[...g.roads,...g.shipping??[],...g.trails.filter(r=>
  !roadBetween(g,r.a,r.b)&&!seaLink(g,r.a,r.b))]
 function frame(line){
  const lines=line?[line]:network()
  const points=line?[g.camps[line.a].center,g.camps[line.b].center]:sites.map(c=>c.center)
  atlas?.fit(points.concat(lines.flatMap(r=>r.path??[])))
 }
 function selectPin(i){
  if(i===a)return
  b=i;sea=!!seaLink(g,a,b);version++;render()
 }
 let b=g.camps.findIndex((_,i)=>seaLink(g,a,i)||roadBetween(g,a,i)),ticket,version=0
 if(b<0)b=a===0?1:0
 let sea=!!seaLink(g,a,b)||!roadBetween(g,a,b)&&portOf(g.camps[a])!=null
 const options=(index,skip)=>g.camps.map((c,i)=>i===skip?'':'<option value="'+i+'" '+(i===index?'selected':'')+'>'+esc(c.name)+'</option>').join('')
 const $=s=>controls.querySelector(s)
 const message=m=>$('.status').textContent=m
 const cargo=(goods,books)=>[...goods,books].map((n,j)=>n?n+' '+([...keys,'livre(s)'][j]):'').filter(Boolean).join(' · ')
 function render(){
  const current=g.camps[a],lines=network()
  const list=lines.map((line,i)=>'<button data-line="'+i+'">'+icon(line.sea?'back':line.natural?'free':'ways')+
   '<span>'+esc(g.camps[line.a].name)+' ↔ '+esc(g.camps[line.b].name)+'</span><small>'+num(line.km)+' km · '+label(line.sea?'Water route':line.natural?'Natural trail':'Road')+(line.paused?' · '+label('Paused'):'')+'</small></button>').join('')
  const r=sea?seaLink(g,a,b):roadBetween(g,a,b),target=g.camps[b]

  const ready=target&&portOf(target)!=null&&portOf(current)!=null
  const convoy=(g.transit??[]).filter(m=>m.due>g.day&&!!m.sea===sea&&(m.a===a&&m.b===b||m.a===b&&m.b===a))
  const summary=convoy.map(m=>'<div>'+(m.a===a?'↗ Départ':'↙ Arrivée')+' J'+(m.a===a?m.sent:m.due)+' · '+
   [manifest(m),cargo(m.goods,0)].filter(Boolean).join(' · ')+'</div>').join('')
  const records=g.mail.filter(m=>m.a===a||m.b===a)
  const history=()=>records.slice().reverse().map(m=>`
   <article class="mail"><small>${m.received?'Livré':'En route'} ${m.sea?'· ⚓':''} · J${m.due}　${esc(g.camps[m.a].name)} → ${esc(g.camps[m.b].name)}</small>
    <div>${m.visitors?m.visitors+' voyageurs · ':''}${cargo(m.goods,m.books)} ${m.plan?' · Savoir transmis · '+esc(g.catalog[m.plan].name):''}</div>
    ${m.letter?'<blockquote>'+esc(m.letter)+'</blockquote>':''}</article>`).join('')
  controls.innerHTML=`<div class="route-list">${atlas?'<button id="frame">'+icon('overview')+label('View empire')+'</button>':''}${list}</div>
   <div class="routing">
   <label>${label('From')}<select id="from">${options(a)}</select></label>
   ${target?'<label>Destination<select id="dest">'+options(b,a)+'</select></label>':''}</div>
   <button id="land" aria-pressed="${!sea}">${icon('ways')} Route</button> <button id="sea" aria-pressed="${sea}">${icon('sail')} Port</button>
   ${!target?'<p>Fonde un deuxième camp pour établir une liaison.</p>':`
    ${r?`<p>${sea?'Ligne maritime ou fluviale':'Route ouverte'} · ${num(r.km)} km · Livraison au jour ${g.day+days(g,r)}</p>
     <article class="mail"><label><input type="checkbox" id="auto" ${r.paused?'':'checked'}> Échanges automatiques dans les deux sens</label>
     <details class="info"><summary aria-label="${label('More information')}">i</summary><p>Les visiteurs rentrent chez eux. Les surplus alimentent le voisin après mise en réserve des besoins locaux. Les trajets engagés vont à leur terme.</p></details>
     <small>${summary||'Aucun convoi automatique en circulation'}</small></article>
     ${sea?(r.path?(world?.style&&ready?'<button id="link">'+label('Recalculate route')+'</button>':''):'<button id="link">Calculer le tracé navigable</button>')+' <button id="unlink">Fermer la ligne</button>':''}
     `:sea?
     (ready?'<p><button id="link" class="gold">Ouvrir la ligne par bateau</button></p>':'<p>Il faut un port dans chacun des deux camps.</p>'):`
     ${(()=>{const w=(g.trails??[]).find(t=>t.a===a&&t.b===b||t.a===b&&t.b===a);return w?`<article class="mail"><small>Chemin naturel · ${num(w.km)} km · ${days(g,w)} j à pied${w.boats?.length?' · '+w.boats.length+' traversée'+(w.boats.length>1?'s':'')+' en barque':''}</small><p>Sans route, voyageurs et porteurs passent quand même, plus lentement et en petit nombre. Une route accélère les échanges.</p>${summary?'<small>'+summary+'</small>':''}</article>`:''})()}
     <details class="info"><summary aria-label="${label('More information')}">i</summary><p>Les petites routes et pistes sont prioritaires. Les tronçons manquants sont tracés en suivant le relief. Le camp de départ finance les travaux.</p></details>
     <div id="quote"><button id="find">Chercher un tracé</button></div>`}
   `}
   <p class="status" role="status"></p>
   <details class="ledger"><summary>${label('History')} · ${records.length}</summary>${current.plans.length?'<p>Savoirs reçus · '+current.plans.map(k=>esc(g.catalog[k].name)).join(', ')+'</p>':''}
   </details>`
  const ledger=$('.ledger')
  ledger.ontoggle=()=>{
   if(!ledger.open)return
   ledger.ontoggle=null
   ledger.insertAdjacentHTML('beforeend',history()||'<small>Aucune expédition pour ce camp.</small>')
  }
  if(atlas)$('#frame').onclick=()=>frame()
  for(const button of controls.querySelectorAll('[data-line]'))button.onclick=()=>{
   const line=lines[button.dataset.line]
   a=line.a;b=line.b;sea=!!line.sea;version++;render();frame(line)
   $('#dest').focus({preventScroll:true})
  }
  $('#from').onchange=e=>{
   const next=Number(e.target.value)
   if(next===b)b=a
   a=next;version++;render()
  }
  $('#sea').onclick=()=>{sea=true;version++;render()}
  $('#land').onclick=()=>{sea=false;version++;render()}
  if(!target)return
  $('#dest').onchange=e=>{
   b=Number(e.target.value);version++;render()
   if(!current.generated&&!g.camps[b].generated)frame((sea?seaLink:roadBetween)(g,a,b)??{a,b})
  }
  if(r)$('#auto').onchange=e=>{r.paused=!e.target.checked;commit();render()}
  if(current.generated||target.generated||!world?.style&&!r){
   message('Les nouvelles liaisons nécessitent deux camps sur le globe.')
   for(const button of controls.querySelectorAll('#link,#find'))button.disabled=true
   return
  }
  if(sea&&ready&&$('#link'))$('#link').onclick=async e=>{
   const n=++version
   e.target.disabled=true;message('Recherche des chenaux navigables…')
   try{
    if(!world?.style)throw Error('Carte indisponible. Réessaie une fois l’atlas chargé.')
    // Keep the stored orientation even when recalculating from port B.
    const route=await navigateWater(g.camps[r?.a??a],g.camps[r?.b??b],world.style)
    if(!host.isConnected||n!==version||!e.target.isConnected)return
    if(r)Object.assign(r,route)
    else{
     const error=openLine(g,a,b,route)
     if(error)return message(error)
    }
    world.pins(g.camps,g.roads,g.shipping)
    commit();render();message('Tracé enregistré sur le globe. Échanges automatiques dès le prochain jour.')
   }catch(err){if(n===version&&host.isConnected)message(err.message)}
   finally{e.target.disabled=false}
  }
  if(sea&&!r)return
  if(sea)$('#unlink').onclick=()=>{
   g.shipping=g.shipping.filter(line=>line!==r)
   world?.pins(g.camps,g.roads,g.shipping)
   commit();render();message('Ligne fermée. Les traversées engagées continuent.')
  }
  if(!r)$('#find').onclick=async()=>{
   const n=++version
   $('#find').disabled=true;message('Recherche sur la voirie locale…')
   try{
    const result=await route(current,target,world.style,m=>{if(n===version&&host.isConnected)message(m)})
    if(n!==version||!host.isConnected)return
    ticket={...result,a,b}
    const [wood,stone]=fare(g,ticket)
    $('#quote').innerHTML=`<p>${num(ticket.km)} km · ${days(g,ticket)} j de voyage<br>${ticket.newKm?'À aménager · '+num(ticket.newKm)+' km　Existant · '+num(ticket.km-ticket.newKm)+' km':'Voirie existante'}<br>Bois ${wood} / ${current.stock[0]}　Pierre ${stone} / ${current.stock[1]}</p><button id="pave" class="gold">Construire la route</button>`
    message('')
    $('#pave').onclick=()=>{
     const error=pave(g,ticket)
     if(error)return message(error)
     world.pins(g.camps,g.roads,g.shipping,g.trails);commit();render();message('Route ouverte et visible sur le globe.')
    }
   }catch(e){if(n===version&&host.isConnected){message(e.message);$('#find').disabled=false}}
  }
 }
 try{render();frame()}catch(error){
  atlas?.restore()
  throw error
 }
 return ()=>{version++;atlas?.restore()}
}
