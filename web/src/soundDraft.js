import {db,result,sounds} from './cloud.js'

// Keep the selected file and unfinished fields across tab changes and reloads.
// Only a playable recording with a rights declaration can leave the device.
let opening
function database(){
 return opening??=new Promise((resolve,reject)=>{
  const req=indexedDB.open('plop.audio.drafts',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('drafts',{keyPath:'id'})
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
}
async function local(action,value){
 const store=(await database()).transaction('drafts','readwrite').objectStore('drafts')
 return new Promise((resolve,reject)=>{
  const req=store[action](value)
  store.transaction.oncomplete=()=>resolve(req.result)
  store.transaction.onabort=()=>reject(store.transaction.error)
  req.onerror=()=>reject(req.error)
 })
}
const jobs=new Map()
export async function library(owner,rows){
 const all=new Map(rows.map(r=>[r.id,r]))
 for(const draft of await local('getAll').catch(()=>[]))if(draft.owner===owner)all.set(draft.id,draft)
 for(const j of jobs.values())if(j.item.owner===owner)all.set(j.item.id,j.item)
 return [...all.values()]
}
export function queue(item,notify){
 const id=item.id
 const j=jobs.get(id)||{path:item.path}
 jobs.set(id,j)
 clearTimeout(j.timer)
 j.item=item;j.notify=notify
 j.writing=local('put',item).then(()=>true,()=>false)
 j.timer=setTimeout(()=>flush(j),800)
 notify('pending')
}
async function flush(j){
 if(j.busy||j.deleted)return
 j.busy=true
 const item=j.item,{name,id,rules,file,published}=item
 const stored=await j.writing
 let upload
 try{
  if(!item.ready){
   if(j.item===item){
    j.notify(stored?'local':'error')
    if(stored)jobs.delete(id)
   }
   return
  }
  if(file){
   upload=crypto.randomUUID()+'.'+file.name.split('.').pop().toLowerCase()
   await result(sounds().upload(upload,file,{contentType:item.mime}))
  }
  if(j.deleted||item!==j.item)return
  const path=upload||j.path,old=j.path
  await result(db.from('plop_sounds').upsert({id,name,path,rules,published}).select().single())
  j.path=path;upload=null
  if(old&&old!==path)await sounds().remove([old])
  if(item===j.item){
   j.item={...item,path,file:null}
   await local('delete',id).catch(()=>{})
   if(!j.deleted&&j.item.path===path&&!j.item.file&&j.item.rules===rules){
    j.notify('saved',path)
    jobs.delete(id)
   }
  }
 }catch{if(j.item===item)j.notify('error')}
 finally{
  if(upload)await sounds().remove([upload]).catch(()=>{})
  j.busy=false
  if(j.item!==item&&jobs.has(id)&&!j.deleted){clearTimeout(j.timer);j.timer=setTimeout(()=>flush(j),300)}
 }
}
export async function removeTrack(item){
 const j=jobs.get(item.id)
 if(j){
  j.deleted=true;clearTimeout(j.timer)
  while(j.busy)await new Promise(resolve=>setTimeout(resolve,60))
 }
 const path=j?.path||item.path
 if(path){
  await result(db.from('plop_sounds').delete().eq('id',item.id).select().single())
  await sounds().remove([path])
 }
 jobs.delete(item.id)
 await local('delete',item.id)
}
