import {viewKey} from './resume.js'

// Track the exact bytes this tab opened or successfully wrote. A storage
// event can arrive after pagehide, so also compare at the point of writing.
// Separate localStorage calls do not lock simultaneous writers.
export function saveSlot(storage){
 const key='mapzero.solo.1'
 function currentView(){
  try{return storage.getItem(viewKey)}catch{return undefined}
 }
 let text=storage.getItem(key),stale=false,view=currentView()
 function changed(){
  if(!stale&&storage.getItem(key)!==text)stale=true
  return stale
 }
 return {
  get text(){return text},
  get stale(){return stale},
  onStorage(event){
   return event.storageArea===storage&&(event.key===key||event.key===null)&&changed()
  },
  // A camera change alone must not disable saving the game.
  writeView(next){
   if(changed()||storage.getItem(viewKey)!==view)return false
   storage.setItem(viewKey,next)
   view=next
   return true
  },
  write(next){
   // Only a successful change to the game lets this tab resume tracking
   // its own camera. An unchanged autosave must leave another view alone.
   const baseline=next===text?view:currentView()
   if(changed())return false
   storage.setItem(key,next)
   text=next
   view=baseline
   return true
  }
 }
}
