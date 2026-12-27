// Checking plot addresses builds a mesh for every town. Keep that work
// off the rendering thread and return only the preview and storage text.
export async function checkImport(file,signal,privateGame=false){
 if(file.size>32*1024*1024)throw Error('File too large')
 if(signal.aborted)return null
 let worker,cancel,timer,started=false
 try{
  worker=new Worker(new URL('./saveImport.worker.js',import.meta.url),{type:'module'})
  return await new Promise((resolve,reject)=>{
   cancel=()=>resolve(null)
   signal.addEventListener('abort',cancel)
   timer=setTimeout(()=>reject(Error('Import timed out')),120000)
   worker.onmessage=({data})=>{
    if(data==='ready'){started=true;return}
    if(data)resolve(data)
    else reject(Error('Invalid save'))
   }
   worker.onerror=e=>{e.preventDefault();reject(e)}
   worker.onmessageerror=reject
   worker.postMessage({file,privateGame})
  })
 }catch(error){
  // Only fall back when workers cannot start. Never rerun validation
  // on the main thread after a rejected file or a timeout.
  if(started||worker&&error.type!=='error')throw error
 }finally{
  clearTimeout(timer)
  if(cancel)signal.removeEventListener('abort',cancel)
  worker?.terminate()
 }
 const {prepareImport}=await import('./prepareImport.js')
 if(signal.aborted)return null
 return prepareImport(file,privateGame)
}
