import {saveOwnership} from './saveOwnership.js'
import {candidate,stageDistrict,districtLoader,commitDistrict,adjacentDistricts,districtGrid} from './districtPromotion.js'
import {isShop} from './commerce.js'
import {commitFree,detached} from './drawing.js'
import {dig,fillIn,isWaterway,navigable,waterways} from './waterways.js'
import {validShores} from './shores.js'
import {saveSlot} from './saveSlot.js'
import {replaced} from './release.js'
import {preferences,readView,takeResume,viewKey,resumeTownUrl} from './resume.js'
import {realStreets,nameStreets} from './streetNames.js'
import {calendar,clockText} from './solar.js'
import {paces} from './rhythm.js'
import {broadcast} from './visits.js'
import {daysPending,flushDays,recordDay} from './dayRecorder.js'
import {published,loadStyles,keepStyle,regionalChoices} from './regionStyles.js'
import {applies,designById,designFor,installDesigns,validDesigns} from './designs.js'
import {chooseLanguage,cityName,label} from './labels.js'
import {baseStyle,setStyle,stylable} from './localStyles.js'
import {defaultChoices,chosenStyles,initialConstructionStyle,setChoices,exposedStyles} from './architectureChoices.js'
import {parseLocalSave} from './saves.js'
import {checkImport} from './saveImport.js'
import {keySlot,configuredStyle} from './atlasKey.js'
import {insights,consentControl,syncControls} from './insights.js'
import {terrainPicker} from './localLand.js'
import {modules,garrison} from './defence.js'
let fortified=false,fortPart=0
import {herdNames,herdFor} from './pastures.js'
import {preview,lookOf} from './previews.js'
import {profiles,restyle} from './urban.js'
import {language,localize,translate} from './i18n.js'
import {icon,toolButton,resource} from './hud.js'
import {categories,categoryOf,toolsFor,toolId} from './toolbox.js'
import {edits} from './history.js'
import {isZone,gardens,monuments,zoneName,reserve,suggestions,instalment} from './zones.js'
import {isLine} from './lines.js'
import {terrace,finishes} from './roadside.js'
import {isStreet,widthLabel} from './streets.js'
const touchUI=matchMedia('(pointer: coarse)')
const compactUI=matchMedia('(max-width: 850px), (max-height: 580px)')
import {places} from './places.js'
import {berth,portLevel,portOf} from './ports.js'
import {brittany} from './brittany.js'
import {survey} from './tiles'
import {region,regionForCamp,warmRegions,optionsOf,styles,era,recommendedFor} from './styles.js'
import {logistics} from './logistics.js'
import {management} from './management.js'
import {naturalPath,navigateWater} from './navigation.js'
import {bridgeTypes} from './waterfront.js'
import {landscape,climate} from './biomes.js'
import {project,room,roomless,suitability,shape,overlaps,extendToward,enlarge} from './land'
import {initial,migrate,canArch,keys,capacity,production,build,reason,advance,population,bounds,applyRules,quoteLine,removeCamp,removePort} from './game'
const $=q=>document.querySelector(q)
const layer=$('aside'),tools=$('#tools'),dock=$('#dock'),dialog=$('#editor')
const english=language==='en'
$('#admin').innerHTML=icon('gear',20)+'<span>'+label('Management')+'</span>'
$('#admin').title=label('Management')
$('#admin').setAttribute('aria-label',label('Management'))
const guideLink=english?'<a href="/guide/">Guide</a>':'<a href="/fr/">Guide</a>'
const guide=english?'<a href="/about/">About</a><a href="/guide/">Guide</a>':'<a href="/fr/about/">À propos</a><a href="/fr/">Guide</a>'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const num=n=>n.toLocaleString(language,{maximumFractionDigits:2})
const labels=['Bois','Pierre','Briques','Fer','Or']
const glyphs=['♠','⬟','▤','⬢','◆']
const btn=(act,text,cl='',attrs='')=>'<button data-act="'+act+'" class="'+cl+'" '+attrs+'>'+text+'</button>'
const restoreButton=()=>btn('restore',english?'Open a save':'Ouvrir une sauvegarde','full restore','type="button"')
const trial=new URLSearchParams(location.search).has('essai')
const storage=trial?sessionStorage:localStorage
let forecourts=storage.getItem('plop.forecourts')==='1'
const saveAccess=saveOwnership(trial?null:navigator.locks)
const slot=saveSlot(storage,{canWrite:saveAccess.writable})
const savedGame=parseLocalSave(slot.text||'null')
const g=migrate(savedGame??initial())
installDesigns(g.designs??[])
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
// An unreachable globe is worth another try on every visit. A refused key or an
// exhausted quota is not, until the player asks.
if(preferences.getItem('mapzero.status')==='-1')for(const key of ['mapzero.status','mapzero.offline'])preferences.removeItem(key)
let offline=new URLSearchParams(location.search).has('local')||preferences.getItem('mapzero.offline')==='1'
const local=c=>[...new Set([...optionsOf(c),...Object.keys(styles)])]
let atlasStatus=Number(preferences.getItem('mapzero.status'))
function atlasHelp(){
 const keyLabel=english?'MapTiler API key':'Clé API MapTiler'
 const limited=[402,429].includes(atlasStatus)
 const message=limited?(english?'MapTiler request limit reached.':'Limite de requêtes MapTiler atteinte.'):
 [401,403].includes(atlasStatus)?(english?'Key or website not authorized.':'Clé ou domaine non autorisé.'):
 atlasStatus?(english?'Globe unavailable.':'Globe indisponible.'):''
 return (message?'<p role="status">'+message+' '+(english?'Your towns are still available.':'Tes cités restent accessibles.')+'</p>':'')+
 '<details class="atlas-help"><summary>'+(english?'Use my MapTiler key':'Utiliser ma clé MapTiler')+'</summary>'+
 '<ol><li><a target="_blank" rel="noopener noreferrer" href="https://cloud.maptiler.com/account/keys/">'+(english?'Sign in or create an account':'Se connecter ou créer un compte')+' ↗</a></li><li>'+
 (english?'Choose New key. Allow this origin':'Choisis New key. Autorise cette origine')+' <code>'+esc(location.origin)+'</code></li><li>'+
 (english?'Paste the public API key only. This tab will use your quota.':'Colle uniquement la clé API publique. Cet onglet utilisera ton quota.')+'</li></ol>'+
 '<input id="atlas-key" type="password" autocomplete="off" spellcheck="false" aria-label="'+keyLabel+'" placeholder="'+keyLabel+'">'+
 btn('connect',english?'Open globe':'Ouvrir le globe','full gold','type="button"')+'</details>'+
 (atlasStatus&&preferences.getItem(keySlot)?btn('forget',english?'Forget my key':'Oublier ma clé','sub'):'')
}
function withoutAtlas(status=0){
 if(offline)return
 if(status)metrics.track('atlas_failed',{status})
 atlasStatus=status;preferences.setItem('mapzero.status',String(status))
 offline=true
 preferences.setItem('mapzero.offline','1')
 world?.dispose();world=null
 request++;proposal=null;busy=false
 render()
}
const publishedHere=c=>published.filter(r=>r.state!=='pending'&&applies(r.design,c.center)).map(r=>r.design.id)
function architectureOptions(c,selected){
 const localIds=new Set([...recommendedFor(c),...publishedHere(c)]),choices=localChoices(c)
 const option=({id,name})=>{
  const source=published.find(r=>r.design.id===id&&applies(r.design,c.center))
  const suffix=source?' · '+(source.state==='default'?label('Regional default'):'Cloud'):''
  return '<option value="'+id+'" '+(id===selected?'selected':'')+'>'+esc(name+suffix)+'</option>'
 }
 const near=choices.filter(d=>localIds.has(d.id)||!styles[d.id]),far=choices.filter(d=>!near.includes(d))
 return '<optgroup label="'+label('Recommended styles')+'">'+near.map(option).join('')+'</optgroup><optgroup label="'+label('Other styles')+'">'+far.map(option).join('')+'</optgroup>'
}
function variants(c){
 return '<label class="local"><small>'+label('Town base architecture')+' · '+esc(c.code||'Locale')+'</small><select id="architecture">'+architectureOptions(c,c.style||local(c)[0])+'</select></label><p class="architecture-note">'+label('Changing the town base style also changes buildings that follow it.')+'</p>'
}
let historyLog,dragging=false,firstHouse=false
const finish={woodDeck:0,flowerDeck:0}
const streetStyles={}
let routeMode=''
const placement=()=>storage.getItem('plop.placement.'+selected)??(detached(selected)?'alone':'row')
// The style given to the next buildings. Empty follows the town.
let houseStyle='',moreStyles=false,perimeter=null
const styleKey='plop.styles.all',allStyles=()=>storage.getItem(styleKey)==='1'
const localChoices=(c,ids=local(c))=>regionalChoices(published,c.center,g.designs??[],ids.map(id=>styles[id]),c.style)
// The town's own style first, then the other local ones, then, once
// unlocked, the rest of the world.
function styleChoices(c,world=allStyles()){
 const ids=chosenStyles(c),base=baseStyle(c),list=localChoices(c,ids)
 const near=exposedStyles(c,list,publishedHere(c))
 if(!near.some(d=>d.id===base)&&!styles[base]&&designById(base))near.unshift(designById(base))
 const seen=new Set(near.map(d=>d.id))
 return {near,far:world?Object.entries(styles).filter(([id])=>!seen.has(id)).map(([id,s])=>({...s,id})):[]}
}
const constructionStyle=c=>houseStyle||initialConstructionStyle(c)
function paletteSettings(c){
 const defaults=defaultChoices(c),chosen=chosenStyles(c),recommended=new Set(recommendedFor(c)),all=Object.keys(styles)
 const checkbox=id=>'<label><input type="checkbox" data-architecture-choice value="'+id+'" '+(chosen.includes(id)?'checked':'')+'><span>'+esc(translate(styles[id].name))+'</span></label>'
 const primary=defaults.filter(id=>recommended.has(id)),other=all.filter(id=>!primary.includes(id))
 return '<fieldset class="architecture-choices"><legend>'+label('Styles for future construction')+'</legend><p>'+label('Choose the styles shown in the building menu for this town. Existing buildings are unchanged.')+'</p>'+
  (recommended.size===1&&recommended.has('local')?'<p class="architecture-note">'+label('No specific regional model yet. The neutral style is suggested.')+'</p>':'')+
  '<div class="architecture-choices-grid">'+primary.map(checkbox).join('')+'</div><details '+(chosen.some(id=>other.includes(id))?'open':'')+'><summary>'+label('Other styles')+'</summary><div class="architecture-choices-grid">'+other.map(checkbox).join('')+'</div></details>'+
  '<button type="button" data-architecture-reset>'+label('Reset recommended styles')+'</button><output aria-live="polite"></output></fieldset>'
}

