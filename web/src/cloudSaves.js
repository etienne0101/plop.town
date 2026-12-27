// Private checkpoints are independent of public visits and daily statistics.
// Keep the attempted revision across network failures. A retry checks for a
// committed write before sending anything, even if the response was lost.
export function cloudSaves(transport){
 let versions,pending,confirmed,busy=false
 async function list(expected){
  const rows=await transport.list()
  if(!Array.isArray(rows))throw Error('Missing cloud history')
  if(expected&&rows[0]?.revision!==expected){
   versions=null
   throw Error('Cloud changed')
  }
  versions=rows
  return rows
 }
 async function save(payload){
  if(busy||!versions||!payload)throw Error('Save unavailable')
  busy=true
  try{
   const parent=versions[0]?.revision??null
   if(confirmed?.revision===parent&&confirmed.payload===payload){
    if(await transport.read(parent)!==payload)throw Error('Cannot verify saved copy')
    return await list(parent)
   }
   if(pending&&(pending.parent===parent||pending.revision===parent)){
    const found=await transport.read(pending.revision)
    if(found!=null){
     if(found!==pending.payload)throw Error('Unexpected cloud data')
     const same=found===payload
     const rows=await list(pending.revision)
     confirmed=pending
     pending=null
     if(!same)throw Error('Cloud changed')
     return rows
    }
   }
   if(!pending||pending.payload!==payload||pending.parent!==parent){
    pending={revision:crypto.randomUUID(),parent,payload}
   }
   await transport.insert(pending)
   if(await transport.read(pending.revision)!==payload)throw Error('Unconfirmed save')
   const rows=await list(pending.revision)
   confirmed=pending
   pending=null
   return rows
  }finally{busy=false}
 }
 return {list,save,read:transport.read}
}
