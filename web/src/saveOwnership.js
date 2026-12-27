// LocalStorage has atomic individual writes, not compare-and-swap across
// tabs. A cooperating game tab holds the origin's exclusive save lease
// for its writable lifetime; other tabs can read and queue for ownership.
// The slot's byte-level stale check still applies after acquiring a lease.
export function saveOwnership(locks,name='plop-town-save-owner'){
 let owned=false,generation=0,release,controller,ready
 const supported=!!locks?.request
 function start(){
  if(!supported){ready=Promise.resolve(true);return ready}
  const token=++generation
  controller=new AbortController()
  const signal=controller.signal
  ready=new Promise(resolve=>{
   function hold(lock){
    if(token!==generation||!lock)return
    owned=true;resolve(true)
    return new Promise(done=>release=done).finally(()=>{
     if(token===generation){owned=false;release=null}
    })
   }
   // Do not block initial loading when another tab is the writer.
   locks.request(name,{mode:'exclusive',ifAvailable:true},lock=>{
    if(lock)return hold(lock)
    resolve(false)
    // Queue rather than poll. When the existing tab leaves, ownership
    // can move automatically; the stale slot guard rejects obsolete bytes.
    if(token===generation)locks.request(name,{mode:'exclusive',signal},hold).catch(()=>{})
   }).catch(()=>resolve(false))
  })
  return ready
 }
 function stop(){
  generation++;owned=false
  controller?.abort();release?.();release=null
 }
 start()
 return {supported,get ready(){return ready},writable:()=>!supported||owned,start,stop}
}
