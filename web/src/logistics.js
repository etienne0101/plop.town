import {cityName,label} from './labels.js'
import {chart as trend,chartEvents} from './stats.js'
import {linkStats} from './routeStats.js'
import {navigateWater} from './navigation.js'
import {seaLink,portOf,openLine} from './ports.js'
import {route} from './routes.js'
import {days,fare,pave,roadBetween} from './game.js'
import {icon} from './hud.js'

export function logistics(g,world,current,{host,esc,num,commit}){
 host.replaceChildren()
 if(!g.camps.length){host.textContent=label('No towns yet.');return}
 let a=Math.max(0,g.camps.indexOf(current))
 const controls=document.createElement('div')
 const chart=document.createElement('div')
 chart.className='route-chart'
 controls.className='route-controls'
 host.append(chart,controls)
 const sites=g.camps.filter(c=>!c.generated)
 const atlas=sites.length&&world?world.network(chart,selectPin):null
 if(atlas){
  const frameButton=document.createElement('button')
  frameButton.id='frame'
  frameButton.innerHTML=icon('overview')+label('View empire')
  frameButton.onclick=()=>frame()
  chart.append(frameButton)
 }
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
  b=i;sea=waterChoice();version++;render()
 }
 let b=g.camps.findIndex((_,i)=>seaLink(g,a,i)||roadBetween(g,a,i)),ticket,version=0
 if(b<0)b=a===0?1:0
 const waterChoice=()=>!!seaLink(g,a,b)||!roadBetween(g,a,b)&&portOf(g.camps[a])!=null&&g.camps[b]!=null&&portOf(g.camps[b])!=null
 let sea=waterChoice(),metric=0
 const options=(index,skip)=>g.camps.map((c,i)=>i===skip?'':'<option value="'+i+'" '+(i===index?'selected':'')+'>'+esc(cityName(c))+'</option>').join('')
 const $=s=>controls.querySelector(s)
 const message=m=>$('.status').textContent=m
 function render(){
  const current=g.camps[a],lines=network()
  const list=lines.map((line,i)=>'<button data-line="'+i+'">'+icon(line.sea?'sail':line.natural?'free':'ways')+
   '<span>'+esc(cityName(g.camps[line.a]))+' ↔ '+esc(cityName(g.camps[line.b]))+'</span><small>'+num(line.km)+' km · '+label(line.sea?'Water route':line.natural?'Natural trail':'Road')+(line.paused?' · '+label('Paused'):'')+'</small></button>').join('')
  const r=sea?seaLink(g,a,b):roadBetween(g,a,b),target=g.camps[b]

  const usesCanal=sea&&r?.path?.length&&r.corridor==='deux-mers'
  const ready=target&&portOf(target)!=null&&portOf(current)!=null
  const connected=r||!sea&&g.trails.some(t=>t.a===a&&t.b===b||t.a===b&&t.b===a)
  const stats=target&&connected?linkStats(g,a,b,sea):null
  const summary=stats?label('In transit')+' · '+num(stats.travelling):''
  const metrics=['Shipments','Goods shipped','Passengers']
  controls.innerHTML=`<div class="route-list">${list}</div>
   <div class="routing">
   <label>${label('From')}<select id="from">${options(a)}</select></label>
   ${target?'<label>Destination<select id="dest">'+options(b,a)+'</select></label>':''}</div>
   <button id="land" aria-pressed="${!sea}">${icon('ways')} Route</button> <button id="sea" aria-pressed="${sea}">${icon('sail')} Port</button>
   ${!target?'<p>Fonde une deuxième cité pour établir une liaison.</p>':`
    ${r?`<p>${sea?'Ligne maritime ou fluviale':'Route ouverte'} · ${num(r.km)} km${usesCanal?' · Canal du Midi · Garonne':''} · Livraison au jour ${g.day+days(g,r)}</p>
     ${usesCanal?'<small><a href="https://www.data.gouv.fr/datasets/bd-topo-r" target="_blank" rel="noopener">IGN · BD TOPO</a> · 12/2026 · Licence Ouverte 2.0</small>':''}
     ${sea&&r.path&&!(r.surveyVersion>=2)?'<small>'+label('Older route. Recalculate to check width and gradient.')+'</small>':''}
     <article class="mail"><label><input type="checkbox" id="auto" ${r.paused?'':'checked'}> Échanges automatiques dans les deux sens</label>
     <details class="info"><summary aria-label="${label('More information')}">i</summary><p>Les visiteurs rentrent chez eux. Les surplus alimentent le voisin après mise en réserve des besoins locaux. Les trajets engagés vont à leur terme.</p></details>
     <small>${summary||'Aucun convoi automatique en circulation'}</small></article>
     ${sea?'<div class="route-actions">'+(r.path?(world?.style&&ready?'<button id="link">'+label('Recalculate route')+'</button>':''):'<button id="link">Calculer le tracé navigable</button>')+' <button id="unlink">'+icon('close',15)+'<span>Fermer la ligne</span></button></div>':''}
     `:sea?
     (ready?'<p><button id="link" class="gold">Ouvrir la ligne par bateau</button></p>':'<p>Il faut un port dans chacune des deux cités.</p>'):`
     ${(()=>{const w=(g.trails??[]).find(t=>t.a===a&&t.b===b||t.a===b&&t.b===a);return w?`<article class="mail"><small>Chemin naturel · ${num(w.km)} km · ${days(g,w)} j à pied${w.boats?.length?' · '+w.boats.length+' traversée'+(w.boats.length>1?'s':'')+' en barque':''}</small><p>Sans route, voyageurs et porteurs passent quand même, plus lentement et en petit nombre. Une route accélère les échanges.</p>${summary?'<small>'+summary+'</small>':''}</article>`:''})()}
     <details class="info"><summary aria-label="${label('More information')}">i</summary><p>Les petites routes et pistes sont prioritaires. Les tronçons manquants sont tracés en suivant le relief. La cité de départ finance les travaux.</p></details>
     <div id="quote"><button id="find">Chercher un tracé</button></div>`}
   `}
   <p class="status" role="status"></p>
   ${stats?`<section class="route-stats"><h2>${icon('stats')}${label('Both directions')}</h2>
    <div class="route-totals">${metrics.map((key,i)=>`<button data-stat="${i}"><strong>${num(stats.totals[i])}</strong>${label(key)}</button>`).join('')}</div>
    <div class="route-trend"></div></section>`:''}`
  if(stats){
   const holder=$('.route-trend')
   function plot(i){
    metric=i
    const values=stats.trends[i]
    for(const b of controls.querySelectorAll('[data-stat]'))b.setAttribute('aria-pressed',String(+b.dataset.stat===i))
    holder.innerHTML=trend(values,g.day,num,i?metrics[i]:'Daily departures',stats.days,i===2?'people':sea?'sail':'ways')
    chartEvents(holder,values,g.day,num,stats.days)
   }
   for(const button of controls.querySelectorAll('[data-stat]'))button.onclick=()=>plot(+button.dataset.stat)
   plot(metric)
  }
  for(const button of controls.querySelectorAll('[data-line]'))button.onclick=()=>{
   const line=lines[button.dataset.line]
   a=line.a;b=line.b;sea=!!line.sea;version++;render();frame(line)
   $('#dest').focus({preventScroll:true})
  }
  $('#from').onchange=e=>{
   const next=Number(e.target.value)
   if(next===b)b=a
   a=next;sea=waterChoice();version++;render()
  }
  $('#sea').onclick=()=>{sea=true;version++;render()}
  $('#land').onclick=()=>{sea=false;version++;render()}
  if(!target)return
  $('#dest').onchange=e=>{
   b=Number(e.target.value);sea=waterChoice();version++;render()
   if(!current.generated&&!g.camps[b].generated)frame((sea?seaLink:roadBetween)(g,a,b)??{a,b})
  }
  if(r)$('#auto').onchange=e=>{r.paused=!e.target.checked;commit();render()}
  if(current.generated||target.generated||!world?.style&&!r){
   message('Les nouvelles liaisons nécessitent deux cités sur le globe.')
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
    if(r)Object.assign(r,{corridor:undefined},route)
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
 const dispose=()=>{version++;atlas?.restore()}
 dispose.updateDay=render
 return dispose
}
