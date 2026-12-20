import {db,result} from './cloud.js'
import {townDays} from './townDays.js'

export function cloudHistory(game,save,failed){
 let sync,user
 db.auth.onAuthStateChange((event,session)=>{
  const id=session?.user.id
  if(user===id)return
  user=id
  sync=null
  if(!id)return
  const table=()=>db.from('plop_town_days')
  sync=townDays(
   (town,after,today,size)=>result(table().select('day,population,activity').eq('owner_id',id)
    .eq('town',town).gt('day',after).lt('day',today).order('day').limit(size)),
   rows=>result(table().upsert(rows.map(r=>({...r,owner_id:id})),{ignoreDuplicates:true})),
   save)
  // Leave the auth callback before starting a database request.
  setTimeout(save,0)
 })
 return {active:()=>!!sync,push(){
  if(!sync)return
  for(const c of game.camps)if(c.cloudId)sync(game,c).catch(failed)
 }}
}