const openPerimeter=async()=>{
 const c=current,town=model
 if(!c||perimeter)return
 const {stylePerimeter}=await import('./stylePerimeter.js')
 if(current!==c||perimeter)return
 await loadStyles()
 if(current!==c||perimeter)return
 const {near,far}=styleChoices(c)
 town.refresh()
 perimeter=stylePerimeter({root:$('#village'),camp:c,grid:town.grid,view:town.perimeterView,start:constructionStyle(c)||(near[1]??near[0]).id,
  choices:[...near,...far].map(d=>({id:d.id,name:esc(translate(d.name)),image:preview('home',lookOf(d,c.center))})),
  apply(list,id){
   if(!keepStyle(g,id,published)){say(label('Style could not be saved.'));return false}
   historyLog.begin()
   let n=0
   for(const i of list)if(c.cells[i]&&setStyle(c,c.cells[i],id))n++
   historyLog.end()
   metrics.track('architecture_changed')
   town.redraw();save();say(n+' '+label(n===1?'building restyled':'buildings restyled'))
   return true
  },
  closed(){perimeter=null;render()}
 })
}
let fillSlope=false,bore=false,elevated=false,porchMode=false,cameraOpen=false
let tab='buildings',variant='wild',bridgeKind='wood',freePier=false,linear=false,folded=false,picked=false
const freeTool=()=>['quay','port'].includes(selected)?freePier:!!g.catalog[selected]&&!porchMode&&!elevated&&!routeMode
const shortcuts=Object.keys(categories)
const lastTool={}
function navigate(){
 folded=true;selected='nav';model.refresh();render()
}
function undo(redo=false){
 if(!redo&&model.undoHarbourDraft())return
 if(!redo&&model.choicePending()){model.refresh();return}
 model.refresh()
 if(historyLog.move(redo)){metrics.track(redo?'redo':'undo');model.redraw();render();save();say(redo?'Modification rétablie':'Modification annulée')
  if(historyLog.restore)model.restoreTunnel(historyLog.restore)
 }
 else say(redo?'Rien à rétablir':'Aucune modification à annuler aujourd’hui')
}
function revealTool(){
 const row=dock.querySelector('.items')
 if(!row)return
 row.scrollLeft=row.scrollTop=0
 row.querySelector('.gold')?.scrollIntoView({block:'nearest',inline:'nearest'})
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
// The drawing settings of the current tool, shared by its card and tiles.
function picture(c,look){
 const profile=streetStyles[selected]??0,street={street:selected,profile}
 if(porchMode)return preview('passage',look,{k:porchMode})
 if(routeMode)return preview(routeMode,look,routeMode==='place'?street:{})
 if(isStreet(selected)&&selected!=='bridge'&&selected!=='quay')for(const [on,id] of [[elevated,'elevated'],[fillSlope,'fillSlope'],[bore,'bore']])if(on)return preview(id,look,street)
 if(isZone(selected))return preview(variant,look)
 if(isShop(selected)&&forecourts)return preview('forecourts',look,{shop:selected})
 return preview(selected,look,selected==='bridge'?{k:bridgeKind}:selected==='wall'?{k:+fortified}:selected==='pasture'?{herd:herd(c,profile)}:
  ['quay','port'].includes(selected)?{k:+freePier}:terrace(selected)?{profile:finish[selected]}:profiles[selected]?{profile}:{})
}
const herd=(c,k)=>herdFor(k,climate(...c.center),0)
const styleLook=c=>{const id=stylable({id:selected})?constructionStyle(c):baseStyle(c);return lookOf(designById(id)??styles[id]??designFor(c)??styles.local,c.center)}
// Every option shows what it changes, in the colours of the town.
function toolOptions(c,look){
 const crossing=selected==='bridge'||selected==='quay',profile=streetStyles[selected]??0,street={street:selected,profile}
 const tile=(act,name,image,on)=>btn(act,image+'<span>'+name+'</span>','mode tile','aria-pressed="'+!!on+'"')
 const group=(name,list,tiles=list.filter(Boolean))=>tiles.length?'<div class="options" role="group" aria-label="'+name+'"><small>'+name+'</small><div>'+tiles.join('')+'</div></div>':''
 const built=!!g.catalog[selected],arches=built&&canArch({id:selected}),square=routeMode==='place'
 const variants=selected==='pasture'?herdNames:profiles[selected]
 const styled=!square&&variants&&selected!=='cycleway'&&!(selected==='boulevard'&&profile===2)&&(!elevated||selected==='pedestrian'&&profile===2)
 const looks=styled?variants.map((name,k)=>tile('profile:'+k,name,selected==='pasture'?preview('pasture',look,{herd:herd(c,k)}):preview(selected,look,{profile:k}),k===profile)):
  terrace(selected)?finishes[selected].map((name,k)=>tile('finish:'+k,name,preview(selected,look,{profile:k}),finish[selected]===k)):[]
 const military=selected==='wall'?['Mur simple','Mur fortifié'].map((name,k)=>tile('walltype:'+k,name,preview('wall',look,{k}),!!k===fortified)):
  selected==='fortress'?modules.map((name,k)=>tile('module:'+k,name,preview('module',look,{k}),fortPart===k)):[]
 const shape=[
  isShop(selected)&&!porchMode&&tile('forecourts',label('Shop forecourts'),preview('forecourts',look,{shop:selected}),forecourts),
  ['quay','port'].includes(selected)&&tile('draw','Jetée libre',preview(selected,look,{k:1}),freePier),
  selected==='port'&&portOf(c)!=null&&btn('removePort','<i class="glyph">'+icon('remove',22)+'</i><span>'+label('Remove port')+'</span>','mode tile'),
  isStreet(selected)&&!crossing&&selected!=='boulevard'&&tile('place',english?'Square':'Place',preview('place',look,street),square),
  ...isStreet(selected)&&!crossing?[tile('elevated',label('Bridge'),preview('elevated',look,street),elevated),
   tile('fillSlope',label('Raised road'),preview('fillSlope',look,street),fillSlope),tile('bore','Tunnel',preview('bore',look,street),bore)]:[],
  !touchUI.matches&&selected==='path'&&!elevated&&c.footprints?.length&&tile('trail','Aménager le chemin',preview('trail',look),routeMode==='trail'),
  arches&&tile('porch','Porche',preview('passage',look,{k:1}),porchMode),
  ...arches&&porchMode?['Open arch','Fill arch'].map((v,k)=>tile('arch:'+k,label(v),preview('passage',look,{k:k+1}),porchMode===k+1)):[]
 ]
 const layout=arches&&!porchMode&&!detached(selected)?['row','alone'].map((v,k)=>tile('placement:'+v,label(k?'Detached':'In a row'),preview('placement',look,{k}),placement()===v)):[]
 const homes=arches&&!porchMode&&stylable({id:selected})
 let architecture=[]
 if(homes){
  const {near,far}=styleChoices(c),shown=moreStyles?[...near,...far]:near
  architecture=[...shown.map(d=>tile('houseStyle:'+d.id,esc(translate(d.name)),preview(selected,lookOf(d,c.center)),constructionStyle(c)===d.id)),
   !!far.length&&tile('moreStyles',label(moreStyles?'Fewer styles':'More styles'),'<i class="glyph">'+icon(moreStyles?'prev':'plus',22)+'</i>',false),
   tile('perimeter',label('Style by area'),'<i class="glyph">'+icon('brush',22)+'</i>',false)]
 }
 const drawing=built&&!porchMode&&!elevated&&!routeMode?['Au pinceau','Point à point'].map((v,k)=>tile('mode:'+k,v,preview('mode',look,{k}),!!k===linear)):[]
 return group(label(selected==='pasture'?'Herd':'Look'),looks)+group(label('Architecture'),architecture)+group('Type',military)+group(label('Layout'),layout)+group(label('Options'),shape)+group(label('Drawing'),drawing)
}
// What one plot needs, with the shortfall spelled out.
function needs(c,cost){
 const stock=c.stock??g.stock,short=cost.map((v,j)=>v>stock[j]?(v-stock[j])+' '+labels[j].toLowerCase():'').filter(Boolean)
 return '<div class="needs"><small>'+label('Materials per plot')+'</small><div>'+
  (cost.map((v,j)=>v?'<span class="cost'+(v>stock[j]?' short':'')+'" title="'+labels[j]+'">'+resource(j)+'<b>'+v+'</b><span class="sr">'+labels[j]+'</span></span>':'').join('')||'<b>Gratuit</b>')+'</div>'+
  (short.length?'<em>Il manque '+short.join(', ')+'</em>':'')+'</div>'
}
function toolCard(c,look){
 const b=g.catalog[selected],greenway=selected==='boulevard'&&streetStyles.boulevard===2
 const name=isZone(selected)?gardens[variant]??monuments[variant]:selected==='bridge'?bridgeTypes[bridgeKind].name:greenway?'Boulevard cyclable':b.name
 const width=selected==='wall'?'1 bord':selected==='bridge'?'≤ '+g.rules.span+' m':isStreet(selected)?widthLabel(selected):isWaterway(selected)?label('{w} m wide').replace('{w}',Math.round(waterways[selected].half*2*12.5)):''
 const duty=['wall','fortress'].includes(selected)?garrison(c.cells):null
 return '<div class="pick"><div class="pick-title">'+btn('list',icon('prev',16)+'<span>'+categories[tab]+'</span>','change','aria-label="'+label('All tools')+' · '+categories[tab]+'" title="'+label('All tools')+'"')+toolButton('nav',label('Close tools'),'close')+'</div>'+
  '<div class="pick-item">'+picture(c,look)+'<div><strong>'+esc(name)+'</strong>'+(width?'<small>'+width+'</small>':'')+
  (duty?'<small>'+icon('people',14)+duty.needed+' / '+duty.available+'</small>':'')+'</div></div>'+(isWaterway(selected)?'<p class="tool-note">'+label(navigable(selected)?'Water always runs down, as far as the sea. Locks step over the slopes.':'Fields within 50 m yield a quarter more.')+'</p>':'')+needs(c,selected==='bridge'?bridgeTypes[bridgeKind].cost:b.cost)+'</div>'
}
function toolList(c,look){
 const local=tab==='monument'?matching(c):[],keys=toolsFor(tab,c,g.catalog)
 const item=(act,name,image,why,on,note='',cl='',attrs='')=>btn(act,image+'<span><strong>'+esc(name)+'</strong>'+(why?'<small>◇ '+esc(why)+'</small>':note?'<small>'+note+'</small>':'')+'</span>',on?'gold':cl,why?'disabled':attrs)
 let items=''
 for(const key of new Set([...local.filter(k=>keys.includes(k)),...keys])){
  const id=toolId(key),why=reason(g,c,id),near=local.includes(key)
  if(isZone(id))items+=item('variant:'+key,gardens[key]??monuments[key],preview(key,look),why,selected===id&&variant===key,near?'★ '+label('Local style'):'',near?'match':'')
  else if(id==='bridge')for(const [k,t] of Object.entries(bridgeTypes))items+=item('span:'+k,t.name,preview('bridge',look,{k}),why,selected==='bridge'&&bridgeKind===k)
  else{
   const green=id==='boulevard'&&streetStyles[id]===2
   if(id==='boulevard'&&g.catalog.cycleway.enabled)items+=item('greenway','Boulevard cyclable',preview(id,look,{profile:2}),why||reason(g,c,'cycleway'),selected===id&&green)
   items+=item('choose:'+id,g.catalog[id].name,preview(id,look,id==='pasture'?{herd:herd(c,0)}:{}),why,id===selected&&!green,'','',id==='quarry'?'title="Carrière · R"':'')
  }
 }
 return '<div class="tray-title">'+icon(tab,20)+'<b>'+categories[tab]+'</b>'+toolButton('nav',label('Close tools'),'close')+'</div>'+
  '<div class="palette">'+toolButton('prev','Outils précédents')+'<div class="items">'+items+'</div>'+toolButton('more','Outils suivants')+'</div>'
}
// Leave an unchanged dock alone, and hand keyboard focus to the control that
// replaces the one just used.
let dockDrawn='',picturedTool=''
function drawDock(html){
 if(html===dockDrawn)return
 const last=dock.contains(document.activeElement)&&document.activeElement.matches(':focus-visible')?document.activeElement.dataset.act:''
 const row=dock.querySelector('.hint'),left=row?.scrollLeft,top=row?.scrollTop
 const same=row&&html.includes('class="tray picked"')&&picturedTool===selected+variant+bridgeKind
 picturedTool=selected+variant+bridgeKind
 dock.innerHTML=dockDrawn=html
 // Keep the option just chosen under the finger.
 if(same)dock.querySelector('.hint')?.scrollTo({left,top,behavior:'instant'})
 if(!last)return
 const next=dock.querySelector('[data-act="'+last+'"]')??dock.querySelector('.change')??dock.querySelector('.items .gold')??dock.querySelector('.chosen')
 next?.focus({preventScroll:true})
}
function toolbar(c){
 const open=!folded&&selected!=='remove'
 const category=Object.entries(categories).map(([id,label],j)=>btn(id,icon(id)+'<span>'+label+'</span><kbd>'+(j+1)+'</kbd>',open&&tab===id?'chosen':'','aria-expanded="'+(open&&tab===id)+'" title="'+label+' · '+(j+1)+'" aria-label="'+label+'"')).join('')
 const hint=routeMode==='place'?'Tap beside a street':porchMode?porchMode===2?'Select an archway to fill one level.':'Select a building to open a passage.':''
 const action=toolButton('nav','Explorer · Échap','nav',folded?'chosen':'')+toolButton('undo','Annuler · ⌘ Z')+toolButton('redo','Rétablir · ⌘ Y')
 let tray=''
 if(open){
  // Choosing a tool folds the list onto it. The heading, or the category
  // again, brings the list back.
  const look=styleLook(c),card=picked&&!!g.catalog[selected]
  tray='<div class="tray'+(card?' picked':'')+'">'+(card?toolCard(c,look)+'<div class="hint">'+toolOptions(c,look)+'</div>':toolList(c,look))+
   (hint?'<div class="tool-tip" role="status">'+icon('idea',16)+label(hint)+'</div>':'')+'</div>'
 }
 return tray+'<div class="belt"><div class="edit">'+action+'</div><div class="switch">'+category+'</div>'+toolButton('choose:remove','Gomme · G','remove',selected==='remove'?'chosen':'')+'</div>'+(c.generated?'':'<small class="credit">© MapTiler · © OpenStreetMap contributors</small>')
}
const surveying='Lecture des altitudes et des rives…'
function terrainKey(valid){
 return '<div class="terrain-key" translate="no"><span class="'+(valid?'usable':'possible')+'">'+
  label(valid?'Buildable land':'Gentle slopes to check')+'</span>'+
  (valid?'<span class="basement">'+label('Buildings require a raised foundation')+'</span>':'')+'<span class="blocked">'+
  label(valid?'Slope or elevation limit exceeded':'Steep or occupied land')+'</span>'+
  '<small>'+label('Slope limit')+' '+num(g.rules.slope)+' % · '+label('Target area')+' '+num(g.rules.area)+' km²</small></div>'
}
let globeMode='',placeIndex=0
function globeHint(){
 if(!world?.regional)return '<strong>'+label('Zoom in on a region')+'</strong><br>'+label('Click the globe or pinch to zoom.')
 return '<strong>'+label('Choose a spot for your town')+'</strong><br>'+label('Click a fairly flat area.')+
  '<p><mark>'+label('Tip')+'</mark> '+label('Pick a coast or riverbank to open shipping routes.')+'</p>'
}
function siteStyle(){
 return '<label>'+label('Architecture')+'<select id="site-style">'+architectureOptions(proposal)+'</select></label>'
}
function territoryName(){
 const value=proposal?.suggestedName||label('Town')+' '+(g.camps.length+1)
 return '<input id="name" autocomplete="off" maxlength="27" aria-label="Nom de la cité" value="'+esc(value)+'">'
}
function placePicker(needed){
 const options=places.map(([name],i)=>'<option value="'+i+'" '+(i===placeIndex?'selected':'')+'>'+label(name)+'</option>').join('')
 return btn('cancel','← '+label('Back to globe'),'back-globe')+'<h1>'+label('Choose a place')+'</h1>'+
  '<select id="place" aria-label="'+label('Choose a place')+'">'+options+'</select>'+
  (busy?'<p role="status">'+esc(busy)+'</p>':proposal?.error?'<p class="error" role="status">'+esc(proposal.error)+'</p>':'')+
  (proposal?.site?siteStyle()+territoryName():'')+btn('found',label('Create town'),'gold full',needed||!proposal?.site?'disabled':'')
}
async function choosePlace(index){
 placeIndex=index
 globeMode='places'
 const [,lon,lat,country,zone]=places[index]
 const token=++request
 busy=surveying;proposal=null;render()
 const [w]=await Promise.all([loadAtlas(),loadStyles()])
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
   proposal={site,center,field,code,zone,suggestedName:label(places[index][0])}
   if(dx||dy)w.preview(center)
   w.show(site,center)
   metrics.track('terrain_preview',{terrain:'atlas',result:'ok'})
   return
  }
  proposal={error:label('No free riverbank here. Try another town.')}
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
const checkedLines=new WeakSet()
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
  // Upgrade old routes once on the globe. A failed survey leaves the
  // saved line intact, including voyages already in progress.
  for(const r of g.shipping??[]){
   if(!r.path||r.surveyVersion>=2||checkedLines.has(r))continue
   checkedLines.add(r)
   await calm()
   if(!world||!g.shipping.includes(r)||r.surveyVersion>=2)continue
   try{
    const route=await navigateWater(g.camps[r.a],g.camps[r.b],world.style)
    if(!g.shipping.includes(r)||r.surveyVersion>=2)continue
    Object.assign(r,route)
    world?.pins(g.camps,g.roads,g.shipping,g.trails)
    save()
   }
   catch(error){console.warn('Ligne fluviale',error.message)}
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
 if(c.district){say(english?'Linked districts cannot be deleted individually.':'Les quartiers liés ne peuvent pas être supprimés individuellement.');return}
 const built=Object.values(c.cells).filter(v=>v.zone==null).length
 const links=[...g.roads,...(g.shipping??[])].filter(r=>r.a===k||r.b===k).length
 const trips=[...(g.transit??[]),...g.mail].filter(m=>(m.a===k||m.b===k)&&!m.received).length
 const many=(n,one,more)=>n+' '+(n>1||english&&!n?more:one)
 const lost=english?
  [many(c.pop,'resident','residents'),many(built,'building','buildings'),links?many(links,'route','routes'):'',trips?many(trips,'shipment in transit','shipments in transit'):'','its supplies']:
  [many(c.pop,'habitant','habitants'),many(built,'construction','constructions'),links?many(links,'liaison','liaisons'):'',trips?many(trips,'envoi en route','envois en route'):'','ses réserves']
 dialog.className='confirm'
 dialog.innerHTML='<form method="dialog"><header><div><small class="kicker">SUPPRIMER UNE CITÉ</small><h1>Êtes-vous sûr ?</h1></div></header><section><p><b>'+esc(cityName(c))+'</b> sera supprimée définitivement avec '+lost.filter(Boolean).join(', ')+'.</p><p>Cette action ne peut pas être annulée.</p></section><footer><button value="cancel" autofocus>Annuler</button><button value="drop" class="danger">Supprimer '+esc(cityName(c))+'</button></footer></form>'
 dialog.returnValue=''
 dialog.onclose=()=>{
  dialog.onclose=null;dialog.className=''
  if(dialog.returnValue!=='drop'||g.camps[k]!==c)return
  if(c.broadcast){
   say(english?'Stop sharing this town in Cloud before deleting it.':'Arrête le partage de cette ville dans Cloud avant de la supprimer.')
   return
  }
  removeCamp(g,k);metrics.track('camp_removed')
  world?.pins(g.camps,g.roads,g.shipping)
  save();render();say(cityName(c)+' supprimée')
 }
 dialog.showModal()
}
let hintTimeout,hintUntil=0
function resourceHint(text){
 if(!text||!/^Il manque |^Réserves insuffisantes/.test(text))return text
 const now=performance.now()
 if(now>hintUntil-3500){
  tools.classList.add('shortage')
  clearTimeout(hintTimeout)
  hintUntil=now+5000
  hintTimeout=setTimeout(()=>tools.classList.remove('shortage'),5000)
 }
 return text+' · '+label('Next day')+' ↗'
}
function say(text){text=resourceHint(text);clearTimeout(notice);$('#message').textContent=text;notice=setTimeout(()=>$('#message').textContent=saveAccess.writable()?'':readOnlyNotice(),4600)}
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
// A tab can lose its GPU context or hit a script error that leaves the
// view stuck. Offer a reload in place instead of a frozen page.
const rescueTimers=new WeakMap()
let rescueShown=false,errorOffered=false
function offerReload(){
 if(rescueShown||reloading)return
 rescueShown=true
 const box=document.createElement('div')
 box.className='rescue';box.setAttribute('role','alert')
 box.innerHTML='<p>'+(english?'The view stopped responding. Reloading keeps your towns.':'L’affichage ne répond plus. Recharger garde tes cités.')+'</p>'+
  '<button type="button" class="gold">'+(english?'Reload':'Recharger')+'</button>'+
  '<button type="button" class="close" aria-label="'+(english?'Close':'Fermer')+'">'+icon('close',16)+'</button>'
 const [reload,close]=box.querySelectorAll('button')
 reload.onclick=()=>{
  if(saveNow()){remember();reloading=true;location.reload()}
  else say(slot.stale?conflict:english?'Storage is full. Export your town before reloading.':'Stockage saturé. Exporte ta cité avant de recharger.')
 }
 close.onclick=()=>{box.remove();rescueShown=false}
 document.body.append(box)
}
function awaitRestore(canvas){
 clearTimeout(rescueTimers.get(canvas))
 // Background tabs may only get their context back once shown again.
 // A view closed meanwhile no longer needs its context.
 rescueTimers.set(canvas,setTimeout(()=>!canvas.isConnected?0:document.hidden?awaitRestore(canvas):offerReload(),6000))
}
document.addEventListener('webglcontextlost',e=>{if(e.target.isConnected)awaitRestore(e.target)},true)
document.addEventListener('webglcontextrestored',e=>clearTimeout(rescueTimers.get(e.target)),true)
// Offer it once per visit for a script error, which may not have broken the view.
addEventListener('error',e=>{if(!errorOffered&&e.filename?.startsWith(location.origin+'/')){errorOffered=true;offerReload()}})
function serialize(game=g,revision=false){
  flushDays()
  const parts=[]
  const text=JSON.stringify(game,(k,v)=>revision&&k==='solarHour'?undefined:ArrayBuffer.isView(v)?'\u0001'+(parts.push(arrayText(v))-1)+'\u0001':v)
  return text.replace(/"\\u0001(\d+)\\u0001"/g,(_,i)=>parts[i])
}
async function sendPostcard(){
 const {postcard,cardFile}=await import('./postcard.js')
 // Render and copy in the same task, before the browser clears the buffer.
 const picture=current&&model?.photo()
 if(!picture)return
 const name=cityName(current),card=postcard(picture,{name,day:g.day})
 const blob=await new Promise(done=>card.toBlob(done,'image/jpeg',.92))
 if(!blob)return
 const url=URL.createObjectURL(blob),file=new File([blob],cardFile(name),{type:blob.type})
 const dialog=document.createElement('dialog')
 dialog.className='postcard'
 dialog.setAttribute('aria-label',label('Postcard'))
 dialog.innerHTML='<img alt="'+esc(label('Postcard')+' · '+name)+'"><form method="dialog"><button value="close">'+label('Close')+'</button><a class="gold">'+icon('download',17)+label('Save picture')+'</a></form>'
 dialog.querySelector('img').src=url
 const save=dialog.querySelector('a');save.href=url;save.download=file.name
 if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]}))save.onclick=e=>{
  e.preventDefault();navigator.share({files:[file],title:name}).catch(()=>{})
 }
 dialog.onclose=()=>{dialog.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
 document.body.append(dialog);dialog.showModal()
}
function download(){return downloadCopy(g.designs)}
async function downloadCopy(designs){
 const copy=JSON.parse(serialize())
 copy.designs=designs
 const text=JSON.stringify(copy,(k,v)=>k==='cloudId'||k==='broadcast'?undefined:v)
 let payload=text
 if(designs?.length){
  try{payload=(await import('./designArchive.js')).packGame(text)}
  catch{payload=text}
 }
 const zip=typeof payload!=='string'
 const url=URL.createObjectURL(new Blob([payload],{type:zip?'application/zip':'application/json'}))
 const a=document.createElement('a')
 a.href=url;a.download='Plop-Town-'+new Date().toISOString().slice(0,10)+'-D'+g.day+(zip?'.zip':'.json')
 a.click();metrics.track('save_exported');setTimeout(()=>URL.revokeObjectURL(url),30000)
 unexported=false
}
const conflict=english?'Another tab changed the game. Saving stopped here. Export before reloading.':'Partie modifiée dans un autre onglet. Sauvegarde suspendue ici. Exporte avant de recharger.'
const recoveryConflict=english?'Two local saves are available. Saving is paused until you choose a copy. Neither has been deleted.':'Deux parties locales sont disponibles. La sauvegarde est suspendue jusqu’au choix d’une copie. Aucune n’a été supprimée.'
const damagedCopy=english?'A compact local save could not be read. The previous local copy is kept. Saving is paused to protect both.':'Une copie locale compacte est illisible. La copie locale précédente est conservée. La sauvegarde est suspendue pour protéger les deux.'
const retainedQuota=()=>slot.damaged?(english?'Not enough local storage. The unreadable copy is retained; your last saved game and cloud versions are unchanged.':'Stockage local insuffisant. La copie illisible est conservée, ainsi que la dernière partie enregistrée et les versions cloud.'):(english?'Not enough local storage while retaining both copies. In Management, open the preserved local copy to continue from it, or keep playing the displayed game. Your saved copies and cloud versions are unchanged.':'Stockage local insuffisant pour conserver les deux copies. Dans Gestion, ouvre la copie locale conservée pour reprendre celle-ci, ou continue la partie affichée. Tes copies enregistrées et versions cloud restent intactes.')
const saveError=()=>slot.stale?(slot.recovery?.conflict?recoveryConflict:slot.damagePaused?damagedCopy:conflict):slot.retainedSidecar?retainedQuota():label('Storage full')
const resumeCaption=english?'Continue the displayed game':'Continuer la partie affichée'
// Import and local-copy selection are exclusive, even across desk panels.
let changingSave=false
function resumeDamagedLocal(){
 if(changingSave||reloading)return false
 if(!confirm(english?'Continue saving the displayed game? The unreadable copy will stay untouched. You will be asked again after reloading.':'Reprendre la sauvegarde de la partie affichée ? La copie illisible restera intacte. Ce choix sera redemandé après rechargement.'))return false
 try{
  if(!slot.resumeDamaged()){alert(conflict);return false}
 }catch{alert(conflict);return false}
 document.querySelector('.rescue')?.remove()
 warned=false
 say(english?'Local saving resumed. The unreadable copy is retained.':'Sauvegarde locale reprise. La copie illisible est conservée.')
 if(unexported)saveNow()
 return true
}
async function chooseLocalCopy(compact){
 if(changingSave||reloading)return false
 changingSave=true
 try{return await selectLocalCopy(compact)}finally{changingSave=false}
}
async function selectLocalCopy(compact){
 const saved=!slot.stale&&saveNow()
 // A retained copy must remain reachable even when the current edits
 // cannot be saved for lack of space. Confirm and back up those edits
 // before changing the selected copy. No stored copy is removed.
 if(!saved&&(unexported||!slot.stale)){
  if(!confirm(english?'Download the unsaved changes before choosing a copy?':'Télécharger les modifications non sauvegardées avant de choisir une copie ?'))return
  const staleBefore=slot.stale
  try{await download()}catch{alert(saveError());return}
  // An existing divergence is the reason for recovery; resolveCompact
  // rechecks both exact stored values. A newly stale tab must stop.
  if(reloading||(!staleBefore&&slot.stale))return false
 }
 if(reloading)return false
 try{
  if(slot.resolveCompact(compact)){
   reloading=true;clearTimeout(saving)
   try{storage.removeItem(viewKey)}catch{}
   reloadAt(null);return
  }
 }catch{alert(english?'Not enough storage. Both copies are unchanged.':'Stockage insuffisant. Les deux copies restent intactes.');return}
 alert(conflict)
}
let warned=false
function warnConflict(){
 if(warned){say(saveError());return}
 warned=true
 const box=document.createElement('div')
 box.className='rescue';box.setAttribute('role','alert')
 box.style.width='92vw'
 box.innerHTML='<p>'+saveError()+'</p><button type="button" class="gold">'+label('Export game')+'</button>'+
  '<button type="button" class="close" aria-label="'+(english?'Close':'Fermer')+'">'+icon('close',16)+'</button>'
 box.querySelector('.gold').onclick=download
 if(slot.damagePaused){
  box.style.flexWrap='wrap'
  const b=document.createElement('button');b.type='button';b.textContent=resumeCaption
  b.onclick=resumeDamagedLocal;box.insertBefore(b,box.querySelector('.close'))
 }
 if(slot.recovery?.conflict){
  box.style.flexWrap='wrap'
  for(const [compact,caption] of [[false,english?'Keep the displayed local copy':'Garder la copie locale affichée'],[true,english?'Open the preserved copy':'Ouvrir la copie conservée']]){
   const b=document.createElement('button');b.type='button';b.textContent=caption
   b.onclick=()=>chooseLocalCopy(compact);box.insertBefore(b,box.querySelector('.close'))
  }
 }
 box.querySelector('.close').onclick=()=>box.remove()
 document.body.append(box)
}
addEventListener('storage',event=>{
 if(!reloading&&slot.onStorage(event))warnConflict()
})
function openSave(){
 if(changingSave||reloading)return
 if(!saveAccess.writable()){say(readOnlyNotice());return}
 if(slot.stale){alert(saveError());return}
 const input=document.createElement('input')
 input.type='file';input.accept='.json,.zip,application/json,application/zip'
 input.onchange=()=>restoreFile(input.files[0])
 input.click()
}
let restoreFailure=''
async function restoreFile(file,privateGame=false){
 if(!file||changingSave||reloading)return false
 if(!saveAccess.writable()){restoreFailure=readOnlyNotice();say(restoreFailure);return false}
 changingSave=true
 try{return await restoreSelectedFile(file,privateGame)}finally{changingSave=false}
}
async function restoreSelectedFile(file,privateGame){
  restoreFailure=''
  if(reloading)return
  if(slot.stale){restoreFailure=saveError();alert(restoreFailure);return}
  const progress=document.createElement('dialog'),controller=new AbortController()
  progress.className='confirm'
  progress.innerHTML='<section role="status">'+(english?'Checking save…':'Vérification de la sauvegarde…')+'</section><footer><button type="button">'+label('Cancel')+'</button></footer>'
  progress.oncancel=progress.querySelector('button').onclick=()=>controller.abort()
  document.body.append(progress)
  progress.showModal()
  let next
  try{
   next=await checkImport(file,controller.signal,privateGame)
  }catch(error){
   if(controller.signal.aborted)return
   metrics.track('save_import_failed',{reason:'invalid'})
   restoreFailure=error?.message==='Import timed out'?(english?'Save verification timed out. Your game and cloud versions are unchanged.':'La vérification a dépassé le délai. Ta partie et les versions cloud restent intactes.'):(english?'Invalid or incompatible Plop Town save. Your game is unchanged.':'Sauvegarde Plop Town invalide ou incompatible. Ta partie reste intacte.')
   alert(restoreFailure)
   return
  }finally{progress.close();progress.remove()}
  if(!next||controller.signal.aborted||reloading)return
  if(slot.stale){restoreFailure=saveError();alert(restoreFailure);return}
  const summary=(english?'Day ':'Jour ')+next.day+' · '+next.names.map(name=>cityName({name})).join(', ')+(privateGame&&next.resumeCamp!==null?'\n'+(english?'Opening town: ':'Ouverture de la cité : ')+cityName({name:next.names[next.resumeCamp]}):'')
  if(g.camps.length){
   if(!confirm(summary+'\n'+(english?'Replace this game? A copy of the current game will download first.':'Remplacer cette partie ? Une copie de la partie actuelle sera téléchargée avant.')))return
   await download()
  }
  // A backup can yield (e.g. to load the design archive code). Do not
  // commit a late import after another selection or external save.
  if(reloading)return false
  if(slot.stale){restoreFailure=saveError();alert(restoreFailure);return false}
  try{
   if(!slot.write(next.text)){restoreFailure=conflict;alert(conflict);return}
  }
  catch(error){metrics.track('save_import_failed',{reason:'storage'});restoreFailure=slot.retainedSidecar&&(error?.name==='QuotaExceededError'||error?.name==='NS_ERROR_DOM_QUOTA_REACHED')?retainedQuota():(english?'Not enough storage. Your game is unchanged.':'Stockage insuffisant. Ta partie reste intacte.');alert(restoreFailure);return}
  metrics.track('save_imported')
  reloading=true;clearTimeout(saving)
  // Optional view storage must never prevent reloading a committed game.
  const camp=privateGame?next.resumeCamp:next.names.length===1?0:null
  try{storage.removeItem(viewKey);if(camp!==null)storage.setItem(viewKey,JSON.stringify({camp}))}catch{}
  // Only an array index is carried, never town data or a cloud identity.
  // Clear a previous checkpoint's hint when replacing a different save.
  reloadAt(camp)
  return true
}
function leaveCamp(){
 if(saveNow()){remember();return true}
 const en=language==='en'
 dialog.className='confirm'
 dialog.innerHTML='<form method="dialog"><header><h1>'+(offline?(en?'Leave this town?':'Quitter cette cité ?'):(en?'Return to the globe?':'Retour au globe ?'))+'</h1></header><section><p>'+(slot.stale?conflict:en?'Storage is full. Download a copy before leaving?':'Stockage saturé. Télécharger une copie avant de quitter ?')+'</p></section><footer><button value="cancel">'+label('Cancel')+'</button><button value="leave">'+(en?'Leave':'Quitter')+'</button><button class="gold" value="export">'+(en?'Export &amp; leave':'Exporter et quitter')+'</button></footer></form>'
 dialog.returnValue=''
 return new Promise(resolve=>{
  dialog.onclose=async()=>{
   dialog.className='';dialog.onclose=null
   if(dialog.returnValue==='export')await download()
   resolve(['export','leave'].includes(dialog.returnValue))
  }
  dialog.showModal()
 })
}
let syncDays,loadingDays=false
function historyFailure(){
 say(english?'Town stats could not sync. Retrying on the next save.':'Synchronisation des statistiques interrompue. Nouvel essai à la prochaine sauvegarde.')
}
function startHistory(){
 if(trial||loadingDays||!import.meta.env.VITE_SUPABASE_URL||!localStorage.getItem('plop.auth'))return
 loadingDays=true
 import('./cloudHistory.js').then(({cloudHistory})=>{
  syncDays=cloudHistory(g,saveNow,historyFailure)
 }).catch(()=>{loadingDays=false;historyFailure()})
}
addEventListener('online',()=>{if(syncDays)saveNow()})
addEventListener('storage',e=>{if(e.key==='plop.auth'&&e.newValue)startHistory()})
function readOnlyNotice(){return english?'Changes in this tab are not saved while another game tab owns saving. Close the other tab, then reload this one if your save changed.':'Les modifications de cet onglet ne sont pas enregistrées tant qu’un autre onglet peut sauvegarder. Ferme l’autre onglet, puis recharge celui-ci si la sauvegarde a changé.'}
function saveNow(){
 // Even a denied save has consumed its debounced timer. A subsequent
 // edit after ownership moves must be able to schedule a fresh save.
 clearTimeout(saving);saving=0
 if(reloading)return
 if(!saveAccess.writable()){say(readOnlyNotice());return}
 try{
  if(syncDays?.active())for(const c of g.camps)c.cloudId??=crypto.randomUUID()
  if(slot.stale||!slot.write(serialize())){warnConflict();return}
  if(syncDays)syncDays.push()
  else startHistory()
  for(const c of g.camps)if(c.broadcast)broadcast(g,c)
  if($('#message').textContent===readOnlyNotice())say('')
  return true
 }
 catch{metrics.track('save_failed');say(saveError()+' '+(english?'Latest changes are not saved.':'Les dernières modifications ne sont pas sauvegardées.'))}
}
function save(){
 unexported=true
 if(!saving)saving=setTimeout(function autosave(){
  if(daysPending())saving=setTimeout(autosave,150)
  else saveNow()
 },700)
}
let stockOpen=false
function totals(){
 const panel=$('#stock')
 if(!panel||!current)return
 const title=stockOpen?(english?'Hide resources':'Masquer les ressources'):(english?'Show resources':'Afficher les ressources')
 const toggle=btn('stock',stockOpen?icon('close',16):resource(0)+resource(1)+resource(2)+'<span>•••</span>','stock-toggle',
  'title="'+title+'" aria-label="'+title+'" aria-expanded="'+stockOpen+'"')
 if(!stockOpen){
  if(!panel.querySelector('[aria-expanded=false]'))panel.innerHTML=toggle
  return
 }
 const income=production(g,current)
 const stock=current.stock
 const compact=n=>n>=10000?num(Math.round(n/100)/10)+'k':n
 const signed=n=>n>0?'+'+compact(n):compact(n)
 panel.innerHTML=stock.map((v,j)=>{
  const record=current.balance?.materials?.[j]
  const change=record?.net??income[j]
  let detail=labels[j]+' · '+v+' · Production brute '+signed(income[j])+' / j'
  if(record){
   const exports=current.balance.externalGoods[j]
   detail+=' · Dernier jour '+signed(change)+' (Production '+signed(record.made)+' · Échanges '+signed(record.trade)+' · Chantiers '+signed(-record.works)+' · Export '+signed(-exports)+')'
  }
  return '<div title="'+detail+'"><em>'+resource(j)+'</em><span>'+labels[j]+'</span><b>'+compact(v)+'</b><small>'+signed(change)+'</small></div>'
 }).join('')
 if(current){
  const b=current.balance
  const detail=b?'Récolte '+b.harvest+' · Consommation '+b.consumed+' / '+b.need+' · Import '+b.imported+' · Export '+(b.exported+(b.outside??0)):'Le bilan sera disponible au prochain jour'
  panel.innerHTML+='<button data-act="food" class="food" title="Vivres · '+detail+'" aria-label="Vivres · Voir le bilan"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 10Q0 2 11 8Q10 2 17 2L14 9Q22 5 20 11" fill="#54804b"/><path d="M2 10h20l-3 11H5Z" fill="#af6732"/><path d="M2 12h20M6 16h12" stroke="#f0ba63" stroke-width="2"/></svg><b>'+compact(current.food??0)+'</b>'+(b&&b.consumed<b.need?'<i>!</i>':'')+'</button>'+toggle
 }
}
const info=(name,value)=>'<div class="row"><span>'+name+'</span><b>'+value+'</b></div>'
function render(){
 const savedTab=dock.querySelector('.switch')?.scrollLeft||0
 const savedScroll=dock.querySelector('.items')?.scrollLeft||0
 const savedY=dock.querySelector('.items')?.scrollTop||0
 if(!current)stockOpen=false
 if(!$('#map').closest('.management'))$('#map').hidden=!!current||offline
 document.body.classList.toggle('mapless',offline&&!current)
 $('#village').hidden=!current
 document.body.classList.toggle('inside',!!current)
 const count=g.camps.length
 const needed=count&&!g.expandFree?Math.max(0,g.rules.expand-population(g)):0
 const day='<div class="day">'+calendar(g,language)+btn('next','Jour suivant  →','gold')+'</div>'
 if(current){
  const c=current
  const works=Object.values(c.zones??{}).some(z=>z.done<z.days)
  const nearby=c.district&&districtGrid(g,c).some(Boolean)?toolButton('neighbors',districtTitle(),'district'):''
  const identity=btn('campPanel','<b>'+esc(cityName(c))+'</b>'+'<small>'+icon('people',14)+c.pop+' / '+capacity(g,c)+(works?' · Travaux en cours':'')+'</small>','identity','title="'+label('Management')+'" aria-label="'+label('Management')+' · '+esc(cityName(c))+' · '+c.pop+' / '+capacity(g,c)+'"')
  layer.innerHTML='<div class="campbar">'+toolButton('back',offline?(english?'Back to towns':'Retour aux cités'):'Retour au globe')+identity+nearby+'</div><div class="camp-actions">'+btn('post',icon('sail'),'tool transport','aria-label="'+label('Connections')+'" title="'+label('Connections')+'"')+toolButton('stats',label('Town stats'))+toolButton('studio',label('Workshop'))+'<section id="stock"></section></div>'
  totals()
  const extra=btn('extras','•••','extras','aria-label="Afficher les outils" aria-expanded="'+document.body.classList.contains('extras-open')+'"')
  const speeds=paces.map((v,i)=>v&&
   btn('pace:'+i,label(v),'','aria-pressed="'+((g.pace??0)===i)+'"')).filter(Boolean).join('')
  const pace='<details class="tempo"><summary aria-label="'+label('Pace')+'" title="'+label('Pace')+'">'+
   icon('timer')+'</summary><div><strong>'+label('Pace')+'</strong>'+speeds+
   btn('pause',label(model?.activity?.paused()?'Resume':'Pause'))+'</div></details>'
  const time=btn('time',$('#village .period')?.textContent||clockText(7.5),'clock','title="'+label('Next time of day')+'"')
  const next=btn('next','<span>Suivant</span>'+icon('more',17),'gold','title="Jour suivant" aria-label="Jour suivant"')
  tools.innerHTML=extra+'<div class="sun">'+time+icon('day',18)+'<b>'+calendar(g,language)+'</b>'+pace+next+'</div>'+
   '<div class="camera walkabout">'+btn('stroll',icon('walk',19),'tool','aria-label="'+label('Stroll through town')+'" title="'+label('Stroll through town')+'"')+btn('postcard',icon('photo',19),'tool','aria-label="'+label('Make a postcard')+'" title="'+label('Make a postcard')+'"')+btn('fireworks',icon('fireworks',19),'tool','aria-label="'+label('Launch fireworks')+'" title="'+label('Launch fireworks')+'"')+'</div>'+
   '<div class="camera">'+btn('camera',icon(cameraOpen?'close':'camera',19),'tool','aria-expanded="'+cameraOpen+'" aria-label="'+label('Map controls')+'" title="'+label('Map controls')+'"')+toolButton('focus','Recentrer · C')+toolButton('district','Quartier suivant · Q')+toolButton('overview','Cité · T')+'<hr>'+toolButton('plus','Zoom avant · +')+toolButton('minus','Zoom arrière · −')+'<hr>'+toolButton('left','Tourner à gauche · A')+toolButton('right','Tourner à droite · D')+'</div>'
  if(g.day===1&&firstHouse&&!offline){
   tools.querySelector('.sun').insertAdjacentHTML('beforeend','<div class="day-help">'+btn('back',icon('back',16)+label('Explore the globe'),'explore-globe')+'</div>')
  }
  drawDock(toolbar(c))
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
 dock.innerHTML=dockDrawn=''
 tools.innerHTML=btn('atlasMenu','☰','atlas-menu','aria-label="Afficher les outils" aria-expanded="false"')+btn('studio',label('Workshop'))+
  (!offline&&!proposal&&!busy?btn('cancel',icon('back',20)+'<span>'+(english?'Reset view':'Recentrer')+'</span>','reset-view'):'')
 const camps=g.camps.map((c,i)=>'<div class="camprow">'+btn('camp:'+i,esc(cityName(c))+'<span>'+c.pop+' hab.  ↗</span>','camp')+btn('drop:'+i,icon('remove',17),'drop','title="Supprimer '+esc(cityName(c))+'" aria-label="Supprimer '+esc(cityName(c))+'"')+'</div>').join('')
 const saved=count?'<details class="camp-list"><summary>'+icon('back',18)+label('My towns')+'</summary><div class="towns">'+camps+'</div>'+day+'</details>':''
 const footer='<nav class="start-links">'+restoreButton()+guide+'</nav>'
 const limit=needed?'<p class="limit">Encore '+needed+' habitants pour fonder une autre cité.</p>'+
  btn('allowCamps',label('Allow new towns without conditions'),'allow-camps'):''
 const name=territoryName()
 const start=label('Create town')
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
  },g.designs)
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
   for(const r of proposal.links)block+=info('Raccord',esc(cityName(g.camps[r.b])))
   block+=info('Surface après extension',num(site.area)+' km²')+info('Or disponible',proposal.owner.stock[4])+btn('buy','Agrandir · '+g.rules.goldCost+' or','gold full',proposal.owner.stock[4]<g.rules.goldCost?'disabled':'')+btn('return','Annuler','sub')
   layer.innerHTML=block;return
  }
  block=btn('cancel','←　'+(english?'Back to globe':'Retour au globe'),'back-globe')
  if(site){
   const country=proposal.code.split('-')[0]
   const place=country?new Intl.DisplayNames([language],{type:'region'}).of(country):landscape(proposal).name
   const choice=siteStyle()
   block+='<h1>'+esc(place)+'</h1>'+terrainKey(true)+'<details class="terrain-info"><summary>'+esc(styles[local(proposal)[0]].name)+' · '+num(site.area)+' km²</summary>'+
    info('Paysage',landscape(proposal).name)+
    info('Altitude',Math.round(site.min)+' | '+Math.round(site.max)+' m')+info('Pente moyenne',num(site.slope)+' %')+info('Ponts automatiques',site.bridges.length)+
    '<p>'+center[1].toFixed(4)+'° · '+center[0].toFixed(4)+'°</p></details>'+choice+name+btn('found',start,'gold full',needed?'disabled':'')
  }else block+='<h1>'+label('Site unavailable')+'</h1><p class="error" role="status">'+esc(proposal.error)+'</p>'+
    (proposal.available!=null?info(label('Continuous area'),num(proposal.available)+' km²'):'')+
    (proposal.surveyed?terrainKey(false):'')+
    (proposal.spots?'<p class="room-hint">'+(proposal.spots.length?(english?'Select a green area to preview it.':'Touche une zone verte pour la prévisualiser.'):(english?'Try a wider valley.':'Essaie une vallée plus large.'))+'</p>':'')+
    (proposal.alternative?btn('nearby',label('Try the marked spot'),'gold full'):btn('wider',label('Explore nearby'),'full'))+
    btn('places',label('Choose a place'),'full')
 }else{
  block=globeMode==='manual'?
   btn('cancel','← '+label('Back to globe'),'back-globe')+'<div id="globe-hint" translate="no">'+globeHint()+'</div>':
   saved+'<h1>'+label('Choose a town site')+'</h1>'+btn('manual',icon('focus')+label('Pick on the globe'),'full gold locate')+
   btn('places',icon('district')+label('Choose a place'),'full locate')
 }
 const home=!busy&&!proposal&&globeMode!=='manual'
 layer.innerHTML=block+(proposal?.site?limit:'')+(home?footer:'')
 if(home)consentControl(layer,metrics,language)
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
 try{
  const suggestion={locale:language}
  const [terrain,code]=await Promise.all([survey(center,style,false,suggestion),region(center),loadStyles()])
  field=terrain
  if(request!==token)return
  const site=shape(field,g.rules)
  if(g.camps.some(c=>!c.generated&&overlaps(center,site,c)))throw Error('Cette zone empiète sur une autre cité.')
  proposal={site,center,field,code,suggestedName:suggestion.text}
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
    proposal.spots=room(field,g.rules,{keep:site=>!g.camps.some(c=>!c.generated&&overlaps(center,site,c))})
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
 return {...land,contourGrid:1,gridVersion:3,stock:g.camps.length?initial().stock:[...g.stock],books:0,plans:[],pop:g.rules.settlers,cells:{},era,name}
}
async function found(){
  if(!proposal?.site||busy||proposal.owner)return
  const {suggestedName,...land}=proposal
  if($('#site-style'))land.style=$('#site-style').value
  if(!keepStyle(g,land.style,published)){say(label('Style could not be saved.'));return}
  const camp=newCamp(land,$('#name').value.trim()||suggestedName||label('Town')+' '+(g.camps.length+1))
  g.camps.push(camp);metrics.track('camp_founded',{terrain:camp.generated?'generated':'atlas',number:g.camps.length});world?.pins(g.camps);save();linkCamps();await enter(camp,'new')
}
function refreshIdentity(c){
  const identity=layer.querySelector('.identity')
  const count=c.pop+' / '+capacity(g,c)
  identity.querySelector('small').lastChild.textContent=count+(Object.values(c.zones??{}).some(z=>z.done<z.days)?' · Travaux en cours':'')
  identity.setAttribute('aria-label',label('Management')+' · '+cityName(c)+' · '+count)
 }
