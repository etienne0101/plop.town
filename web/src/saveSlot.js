import {viewKey} from './resume.js'
import {compactKey,readCompact,compactBase,compactCopy} from './compactSave.js'

// Track the exact bytes this tab opened or successfully wrote. A storage
// event can arrive after pagehide, so also compare at the point of writing.
// Separate localStorage calls do not lock simultaneous writers.
export function saveSlot(storage,{canWrite=()=>true}={}){
 const key='mapzero.solo.1'
 function currentView(){
  try{return storage.getItem(viewKey)}catch{return undefined}
 }
 function currentCompact(){
  try{return storage.getItem(compactKey)}catch{return null}
 }
 let legacy=storage.getItem(key),encoded=currentCompact(),copy=null,stale=false,damagePaused=false,view=currentView()
 try{copy=readCompact(encoded)}catch{stale=damagePaused=true}
 // An old version may have written the legacy slot in the meantime.
 // Keep both copies, open the legacy one and stop saving until the
 // player explicitly chooses which copy to continue with.
 let divergent=!!(copy?.active&&copy.legacy!==legacy)
 if(divergent)stale=true
 let text=copy?.active&&!divergent?copy.text:legacy
 function changed(){
  if(!stale&&(storage.getItem(key)!==legacy||currentCompact()!==encoded))stale=true
  return stale
 }
 function writeCompact(next,quotaError){
  const base=copy?copy.base:compactBase(legacy)
  const packed=compactCopy(base,next)
  // If the two copies together cost more than replacing the raw slot,
  // this fallback cannot help a quota measured in characters.
  if(quotaError&&packed.length+(legacy?.length??0)>=next.length)throw quotaError
  if(changed())return false
  // A quota or storage failure is atomic: the previous raw/compact copies
  // remain intact. Never remove or overwrite the legacy slot to make room.
  storage.setItem(compactKey,packed)
  encoded=packed;copy={active:true,base,legacy,text:next}
  return !changed()
 }
 return {
  get text(){return text},
  get stale(){return stale},
  get damaged(){return encoded!==null&&!copy},
  get damagePaused(){return damagePaused},
  get retainedSidecar(){return encoded!==null&&!copy?.active},
  // The unreadable bytes remain exactly as found. This choice is only for
  // this tab and must be made again after reload. Never turn them into a
  // writable compact slot, even if the plain write hits its quota.
  resumeDamaged(){
   if(!canWrite()||!damagePaused||storage.getItem(key)!==legacy||currentCompact()!==encoded)return false
   damagePaused=stale=false
   return true
  },
  get recovery(){return copy&&(divergent||!copy.active)?{conflict:divergent}:null},
  // Only an explicit player choice may select after an older version
  // wrote the raw slot. Neither choice deletes either save.
  resolveCompact(useCompact){
   if(!canWrite()||!copy||(!divergent&&copy.active)||storage.getItem(key)!==legacy||currentCompact()!==encoded)return false
   const packed=useCompact?compactCopy(compactBase(legacy),copy.text):JSON.stringify({...JSON.parse(encoded),active:false})
   if(storage.getItem(key)!==legacy||currentCompact()!==encoded)return false
   const checked=readCompact(packed)
   storage.setItem(compactKey,packed)
   encoded=packed;copy=checked
   if(storage.getItem(key)!==legacy||currentCompact()!==encoded){stale=true;return false}
   divergent=stale=false
   text=useCompact?copy.text:legacy
   return true
  },
  onStorage(event){
   return event.storageArea===storage&&(event.key===key||event.key===compactKey||event.key===null)&&changed()
  },
  // A camera change alone must not disable saving the game.
  writeView(next){
   if(!canWrite()||changed()||storage.getItem(viewKey)!==view)return false
   storage.setItem(viewKey,next)
   view=next
   return true
  },
  write(next){
   // Only a successful change to the game lets this tab resume tracking
   // its own camera. An unchanged autosave must leave another view alone.
   const baseline=next===text?view:currentView()
   if(!canWrite()||changed())return false
   if(next===text)return true
   if(copy?.active){
    if(!writeCompact(next))return false
   }else{
    try{
     storage.setItem(key,next)
     legacy=next
    }catch(error){
     if(encoded!==null||error?.name!=='QuotaExceededError'&&error?.name!=='NS_ERROR_DOM_QUOTA_REACHED')throw error
     if(!writeCompact(next,error))return false
    }
   }
   text=next
   view=baseline
   return true
  }
 }
}
