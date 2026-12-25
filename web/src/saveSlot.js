import {viewKey} from './resume.js'

// Track the exact bytes this tab opened or successfully wrote. A storage
// event can arrive after pagehide, so also compare at the point of writing.
// Separate localStorage calls do not lock simultaneous writers.
export function saveSlot(storage){
 const key='mapzero.solo.1'
 let text=storage.getItem(key),stale=false,view
 try{view=storage.getItem(viewKey)}catch{}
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
   if(changed())return false
   storage.setItem(key,next)
   text=next
   return true
  }
 }
}
