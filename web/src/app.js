import {label} from './labels.js'
import {readSave,revive} from './saves.js'
import {keySlot,personalStyle} from './atlasKey.js'
import {insights,consentControl,syncControls} from './insights.js'
import {terrainPicker} from './localLand.js'
import {modules,garrison} from './defence.js'
let fortified=false,fortPart=0
import {profiles,restyle} from './urban.js'
import {language,localize,translate} from './i18n.js'
import {icon,toolButton,resource} from './hud.js'
import {categories,categoryOf,toolsFor,toolId} from './toolbox.js'
import {edits} from './history.js'
import {isZone,gardens,monuments,zoneName,reserve,suggestions,instalment} from './zones.js'
import {isLine} from './lines.js'
import {terrace,finishes} from './roadside.js'
import {isStreet,widthLabel} from './streets.js'
import gameStyles from './style.css?inline'
import blue from './blue.css?inline'
// Keep the controls legible even when the browser blocks the separate CSS request.
const styleSheet=document.createElement('style')
styleSheet.textContent=gameStyles+blue
document.head.append(styleSheet)
const compactUI=matchMedia('(max-width: 850px), (max-height: 580px)')
import {places} from './places.js'
import {berth,portLevel} from './ports.js'
import {brittany} from './brittany.js'
import {survey,json} from './tiles'
import {region,options,styles} from './styles.js'
import {logistics} from './logistics.js'
import {management} from './management.js'
import {naturalPath,navigateWater} from './navigation.js'
import {bridgeTypes} from './waterfront.js'
import {landscape} from './biomes.js'
import {room,roomless,project,suitability,shape,overlaps,extendToward,enlarge} from './land'
import {initial,migrate,canArch,keys,capacity,production,build,reason,advance,population,bounds,applyRules,quoteLine,removeCamp} from './game'
const $=q=>document.querySelector(q)
const layer=$('aside'),tools=$('#tools'),dock=$('#dock'),dialog=$('#editor')
const english=language==='en'
$('#admin').innerHTML=icon('gear',20)+'<span>'+label('Management')+'</span>'
$('#admin').title=label('Management')
$('#admin').setAttribute('aria-label',label('Management'))
const guide=english?'<a href="/about/">About</a><a href="/guide/">Guide</a>':'<a href="/fr/about/">À propos</a><a href="/fr/">Guide</a>'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const num=n=>n.toLocaleString(language,{maximumFractionDigits:2})
const labels=['Bois','Pierre','Briques','Fer','Or']
const glyphs=['♠','⬟','▤','⬢','◆']
const btn=(act,text,cl='',attrs='')=>'<button data-act="'+act+'" class="'+cl+'" '+attrs+'>'+text+'</button>'
const restoreButton=()=>btn('restore',english?'Open a save':'Ouvrir une sauvegarde','full restore','type="button"')
const trial=new URLSearchParams(location.search).has('essai')
const storage=trial?sessionStorage:localStorage
const store='mapzero.solo.1'
const savedGame=JSON.parse(storage.getItem(store)||'null',revive)
const g=migrate(savedGame??initial())
localize(g)
const metrics=insights({token:trial?'':import.meta.env.VITE_POSTHOG_TOKEN,region:import.meta.env.VITE_POSTHOG_REGION,
 search:location.search,referrer:document.referrer,
 language,compact:compactUI.matches,store:localStorage,privacy:navigator.doNotTrack==='1'||navigator.globalPrivacyControl,
 production:import.meta.env.PROD&&location.hostname==='plop.town',gameState:()=>({returning:g.camps.length>0,day:g.day})})
