const host=document.querySelector('#measurements')
const fr=document.documentElement.lang==='fr'
const lang=fr?'fr':'en',unit=fr?'Mo':'MB'
const format=(n,d=1)=>n.toLocaleString(lang,{minimumFractionDigits:d,maximumFractionDigits:d})
const mb=n=>format(n/1e6,2)+' '+unit
const stamp=r=>new Date(r.date).toLocaleString(lang,{dateStyle:'short',timeStyle:'short'})
const machine=r=>[(r.platform==='darwin'?'macOS':r.platform),r.arch,'· Node',r.node].join(' ')
function show(data){
 const {runs,limits}=data
 if(runs?.length!==5||![data.ms,data.retained,data.raw,data.js,data.compressed].every(n=>Number.isFinite(n)&&n>0))return
 const labels=fr?{ms:'Construction moyenne',retained:'Mémoire du modèle',raw:'Jeu hors banque sonore',compressed:'Jeu gzip hors banque sonore',js:'JavaScript gzip'}:
  {ms:'Mean build time',retained:'Model RAM',raw:'Game excluding audio bank',compressed:'Game gzip excluding audio bank',js:'JavaScript gzip'}
 if(data.audio)Object.assign(labels,fr?{audio:'Sons à la demande',total:'Taille complète'}:{audio:'On-demand recordings',total:'Full size'})
 const value=(r,k)=>k==='ms'?format(r[k])+' ms':mb(r[k])
 const rows=Object.entries(labels).map(([key,label])=>`<div class="measure"><span>${label}</span><b>${value(data,key)}</b>
  ${limits[key]?`<small>${fr?'Limite':'Limit'} ${mb(limits[key])}</small><meter aria-label="${label}" max="${limits[key]}" value="${data[key]}"></meter>`:''}</div>`).join('')
 host.innerHTML=`<h2>${fr?'Mesures':'Measurements'}</h2>
 <p class="stamp"></p>${rows}
 <label><input type="checkbox"> ${fr?'Afficher les limites':'Show budget limits'}</label>
 <h2>${fr?'Historique des compilations':'Build history'}</h2>
 <select aria-label="${fr?'Indicateur':'Metric'}">${Object.entries(labels).map(([k,label])=>`<option value="${k}">${label}</option>`).join('')}</select>
 <div class="trials"></div>`
 host.querySelector('.stamp').textContent=[stamp(data),format(data.cells,0)+(fr?' parcelles':' plots'),fr?'Moyenne de 5 essais':'Mean of 5 trials',machine(data)].join(' · ')
 const select=host.querySelector('select')
 const history=[data,...(data.history??[]).slice().reverse()]
 function plot(){
  const key=select.value,chart=host.querySelector('.trials')
  const rows=history.filter(r=>Number.isFinite(r[key]))
  const max=Math.max(...rows.map(r=>r[key]))
  chart.replaceChildren()
  for(const r of rows){
   const row=document.createElement('div')
   row.className='trial'
   row.innerHTML='<span></span><i></i><b></b><small></small>'
   row.firstChild.textContent=stamp(r)
   row.children[1].style.width=r[key]/max*100+'%'
   row.children[2].textContent=value(r,key)
   row.lastChild.textContent=machine(r)+' · '+format(r.cells,0)+(fr?' parcelles':' plots')
   chart.append(row)
  }
 }
 select.value='raw'
 select.onchange=plot
 plot()
}
fetch('/measurements.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(data=>{if(data)show(data)}).catch(()=>{})
