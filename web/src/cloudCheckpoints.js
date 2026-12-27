import {cloudSaves} from './cloudSaves.js'
import {db,result} from './cloud.js'

export function checkpoints(host,user,ctx,tr){
 const table=()=>db.from('plop_game_saves')
 const request=q=>result(q.abortSignal(AbortSignal.timeout(30000)))
 const client=cloudSaves({
  async list(){
   const rows=await request(table().select('revision,saved_at,used_bytes,version_count').eq('owner_id',user).order('position',{ascending:false}).limit(256))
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
 <p data-budget></p>
 <div class="cloud-row"><button class="gold" data-cloud-save>${tr('Sauvegarder dans le cloud','Save to cloud')}</button>
 <button data-reload>${tr('Actualiser','Refresh')}</button></div>
 <output role="status"></output>
 <div class="cloud-row"><select aria-label="${tr('Version','Version')}"></select>
 <button data-load>${tr('Ouvrir cette version','Open this version')}</button></div>`
 const [save,refresh,load]=host.querySelectorAll('button')
 const status=host.querySelector('output'),select=host.querySelector('select')
 let ready=false,full=false,busy=false
 const recovery=[]
 function controls(working){
  busy=working
  refresh.disabled=working
  save.disabled=working||full||!ready||!ctx.hasTowns()
  select.disabled=load.disabled=working||!select.length
  for(const button of recovery)button.disabled=working
 }
 function history(rows){
  const bytes=rows[0]?.used_bytes??0,count=rows[0]?.version_count??0
  full=bytes>=64*1024*1024||count>=256
  const used=(bytes/1048576).toLocaleString(tr('fr-CA','en-CA'),{maximumFractionDigits:2,roundingMode:'floor'})
  host.querySelector('[data-budget]').textContent=tr(
   used+' / 64 Mio · '+count+' / 256 versions. Aucune suppression automatique.',
   used+' / 64 MiB · '+count+' / 256 versions. No automatic deletion.')
  select.replaceChildren()
  for(const row of rows)select.add(new Option(new Date(row.saved_at).toLocaleString(tr('fr-CA','en-CA')),row.revision))
  select.parentElement.style.display=rows.length?'':'none'
  status.textContent=rows.length?tr('Dernière sauvegarde le ','Last saved ')+select.options[0].text:tr('Aucune version dans le cloud.','No cloud versions yet.')
  if(full)status.textContent+=' '+tr('Limite atteinte. Les versions restent accessibles.','Limit reached. Saved versions are still available.')
  ready=true
 }
 async function run(action){
  if(busy)return
  controls(true)
  status.textContent=action==='save'?tr('Sauvegarde et vérification…','Saving and verifying…'):tr('Chargement…','Loading…')
  try{
   if(action==='load'){
    const text=await client.read(select.value)
    if(!text)throw Error('Version unavailable')
    if(host.isConnected){
     const opened=await ctx.restoreCloud(text)
     status.textContent=opened?'':ctx.restoreError?.()||tr('Version non ouverte. Vos sauvegardes sont conservées.','Version not opened. Your saved copies are preserved.')
    }
   }else if(action==='save'){
    const text=ctx.checkpoint()
    if(!text){status.textContent=ctx.saveError();return}
    history(await client.save(text))
   }else history(await client.list())
  }catch(error){
   if(error.code==='PT413'){
    status.textContent=tr('Espace cloud insuffisant. Vos versions sont conservées. Utilisez une copie locale.',
     'Not enough cloud space. Saved versions are safe. Use a local backup.')
    return
   }
   ready=false
   status.textContent=tr('Opération non confirmée. Actualisez les versions avant de réessayer. Votre partie locale est conservée.','Could not verify the operation. Refresh versions before retrying. Your local game is safe.')
  }finally{
   controls(false)
  }
 }
 // Local recovery is available next to the failing cloud restore, not
 // hidden in a different dialog. They select the local save, not a cloud version.
 for(const [action,caption,remove] of [[ctx.resumeDamagedLocal,tr('Continuer la partie affichée','Continue the displayed game'),true],[ctx.recoverLocalCopy,tr('Ouvrir la copie locale conservée','Open the preserved local copy'),false]]){
  if(!action)continue
  const button=document.createElement('button');button.type='button';button.textContent=caption
  button.onclick=async()=>{
   if(busy)return
   controls(true)
   try{if(await action()&&remove){button.remove();ctx.resumeDamagedLocal=null}}
   finally{controls(false)}
  }
  recovery.push(button);host.append(button)
 }
 save.onclick=()=>run('save')
 load.onclick=()=>run('load')
 refresh.onclick=()=>run('list')
 run('list')
}