if(metrics.canMeasure){
 addEventListener('storage',event=>{metrics.storageChanged(event);syncControls(metrics)})
 addEventListener('error',e=>{
  if(e.filename?.startsWith(location.origin+'/'))metrics.exception('script',e.error)
 })
 addEventListener('unhandledrejection',e=>metrics.exception('promise',e.reason))
 document.addEventListener('webglcontextlost',()=>metrics.exception('webgl'),true)
}
document.addEventListener('change',e=>{
 if(e.target.id==='place')choosePlace(+e.target.value)
 if(e.target.matches('.weather select'))metrics.track('weather_changed',{weather:e.target.value})
})
let offline=new URLSearchParams(location.search).has('local')||sessionStorage.getItem('mapzero.offline')==='1'
const local=c=>c.generated?Object.keys(styles):options(c.code,c.center[1])
let atlasStatus=Number(sessionStorage.getItem('mapzero.status'))
function atlasHelp(){
 const keyLabel=english?'MapTiler API key':'Clé API MapTiler'
 const limited=[402,429].includes(atlasStatus)
 const message=limited?(english?'MapTiler request limit reached.':'Limite de requêtes MapTiler atteinte.'):
 [401,403].includes(atlasStatus)?(english?'Key or website not authorized.':'Clé ou domaine non autorisé.'):
 atlasStatus?(english?'Globe unavailable.':'Globe indisponible.'):''
 return (message?'<p role="status">'+message+' '+(english?'Your camps are still available.':'Tes camps restent accessibles.')+'</p>':'')+
 '<details class="atlas-help"><summary>'+(english?'Use my MapTiler key':'Utiliser ma clé MapTiler')+'</summary>'+
 '<ol><li><a target="_blank" rel="noopener noreferrer" href="https://cloud.maptiler.com/account/keys/">'+(english?'Sign in or create an account':'Se connecter ou créer un compte')+' ↗</a></li><li>'+
 (english?'Choose New key. Allow this origin':'Choisis New key. Autorise cette origine')+' <code>'+esc(location.origin)+'</code></li><li>'+
 (english?'Paste the public API key only. This tab will use your quota.':'Colle uniquement la clé API publique. Cet onglet utilisera ton quota.')+'</li></ol>'+
 '<input id="atlas-key" type="password" autocomplete="off" spellcheck="false" aria-label="'+keyLabel+'" placeholder="'+keyLabel+'">'+
 btn('connect',english?'Open globe':'Ouvrir le globe','full gold','type="button"')+'</details>'+
 (atlasStatus&&sessionStorage.getItem(keySlot)?btn('forget',english?'Forget my key':'Oublier ma clé','sub'):'')
}
function withoutAtlas(status=0){
 if(offline)return
 if(status)metrics.track('atlas_failed',{status})
 atlasStatus=status;sessionStorage.setItem('mapzero.status',String(status))
 offline=true
 sessionStorage.setItem('mapzero.offline','1')
 world?.dispose();world=null
 request++;proposal=null;busy=false
 render()
}
function variants(c){
 const ids=local(c)
 return '<label class="local"><small>Architecture · '+esc(c.code||'Locale')+'</small><select id="architecture">'+ids.map(id=>'<option value="'+id+'" '+(id===(c.style||ids[0])?'selected':'')+'>'+styles[id].name+'</option>').join('')+'</select></label>'
}
let historyLog,dragging=false,firstHouse=false
const finish={woodDeck:0,flowerDeck:0}
const streetStyles={}
let routeMode=''
let followStreet=false
let elevated=false,porchMode=false,cameraOpen=false
let tab='buildings',variant='wild',bridgeKind='wood',drawBuildings=false,freePier=false,linear=true,folded=false
const freeTool=()=>['quay','port'].includes(selected)?freePier:!!g.catalog[selected]&&canArch({id:selected})&&drawBuildings
const shortcuts=Object.keys(categories)
const lastTool={}
function navigate(){
 folded=true;selected='nav';model.refresh();render()
}
function undo(redo=false){
 model.refresh()
 if(historyLog.move(redo)){metrics.track(redo?'redo':'undo');model.redraw();render();save();say(redo?'Modification rétablie':'Modification annulée')}
 else say(redo?'Rien à rétablir':'Aucune modification à annuler aujourd’hui')
}
function selectTab(c){
 const choices=toolsFor(tab,c,g.catalog)
 const old=lastTool[tab]
 const available=k=>!reason(g,c,toolId(k))
 const key=choices.includes(old)&&available(old)?old:choices.find(available)??'remove'
 selected=toolId(key)
 if(isZone(selected))variant=key
}
function matching(c){
 return suggestions(c.code,c.style||local(c)[0])
}
function projects(c){
 const active=Object.values(c.zones??{}).filter(z=>z.done<z.days)
 if(!active.length)return ''
 return '<section class="works"><small>Chantiers · '+active.length+'</small>'+active.map(z=>{
  const due=instalment(z)
  const need=due.map((v,j)=>v>c.stock[j]?(v-c.stock[j])+' '+labels[j].toLowerCase():'').filter(Boolean)
  return '<div><b>'+zoneName(z)+'</b> '+z.done+' / '+z.days+' j</div><progress max="'+z.days+'" value="'+z.done+'"></progress>'+(need.length?'<small class="error">Manque '+need.join(', ')+'</small>':'')
 }).join('')+'</section>'
}
function toolbar(c){
 const category=Object.entries(categories).map(([id,label],j)=>btn(id,icon(id)+'<span>'+label+'</span><kbd>'+(j+1)+'</kbd>',!folded&&tab===id&&selected!=='remove'?'chosen':'','aria-expanded="'+(!folded&&tab===id&&selected!=='remove')+'" title="'+label+' · '+(j+1)+'" aria-label="'+label+'"')).join('')
 const crossing=selected==='bridge'||selected==='quay'
 const ordinary=isStreet(selected)&&!isLine(selected)&&!crossing
 const arches=g.catalog[selected]&&canArch({id:selected})
 const porch=arches?btn('porch',icon('arch',16)+'Porche','mode','aria-pressed="'+!!porchMode+'"')+(porchMode?['Open arch','Fill arch'].map((v,k)=>btn('arch:'+k,icon(k?'fill':'arch',16)+label(v),'mode','aria-pressed="'+(porchMode===k+1)+'"')).join(''):''):''
 const design=profiles[selected]&&selected!=='cycleway'&&!(selected==='boulevard'&&streetStyles.boulevard===2)&&(!elevated||selected==='pedestrian'&&streetStyles.pedestrian===2)?'<select class="street-style" aria-label="Profil de rue">'+profiles[selected].map((name,k)=>'<option value="'+k+'" '+(k===(streetStyles[selected]??0)?'selected':'')+'>'+name+'</option>').join('')+'</select>':terrace(selected)?finishes[selected].map((label,k)=>btn('finish:'+k,label,'mode','aria-pressed="'+(finish[selected]===k)+'"')).join(''):arches&&!porchMode?btn('follow',icon('route',15)+'Suivre la rue','mode','aria-pressed="'+followStreet+'"'):''
 const bridgeMode=isStreet(selected)&&!crossing?btn('elevated','Pont','mode','aria-pressed="'+elevated+'"'):''
 const duty=['wall','fortress'].includes(selected)?garrison(c.cells):null
 const military=selected==='wall'?['Mur simple','Mur fortifié'].map((s,k)=>btn('walltype:'+k,s,'mode','aria-pressed="'+(!!k===fortified)+'"')).join(''):selected==='fortress'?modules.map((s,k)=>btn('module:'+k,s,'mode','aria-pressed="'+(fortPart===k)+'"')).join(''):''
 const hint=porchMode?porchMode===2?'Select an archway to fill one level.':'Select a building to open a passage.':
  ['quay','port','marina','bridge'].includes(selected)?'Start at the water’s edge.':
  isZone(selected)?'Pick two opposite corners.':freeTool()?'Drag to sketch the footprint.':
  arches&&followStreet?'Drag along the street.':isLine(selected)||ordinary&&linear?'Choose the two ends of the path.':''
 const toggle=arches&&!porchMode&&!followStreet||['quay','port'].includes(selected)?btn('draw',icon('free',15)+(['quay','port'].includes(selected)?'Jetée libre':'Dessiner'),'mode','aria-pressed="'+freeTool()+'"'):''
 const mode=ordinary&&selected!=='cycleway'?btn('mode',icon(linear?'route':'free',15)+(linear?'Point à point':'Au pinceau'),'mode','title="Changer de tracé · X" aria-pressed="'+linear+'"'):''
 const shape=selected==='path'&&!elevated&&c.footprints?.length?btn('trail','Aménager le chemin','mode','aria-pressed="'+!!routeMode+'"'):''
 const action=toolButton('nav','Explorer · Échap','nav',folded?'chosen':'')+toolButton('undo','Annuler · ⌘ Z')+toolButton('redo','Rétablir · ⌘ Y')
 let items=''
 const choices=tab==='monument'?matching(c):[]
 const keys=toolsFor(tab,c,g.catalog)
 for(const key of new Set([...choices.filter(k=>keys.includes(k)),...keys])){
  const id=toolId(key),b=g.catalog[id],why=reason(g,c,id)
  if(isZone(id)){
   const local=choices.includes(key)
   const note=esc(why)||((local?'★ ':'')+costMarkup(b)+' / case')
   items+=btn('variant:'+key,esc(gardens[key]??monuments[key])+'<small>'+note+'</small>',selected===id&&variant===key?'gold':local?'match':'',why?'disabled':'')
   continue
  }
  const sample=isStreet(id)?'<i class="pave '+id+'"></i>':''
  const width=id==='wall'?'1 bord':isStreet(id)?widthLabel(id):''
  if(id==='bridge'){
   // One button per bridge type, each with its own price per parcel.
   for(const [k,t] of Object.entries(bridgeTypes))items+=btn('span:'+k,'<strong>'+esc(t.name)+'</strong><small>'+(why?'◇ '+esc(why):'≤ '+g.rules.span+' m · '+price({cost:t.cost}))+'</small>',selected==='bridge'&&bridgeKind===k?'gold':'',why?'disabled':'')
   continue
  }
  if(id==='boulevard'&&g.catalog.cycleway.enabled)items+=btn('greenway','<i class="pave greenway"></i><strong>Boulevard cyclable</strong><small>2 cases · '+costMarkup(b)+'</small>',selected===id&&streetStyles[id]===2?'gold':'',why||reason(g,c,'cycleway')?'disabled':'')
  items+=btn('choose:'+id,sample+'<strong>'+esc(b.name)+'</strong>'+'<small>'+(why?'◇ '+esc(why):(width?width+' · ':'')+costMarkup(b))+'</small>',id===selected&&!(id==='boulevard'&&streetStyles[id]===2)?'gold':'',why?'disabled':id==='quarry'?'title="Carrière · R"':'')
 }
 const controls=toggle+bridgeMode+(bridgeMode&&elevated||routeMode?'':mode)+military+porch+design+shape+
  (duty?'<small>'+icon('people',14)+duty.needed+' / '+duty.available+'</small>':'')
 const palette=folded||selected==='remove'?'':`<div class="tray">
  <div class="tray-title">${icon(tab,20)}<b>${categories[tab]}</b>${toolButton('nav',label('Close tools'),'prev')}</div>
  <div class="palette">${toolButton('prev','Outils précédents')}<div class="items">${items}</div>${toolButton('more','Outils suivants')}</div>
  <div class="hint">${controls}</div>
  ${hint?'<div class="tool-tip" role="status">'+icon('idea',16)+label(hint)+'</div>':''}
 </div>`
 return palette+'<div class="belt"><div class="edit">'+action+'</div><div class="switch">'+category+'</div>'+toolButton('choose:remove','Gomme · G','remove',selected==='remove'?'chosen':'')+'</div>'+(c.generated?'':'<small class="credit">© MapTiler · © OpenStreetMap contributors</small>')
}
const surveying='Lecture des altitudes et des rives…'
function terrainKey(valid){
 return '<div class="terrain-key" translate="no"><span class="'+(valid?'usable':'possible')+'">'+
  label(valid?'Buildable land':'Gentle slopes to check')+'</span>'+
  (valid?'<span class="basement">'+label('Buildings with basements')+'</span>':'')+'<span class="blocked">'+
  label(valid?'Slope or elevation limit exceeded':'Steep or occupied land')+'</span>'+
  '<small>'+label('Slope limit')+' '+num(g.rules.slope)+' % · '+label('Target area')+' '+num(g.rules.area)+' km²</small></div>'
}
let globeMode='',placeIndex=0
function globeHint(){
 if(!world?.regional)return '<strong>'+label('Zoom in on a region')+'</strong><br>'+label('Click the globe or pinch to zoom.')
 return '<strong>'+label('Choose a spot for your camp')+'</strong><br>'+label('Click a fairly flat area.')+
  '<p><mark>'+label('Tip')+'</mark> '+label('Pick a coast or riverbank to open shipping routes.')+'</p>'
}
function placePicker(needed){
 const options=places.map(([name],i)=>'<option value="'+i+'" '+(i===placeIndex?'selected':'')+'>'+label(name)+'</option>').join('')
 return btn('cancel','← '+label('Back to globe'),'back-globe')+'<h1>'+label('Choose a place')+'</h1>'+
  '<select id="place" aria-label="'+label('Choose a place')+'">'+options+'</select>'+
  (busy?'<p role="status">'+esc(busy)+'</p>':proposal?.error?'<p class="error" role="status">'+esc(proposal.error)+'</p>':'')+
  btn('found',label('Start camp'),'gold full',needed||!proposal?.site?'disabled':'')
}
async function choosePlace(index){
 placeIndex=index
 globeMode='places'
 const [,lon,lat,country,zone]=places[index]
 const token=++request
 busy=surveying;proposal=null;render()
 const w=await loadAtlas()
 if(!w||token!==request)return
 w.show()
 w.preview([lon,lat])
 try{
  // Search a short stretch of bank if the preferred site is occupied.
  for(const [dx,dy] of [[0,0],[.016,0],[-.016,0],[0,.014],[0,-.014]]){
   const center=[lon+dx,lat+dy]
   const field=await survey(center,w.style)
   if(token!==request)return
   let site
   try{site=shape(field,g.rules)}catch{continue}
   if(g.camps.some(c=>!c.generated&&overlaps(center,site,c)))continue
   if(!site.mask.some((open,r)=>open&&berth({field},{r,open})))continue
   const code=await region(center)||country
   if(token!==request)return
   proposal={site,center,field,code,zone}
   if(dx||dy)w.preview(center)
   w.show(site,center)
   metrics.track('terrain_preview',{terrain:'atlas',result:'ok'})
   return
  }
  proposal={error:label('No free riverbank here. Try another city.')}
 }catch(error){
  if(token===request)proposal={error:label('Map unavailable')}
 }finally{if(token===request){busy=false;render()}}
}
let world,current=null,model,proposal,busy=false,request=0,selected='home',notice
// Every pair of camps within reach gets a natural way, surveyed in the
// background over the relief and the water: footpaths, and rowing boats
// where no bridge crosses. Trade and visits use it until a road is built.
let linking=false
const unlinked=new Set()
// Heavy surveys wait until the player is back on the globe and the browser
// is idle, so they never stall play inside a camp.
const calm=async()=>{
 while(current||document.hidden)await new Promise(r=>setTimeout(r,3000))
 await new Promise(r=>(window.requestIdleCallback??setTimeout)(r,{timeout:1500}))
}
async function linkCamps(){
 if(linking||!world?.style)return
 linking=true
 try{
  g.trails??=[]
  // Lines surveyed before river routes kept to the water: trace them again.
  for(const r of g.shipping??[]){
   if(!r.path||r.afloat)continue
   await calm()
   try{Object.assign(r,await navigateWater(g.camps[r.a],g.camps[r.b],world.style));world.pins(g.camps,g.roads,g.shipping,g.trails);save()}
   catch(error){r.afloat=true;console.warn('Ligne fluviale',error.message)}
  }
  for(let a=0;a<g.camps.length;a++)for(let b=a+1;b<g.camps.length;b++){
   const A=g.camps[a],B=g.camps[b]
   if(A.generated||B.generated)continue
   const km=111.32*Math.hypot((A.center[0]-B.center[0])*Math.cos(A.center[1]*Math.PI/180),A.center[1]-B.center[1])
   if(km>120||unlinked.has(a+':'+b)||g.trails.some(r=>r.a===a&&r.b===b||r.a===b&&r.b===a))continue
   await calm()
   if(g.camps[a]!==A||g.camps[b]!==B)break
   try{
    const way=await naturalPath(A,B,world.style)
    g.trails.push({a,b,natural:true,...way})
    world.pins(g.camps,g.roads,g.shipping,g.trails);save()
    if(!current)render()
   }catch(error){unlinked.add(a+':'+b);console.warn('Chemin naturel',A.name,B.name,error.message)}
  }
 }finally{linking=false}
}
// Deleting a camp is final: confirm in a modal that states what is lost.
function confirmDrop(k){
 const c=g.camps[k]
 if(!c||current)return
 const built=Object.values(c.cells).filter(v=>v.zone==null).length
 const links=[...g.roads,...(g.shipping??[])].filter(r=>r.a===k||r.b===k).length
 const trips=[...(g.transit??[]),...g.mail].filter(m=>(m.a===k||m.b===k)&&!m.received).length
 const many=(n,word,tail='')=>n+' '+word+(n>1?'s':'')+(tail?' '+tail+(n>1?'s':''):'')
 const lost=[many(c.pop,'habitant'),many(built,'construction'),links?many(links,'liaison','fermée'):'',trips?many(trips,'envoi','en route perdu'):'','ses réserves']
 dialog.className='confirm'
 dialog.innerHTML='<form method="dialog"><header><div><small class="kicker">SUPPRIMER UN CAMP</small><h1>Êtes-vous sûr ?</h1></div></header><section><p><b>'+esc(c.name)+'</b> sera supprimé définitivement avec '+lost.filter(Boolean).join(', ')+'.</p><p>Cette action ne peut pas être annulée.</p></section><footer><button value="cancel" autofocus>Annuler</button><button value="drop" class="danger">Supprimer '+esc(c.name)+'</button></footer></form>'
 dialog.returnValue=''
 dialog.onclose=()=>{
  dialog.onclose=null;dialog.className=''
  if(dialog.returnValue!=='drop'||g.camps[k]!==c)return
  removeCamp(g,k);metrics.track('camp_removed')
  world?.pins(g.camps,g.roads,g.shipping)
  save();render();say(c.name+' supprimé')
 }
 dialog.showModal()
}
function say(text){clearTimeout(notice);$('#message').textContent=text;notice=setTimeout(()=>$('#message').textContent='',4600)}
// Terrain arrays are large and rarely change: keep their JSON text and
// reuse it while their bytes are unchanged. Saves after each action are
// grouped and written when the browser is idle.
const arrays=new WeakMap()
function arrayText(v){
 const bytes=new Uint8Array(v.buffer,v.byteOffset,v.byteLength)
 let h=2166136261
 for(let i=0;i<bytes.length;i++)h=Math.imul(h^bytes[i],16777619)
 const known=arrays.get(v)
 if(known?.h===h&&known.n===bytes.length)return known.text
 const text=JSON.stringify(Array.from(v,x=>Math.round(x*10)/10))
 arrays.set(v,{h,n:bytes.length,text})
 return text
}
let saving=0,unexported=false,reloading=false
function serialize(){
  const parts=[]
  const text=JSON.stringify(g,(k,v)=>ArrayBuffer.isView(v)?'\u0001'+(parts.push(arrayText(v))-1)+'\u0001':v)
  return text.replace(/"\\u0001(\d+)\\u0001"/g,(_,i)=>parts[i])
}
function download(){
 const url=URL.createObjectURL(new Blob([serialize()],{type:'application/json'}))
 const a=document.createElement('a')
 a.href=url;a.download='Plop-Town-'+new Date().toISOString().slice(0,10)+'-D'+g.day+'.json'
 a.click();metrics.track('save_exported');setTimeout(()=>URL.revokeObjectURL(url),30000)
 unexported=false
}
function openSave(){
 const input=document.createElement('input')
 input.type='file';input.accept='.json,application/json'
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  let text,next
  try{
   if(file.size>32*1024*1024)throw Error()
   text=await file.text()
   next=readSave(text)
  }catch{
   metrics.track('save_import_failed',{reason:'invalid'})
   alert(english?'Invalid or incompatible Plop Town save. Your game is unchanged.':'Sauvegarde Plop Town invalide ou incompatible. Ta partie reste intacte.')
   return
  }
  const summary=(english?'Day ':'Jour ')+next.day+' · '+next.camps.map(c=>c.name).join(', ')
  if(g.camps.length){
   if(!confirm(summary+'\n'+(english?'Replace this game? A copy of the current game will download first.':'Remplacer cette partie ? Une copie de la partie actuelle sera téléchargée avant.')))return
   download()
  }
  try{storage.setItem(store,JSON.stringify(JSON.parse(text)))}
  catch{metrics.track('save_import_failed',{reason:'storage'});alert(english?'Not enough storage. Your game is unchanged.':'Stockage insuffisant. Ta partie reste intacte.');return}
  metrics.track('save_imported')
  reloading=true;clearTimeout(saving)
  storage.removeItem(viewKey)
  // The game may fill the quota. A missing view still opens the camp list.
  try{if(next.camps.length===1)storage.setItem(viewKey,JSON.stringify({camp:0}))}catch{}
  location.reload()
 }
 input.click()
}
function leaveCamp(){
 if(saveNow()){remember();return true}
 const en=language==='en'
 dialog.className='confirm'
 dialog.innerHTML='<form method="dialog"><header><h1>'+(offline?(en?'Leave this camp?':'Quitter ce camp ?'):(en?'Return to the globe?':'Retour au globe ?'))+'</h1></header><section><p>'+(en?'Storage is full. Download a copy before leaving?':'Stockage saturé. Télécharger une copie avant de quitter ?')+'</p></section><footer><button value="cancel">Annuler</button><button value="leave">'+(en?'Leave':'Quitter')+'</button><button class="gold" value="export">'+(en?'Export &amp; leave':'Exporter et quitter')+'</button></footer></form>'
 dialog.returnValue=''
 return new Promise(resolve=>{
  dialog.onclose=()=>{
   dialog.className='';dialog.onclose=null
   if(dialog.returnValue==='export')download()
   resolve(['export','leave'].includes(dialog.returnValue))
  }
  dialog.showModal()
 })
}
function saveNow(){
 if(reloading)return
 clearTimeout(saving);saving=0
 try{
  storage.setItem(store,serialize())
  return true
 }
 catch{metrics.track('save_failed');say('Stockage local saturé. Les dernières modifications ne sont pas sauvegardées.')}
}
function save(){
 unexported=true
 if(!saving)saving=setTimeout(saveNow,700)
}
function totals(){
 const income=keys.map(()=>0)
 const camps=current?[current]:g.camps
 const stock=camps.length?keys.map((_,j)=>camps.reduce((n,c)=>n+c.stock[j],0)):g.stock
 camps.forEach(c=>production(g,c).forEach((v,j)=>income[j]+=v))
 const compact=n=>n>=10000?num(Math.round(n/100)/10)+'k':n
 $('#stock').title=current?'Réserves de '+current.name:'Total des réserves'
 const signed=n=>n>0?'+'+compact(n):compact(n)
 $('#stock').innerHTML=stock.map((v,j)=>{
  const records=camps.map(c=>c.balance?.materials?.[j])
  const known=records.length&&records.every(Boolean)
  const change=known?records.reduce((n,r)=>n+r.net,0):income[j]
  let detail=labels[j]+' · '+v+' · Production brute '+signed(income[j])+' / j'
  if(known){
   const sum=key=>records.reduce((n,r)=>n+r[key],0)
   const exports=camps.reduce((n,c)=>n+c.balance.externalGoods[j],0)
   detail+=' · Dernier jour '+signed(change)+' (Production '+signed(sum('made'))+' · Échanges '+signed(sum('trade'))+' · Chantiers '+signed(-sum('works'))+' · Export '+signed(-exports)+')'
  }
  return '<div title="'+detail+'"><em>'+resource(j)+'</em><span>'+labels[j]+'</span><b>'+compact(v)+'</b><small>'+signed(change)+'</small></div>'
 }).join('')
 if(current){
  const b=current.balance
  const detail=b?'Récolte '+b.harvest+' · Consommation '+b.consumed+' / '+b.need+' · Import '+b.imported+' · Export '+(b.exported+(b.outside??0)):'Le bilan sera disponible au prochain jour'
  $('#stock').innerHTML+='<button data-act="food" class="food" title="Vivres · '+detail+'" aria-label="Vivres · Voir le bilan"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 10Q0 2 11 8Q10 2 17 2L14 9Q22 5 20 11" fill="#54804b"/><path d="M2 10h20l-3 11H5Z" fill="#af6732"/><path d="M2 12h20M6 16h12" stroke="#f0ba63" stroke-width="2"/></svg><b>'+compact(current.food??0)+'</b>'+(b&&b.consumed<b.need?'<i>!</i>':'')+'</button>'
 }
}
const info=(name,value)=>'<div class="row"><span>'+name+'</span><b>'+value+'</b></div>'
function render(){
 const savedTab=dock.querySelector('.switch')?.scrollLeft||0
 const savedScroll=dock.querySelector('.items')?.scrollLeft||0
 const savedY=dock.querySelector('.items')?.scrollTop||0
 totals()
 if(!$('#map').closest('.management'))$('#map').hidden=!!current||offline
 document.body.classList.toggle('mapless',offline&&!current)
 $('#village').hidden=!current
 document.body.classList.toggle('inside',!!current)
 const count=g.camps.length
 const needed=count&&!g.expandFree?Math.max(0,g.rules.expand-population(g)):0
 const day='<div class="day">Jour '+g.day+btn('next','Jour suivant  →','gold')+'</div>'
 if(current){
  const c=current
  const works=Object.values(c.zones??{}).some(z=>z.done<z.days)
  const identity=btn('campPanel','<b>'+esc(c.name)+'</b>'+'<small>'+icon('people',14)+c.pop+' / '+capacity(g,c)+(works?' · Travaux en cours':'')+'</small>','identity','title="'+label('Management')+'" aria-label="'+label('Management')+' · '+esc(c.name)+' · '+c.pop+' / '+capacity(g,c)+'"')
  layer.innerHTML='<div class="campbar">'+toolButton('back',offline?(english?'Back to camps':'Retour aux camps'):'Retour au globe')+identity+'</div><div class="camp-actions">'+btn('post',icon('sail')+icon('wagon'),'tool transport','aria-label="'+label('Connections')+'" title="'+label('Connections')+'"')+toolButton('stats',label('City stats'))+toolButton('studio',label('Workshop'))+'</div>'
  const extra=btn('extras','•••','extras','aria-label="Afficher les outils" aria-expanded="'+document.body.classList.contains('extras-open')+'"')
  const speeds=['Slow','Normal','Fast','Very fast','Real time'].map((v,i)=>
   btn('pace:'+i,label(v),'','aria-pressed="'+((g.pace??1)===i)+'"')).join('')
  const pace='<details class="tempo"><summary aria-label="'+label('Pace')+'" title="'+label('Pace')+'">'+
   icon('timer')+'</summary><div><strong>'+label('Pace')+'</strong>'+speeds+
   btn('pause',label(model?.activity?.paused()?'Resume':'Pause'))+'</div></details>'
  const time=btn('time',$('#village .period')?.textContent||'07 h 30','clock','title="'+label('Next time of day')+'"')
  const next=btn('next','<span>Suivant</span>'+icon('more',17),'gold','title="Jour suivant" aria-label="Jour suivant"')
  tools.innerHTML=extra+'<div class="sun">'+time+icon('day',18)+'<b>Jour '+g.day+'</b>'+pace+next+'</div>'+
   '<div class="camera">'+btn('camera',icon(cameraOpen?'close':'camera',19),'tool','aria-expanded="'+cameraOpen+'" aria-label="'+label('Map controls')+'" title="'+label('Map controls')+'"')+toolButton('focus','Recentrer · C')+toolButton('district','Quartier suivant · Q')+toolButton('overview','Territoire · T')+'<hr>'+toolButton('plus','Zoom avant · +')+toolButton('minus','Zoom arrière · −')+'<hr>'+toolButton('left','Tourner à gauche · A')+toolButton('right','Tourner à droite · D')+'</div>'
  if(g.day===1&&firstHouse&&!offline){
   tools.querySelector('.sun').insertAdjacentHTML('beforeend','<div class="day-help">'+btn('back',icon('back',16)+label('Explore the globe'),'explore-globe')+'</div>')
  }
  dock.innerHTML=toolbar(c)
  document.body.classList.toggle('explore',folded)
  const row=dock.querySelector('.items')
  if(row){
   row.scrollTop=savedY;row.scrollLeft=savedScroll
   if(row.scrollWidth<=row.clientWidth+1)row.parentElement.classList.add('fits')
  }
  dock.querySelector('.switch').scrollLeft=savedTab
  return
 }
 document.body.classList.remove('explore','extras-open','atlas-open')
 dock.innerHTML=''
 tools.innerHTML=btn('atlasMenu','☰','atlas-menu','aria-label="Afficher les outils" aria-expanded="false"')+btn('studio',label('Workshop'))+
  (!offline&&!proposal&&!busy?btn('cancel',icon('back',20)+'<span>'+(english?'Reset view':'Recentrer')+'</span>','reset-view'):'')
 const camps=g.camps.map((c,i)=>'<div class="camprow">'+btn('camp:'+i,esc(c.name)+'<span>'+c.pop+' hab.  ↗</span>','camp')+btn('drop:'+i,icon('remove',17),'drop','title="Supprimer '+esc(c.name)+'" aria-label="Supprimer '+esc(c.name)+'"')+'</div>').join('')
 const saved=count?'<details class="camp-list"><summary>Mes camps · '+count+'</summary>'+camps+btn('stats',icon('overview',16)+' Statistiques des camps','full stats-open')+day+'</details>':''
 const footer='<nav class="start-links">'+restoreButton()+guide+'</nav>'
 const limit=needed?'<p class="limit">Encore '+needed+' habitants pour fonder un autre camp.</p>'+
  btn('allowCamps',label('Allow new camps without conditions'),'allow-camps'):''
 const name='<input id="name" autocomplete="off" maxlength="27" aria-label="Nom du camp" value="Camp '+(count+1)+'">'
 const start=english?'Start camp':'Créer le camp'
 let block=''
 if(offline&&!busy){
  layer.innerHTML=btn('retry','←　'+(english?'Back to globe':'Retour au globe'),'back-globe')+saved+
   '<div class="local-start"><div class="land-preview">'+name+'</div><div class="choices"><h1>'+(english?'Custom terrain':'Terrain personnalisé')+'</h1>'+
   '<button data-create class="gold full" '+(needed?'disabled':'')+'>'+start+'</button>'+limit+'</div></div>'+footer+(atlasStatus?atlasHelp():'')
  terrainPicker(layer.querySelector('.local-start'),language,land=>{
   try{proposal={...land,site:shape(land.field,g.rules)}}
   catch(error){metrics.track('terrain_preview',{terrain:'generated',result:'blocked'});say(error.message);return}
   metrics.track('terrain_preview',{terrain:'generated',result:'ok'})
   found()
  })
  consentControl(layer,metrics,language)
  return
 }
 if(globeMode==='places'&&!current&&!offline){layer.innerHTML=placePicker(needed)+(proposal?.site?limit:'');return}
 if(busy)block='<p role="status">'+esc(busy)+'</p>'+(world&&busy===surveying?btn('cancel','Annuler','sub'):'')
 else if(proposal){
  const {site,center}=proposal
  if(proposal.owner){
   block+='<p>Clique sur la carte du côté à agrandir. Chaque clic déplace l’aperçu.</p>'
   if(!site){layer.innerHTML=block+'<p>'+esc(proposal.error||'')+'</p>'+btn('return','Annuler','sub');return}
   for(const r of proposal.links)block+=info('Raccord',esc(g.camps[r.b].name))
   block+=info('Surface après extension',num(site.area)+' km²')+info('Or disponible',proposal.owner.stock[4])+btn('buy','Agrandir · '+g.rules.goldCost+' or','gold full',proposal.owner.stock[4]<g.rules.goldCost?'disabled':'')+btn('return','Annuler','sub')
   layer.innerHTML=block;return
  }
  block=btn('cancel','←　'+(english?'Back to globe':'Retour au globe'),'back-globe')
  if(site){
   const country=proposal.code.split('-')[0]
   const place=country?new Intl.DisplayNames([language],{type:'region'}).of(country):landscape(proposal).name
   block+='<h1>'+esc(place)+'</h1>'+terrainKey(true)+'<details class="terrain-info"><summary>'+esc(styles[local(proposal)[0]].name)+' · '+num(site.area)+' km²</summary>'+
    info('Paysage',landscape(proposal).name)+
    info('Altitude',Math.round(site.min)+' | '+Math.round(site.max)+' m')+info('Pente moyenne',num(site.slope)+' %')+info('Ponts automatiques',site.bridges.length)+
    '<p>'+center[1].toFixed(4)+'° · '+center[0].toFixed(4)+'°</p></details>'+name+btn('found',start,'gold full',needed?'disabled':'')
  }else block+='<h1>'+label('Site unavailable')+'</h1><p class="error" role="status">'+esc(proposal.error)+'</p>'+
    (proposal.available!=null?info(label('Continuous area'),num(proposal.available)+' km²'):'')+
    (proposal.surveyed?terrainKey(false):'')+
    (proposal.spots?'<p class="room-hint">'+(proposal.spots.length>1?'Les zones en vert ont assez de place. Touche-en une pour la prévisualiser.':proposal.spots.length?'La zone en vert a assez de place. Touche-la pour la prévisualiser.':'Rien d’assez grand tout près. Essaie une vallée plus large.')+'</p>':'')+
    (proposal.alternative?btn('nearby',proposal.spots?'Voir la place la plus proche':label('Try the marked spot'),'gold full'):btn('wider',label('Explore nearby'),'full'))+
    btn('places',label('Choose a place'),'full')
 }else{
  block=globeMode==='manual'?
   btn('cancel','← '+label('Back to globe'),'back-globe')+'<div id="globe-hint" translate="no">'+globeHint()+'</div>':
   saved+'<h1>'+label('Find a camp')+'</h1>'+btn('manual',icon('focus')+label('Pick on the globe'),'full gold locate')+
   btn('places',icon('district')+label('Choose a place'),'full locate')
 }
 const home=!busy&&!proposal&&globeMode!=='manual'
 layer.innerHTML=block+(proposal?.site?limit:'')+(home?footer:'')
 if(home)consentControl(layer,metrics,language)
}
function costMarkup(b){
 return b.cost.map((v,j)=>v?'<span class="cost" title="'+labels[j]+'">'+resource(j)+v+'</span>':'').join('')||'Gratuit'
}
function price(b){return b.cost.map((v,j)=>v?glyphs[j]+v:'').filter(Boolean).join('  ')||'Gratuit'}
async function pick(center,style){
 if(proposal?.owner){
  const {owner}=proposal
  try{
   const {site,links}=extendToward(owner,g.camps,g.rules,center)
   proposal={owner,site,links,center:owner.center}
   world.show(site,owner.center)
  }catch(error){proposal={owner,center:owner.center,error:error.message};world.show(owner.site,owner.center)}
  render();return
 }
 if(globeMode==='places')return
 globeMode='manual'
 if(!world.regional){
  cancel('manual')
  world.approach(center)
  return
 }
 const token=++request
 proposal=null;world.show();world.preview(center);busy=surveying;render()
 let field
 const free=site=>!g.camps.some(c=>!c.generated&&overlaps(center,site,c))
 try{
  const [terrain,code]=await Promise.all([survey(center,style),region(center)])
  field=terrain
  if(request!==token)return
  const site=shape(field,g.rules)
  if(!free(site))throw Error('Cette zone empiète sur un autre camp.')
  proposal={site,center,field,code}
  world.show(site,center,suitability(center,field,g.rules,g.camps,site))
  metrics.track('terrain_preview',{terrain:'atlas',result:'ok'})
 }catch(e){
  if(token!==request)return
  if([401,402,403,429].includes(e.status))return withoutAtlas(e.status)
  metrics.track('terrain_preview',{terrain:'atlas',result:'blocked'})
  proposal={center,error:e.message,available:e.available}
  if(field){
   const guide=suitability(center,field,g.rules,g.camps)
   if([...roomless,'Cette zone empiète'].some(m=>e.message.startsWith(m))){
    proposal.spots=room(field,g.rules,{keep:free})
    guide.alternative=proposal.spots.length?project(center,...proposal.spots[0].at):null
   }
   proposal.surveyed=true;proposal.alternative=guide.alternative
   world.show(null,center,guide)
   if(proposal.spots?.length)world.spots(proposal.spots,center)
  }
 }
 finally{if(token===request){busy=false;render()}}
}
function newCamp(land,name){
 return {...land,contourGrid:1,gridVersion:3,stock:g.camps.length?initial().stock:[...g.stock],books:0,plans:[],pop:g.rules.settlers,cells:{},name}
}
async function found(){
  if(!proposal?.site||busy||proposal.owner)return
  const camp=newCamp(proposal,globeMode==='places'?label(places[placeIndex][0]):$('#name').value.trim()||'Camp '+(g.camps.length+1))
  g.camps.push(camp);metrics.track('camp_founded',{terrain:camp.generated?'generated':'atlas',number:g.camps.length});world?.pins(g.camps);save();linkCamps();await enter(camp,'new')
}
async function enter(c,source='open'){
 globeMode=''
 const start=performance.now()
 if(c.generated&&!offline)withoutAtlas()
 request++;proposal=null;busy=false
 const token=request
 busy='Préparation du terrain…';render()
 const [{village},code]=await Promise.all([import('./village'),c.code??region(c.center)])
 if(token!==request)return
 c.code=code;busy=false
 if(returnView){
  returnView=null
  if(history.state?.plopGlobe)history.back()
 }
 current=c;routeMode='';elevated=porchMode=false;tab='buildings'
 firstHouse=!Object.keys(c.cells).length
 folded=!!reason(g,c,'home')
 selected=folded?'nav':'home'
 historyLog=edits(c);dragging=false;render()
 function refreshHome(){
  const identity=layer.querySelector('.identity')
  const count=c.pop+' / '+capacity(g,c)
  identity.querySelector('small').lastChild.textContent=count+(Object.values(c.zones??{}).some(z=>z.done<z.days)?' · Travaux en cours':'')
  identity.setAttribute('aria-label',label('Management')+' · '+c.name+' · '+count)
  totals()
  tools.querySelector('.day-help')?.remove()
 }
 function modify(i,grid,edge,plan,erase=false){
  if(plan?.restyle){
   if(!restyle(c.cells,grid,i,streetStyles[selected]??0).length)return false
   save();model.redraw(selected);render();return true
  }
  if(plan?.building){
   for(const j of i)c.cells[j]=plan.next.cells[j]
   firstHouse=false
   c.stock=plan.next.stock
   c.pop=Math.min(c.pop,capacity(g,c))
   Object.assign(c.corners??={},plan.offsets)
   save();render();model.redraw(selected)
   return true
  }
  if(plan){
   const error=(isLine(selected)||isStreet(selected)||selected==='port'||selected==='marina')?quoteLine(g,c,selected,plan,true).error:reason(g,c,selected)||reserve(c,plan)
   if(error){say(error);return false}
   save();render();model.redraw(selected)
   if(isZone(selected))say(zoneName(plan)+' · Chantier lancé pour '+plan.days+' jours de travail')
   return true
  }
  const existing=Array.isArray(i)?null:c.cells[i]
  const action=erase?'remove':selected
  const zone=c.zones?.[existing?.zone]
  if(action==='remove'&&zone&&!confirm(translate('Retirer toute la zone « '+zoneName(zone)+' » ('+zone.lots.length+' cases) sans remboursement ?')))return null
  let changed=false
  for(const j of Array.isArray(i)?i:[i]){
   const error=j<0?'Hors du périmètre.':build(g,c,j,action,false,grid,edge,fortPart)
   if(error){say(error);break}
   if(streetStyles[action]&&c.cells[j]?.id===action)c.cells[j].profile=streetStyles[action]
   changed=true
  }
  if(changed&&action==='port')say((c.cells[i].wing!=null?'Aile du port niveau ':'Port niveau ')+c.cells[i].h+' · capacité totale '+portLevel(c)+' · Relie-le à une rue puis ouvre Routes, ports et poste.')
  if(changed){
   const home=action==='home'&&Number.isInteger(i)
   const unlock=home&&Object.values(g.catalog).some(b=>b.requires==='home')
   firstHouse=false
   model.redraw(action,home?i:null)
   if(!dragging){
    save()
    if(home&&!unlock)refreshHome()
    else render()
   }
  }
  return changed
 }
 model=village($('#village'),c,(...args)=>{
  if(dialog.classList.contains('inspecting'))return false
  if(!dragging)historyLog.begin(selected==='home'&&!args[3]&&!args[4]&&Number.isInteger(args[0])?args[0]:undefined)
  const result=modify(...args)
  if(result&&!args[4]&&selected!=='remove')model.activity.plop?.(selected)
  if(result!==null)metrics.build(args[4]?'remove':selected,result,g.day,freeTool()?'free':'grid')
  if(!dragging)historyLog.end()
  return result
 },false,()=>dialog.classList.contains('inspecting')?{id:'nav'}:({id:selected,fortified,fortPart,profile:streetStyles[selected]??0,routeMode,finish:finish[selected],follow:followStreet&&canArch({id:selected}),elevated:elevated&&isStreet(selected)&&!['bridge','quay'].includes(selected),fill:porchMode===2,porch:!!porchMode&&!folded&&!!g.catalog[selected]&&canArch({id:selected}),kind:selected==='bridge'?bridgeKind:variant,free:freeTool(),linear:linear||selected==='pedestrian'&&streetStyles.pedestrian===3||!!routeMode||selected==='cycleway',unit:g.catalog[selected]?.cost,price,quote:plan=>quoteLine(g,c,selected,plan)}),{
  game:g,save,
  scenery:offline||c.generated?null:async()=>{
   const key=sessionStorage.getItem(keySlot),preset=import.meta.env.VITE_MAPTILER_STYLE
   const style=world?.style??(key?personalStyle(key):preset?await json(preset):null)
   if(style&&current===c)return survey(c.center,style,true)
  },
  blocked(){metrics.build(selected,false,g.day,freeTool()?'free':'grid')},
  suggest(id){
   if(id==='nav')return navigate()
   if(id==='remove'){folded=false;selected=id;model.refresh();render();return}
   selected=id;tab=categoryOf(id)
   folded=elevated=porchMode=followStreet=drawBuildings=false;linear=true;routeMode=''
   if(id!=='remove')lastTool[tab]=id
   model.refresh();render()
   dock.querySelector('.items .gold')?.scrollIntoView({block:'nearest',inline:'nearest'})
  },
  begin(){historyLog.begin();dragging=true},
  end(){historyLog.end();dragging=false;save();render()}
 })
 metrics.track('camp_entered',{terrain:c.generated?'generated':'atlas',source,load_ms:Math.round(performance.now()-start)})
}
// Back from the globe returns to the camp and camera that opened it.
let returnView
addEventListener('popstate',async()=>{
 if(!returnView||current||dialog.open||history.state?.plopGlobe)return
 const {camp,view}=returnView
 returnView=null
 if(!g.camps.includes(camp))return
 world?.show()
 await enter(camp,'restore')
 if(current===camp)model.setView(view)
})
function cancel(mode=''){
 globeMode=mode
 request++;proposal=null;busy=false;world?.show();render()
}
document.addEventListener('click',async e=>{
 for(const panel of document.querySelectorAll('.tempo[open],.weather[open]')){
  if(!panel.contains(e.target))panel.open=false
 }
 const action=e.target.closest('[data-act]')?.dataset.act
 if(!action)return
 const [kind,id]=action.split(':')
 switch(kind){
 case 'allowCamps':{
  const name=$('#name')?.value
  g.expandFree=true;save();render()
  if(name&&$('#name'))$('#name').value=name
  break
 }
 case 'manual':globeMode='manual';render();break
 case 'places':return choosePlace(placeIndex)
 case 'time':$('#village .period')?.click();break
 case 'pause':$('#village .run')?.click();render();break
 case 'pace':g.pace=+id;model.activity.setPace();save();render();break
 case 'atlasMenu':
  tools.querySelector('.atlas-menu').setAttribute('aria-expanded',document.body.classList.toggle('atlas-open'))
  break
 case 'extras':document.body.classList.toggle('extras-open');render();break
 case 'campPanel':return manage()
 case 'finish':finish[selected]=+id;model.refresh();render();break
 case 'follow':followStreet=!followStreet;drawBuildings=false;model.refresh();render();break
 case 'elevated':routeMode='';elevated=!elevated;model.refresh();render();break
 case 'camera':{
  cameraOpen=!cameraOpen
  const control=tools.querySelector('[data-act=camera]')
  control.setAttribute('aria-expanded',cameraOpen)
  control.innerHTML=icon(cameraOpen?'close':'camera',19)
  break
 }
 case 'porch':porchMode=porchMode?false:1;followStreet=drawBuildings=false;model.refresh();render();break
 case 'arch':porchMode=+id+1;model.refresh();render();break
 case 'draw':if(['quay','port'].includes(selected))freePier=!freePier;else drawBuildings=!drawBuildings;model.refresh();render();break
 case 'trail':routeMode=routeMode?'':'trail';model.refresh();render();break
 case 'mode':linear=!linear;model.refresh();render();break
 case 'undo':case 'redo':undo(kind==='redo');break
 case 'nav':document.body.classList.remove('extras-open');navigate();break
 case 'plus':case 'minus':case 'left':case 'right':model.cameraStep(kind);break
 case 'prev':case 'more':{
  const row=dock.querySelector('.items')
  row.scrollBy({left:(kind==='prev'?-1:1)*row.clientWidth*.77,behavior:'smooth'})
  break
 }
 case 'studio':return manage('workshop')
 case 'camp':{
  const source=current?'switch':'open'
  if(current){model.dispose();current=null}
  world?.show();return enter(g.camps[id],source)
 }
 case 'drop':return confirmDrop(+id)
 case 'food':case 'stats':return manage(current?'city':'empire')
 case 'cancel':cancel();world?.reset();break
 case 'local':metrics.track('custom_terrain_selected');withoutAtlas();break
 case 'restore':return openSave()
 case 'forget':sessionStorage.removeItem(keySlot);render();break
 case 'connect':{
  const field=e.target.closest('details').querySelector('#atlas-key'),key=field.value.trim()
  if(!/^[a-zA-Z0-9_-]{8,128}$/.test(key)){
   field.setCustomValidity(english?'Paste only the public API key.':'Colle uniquement la clé API publique.')
   field.reportValidity()
   field.oninput=()=>field.setCustomValidity('')
   return
  }
  if(dialog.open)dialog.close()
  sessionStorage.setItem(keySlot,key)
  // Continue with the same retry path.
 }
 case 'retry':
  restoreGlobe=false
  atlasStatus=0;sessionStorage.removeItem('mapzero.status')
  offline=false;sessionStorage.removeItem('mapzero.offline')
  render();await loadAtlas();break
 case 'wider':{
  const center=proposal?.center
  if(center){cancel();world.map.easeTo({center,zoom:Math.min(world.map.getZoom()-1.5,10),duration:450})}
  break}
 case 'nearby':if(proposal?.alternative)return pick(proposal.alternative,world.style);break
 case 'found':return found()
 case 'next':{
  const due=g.mail.filter(m=>!m.received&&m.due===g.day+1)
  if(current){model.mergeHomes();model.activity.recordDay()}
  advance(g)
  metrics.track('day_advanced',{day:g.day,camps:g.camps.length,population:population(g)})
  if(current){
   model.refresh()
   historyLog.clear();model.redraw('day')
  }
  save();render()
  if(due.length)say('Courrier livré à '+[...new Set(due.map(m=>g.camps[m.b].name))].join(', '))
  break}
 case 'post':return manage('connections')
 case 'expand':{
  try{
   const owner=current,site=owner.site
   if(offline||owner.generated){
    const next=enlarge(owner,owner.generated?[owner]:g.camps.filter(c=>!c.generated),g.rules)
    if(owner.stock[4]<g.rules.goldCost){say('Or insuffisant');return}
    if(!confirm(translate('Agrandir · +0,20 km²　◆ ')+g.rules.goldCost))return
    owner.stock[4]-=g.rules.goldCost;owner.site=next
    metrics.track('camp_expanded');save();model.dispose();current=null;await enter(owner,'expand');return
   }
   if(!await loadAtlas()||current!==owner)return
   model.dispose();current=null
   proposal={owner,center:owner.center}
   render();world.map.resize();world.map.jumpTo({center:owner.center,zoom:14,pitch:0})
   world.show(site,owner.center)
  }catch(error){say(error.message)}
  break}
 case 'buy':{
  const {owner,site}=proposal
  if(owner.stock[4]<g.rules.goldCost||g.camps.some(c=>c!==owner&&!c.generated&&overlaps(owner.center,site,c)))return
  owner.stock[4]-=g.rules.goldCost
  owner.site=site
  for(const r of proposal.links)if(!g.roads.some(t=>t.a===r.a&&t.b===r.b||t.a===r.b&&t.b===r.a))g.roads.push(r)
  world.pins(g.camps,g.roads,g.shipping,g.trails);save()
  metrics.track('camp_expanded');world.show();await enter(owner,'expand');say('Territoire agrandi de 0,20 km²');break}
 case 'return':world.show();return enter(proposal.owner)

 case 'back':if(!await leaveCamp())return
  unexported=false
  returnView={camp:current,view:model.view()}
  if(!history.state?.plopGlobe)history.pushState({plopGlobe:true},'')
  const last=g.camps.indexOf(current);model.dispose();current=null;cancel();await loadAtlas()
  if(current)return
  world?.map.resize();world?.reset()
  const routes=[...g.roads,...(g.shipping??[]).filter(r=>r.path)]
  if(world&&routes.length){
   const paths=routes.filter(r=>r.a===last||r.b===last).flatMap(r=>r.path)
   if(paths.length){
    const ends=routes.filter(r=>r.a===last||r.b===last).flatMap(r=>[g.camps[r.a].center,g.camps[r.b].center])
    const points=paths.concat(ends)
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    world.map.stop()
    world.map.fitBounds([[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]],{padding:100,maxZoom:14,bearing:0,pitch:0,duration:0})
   }
  }
  break
 case 'farms':case 'services':case 'industry':case 'ways':case 'shops':case 'buildings':case 'garden':case 'monument':{
  document.body.classList.remove('extras-open')
  if(tab===kind&&!folded&&selected!=='remove'){navigate();break}
  routeMode='';porchMode=false;folded=false;tab=kind
  selectTab(current)
  render()
  const row=dock.querySelector('.items')
  if(!row){model.refresh();break}
  row.scrollLeft=row.scrollTop=0
  row.querySelector('.gold')?.scrollIntoView({block:'nearest',inline:'nearest'})
  dock.querySelector('.chosen')?.scrollIntoView({block:'nearest',inline:'nearest'})
  model.refresh();break}
 case 'variant':lastTool[tab]=variant=id;selected=toolId(id);porchMode=false;render();model.refresh();break
 case 'span':bridgeKind=id;selected=lastTool[tab]='bridge';folded=false;render();model.refresh();break
 case 'module':fortPart=+id;render();model.refresh();break
 case 'walltype':fortified=!!+id;render();model.refresh();break
 case 'greenway':
  routeMode=''
  streetStyles.boulevard=2;selected=lastTool.ways='boulevard';elevated=false;folded=false
  render();model.refresh();break
 case 'choose':
  routeMode=''
  if(id==='boulevard'&&streetStyles[id]===2)streetStyles[id]=0
  porchMode=false;folded=false;selected=id
  if(id!=='remove')lastTool[tab]=id
  render();model.refresh()
  if(id==='port'&&!freePier)say(model.coast())
  if(id==='marina'||id==='quay')say(model.shoreFocus())
  break
 case 'district':say('Centre de quartier '+model.district());break
 case 'overview':model.focus(true);break
 case 'focus':model.focus();break
 }
})
document.addEventListener('keydown',e=>{
 if(!current||dragging||document.querySelector('dialog[open],.studio')||e.target.matches('input,select,textarea,[contenteditable]'))return
 if(e.key==='Escape'){
  if(model.planning())model.refresh()
  else if(porchMode){porchMode=false;model.refresh();render()}
  else navigate()
  return
 }
 const k=e.key.toLowerCase()
 if(!e.altKey&&!e.metaKey&&!e.ctrlKey){
  if(k==='r'&&!e.repeat&&g.catalog.quarry.enabled){
   e.preventDefault()
   const why=reason(g,current,'quarry')
   if(why)return say('Carrière · '+why)
   tab='industry';folded=false;render()
   const quarry=dock.querySelector('[data-act="choose:quarry"]')
   if(!quarry)return
   quarry.click()
   dock.querySelector('.items .gold').scrollIntoView({block:'nearest',inline:'nearest'})
   return
  }
  const action=shortcuts[Number(k)-1]||({c:'focus',t:'overview',q:'district',a:'left',d:'right','+':'plus','=':'plus','-':'minus',g:'choose:remove',x:'mode'})[k]
  if(action&&!e.repeat){e.preventDefault();document.querySelector('[data-act="'+action+'"]')?.click()}
  if(k==='f'||k==='p')if(!e.repeat)document.querySelector('#village '+(k==='f'?'.density':'.run'))?.click()
 }
 if((e.metaKey||e.ctrlKey)&&['z','y'].includes(k)){
  e.preventDefault()
  undo(k==='y'||e.shiftKey)
 }
})
function input(name,v,min=0,max=9999,step=1){
 return '<input name="'+name+'" type="number" required value="'+v+'" min="'+min+'" max="'+max+'" step="'+step+'">'
}
function check(name,v){return '<input name="'+name+'" type="checkbox" '+(v?'checked':'')+'>'}
dock.addEventListener('change',e=>{
 if(!e.target.matches('.street-style'))return
 streetStyles[selected]=+e.target.value
 if(selected==='pedestrian'&&streetStyles.pedestrian===3)routeMode=''
 model.refresh();render()
})
dock.addEventListener('wheel',e=>{
 const row=dock.querySelector('.items')
 if(compactUI.matches&&row&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){row.scrollLeft+=e.deltaY;e.preventDefault()}
},{passive:false})
$('#admin').onclick=()=>manage()
function manage(section='general'){
 if(current)model.mergeHomes()
 document.body.classList.remove('extras-open')
 management(dialog,g,current,section,{
  esc,num,metrics,download,guide,settings,
  activity:current?model.activity:null,
  sun(on){g.solarCycle=on;if(!on&&g.pace===4){g.pace=1;render()}model?.syncSun();saveNow()},
  atlasHelp:offline&&!current&&!atlasStatus?atlasHelp():'',
  forget:sessionStorage.getItem(keySlot)?()=>{sessionStorage.removeItem(keySlot);withoutAtlas()}:null,
  languageChanged(next){
   if(!saveNow())return false
   remember()
   sessionStorage.setItem('plop.resume',JSON.stringify({globeMode,placeIndex,selected,tab,folded,variant,weather:$('#village .weather select')?.value,paused:model?.activity?.paused(),center:proposal?.center,name:$('#name')?.value,scroll:$('#desk-panel').scrollTop}))
   localStorage.setItem('mapzero.language',next)
   reloading=true;location.reload()
   return true
  },
  style:current?.style||(current?local(current)[0]:'alsace'),
  projects:()=>current?projects(current):'',
  expand:()=>btn('expand','Agrandir · +0,20 km²　◆ '+g.rules.goldCost),
  async connections(host){
   if(!world&&g.camps.some(c=>!c.generated))await loadAtlas()
   if(!host.isConnected)return
   return logistics(g,world,current,{host,esc,num,commit(){
    if(current){historyLog.clear();model.refresh();model.redraw('post')}
    save();render()
   }})
  }
 })
}
function settings(section,close){
 const list=Object.entries(g.catalog)
 const reserves=g.camps.length?g.camps:[{stock:g.stock,name:'Départ'}]
 const fields=ids=>'<div class="grid">'+ids.map(id=>{
  const [title,...args]=bounds[id]
  return '<label>'+title+input(id,g.rules[id],...args)+'</label>'
 }).join('')+'</div>'
 const card=(name,graph,body,hint='')=>'<details><summary>'+icon(graph)+name+'</summary>'+
  (hint?'<details class="info"><summary aria-label="'+label('More information')+'">i</summary><p>'+hint+'</p></details>':'')+body+'</details>'
 const supplies=reserves.map((c,i)=>'<details '+(c===current||reserves.length===1?'open':'')+'><summary>'+esc(c.name)+'</summary><div class="grid">'+
  keys.map((k,j)=>'<label>'+resource(j)+k+input('stock'+i+'-'+j,c.stock[j],0,1e9)+'</label>').join('')+
  (g.camps.length?'<label>Livres'+input('books'+i,c.books,0,1e9)+'</label>':'')+'</div></details>').join('')
 const columns=keys.map(k=>'<th>'+k+'</th>').join('')
 const rates='<table><tr><th>Région</th>'+columns+'</tr>'+Object.entries(g.rates).map(([r,values])=>'<tr><th>'+r+'</th>'+values.map((v,j)=>'<td>'+input(r+j,v,0,10,.05)+'</td>').join('')+'</tr>').join('')+'</table>'
 const catalog='<input type="search" placeholder="Filtrer les constructions…"><table><tr><th>Nom</th><th>Actif</th><th>Libre</th><th>Hab.</th><th>Prérequis</th>'+columns+'<th>Rendement</th></tr>'+
  list.map(([id,b])=>'<tr><td><input name="'+id+'" maxlength="25" required value="'+esc(translate(b.name))+'"></td><td>'+check(id+'en',b.enabled)+'</td><td>'+check(id+'open',b.open)+'</td><td>'+input(id+'pop',b.pop)+'</td><td><select name="'+id+'req"><option value="">Aucun</option>'+
   list.filter(([k])=>k!==id).map(([k,item])=>'<option value="'+k+'" '+(b.requires===k?'selected':'')+'>'+esc(item.name)+'</option>').join('')+'</select></td>'+
   b.cost.map((v,j)=>'<td>'+input(id+j,v)+'</td>').join('')+'<td>'+(b.yielding?input(id+'rate',b.yielding[1])+' '+keys[b.yielding[0]]:'·')+'</td></tr>').join('')+'</table>'
 section.innerHTML='<form class="rules">'+(current?variants(current):'')+
  card('Réserves locales','farms',supplies)+
  card('Territoires et population','district',fields(['area','slope','range','goldCost','settlers','expand','housing','floors'])+'<label>'+check('expandFree',g.expandFree)+' Autoriser les nouveaux camps sans condition</label>','Les limites géographiques et la population de départ concernent les prochains camps.')+
  card('Ponts','ways',fields(['span','bridgeGrade','stoneLimit']),'La pente et le choix du matériau concernent les nouveaux ponts routiers et cyclables.')+
  card(label('Connections'),'network',fields(['woodKm','stoneKm','speed']))+
  card('Rendements régionaux','stats',rates,'Multiplicateurs appliqués à chaque journée de production.')+
  card('Catalogue de construction','buildings',catalog,'Libre ignore les prérequis, mais conserve les coûts. Les cinq colonnes de ressources indiquent le coût par étage. Le rendement est exprimé par jour, avant modulation régionale.')+
  '<footer><span role="status"></span><button type="reset">Annuler</button><button class="gold" type="submit">'+label('Save settings')+'</button></footer></form>'
 const form=section.querySelector('form'),search=form.querySelector('[type=search]')
 search.oninput=()=>{
  for(const row of [...search.nextElementSibling.rows].slice(1))row.hidden=!row.querySelector('input').value.toLowerCase().includes(search.value.toLowerCase())
 }
 form.addEventListener('invalid',e=>{
  search.value='';search.oninput()
  for(let p=e.target;p!==form;p=p.parentElement)if(p.matches('details'))p.open=true
 },true)
 let edited=false
 form.oninput=e=>{
  if(e.target.name)edited=true
  if(edited||e.target.id==='architecture')form.dataset.edited='1'
 }
 form.onreset=e=>{e.preventDefault();settings(section,close)}
 form.onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(form),status=form.querySelector('[role=status]')
  if(edited){
   const draft=initial()
   for(const k of Object.keys(bounds))draft.rules[k]=Number(f.get(k))
   draft.stock=g.camps.length?g.stock:keys.map((_,j)=>+f.get('stock0-'+j))
   draft.expandFree=f.has('expandFree')
   for(const [r,v] of Object.entries(draft.rates))draft.rates[r]=v.map((_,j)=>+f.get(r+j))
   for(const [id,b] of Object.entries(draft.catalog)){
    Object.assign(b,{name:f.get(id)===translate(g.catalog[id].name)?g.catalog[id].name:f.get(id).trim()||b.name,enabled:f.has(id+'en'),open:f.has(id+'open'),pop:+f.get(id+'pop'),requires:f.get(id+'req'),cost:b.cost.map((_,j)=>+f.get(id+j))})
    if(b.yielding)b.yielding[1]=+f.get(id+'rate')
   }
   const error=applyRules(g,draft)
   if(error){status.textContent=error;return}
   g.camps.forEach((c,i)=>{
    c.stock=keys.map((_,j)=>+f.get('stock'+i+'-'+j))
    c.books=+f.get('books'+i)
   })
   if(current){
    if(!folded&&!g.catalog[selected]?.enabled)selectTab(current)
    historyLog.clear();model.refresh();model.redraw()
   }
   unexported=true;cancel()
  }
  const choice=form.querySelector('#architecture')?.value
  if(current&&choice&&choice!==(current.style||local(current)[0])){
   metrics.track('architecture_changed')
   historyLog.begin();current.style=choice;historyLog.end()
   model.refresh();model.redraw();save();render()
  }
  if(!saveNow()){status.textContent=label('Storage full');return}
  delete form.dataset.edited
  close();say(label('Settings saved'))
 }
}
// Where the player was: camp and camera, or the globe view. Restored after a
// reload (also after an update of the game) instead of starting on the globe.
const viewKey='mapzero.view.1'
function remember(){
 if(reloading)return
 try{
  const map=world?.overviewActive?null:world?.map
  storage.setItem(viewKey,JSON.stringify({
   camp:current?g.camps.indexOf(current):null,
   camera:current?model?.view?.():null,
   globe:map?{center:map.getCenter().toArray(),zoom:map.getZoom()}:JSON.parse(storage.getItem(viewKey)||'{}').globe
  }))
 }catch{}
}
const lastView=JSON.parse(storage.getItem(viewKey)||'{}')
addEventListener('pagehide',()=>{saveNow();remember();metrics.flush()})
addEventListener('beforeunload',e=>{
 saveNow();remember()
 if(unexported&&!reloading&&g.camps.length){e.preventDefault();e.returnValue=true}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveNow();remember();metrics.flush()}})
