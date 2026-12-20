import {calendar} from './solar.js'
import {db,result} from './cloud.js'
import {readSave} from './saves.js'
import {language,cityName} from './labels.js'
import {installDesigns} from './designs.js'
import {localize} from './i18n.js'
import {village} from './village.js'
import styles from './style.css?inline'
import blue from './blue.css?inline'
import management from './management.css?inline'

const fr=language==='fr',link=location.hash.slice(7)
const sheet=document.createElement('style')
sheet.textContent=styles+blue+management
document.head.append(sheet)
document.body.className='inside guest'
document.body.innerHTML='<main id="village"></main><div class="visit-bar"><a href="/">Plop Town</a><strong></strong><time></time><span role="status"></span></div>'
const root=document.querySelector('#village'),status=document.querySelector('.visit-bar span')
let scene,revision,game,layout,timer,fetching=false
status.textContent=fr?'Ouverture…':'Opening…'
async function refresh(){
 if(document.hidden||fetching)return
 fetching=true
 clearTimeout(timer)
 try{
  const data=/^[0-9a-f-]{36}$/.test(link)&&await result(db.rpc('plop_visit',{link,seen:revision||null}))
  if(!data){
   scene?.dispose();root.replaceChildren()
   status.textContent=fr?'Partage terminé ou lien invalide':'Sharing ended or invalid link'
   document.querySelector('.visit-bar strong').textContent=''
   document.removeEventListener('visibilitychange',refresh)
   return
  }
  if(data.snapshot){
   const next=readSave(data.snapshot),c=next.camps[0]
   document.querySelector('.visit-bar time').textContent=calendar(next,language)
   next.solarCycle=true
   next.pace=1
   if(game)next.solarHour=game.solarHour
   installDesigns(next.designs||[])
   const signature=JSON.stringify([c.site.area,c.center,c.meshSeed,c.style,next.designs])
   if(scene&&layout!==signature){scene.dispose();root.replaceChildren();scene=null}
   layout=signature
   if(!scene){
    if(!game){game=next;localize(game)}else Object.assign(game,next)
    scene=village(root,c,()=>false,false,()=>({id:'nav'}),{game,save(){},guest:true,begin(){},end(){}})
    const lots=Object.keys(c.cells).map(i=>scene.grid.lots[i]).filter(Boolean)
    if(lots.length){
     const v=scene.view(),p=lots[Math.floor(lots.length/2)]
     v.c[0]+=p.x-v.t[0];v.c[2]+=p.z-v.t[2];v.t[0]=p.x;v.t[2]=p.z
     scene.setView(v)
    }
   }else{
    const current=game.camps[0],cells=current.cells
    for(const key in cells)delete cells[key]
    Object.assign(cells,c.cells)
    for(const key of Object.keys(current))if(!(key in c))delete current[key]
    Object.assign(current,c,{cells,field:current.field,site:current.site})
    Object.assign(game,next,{camps:[current]})
    scene.redraw(undefined,null,true)
   }
   scene.syncSun()
   document.querySelector('.visit-bar strong').textContent=cityName(c)
   revision=data.revision
  }
  status.textContent=fr?'Visite · Lecture seule':'Visit · Read only'
 }catch{status.textContent=fr?'Connexion interrompue · Nouvel essai…':'Disconnected · Retrying…'}
 finally{fetching=false}
 timer=setTimeout(refresh,4000)
}
document.addEventListener('visibilitychange',refresh)
refresh()