// Towns founded before rivers had their mapped outline receive it on the next
// visit. The survey itself never changes, and nobody waits for a slow map.
async function trueBanks(c){
 const style=world?.style??configuredStyle()
 if(offline||c.generated||c.field.shores||!style?.sources||!c.field.water.some(Boolean))return
 let timer
 const late=new Promise(done=>{timer=setTimeout(done,2500)})
 const found=await Promise.race([survey(c.center,style).catch(()=>null),late])
 clearTimeout(timer)
 if(found&&validShores(found.shores)){c.field.shores=found.shores;save()}
}
async function enter(c,source='open'){
 perimeter?.close();houseStyle='';moreStyles=false
 globeMode=''
 const start=performance.now()
 if(c.generated&&!offline)withoutAtlas()
 request++;proposal=null;busy=false
 const token=request
 busy='Préparation du terrain…';render()
 let parts
 try{parts=await Promise.all([import('./village'),regionForCamp(c),trueBanks(c)])}
 catch{
  if(token!==request||await renew(g.camps.indexOf(c))||token!==request)return
  busy=false;render()
  say(english?'This town did not load. Check your connection, then try again.':'La cité ne se charge pas. Vérifie ta connexion, puis réessaie.')
  if(!world)loadAtlas()
  return
 }
 const [{village},code]=parts
 if(token!==request)return
 c.code=code;busy=false
 if(returnView){
  returnView=null
  if(history.state?.plopGlobe)history.back()
 }
 current=c;routeMode='';fillSlope=bore=elevated=porchMode=false;tab='buildings'
 firstHouse=!Object.keys(c.cells).length
 folded=!!reason(g,c,'home')
 selected=folded?'nav':'home'
 historyLog=edits(c);dragging=false;render()
 function modify(i,grid,edge,plan,erase=false){
  if(plan?.canal){
   if(plan.error)return false
   dig(c,plan);plan.quote.cost.forEach((v,j)=>c.stock[j]-=v)
   model.redraw(plan.canal.value.k);save();render()
   return true
  }
  if(plan?.free){
   if(plan.error)return false
   if(plan.projectPlan){
    const error=reserve(c,plan.projectPlan)
    if(error){say(error);return false}
   }
   commitFree(c,plan)
   firstHouse=false
   const action=plan.place?'pedestrian':plan.access?'path':plan.built??selected
   if(plan.rework)c.pop=Math.min(c.pop,capacity(g,c))
   model.redraw(action,null,false,plan.square||plan.refit?undefined:plan)
   if(isStreet(action))nameStreetsLater(c,grid,Object.keys(plan.patch).map(Number),plan.square)
   save()
   if(selected==='home'&&!Object.values(g.catalog).some(b=>b.requires==='home')){
    refreshIdentity(c);totals();tools.querySelector('.day-help')?.remove()
   }else render()
   return true
  }
  if(plan?.erase){
   let changed=false
   for(const hit of plan.erase){
    if(hit.canal){changed=fillIn(c,hit.canal)||changed;continue}
    const zone=c.zones?.[c.cells[hit.i]?.zone]
    if(zone&&!confirm(translate('Retirer toute la zone « '+zoneName(zone)+' » ('+zone.lots.length+' cases) sans remboursement ?')))continue
    const error=build(g,c,hit.i,'remove',false,grid,hit.edge,0,true)
    if(!error)changed=true
    else if(c.cells[hit.i])say(error)
   }
   if(changed){
    if(c.free)for(const key in c.free.lots)if(!c.cells[key])delete c.free.lots[key]
    model.redraw('remove')
    if(!dragging){save();render()}
   }
   return changed
  }
  if(plan?.restyle){
   if(!restyle(c.cells,grid,i,streetStyles[selected]??0).length)return false
   save();model.redraw(selected);render();return true
  }
  if(plan?.building){
   for(const j of i){
    const existing=c.cells[j],kept=existing?.style
    c.cells[j]=plan.next.cells[j]
    if(kept)c.cells[j].style=kept
    else if(!existing&&stylable(c.cells[j]))setStyle(c,c.cells[j],constructionStyle(c))
    if(selected==='pasture'&&streetStyles.pasture)c.cells[j].profile=streetStyles.pasture
   }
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
   const before=c.cells[j]
   const error=j<0?'Hors du périmètre.':build(g,c,j,action,false,grid,edge,fortPart,erase)
   if(error){say(error);break}
   if(!before&&stylable(c.cells[j])&&c.cells[j].h===1)setStyle(c,c.cells[j],constructionStyle(c))
   if(streetStyles[action]&&c.cells[j]?.id===action)c.cells[j].profile=streetStyles[action]
   changed=true
  }
  if(changed&&action==='port')say((c.cells[i].wing!=null?'Aile du port niveau ':'Port niveau ')+c.cells[i].h+' · capacité totale '+portLevel(c)+' · Relie-le à une rue puis ouvre Liaisons.')
  if(changed){
   if(action==='remove'&&c.free)for(const key in c.free.lots)if(!c.cells[key])delete c.free.lots[key]
   const home=action==='home'&&Number.isInteger(i)
   const unlock=home&&Object.values(g.catalog).some(b=>b.requires==='home')
   firstHouse=false
   model.redraw(action,home?i:null)
   if(!dragging){
    save()
    if(home&&!unlock){
     refreshIdentity(c);totals();tools.querySelector('.day-help')?.remove()
    }
    else render()
   }
  }
  return changed
 }
 model=village($('#village'),c,(...args)=>{
  if(!saveAccess.writable()){say(readOnlyNotice());return false}
  if(dialog.classList.contains('inspecting'))return false
  if(!dragging)historyLog.begin(args[3]?.building&&!args[3].levels?args[0]:args[3]?.free&&!args[3].projectPlan&&!args[3].square?[...args[0],...args[3].remove,...(args[3].refit??[]).map(o=>o.i)]:selected==='home'&&!args[3]&&!args[4]&&Number.isInteger(args[0])?args[0]:undefined,args[3]?.intermediate,args[3]?.tunnel??args[3]?.choice)
  const result=modify(...args)
  const action=args[3]?.access?'path':args[3]?.built??selected
  if(result&&!args[4]&&action!=='remove'){
   const sound=model.activity.plop,id=action
   sound?.(id,args[3]?.free?0:undefined)
   if(args[3]?.free&&sound)for(let n=1;n<Math.min(8,args[3].good.length);n++)setTimeout(()=>sound(id,n),80*n)
   // Building from the list folds it onto the tool in use.
   if(!picked&&!dragging&&g.catalog[selected]){picked=true;render()}
  }
  if(result!==null)metrics.build(args[4]?'remove':action,result,g.day,freeTool()?'free':'grid')
  if(!dragging)historyLog.end()
  return result
 },false,()=>dialog.classList.contains('inspecting')?{id:'nav'}:({id:selected,style:constructionStyle(c),fillSlope,bore:bore&&isStreet(selected),fortified,fortPart,profile:streetStyles[selected]??0,routeMode,finish:finish[selected],place:routeMode==='place',sketch:!elevated&&routeMode!=='trail'&&!porchMode&&!!g.catalog[selected],points:linear&&routeMode!=='place',isolated:canArch({id:selected})&&placement()==='alone',elevated:elevated&&isStreet(selected)&&!['bridge','quay'].includes(selected),fill:porchMode===2,porch:!!porchMode&&!folded&&!!g.catalog[selected]&&canArch({id:selected}),kind:selected==='bridge'?bridgeKind:variant,free:freeTool(),linear:touchUI.matches||linear||selected==='pedestrian'&&streetStyles.pedestrian===3||!!routeMode||selected==='cycleway',unit:g.catalog[selected]?.cost,price,quote:plan=>quoteLine(g,c,selected,plan)}),{
  game:g,save,forecourts:()=>forecourts,
  districts:adjacentDistricts(g,c),
  scenery:offline||c.generated?null:async()=>{
   const style=world?.style??configuredStyle()
   if(style&&current===c)return survey(c.center,style,true,null,c.district?{latitude:c.district.origin[1]}:null)
  },
  resourceHint,
  blocked(){metrics.build(selected,false,g.day,freeTool()?'free':'grid')},
  suggest(id){
   if(id==='nav')return navigate()
   if(id==='remove'){folded=false;selected=id;model.refresh();render();return}
   selected=id;tab=categoryOf(id)
   folded=fillSlope=bore=elevated=porchMode=false;linear=false;routeMode='';picked=true
   if(id!=='remove')lastTool[tab]=id
   model.refresh();render()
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
 case 'stock':
  stockOpen=!stockOpen;totals()
  $('#stock .stock-toggle').focus({preventScroll:true})
  break
 case 'extras':document.body.classList.toggle('extras-open');render();break
 case 'neighbors':return chooseDistrict()
 case 'campPanel':return manage()
 case 'houseStyle':
  if(!keepStyle(g,id,published)){say(label('Style could not be saved.'));break}
  houseStyle=id;model.refresh();render();break
 case 'moreStyles':moreStyles=!moreStyles;render();break
 case 'perimeter':return openPerimeter()
 case 'finish':finish[selected]=+id;model.refresh();render();break
 case 'forecourts':
  forecourts=!forecourts
  storage.setItem('plop.forecourts',forecourts?'1':'0')
  model.refresh();model.refreshYards();render();break
 case 'placement':storage.setItem('plop.placement.'+selected,id);model.refresh();render();break
 case 'fillSlope':routeMode='';bore=elevated=false;fillSlope=!fillSlope;model.refresh();render();break
 case 'bore':routeMode='';fillSlope=elevated=false;bore=!bore;model.refresh();render();break
 case 'elevated':routeMode='';fillSlope=bore=false;elevated=!elevated;model.refresh();render();break
 case 'fireworks':model.activity.celebrate();break
 case 'postcard':return sendPostcard()
 case 'stroll':if(!model.stroll())say(label('Draw a street first, then stroll along it.'));break
 case 'camera':{
  cameraOpen=!cameraOpen
  const control=tools.querySelector('[data-act=camera]')
  control.setAttribute('aria-expanded',cameraOpen)
  control.innerHTML=icon(cameraOpen?'close':'camera',19)
  break
 }
 case 'porch':porchMode=porchMode?false:1;model.refresh();render();break
 case 'arch':porchMode=+id+1;model.refresh();render();break
 case 'removePort':{
  if(!current||selected!=='port'||dragging||portOf(current)==null)break
  if(!confirm(label('Remove this port and all its wings without a refund? You can undo this today.')))break
  historyLog.begin()
  const error=removePort(g,current)
  historyLog.end()
  if(error){say(error);break}
  model.refresh();model.redraw('remove');save();render()
  say(label('Port removed. Choose a new shore or undo.'))
  break
 }
 case 'draw':if(['quay','port'].includes(selected))freePier=!freePier;model.refresh();render();break
 case 'place':fillSlope=bore=elevated=false;routeMode=routeMode==='place'?'':'place';model.refresh();render();break
 case 'trail':fillSlope=bore=false;routeMode=routeMode?'':'trail';model.refresh();render();break
 case 'mode':linear=id?id==='1':!linear;model.refresh();render();break
 case 'undo':case 'redo':undo(kind==='redo');break
 case 'nav':document.body.classList.remove('extras-open');navigate();break
 case 'plus':case 'minus':case 'left':case 'right':model.cameraStep(kind);break
 case 'prev':case 'more':{
  const row=dock.querySelector('.items')
  row.scrollBy({left:(kind==='prev'?-1:1)*row.clientWidth*.77,behavior:'smooth'})
  break
 }
 case 'studio':return manage('workshop')
 case 'camp':return openCamp(g.camps[id])
 case 'drop':return confirmDrop(+id)
 case 'food':case 'stats':return manage(current?'city':'empire')
 case 'cancel':cancel();world?.reset();break
 case 'local':metrics.track('custom_terrain_selected');withoutAtlas();break
 case 'restore':return openSave()
 case 'forget':preferences.removeItem(keySlot);render();break
 case 'connect':{
  const field=e.target.closest('details').querySelector('#atlas-key'),key=field.value.trim()
  if(!/^[a-zA-Z0-9_-]{8,128}$/.test(key)){
   field.setCustomValidity(english?'Paste only the public API key.':'Colle uniquement la clé API publique.')
   field.reportValidity()
   field.oninput=()=>field.setCustomValidity('')
   return
  }
  if(dialog.open)dialog.close()
  preferences.setItem(keySlot,key)
  // Continue with the same retry path.
 }
 case 'retry':
  restoreGlobe=false
  atlasStatus=0;preferences.removeItem('mapzero.status')
  offline=false;preferences.removeItem('mapzero.offline')
  render();await loadAtlas();break
 case 'wider':{
  const center=proposal?.center
  if(center){cancel();world.map.easeTo({center,zoom:Math.min(world.map.getZoom()-1.5,10),duration:450})}
  break}
 case 'nearby':if(proposal?.alternative)return pick(proposal.alternative,world.style);break
 case 'found':return found()
 case 'next':return nextDay()
 case 'post':return manage('connections')
 case 'promoteDistrict':return promoteDistrict(id)
 case 'expand':{
  if(!saveAccess.writable()){say(readOnlyNotice());return}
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
  if(!saveAccess.writable()){say(readOnlyNotice());return}
  const {owner,site}=proposal
  if(owner.stock[4]<g.rules.goldCost||g.camps.some(c=>c!==owner&&!c.generated&&overlaps(owner.center,site,c)))return
  owner.stock[4]-=g.rules.goldCost
  owner.site=site
  for(const r of proposal.links)if(!g.roads.some(t=>t.a===r.a&&t.b===r.b||t.a===r.b&&t.b===r.a))g.roads.push(r)
  world.pins(g.camps,g.roads,g.shipping,g.trails);save()
  metrics.track('camp_expanded');world.show();await enter(owner,'expand');say('Cité agrandie de 0,20 km²');break}
 case 'return':world.show();return enter(proposal.owner)

 case 'back':if(!await leaveCamp())return
  unexported=false
  returnView={camp:current,view:model.view()}
  if(!history.state?.plopGlobe)history.pushState({plopGlobe:true},'')
  const last=g.camps.indexOf(current)
  // A fault while clearing the scene is reported, but never keeps a player in.
  try{model.dispose()}catch(error){reportError(error)}
  current=null;cancel();await loadAtlas()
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
 case 'farms':case 'services':case 'industry':case 'canals':case 'ways':case 'shops':case 'buildings':case 'garden':case 'monument':{
  document.body.classList.remove('extras-open')
  if(tab===kind&&!folded&&selected!=='remove'&&!picked){navigate();break}
  routeMode='';fillSlope=bore=elevated=porchMode=false;folded=false;tab=kind;picked=false
  selectTab(current)
  render()
  revealTool()
  dock.querySelector('.chosen')?.scrollIntoView({block:'nearest',inline:'nearest'})
  model.refresh();break}
 case 'list':picked=false;routeMode='';fillSlope=bore=elevated=porchMode=false;render();revealTool();model.refresh();break
 case 'profile':
  streetStyles[selected]=+id
  if(selected==='pedestrian'&&+id===3)routeMode=''
  model.refresh();render();break
 case 'variant':picked=true;lastTool[tab]=variant=id;selected=toolId(id);porchMode=false;render();model.refresh();break
 case 'span':routeMode='';picked=true;fillSlope=bore=elevated=false;bridgeKind=id;selected=lastTool[tab]='bridge';folded=false;render();model.refresh();break
 case 'module':fortPart=+id;render();model.refresh();break
 case 'walltype':fortified=!!+id;render();model.refresh();break
 case 'greenway':
  routeMode=''
  streetStyles.boulevard=2;selected=lastTool.ways='boulevard';fillSlope=bore=elevated=false;folded=false;picked=true
  render();model.refresh();break
 case 'choose':
  routeMode=''
  if(id==='boulevard'&&streetStyles[id]===2)streetStyles[id]=0
  picked=id!=='remove'
  fillSlope=bore=elevated=porchMode=false;folded=false;selected=id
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
   tab='industry';folded=picked=false;render()
   const quarry=dock.querySelector('[data-act="choose:quarry"]')
   if(!quarry)return
   quarry.click()
   return
  }
  const action=shortcuts[Number(k)-1]||({p:'pause',c:'focus',t:'overview',q:'district',a:'left',d:'right','+':'plus','=':'plus','-':'minus',g:'choose:remove'})[k]
  if(action&&!e.repeat){e.preventDefault();document.querySelector('[data-act="'+action+'"]')?.click()}
  if(k==='x'&&!e.repeat&&!folded&&!porchMode&&g.catalog[selected]){e.preventDefault();linear=!linear;model.refresh();render()}
  if(k==='f'&&!e.repeat)$('#village .density')?.click()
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
// A stroke in progress fades the tray, to show the ground behind it.
addEventListener('pointerdown',e=>{
 if(current&&!folded&&e.button===0&&e.target.matches?.('#village canvas'))document.body.classList.add('drawing')
},true)
for(const type of ['pointerup','pointercancel','blur'])addEventListener(type,()=>document.body.classList.remove('drawing'),true)
dock.addEventListener('wheel',e=>{
 const row=dock.querySelector('.items')
 if(compactUI.matches&&row&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){row.scrollLeft+=e.deltaY;e.preventDefault()}
},{passive:false})
$('#admin').onclick=()=>{if(current)navigate();manage()}
function nextDay(){
  if(!saveAccess.writable()){say(readOnlyNotice());return}
  tools.classList.remove('shortage');hintUntil=0;clearTimeout(hintTimeout);say('')
  const due=g.mail.filter(m=>!m.received&&m.due===g.day+1)
  if(current)model.mergeHomes()
  recordDay(g,current,current?model.activity:null)
  const pop=current?.pop,updated=advance(g)
  metrics.track('day_advanced',{day:g.day,camps:g.camps.length,population:population(g)})
  if(current){
   model.refresh()
   historyLog.clear();model.redraw('day',null,updated.has(current))
  }
  save()
  const unlocked=current&&Object.values(g.catalog).some(b=>b.pop>pop&&b.pop<=current.pop)
  if(current&&!unlocked&&!updated.has(current)){
   if(current.pop!==pop)refreshIdentity(current)
   totals()
   tools.querySelector('.sun>b').textContent=calendar(g,language)
   tools.querySelector('.day-help')?.remove()
  }else render()
  if(due.length)say('Courrier livré à '+[...new Set(due.map(m=>cityName(g.camps[m.b])))].join(', '))
}
// Real street names load once per town, in the background. A street
// built before they arrive is named as soon as they do.
const realNames=new Map()
function nameStreetsLater(c,grid,lots,square){
 if(offline||c.generated)return
 // A late tile must never rename an unrelated street that reused a slot.
 const pending=lots.map(i=>[i,c.cells[i]])
 if(!realNames.has(c)){
  realNames.set(c,(async()=>{
   const style=world?.style??configuredStyle()
   return style?realStreets(c.center,style,language):null
  })().catch(()=>null))
 }
 realNames.get(c).then(real=>{
  if(!real||!nameStreets(c,grid,pending.filter(([i,v])=>v&&v===c.cells[i]&&v.sn==null).map(([i])=>i),real,square))return
  if(current===c){model?.names?.();save()}
 })
}
function manage(section='general'){
 if(current)model.mergeHomes()
 flushDays()
 document.body.classList.remove('extras-open')
 management(dialog,g,current,section,{
  saveNow,saveError,esc,num,metrics,download,guide,guideLink,settings,nextDay,
  hasTowns:()=>g.camps.length>0,
  checkpoint:()=>{
   if(changingSave||reloading||!g.camps.length||!saveNow())return null
   const snapshot=JSON.parse(slot.text),selected=g.camps.indexOf(current)
   snapshot.cloudResumeCamp=selected>=0?selected:0
   return JSON.stringify(snapshot)
  },
  restoreError:()=>restoreFailure,
  resumeDamagedLocal:slot.damagePaused?resumeDamagedLocal:null,
  restoreCloud:text=>restoreFile(new File([text],'cloud.json'),true),
  recoverLocalCopy:slot.recovery?()=>{if(changingSave||reloading)return false;if(confirm(english?'Open the preserved local copy? Save or export current changes first. The last plain copy remains stored.':'Ouvrir la copie locale conservée ? Sauvegarde ou exporte les modifications en cours. La dernière copie brute reste enregistrée.'))return chooseLocalCopy(true)}:null,
  activity:current?model.activity:null,
  sun(on){g.solarCycle=on;if(!on&&g.pace===4){g.pace=0;render()}model?.syncSun();saveNow()},
  atlasHelp:offline&&!current&&!atlasStatus?atlasHelp():'',
  forget:preferences.getItem(keySlot)?()=>{preferences.removeItem(keySlot);withoutAtlas()}:null,
  languageChanged(next){
   if(!saveNow())return false
   remember()
   preferences.setItem('plop.resume',JSON.stringify({globeMode,placeIndex,selected,tab,folded,picked,variant,weather:$('#village .weather select')?.value,paused:model?.activity?.paused(),center:proposal?.center,name:$('#name')?.value,scroll:$('#desk-panel').scrollTop}))
   chooseLanguage(next)
   reloading=true;location.reload()
   return true
  },
  offline,get designs(){return g.designs??[]},center:current&&!current.generated?current.center:null,canApply:!!current,
  deleteDesign(id){
   const previous=g.designs
   if(!previous?.some(d=>d.id===id))return false
   const affected=g.camps.filter(c=>c.style===id)
   g.designs=previous.filter(d=>d.id!==id)
   for(const c of affected)c.style=local(c)[0]
   if(!saveNow()){
    g.designs=previous
    for(const c of affected)c.style=id
    return false
   }
   installDesigns(g.designs)
   unexported=true
   if(current){
    historyLog.forgetStyle(id,local(current)[0])
    if(affected.includes(current)){model.refresh();model.redraw()}
    render()
   }
   return true
  },
  saveDesign(d,apply){
   const previous=g.designs,old=current?.style
   const list=[d,...(previous??[]).filter(p=>p.id!==d.id)]
   if(!validDesigns(list))return {saved:false}
   g.designs=list
   if(apply&&current){historyLog.begin();current.style=d.id}
   if(!saveNow()){
    g.designs=previous
    if(apply&&current){current.style=old;historyLog.end()}
    // Keep the draft out of the live library, even when the player exports it.
    return {saved:false,conflict:slot.stale,exportCopy:()=>downloadCopy(list)}
   }
   if(apply&&current)historyLog.end()
   installDesigns(list)
   unexported=true
   if(current?.style===d.id){model.refresh();model.redraw();render()}
   return {saved:true}
  },
  get style(){return current?.style||(current?local(current)[0]:'alsace')},
  projects:()=>current?projects(current):'',
  expand:()=>btn('expand','Agrandir · +0,20 km²　◆ '+g.rules.goldCost)+districtActions(current),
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

function openCamp(camp){
 const source=current?'switch':'open'
 if(current){model.dispose();current=null}
 world?.show();return enter(camp,source)
}

function districtTitle(){return english?'Nearby districts':'Quartiers voisins'}
function chooseDistrict(){
 const owner=current
 const ready=()=>owner&&current===owner&&!dragging&&!districtPending&&!changingSave&&!reloading
 if(!ready()||document.querySelector('dialog[open]'))return
 const grid=districtGrid(g,owner)
 if(!grid.some(Boolean))return
 const directions=english?['Northwest','North','Northeast','West','Here','East','Southwest','South','Southeast']:
  ['Nord-ouest','Nord','Nord-est','Ouest','Ici','Est','Sud-ouest','Sud','Sud-est']
 const picker=document.createElement('dialog')
 picker.className='district-picker'
 picker.setAttribute('aria-label',districtTitle())
 picker.innerHTML='<form method="dialog"><div class="district-title"><strong>'+districtTitle()+'</strong>'+
  '<button autofocus aria-label="'+(english?'Close':'Fermer')+'">'+icon('close')+'</button></div>'+
  '<div class="district-grid">'+grid.map((n,i)=>{
   if(!n&&i!==4)return '<span aria-hidden="true"></span>'
   const name=esc(cityName(n?n.camp:owner))
   const text='<b>'+directions[i]+'</b><span>'+name+'</span>'
   return n?'<button value="'+i+'">'+text+'</button>':'<div aria-current="location">'+text+'</div>'
  }).join('')+'</div></form>'
 picker.onclose=()=>{
  picker.remove()
  const i=picker.returnValue,n=grid[i]
  if(!n||!ready()||districtGrid(g,owner)[i]?.camp!==n.camp)return
  model.mergeHomes();flushDays()
  openCamp(n.camp)
 }
 document.body.append(picker);picker.showModal()
}

let districtPending=false
const directionNames={east:['East','Est'],west:['West','Ouest'],north:['North','Nord'],south:['South','Sud']}
function districtActions(c){
 if(!c||c.generated||offline)return ''
 const claims=Object.keys(directionNames).filter(dir=>{try{candidate(g,c,dir);return true}catch{return false}})
 const nearby=adjacentDistricts(g,c)
 if(!claims.length&&!nearby.length)return ''
 return '<h3>'+(english?'Surrounding districts':'Quartiers environnants')+'</h3><p>'+(english?'Expand into a neighboring square once the city reaches its edge. Each district is separately playable.':'Agrandis vers un carré voisin lorsque la cité atteint son bord. Chaque quartier est jouable séparément.')+'</p>'+
 claims.map(dir=>btn('promoteDistrict:'+dir,(english?'Unlock ':'Débloquer ')+directionNames[dir][english?0:1]+' · 0,20 km² ◆ '+g.rules.goldCost,'visit')).join('')+
 nearby.map(({camp,index})=>btn('camp:'+index,esc(cityName(camp))+' ↗','visit')).join('')
}
async function promoteDistrict(direction){
 const owner=current
 if(!owner||districtPending||changingSave||reloading)return
 if(!trial&&!saveAccess.supported){
  say(english?'Cannot unlock this district because Web Locks is unavailable in this browser. No gold spent.':'Quartier non débloqué, car Web Locks est indisponible dans ce navigateur. Aucun or dépensé.')
  return
 }
 if(!trial&&!saveAccess.writable()){say(english?'This tab cannot safely save a district. Close the other game tabs.':'Cet onglet ne peut pas sauvegarder un quartier en toute sécurité. Ferme les autres onglets du jeu.');return}
 const style=world?.style??configuredStyle()
 if(!style?.sources){say(english?'Atlas unavailable.':'Atlas indisponible.');return}
 try{candidate(g,owner,direction)}catch(e){say(e.message);return}
 if(!confirm((english?'Unlock a neighboring district for ':'Débloquer un quartier voisin pour ')+g.rules.goldCost+(english?' gold? Up to 60 wood, 30 stone and 10 bricks from your current stock will move with it.':' or ? Jusqu’à 60 bois, 30 pierre et 10 briques de tes réserves y seront transférés.')))return
 districtPending=true
 const resumeTraffic=!model.activity.paused()
 if(resumeTraffic)$('#village .run')?.click()
 const controller=new AbortController(),progress=document.createElement('dialog')
 progress.className='confirm'
 progress.innerHTML='<form method="dialog"><p role="status">'+(english?'Surveying the adjacent terrain…':'Relevé du terrain voisin…')+'</p><button value="cancel">'+label('Cancel')+'</button></form>'
 progress.addEventListener('close',()=>controller.abort())
 document.body.append(progress)
 progress.showModal()
 try{
  const before=serialize(g,true)
  const staged=await stageDistrict(g,owner,direction,districtLoader(style),{signal:controller.signal,revision:before})
  if(controller.signal.aborted||current!==owner||changingSave||reloading)return
  // All current-version game-slot writers share exclusive ownership.
  // The storage write precedes any active-state mutation, and the byte
  // guard also detects older clients that do not cooperate with the lease.
  if(!saveAccess.writable())throw Error('transaction-unavailable')
  const write=async()=>commitDistrict(staged,{compareAndSwap(revision,next){
   if(controller.signal.aborted||current!==owner||changingSave||reloading||serialize(g,true)!==revision||slot.stale)return false
   next.solarHour=g.solarHour
   const text=serialize(next)
   if(!slot.write(text))return false
   Object.assign(owner,next.camps[g.camps.indexOf(owner)])
   g.camps.push(staged.district)
   return true
  }})
  await write()
  unexported=true
  progress.close();model.dispose();current=null
  world?.pins(g.camps,g.roads,g.shipping,g.trails)
  await enter(staged.district,'expand')
  save();remember()
  say(english?'District unlocked. Build here or return to your original town from Management.':'Quartier débloqué. Construis ici ou retrouve ta cité d’origine dans Gestion.')
 }catch(e){
  if(!controller.signal.aborted)say((english?'District not unlocked. Your town is unchanged. ':'Quartier non débloqué. Ta cité reste intacte. ')+e.message)
 }finally{if(current===owner&&resumeTraffic&&model.activity.paused())$('#village .run')?.click();districtPending=false;progress.remove()}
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
 const supplies=reserves.map((c,i)=>'<details '+(c===current||reserves.length===1?'open':'')+'><summary>'+esc(cityName(c))+'</summary><div class="grid">'+
  keys.map((k,j)=>'<label>'+resource(j)+k+input('stock'+i+'-'+j,c.stock[j],0,1e9)+'</label>').join('')+
  (g.camps.length?'<label>Livres'+input('books'+i,c.books,0,1e9)+'</label>':'')+'</div></details>').join('')
 const columns=keys.map(k=>'<th>'+k+'</th>').join('')
 const rates='<table><tr><th>Région</th>'+columns+'</tr>'+Object.entries(g.rates).map(([r,values])=>'<tr><th>'+r+'</th>'+values.map((v,j)=>'<td>'+input(r+j,v,0,10,.05)+'</td>').join('')+'</tr>').join('')+'</table>'
 const catalog='<input type="search" placeholder="Filtrer les constructions…"><table><tr><th>Nom</th><th>Actif</th><th>Libre</th><th>Hab.</th><th>Prérequis</th>'+columns+'<th>Rendement</th></tr>'+
  list.map(([id,b])=>'<tr><td><input name="'+id+'" maxlength="25" required value="'+esc(translate(b.name))+'"></td><td>'+check(id+'en',b.enabled)+'</td><td>'+check(id+'open',b.open)+'</td><td>'+input(id+'pop',b.pop)+'</td><td><select name="'+id+'req"><option value="">Aucun</option>'+
   list.filter(([k])=>k!==id).map(([k,item])=>'<option value="'+k+'" '+(b.requires===k?'selected':'')+'>'+esc(item.name)+'</option>').join('')+'</select></td>'+
   b.cost.map((v,j)=>'<td>'+input(id+j,v)+'</td>').join('')+'<td>'+(b.yielding?input(id+'rate',b.yielding[1])+' '+keys[b.yielding[0]]:'·')+'</td></tr>').join('')+'</table>'
 section.innerHTML='<form class="rules">'+(current?paletteSettings(current)+variants(current):'')+
  '<label class="unlock">'+check('allStyles',allStyles())+' '+label('Unlock every architectural style in the building menu')+'</label>'+
  card('Réserves locales','farms',supplies)+
  card('Cités et population','district',fields(['area','slope','range','goldCost','settlers','expand','housing','floors'])+'<label>'+check('expandFree',g.expandFree)+' Autoriser les nouvelles cités sans condition</label>','Les limites géographiques et la population de départ concernent les prochaines cités.')+
  card('Ponts','ways',fields(['span','bridgeGrade','stoneLimit']),'La pente et le choix du matériau concernent les nouveaux ponts routiers et cyclables.')+
  card(label('Connections'),'network',fields(['woodKm','stoneKm','speed']))+
  card('Rendements régionaux','stats',rates,'Multiplicateurs appliqués à chaque journée de production.')+
  card('Catalogue de construction','buildings',catalog,'Libre ignore les prérequis, mais conserve les coûts. Les cinq colonnes de ressources indiquent le coût par étage. Le rendement est exprimé par jour, avant modulation régionale.')+
  '<footer><span role="status"></span><button type="reset">Annuler</button><button class="gold" type="submit">'+label('Save settings')+'</button></footer></form>'
 const form=section.querySelector('form'),search=form.querySelector('[type=search]')
 if(current)loadStyles().then(()=>{
  const select=form.querySelector('#architecture')
  if(!select?.isConnected)return
  const chosen=select.value
  select.innerHTML=architectureOptions(current,chosen)
 })
 search.oninput=()=>{
  for(const row of [...search.nextElementSibling.rows].slice(1))row.hidden=!row.querySelector('input').value.toLowerCase().includes(search.value.toLowerCase())
 }
 form.addEventListener('invalid',e=>{
  search.value='';search.oninput()
  for(let p=e.target;p!==form;p=p.parentElement)if(p.matches('details'))p.open=true
 },true)
 let edited=false,timer
 const palette=form.querySelector('.architecture-choices'),paletteInputs=()=>[...form.querySelectorAll('[data-architecture-choice]')],paletteValues=()=>paletteInputs().filter(b=>b.checked).map(b=>b.value)
 if(palette)palette.querySelector('[data-architecture-reset]').onclick=()=>{
  const defaults=defaultChoices(current)
  for(const b of paletteInputs())b.checked=defaults.includes(b.value)
  palette.querySelector('output').textContent=''
  form.dataset.edited='1';form.flush()
 }
 form.oninput=e=>{
  const isChoice=e.target.hasAttribute('data-architecture-choice')
  if(isChoice){const output=palette.querySelector('output');if(!paletteValues().length){e.target.checked=true;output.textContent=label('Keep at least one style.');return}output.textContent=''}
  if(e.target.name)edited=true
  if(edited||e.target.id==='architecture'||isChoice){
   form.dataset.edited='1'
   clearTimeout(timer)
   timer=setTimeout(()=>{if(form.isConnected)form.flush()},650)
  }
 }
 form.onreset=e=>{e.preventDefault();settings(section,close)}
 form.onsubmit=e=>{e.preventDefault();if(form.flush()){close();say(label('Settings saved'))}}
 form.flush=()=>{
  clearTimeout(timer)
  if(!form.dataset.edited)return true
  if(!form.reportValidity())return false
  const f=new FormData(form),status=form.querySelector('[role=status]')
  if(palette&&!paletteValues().length){status.textContent=label('Keep at least one style.');return false}
  if(f.has('allStyles')!==allStyles()){
   if(f.has('allStyles'))storage.setItem(styleKey,'1')
   else{storage.removeItem(styleKey);moreStyles=false}
   render()
  }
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
   if(!keepStyle(g,choice,published)){status.textContent=label('Style could not be saved.');return}
   metrics.track('architecture_changed')
   historyLog.begin();current.style=choice;historyLog.end()
   model.refresh();model.redraw();save();render()
  }
  const before=current?.architectureChoices,previous=houseStyle
  if(palette){
   const selected=paletteValues(),existing=chosenStyles(current)
   if(selected.length!==existing.length||selected.some(id=>!existing.includes(id))){
    // Preserve existing order for already selected styles and append new
    // choices in the visible order. Reordering does not restyle anything.
    setChoices(current,[...existing.filter(id=>selected.includes(id)),...selected])
    houseStyle='';moreStyles=false;model.refresh();render()
   }
  }
  if(!saveNow()){
   if(palette){if(before===undefined)delete current.architectureChoices;else current.architectureChoices=before;houseStyle=previous;model.refresh();render()}
   status.textContent=saveError();return
  }
  delete form.dataset.edited
  edited=false;status.textContent=label('Settings saved');return true
 }
}
// Where the player was: camp and camera, or the globe view. Restored after a
// reload (also after an update of the game) instead of starting on the globe.
let booting=true
function reloadAt(camp){
 const next=resumeTownUrl(location.href,camp)
 if(next===location.href)location.reload();else location.replace(next)
}
function remember(){
 if(reloading||slot.stale)return
 try{
  const map=world?.overviewActive?null:world?.map
  const camp=current?g.camps.indexOf(current):null
  const url=new URL(location.href)
  let written=false
  try{written=slot.writeView(JSON.stringify({
   camp,
   camera:current?model?.view?.():null,
   globe:map?{center:map.getCenter().toArray(),zoom:map.getZoom()}:readView(storage).globe
  }))}catch{}
  // If a restore had to carry a local view hint, retain only the latest
  // explicitly chosen town until the normal view store is writable.
  if(url.searchParams.has('resumeTown')&&!busy&&(!booting||current)){
   const old=url.href
   if(written||camp===null)url.searchParams.delete('resumeTown')
   else url.searchParams.set('resumeTown',String(camp))
   if(url.href!==old)history.replaceState(history.state,'',url)
  }
 }catch{}
}
const lastView=readView(storage)
// When a release took away what this tab needs next, save and start again on
// the new version, on the globe or in the town the player was opening.
async function renew(camp){
 if(!await replaced()||!saveNow())return false
 remember()
 try{if(camp!==undefined)slot.writeView(JSON.stringify({...readView(storage),camp,camera:null}))}catch{}
 reloading=true
 if(camp!==undefined)reloadAt(camp);else location.reload()
 return true
}
addEventListener('pagehide',()=>{saveNow();remember();metrics.flush()})
addEventListener('beforeunload',e=>{
 saveNow();remember()
 // Workshop drafts are separate from the game, even after a successful autosave.
 const draft=dialog.open&&dialog.querySelector('.studio[data-edited]')
 if(!reloading&&(draft||(unexported&&g.camps.length))){e.preventDefault();e.returnValue=true}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveNow();remember();metrics.flush()}})
setInterval(remember,4000)
// Autosave every five minutes, on top of the save after each action.
setInterval(()=>{if(saveNow())say('Partie sauvegardée')},300000)
// While the player looks at the globe, fetch and parse the town in idle time,
// so that opening one only builds it. Respect data saving.
let warmed
function warmTown(){
 if(warmed||offline||navigator.connection?.saveData)return
 warmed=true
 const rest=()=>new Promise(r=>(window.requestIdleCallback??setTimeout)(r,{timeout:4000}))
 rest().then(()=>import('./village')).then(rest).then(async()=>{
  warmRegions()
  await rest();(await import('./foliage.js')).leafSheet().dispose()
 }).catch(()=>{warmed=false})
}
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
  if(restoreGlobe&&lastView.globe)w.map.jumpTo(lastView.globe)
  restoreGlobe=false
  w.pins(g.camps,g.roads,g.shipping,g.trails)
  linkCamps();setTimeout(warmTown,1200)
  if(trial)window.mapzeroWorld={world:w,game:()=>g,linkCamps}
  w.fleet(()=>g)
  return w
 }).catch(async err=>{
  atlasRequest=null
  if(!err.status&&await renew())return
  withoutAtlas(err.status||-1)
 })
 return atlasRequest
}
async function startInBrittany(){
 const token=++request
 busy='Préparation du terrain…';render()
 const catalogue=loadStyles()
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
 // Keep the bundled start responsive if the catalogue is unavailable.
 await Promise.race([catalogue,new Promise(resolve=>setTimeout(resolve,350))])
 if(token!==request||reloading)return
 const first=regionalChoices(published,land.center,[],[styles.breton])[0]
 if(keepStyle(g,first.id,published))land.style=first.id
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
 const context=takeResume(preferences,categories,g.catalog,places)
 const hint=new URL(location.href),index=hint.searchParams.get('resumeTown')
 const restored=index!==null&&/^\d+$/.test(index)&&g.camps[Number(index)]?Number(index):null
 if(index!==null&&restored===null){hint.searchParams.delete('resumeTown');try{history.replaceState(history.state,'',hint)}catch{}}
 if(!savedGame&&!offline)return startInBrittany()
 const camp=restored??lastView.camp
 if(g.camps[camp]){
  await enter(g.camps[camp],'restore')
  if(current&&restored!==null)remember()
  if(current&&restored===null&&lastView.camera)model.setView(lastView.camera)
  if(current&&context){
   ;({selected,tab,folded,picked=false,variant}=context)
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
 if(context&&!waitlist){manage();$('#desk-panel').scrollTop=context.scroll}
}
addEventListener('plop-sync-failed',()=>say(english?'Live sharing interrupted':'Partage en direct interrompu'))
const entryUrl=new URL(location.href)
const waitlist=entryUrl.searchParams.get('cloud')==='waitlist'
if(waitlist){
 entryUrl.searchParams.delete('cloud')
 history.replaceState(history.state,'',entryUrl)
}
// Release after the existing pagehide save. A restored BFCache page
// must reacquire ownership before it can write again.
addEventListener('pagehide',()=>saveAccess.stop())
addEventListener('pageshow',e=>{if(e.persisted)saveAccess.start()})
export const initialView=saveAccess.ready.then(resume).finally(()=>{booting=false})
initialView.then(async()=>{
 if(slot.stale)warnConflict()
 else if(!saveAccess.writable())say(readOnlyNotice())
 startHistory()
 if(import.meta.env.VITE_SUPABASE_URL&&new URLSearchParams(location.search).has('code')){
  try{await (await import('./cloud.js')).signInCallback();startHistory();manage('cloud')}
  catch{say(english?'Link expired or opened in another browser':'Lien expiré ou ouvert dans un autre navigateur')}
 }else if(waitlist){
  if(import.meta.env.VITE_SUPABASE_URL)manage('cloud')
  else say(label('Cloud unavailable'))
 }
})
