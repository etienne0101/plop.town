import {cloudSaves} from './cloudSaves.js'
import {db,result} from './cloud.js'

export function checkpoints(host,user,ctx,tr){
 const table=()=>db.from('plop_game_saves')
 const request=q=>result(q.abortSignal(AbortSignal.timeout(30000)))
 const client=cloudSaves({
  async list(){
   const rows=await request(table().select('revision,saved_at').eq('owner_id',user).order('position',{ascending:false}).limit(10))
   if(!rows.length&&!await request(db.rpc('plop_admin')))throw Error('Session unavailable')
   return rows
  },
  insert:row=>request(table().insert({...row,owner_id:user})),
  async read(id){
   const row=await request(table().select('payload').eq('owner_id',user).eq('revision',id).maybeSingle())
   return row?.payload
  }
 })
 host.className='card'
 host.innerHTML=`<h2>${tr('Partie privée','Private game')}</h2>
 <p>${tr('Toutes les villes et leur historique. Sauvegarde manuelle, sans création de lien.','All towns and their history. Save manually without creating a public link.')}</p>
 <div class="cloud-row"><button class="gold" data-cloud-save>${tr('Sauvegarder dans le cloud','Save to cloud')}</button>
 <button data-reload>${tr('Actualiser','Refresh')}</button></div>
 <output role="status"></output>
 <div class="cloud-row"><select aria-label="${tr('Version','Version')}"></select>
 <button data-load>${tr('Ouvrir cette version','Open this version')}</button></div>`
 const [save,refresh,load]=host.querySelectorAll('button')
 const status=host.querySelector('output'),select=host.querySelector('select')
 let ready=false
 function history(rows){
  select.replaceChildren()
  for(const row of rows)select.add(new Option(new Date(row.saved_at).toLocaleString(tr('fr-CA','en-CA')),row.revision))
  select.parentElement.style.display=rows.length?'':'none'
  status.textContent=rows.length?tr('Dernière sauvegarde le ','Last saved ')+select.options[0].text:tr('Aucune version dans le cloud.','No cloud versions yet.')
  ready=true
 }
 async function run(action){
  save.disabled=refresh.disabled=load.disabled=select.disabled=true
  status.textContent=action==='save'?tr('Sauvegarde et vérification…','Saving and verifying…'):tr('Chargement…','Loading…')
  try{
   if(action==='load'){
    const text=await client.read(select.value)
    if(!text)throw Error('Version unavailable')
    if(host.isConnected)await ctx.restoreCloud(text)
    status.textContent=''
   }else if(action==='save'){
    const text=ctx.checkpoint()
    if(!text){status.textContent=ctx.saveError();return}
    history(await client.save(text))
   }else history(await client.list())
  }catch{
   ready=false
   status.textContent=tr('Opération non confirmée. Actualisez les versions avant de réessayer. Votre partie locale est conservée.','Could not verify the operation. Refresh versions before retrying. Your local game is safe.')
  }finally{
   refresh.disabled=false
   save.disabled=!ready||!ctx.hasTowns()
   select.disabled=load.disabled=!select.length
  }
 }
 save.onclick=()=>run('save')
 load.onclick=()=>run('load')
 refresh.onclick=()=>run('list')
 run('list')
}