setInterval(remember,4000)
// Autosave every five minutes, on top of the save after each action.
setInterval(()=>{if(saveNow())say('Partie sauvegardée')},300000)
// Restoring a saved camp only needs the local terrain and simulation.
// Defer MapLibre, style and tile requests until the player needs the atlas.
let atlasRequest,restoreGlobe=true
async function loadAtlas(){
 if(offline)return
 if(world)return world
 if(atlasRequest)return atlasRequest
 atlasRequest=import('./world').then(({globe})=>globe(pick,withoutAtlas,i=>{world?.show();return enter(g.camps[i])})).then(w=>{
  if(offline){w.dispose();atlasRequest=null;return}
  world=w
  w.map.on('zoomend',()=>{
   const hint=$('#globe-hint')
   if(hint&&!w.overviewActive)hint.outerHTML='<div id="globe-hint" translate="no">'+globeHint()+'</div>'
  })
  atlasRequest=null
  if(restoreGlobe&&lastView.globe?.center)w.map.jumpTo({center:lastView.globe.center,zoom:lastView.globe.zoom})
  restoreGlobe=false
  w.pins(g.camps,g.roads,g.shipping,g.trails)
  linkCamps()
  if(trial)window.mapzeroWorld={world:w,game:()=>g,linkCamps}
  w.fleet(()=>g)
  return w
 }).catch(err=>{
  atlasRequest=null
  withoutAtlas(err.status||-1)
 })
 return atlasRequest
}
async function startInBrittany(){
 const token=++request
 busy='Préparation du terrain…';render()
 let land
 try{
  const response=await fetch(new URL('./brittany.bin',import.meta.url))
  if(!response.ok)throw Error()
  land=brittany(await response.arrayBuffer())
 }catch{
  if(token===request){cancel();loadAtlas()}
  return
 }
 if(token!==request||reloading)return
 const camp=newCamp({...land,zone:'Europe/Paris'},'Bretagne Nord')
 g.camps.push(camp)
 metrics.track('camp_founded',{terrain:'atlas',number:1})
 await enter(camp,'new')
 if(current===camp){
  // Frame both the shore and the first building plots.
  model.shoreFocus()
  const view=model.view()
  view.t[0]+=3;view.c[0]+=3;view.zoom=.52
  model.setView(view)
  saveNow();remember()
 }
}
async function resume(){
 const context=JSON.parse(sessionStorage.getItem('plop.resume')||'null')
 sessionStorage.removeItem('plop.resume')
 if(!savedGame&&!offline)return startInBrittany()
 if(g.camps[lastView.camp]){
  await enter(g.camps[lastView.camp],'restore')
  if(current&&lastView.camera)model.setView(lastView.camera)
  if(current&&context){
   ;({selected,tab,folded,variant}=context)
   const weather=$('#village .weather select')
   if(weather&&context.weather){
    weather.value=context.weather
    weather.dispatchEvent(new Event('input',{bubbles:true}))
   }
   if(context.paused&&!model.activity.paused())$('#village .run').click()
   render()
  }
 }else{
  render()
  const w=await loadAtlas()
  if(context&&w){
   globeMode=context.globeMode
   if(globeMode==='places')await choosePlace(context.placeIndex)
   else if(context.center)await pick(context.center,w.style)
   else render()
  }
  if(context?.name&&$('#name'))$('#name').value=context.name
 }
 if(context){manage();$('#desk-panel').scrollTop=context.scroll}
}
resume()
