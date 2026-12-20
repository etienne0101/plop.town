import {census,byType} from './society.js'
import {production,keys} from './game.js'
import {district} from './provisions.js'
import {isStreet} from './streets.js'
import {cityName,label as t} from './labels.js'
import {icon,resource} from './hud.js'

// Align by game day. Camps founded later contribute only from their first day.
export function series(camps){
 const samples=[0]
 for(const c of camps){
  samples[0]+=c.pop
  const history=c.populationHistory??[]
  for(let i=1;i<=history.length;i++)samples[i]=(samples[i]??0)+history.at(-i)
 }
 return samples.reverse()
}
function bounds(values){
 let low=Infinity,high=-Infinity
 for(const v of values){low=Math.min(low,v);high=Math.max(high,v)}
 return {low,high}
}
export function chart(values,day,num,key='Population',days=null,graph='people'){
 const last=values.length-1,{low,high}=bounds(values)
 const x=i=>last?i*1000/last:500,y=v=>high===low?75:137-124*(v-low)/(high-low)
 // Bound SVG size while retaining every day in the interactive cursor.
 const points=[],step=Math.max(1,Math.ceil(values.length/720))
 const point=i=>points.push(x(i).toFixed(2)+','+y(values[i]).toFixed(2))
 for(let i=0;i<=last;i+=step){
  let min=i,max=i
  for(let j=i+1;j<=last&&j<i+step;j++){
   if(values[j]<values[min])min=j
   if(values[j]>values[max])max=j
  }
  point(Math.min(min,max))
  if(min!==max)point(Math.max(min,max))
 }
 if(step>1)point(last)
 const line=points.join(' ')
 const caption=i=>t('Day')+' '+(days?.[i]??day-last+i)+' · '+num(values[i])
 const delta=values[last]-values[0]
 return `<figure class="population">
  <figcaption>${icon(graph)}${t(key)}<b>${last?'Δ '+(delta>0?'+':'')+num(delta):''}</b><output>${caption(last)}</output></figcaption>
  <div class="plot">
   <svg role="img" aria-label="${caption(0)} → ${caption(last)}" viewBox="0 0 1000 150" preserveAspectRatio="none">
    <defs><pattern id="hatch-${key.replaceAll(' ','-')}" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 6 0" stroke="#2049b2" opacity=".28"/></pattern></defs>
    ${last?`<polygon points="0,150 ${line} 1000,150" fill="url(#hatch-${key.replaceAll(' ','-')})"/><polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`:''}
   </svg>
   <i style="left:${x(last)/10}%;top:${y(values[last])/1.5}%"></i>
   ${last?`<input type="range" min="0" max="${last}" value="${last}" aria-label="${t(key)}" aria-valuetext="${caption(last)}">`:`<small><button data-advance>${t('Advance a day')}</button> ${t('to see the trend.')}</small>`}
  </div>
  <div class="axis">${caption(0)}<span>${last?caption(last):''}</span></div></figure>`
}
export function chartEvents(host,values,day,num,days=null){
 const range=host.querySelector('.plot input')
 if(!range)return
 const {low,high}=bounds(values),dot=host.querySelector('.plot i')
 function show(i){
  const text=t('Day')+' '+(days?.[i]??day-values.length+1+i)+' · '+num(values[i])
  range.value=i;range.setAttribute('aria-valuetext',text)
  host.querySelector('output').textContent=text
  dot.style.left=100*i/(values.length-1)+'%'
  dot.style.top=(low===high?50:(137-124*(values[i]-low)/(high-low))/1.5)+'%'
 }
 range.oninput=()=>show(+range.value)
 range.onpointermove=e=>{if(e.pointerType==='mouse')show(Math.round(Math.max(0,Math.min(1,e.offsetX/range.clientWidth))*(values.length-1)))}
}
const table=(heads,rows)=>`<div class="data-scroll"><table><thead><tr>${heads.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${
 rows.map(([title,...cells])=>'<tr><th>'+title+'</th>'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')
}</tbody></table></div>`
const heading=(graph,name)=>'<h2>'+icon(graph)+t(name)+'</h2>'
function activityPanel(host,c,activity,num,inspect){
 const rows=[...c.activityHistory??[],activity.snapshot()]
 const days=rows.map(r=>r.day)
 const modes=[['flow','Traffic','ways'],['home','Housing','buildings'],['shop','Shops','shops'],['visit','Tourism','monument'],['central','Centrality','focus']]
 const chartModes=[...modes,['score','Attractiveness','stats'],['cycles','Bicycle traffic','route'],['deliveries','Freight traffic','wagon'],['employed','Employed','industry']]
 modes.push(['renown','Renown','district'])
 host.innerHTML='<div class="traffic-heading">'+heading('district','Traffic and appeal')+
  '<details class="info"><summary aria-label="'+t('More information')+'">i</summary><p translate="no">'+
  t('Each street plot crossed counts as one passage. Appeal scores are averages out of 100 across occupied plots. Each point represents a day in the game.')+
  ' '+t('District renown combines housing, trade and visitor appeal before daily traffic. The three levels begin at 0, 35 and 60.')+
  '</p></details></div>'+
  '<div class="map-options">'+modes.map(([id,title,graph])=>'<button data-map="'+id+'">'+icon(graph)+t(title)+' ↗</button>').join('')+'</div>'+
  '<div class="trends">'+chartModes.map(([id,title,graph])=>chart(rows.map(r=>r[id]),days.at(-1),num,title,days,graph)).join('')+'</div>'
 for(const b of host.querySelectorAll('[data-map]'))b.onclick=()=>inspect(b)
 host.querySelectorAll('figure').forEach((figure,i)=>chartEvents(figure,rows.map(r=>r[chartModes[i][0]]),days.at(-1),num,days))
}
export function statistics(g,host,current,esc,num,activity,close,inspect){
 if(!g.camps.length){host.textContent=t('No towns yet.');return}
 const camps=current?[current]:g.camps
 const rows=camps.map(c=>({c,s:census(g,c),profile:district(c),income:production(g,c),cells:Object.values(c.cells),zones:Object.values(c.zones??{})}))
 if(!current)host.innerHTML=`<label class="scope">${icon('district')}${t('Town')}
  <select><option value="-1">${t('All towns')} (${rows.length})</option>
   ${camps.map((c,i)=>'<option value="'+i+'">'+esc(cityName(c))+'</option>').join('')}</select></label>`
 const report=document.createElement('div')
 host.append(report)
 function render(index){
  const selected=index<0?rows:[rows[index]],towns=selected.map(r=>r.c)
  const sum=f=>selected.reduce((n,r)=>n+f(r),0)
  const total=f=>num(sum(f))
  const ledger=k=>total(({c})=>c.balance?.[k]??0)
  const amount=(k,j)=>sum(({c})=>c.balance?.materials?.[j]?.[k]??0)
  const list=items=>'<dl>'+items.map(([key,value])=>'<div><dt>'+t(key)+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'
  const count=id=>total(({cells})=>cells.filter(c=>c.id===id).length)
  const links=routes=>(routes??[]).filter(r=>towns.includes(g.camps[r.a])||towns.includes(g.camps[r.b]))
  const roads=links(g.roads),sea=links(g.shipping),paths=links(g.trails),trips=links(g.transit).filter(m=>m.due>g.day)
  const km=routes=>routes.length+' · '+num(routes.reduce((n,r)=>n+r.km,0))+' km'
  const values=series(towns)
  const available=towns.some(c=>c.balance)
  const metrics=[['people','Residents',total(r=>r.c.pop)],['buildings','Housing',total(r=>r.s.housing)],['industry','Jobs',total(r=>r.s.demand)],['farms','Food reserves',total(r=>r.c.food??0)]]
  const comparison=index<0&&rows.length>1?heading('district','Towns')+table([t('Town'),t('Residents'),t('Housing'),t('Jobs'),t('Housing shortage'),t('Food reserves'),'km²'],
   rows.map(({c,s},i)=>['<button data-camp="'+i+'">'+esc(cityName(c))+' ↗</button>',...[c.pop,s.housing,s.demand,s.unhoused,c.food??0,c.site.area].map(num)])):''
  const materials=towns.some(c=>c.balance?.materials)
  const stock=table([t('Resource'),t('Stock'),t('Production / day'),...(materials?[t('Produced'),t('Trade'),t('Construction'),t('Exports'),t('Net')]:[])],
   keys.map((name,j)=>[resource(j)+name,total(r=>r.c.stock[j]),total(r=>r.income[j]),...(materials?
    [amount('made',j),amount('trade',j),-amount('works',j),-sum(({c})=>c.balance?.externalGoods?.[j]??0),amount('net',j)].map(n=>n>0?'+'+num(n):num(n||0)):[])]))
  const area=sum(r=>r.c.site.area)
  const density=area?num(Math.round(sum(r=>r.c.pop)/area)):'·'
  const jobs=byType(g,selected.flatMap(r=>r.s.jobs))
  const patrons=byType(g,selected.flatMap(r=>r.s.elite.sources))
  const arrivals=towns.flatMap(c=>c.balance?.arrival?[c.balance.arrival]:[])
  const inventory=new Map()
  for(const {cells} of selected)for(const cell of cells){
   const item=inventory.get(cell.id)??[0,0]
   item[0]++;item[1]+=cell.h??0;inventory.set(cell.id,item)
  }
  const section=(graph,name,items)=>'<div>'+heading(graph,name)+list(items)+'</div>'
  report.innerHTML='<div class="figures">'+metrics.map(([graph,title,value])=>`<div>${icon(graph)}${t(title)}<strong>${value}</strong></div>`).join('')+'</div>'+
   chart(values,g.day,num)+comparison+(activity?'<div class="activity-panel"></div>':'')+
   heading('industry',materials?'Supplies · last day':'Supplies')+stock+
   '<div class="data-grid">'+
   section('buildings','Housing',[
    ['Settlers',num(g.rules.settlers*selected.length)],['House capacity',total(r=>r.s.homes.home)],['Manor capacity',total(r=>r.s.homes.manor)],['Castle capacity',total(r=>r.s.homes.castle)],
    ['Housing shortage',total(r=>r.s.unhoused)],['Makeshift shelters',total(r=>r.s.shelters)],['People sheltered',total(r=>r.s.camped)],['Noble homes / demand',total(r=>r.s.elite.supply)+' / '+total(r=>r.s.elite.demand)]
   ])+
   (available?section('farms','Food · last day',[
    ['Harvest',ledger('harvest')],['From livestock',ledger('livestock')],['Imports',ledger('imported')],['To other towns',ledger('exported')],['Outside the empire',ledger('outside')],
    ['Meals served / needed',ledger('consumed')+' / '+ledger('need')],['Tourists arriving',ledger('tourists')],['Students arriving',ledger('students')]
   ]):'<div>'+heading('farms','Food')+'<p>'+t('Daily totals appear after the next day.')+'</p></div>')+
   section('district','Town',[
    ['Area',num(area)+' km²'],['Residents / km²',density],['Occupied plots',total(r=>r.cells.length)],['Street plots',total(r=>r.cells.filter(c=>isStreet(c.id)).length)],
    ['Automatic bridges',total(r=>r.c.site.bridges.length)],['Construction sites',total(r=>r.zones.filter(z=>z.done<z.days).length)],['Completed projects',total(r=>r.zones.filter(z=>z.done>=z.days).length)],['Books',total(r=>r.c.books)]
   ])+
   section('network','Connections',[
    ['Roads',km(roads)],['Water routes',km(sea)],['Natural trails',km(paths)],['Port plots',count('port')],['Paused',roads.concat(sea).filter(r=>r.paused).length],['In transit',trips.length],['Freight by water',ledger('river')],['Freight by land',num(sum(r=>(r.c.balance?.freight??0)-(r.c.balance?.river??0)))]
   ])+'</div>'+
   '<div class="data-grid">'+
   section('shops','Visitors and education',[
    ['Tourist destinations',total(r=>r.profile.tourists.length)],['Visitor appeal',total(r=>r.profile.appeal)],['Study places',total(r=>r.profile.places)],['Knowledge received',total(r=>r.c.plans.length)]
   ])+
   section('farms','Daily demand and supply',[
    ['Food production',total(r=>r.profile.yieldToday)],['Kitchen demand',total(r=>r.profile.meals)],['Travellers in transit',num(trips.reduce((n,r)=>n+(r.visitors??0),0))],['Food in transit',num(trips.reduce((n,r)=>n+(r.food??0),0))]
   ])+'</div>'+
   (arrivals.length?heading('back','Outside arrivals')+table([t('Town'),t('Tourists arriving'),t('Food'),...keys],towns.filter(c=>c.balance?.arrival).map(c=>{
    const trip=c.balance.arrival
    return [esc(cityName(c)),num(trip.tourists),num(trip.food),...trip.goods.map(num)]
   })):'' )+
   (patrons.length?heading('monument','Noble households')+table([t('Type'),t('Count'),t('Demand')],patrons.map(j=>[esc(j.name),num(j.count),num(j.slots)])):'')+
   (jobs.length?heading('shops','Workplaces')+table([t('Type'),t('Count'),t('Jobs')],jobs.map(j=>[esc(j.name),num(j.count),num(j.slots)])):'')+
   (inventory.size?heading('grid','Built environment')+table([t('Type'),t('Plots'),t('Levels')],[...inventory].sort((a,b)=>b[1][0]-a[1][0]).map(([id,[n,h]])=>[esc(g.catalog[id]?.name??id),num(n),num(h)])):'')
  chartEvents(report.querySelector('figure'),values,g.day,num)
  if(activity)activityPanel(report.querySelector('.activity-panel'),current,activity,num,inspect)
 }
 const picker=host.querySelector('select')
 if(picker){
  picker.onchange=()=>render(+picker.value)
  report.onclick=e=>{
   const button=e.target.closest('[data-camp]')
   if(button){picker.value=button.dataset.camp;render(+picker.value);picker.focus();picker.scrollIntoView({block:'nearest'})}
  }
 }
 render(current?0:-1)
}
