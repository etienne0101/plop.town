import test from 'node:test'
import assert from 'node:assert/strict'
import {saveOwnership} from '../src/saveOwnership.js'
import {saveSlot} from '../src/saveSlot.js'
const tick=()=>new Promise(resolve=>setTimeout(resolve,0))
function locks(){
 let held=false,queue=[]
 const dispatch=()=>{if(!held&&queue.length)queue.shift()()}
 return {request(name,opts,callback){
  return new Promise((resolve,reject)=>{
   const run=async()=>{
    if(opts.signal?.aborted){reject(Error('aborted'));dispatch();return}
    held=true
    try{resolve(await callback({name}))}catch(e){reject(e)}
    finally{held=false;dispatch()}
   }
   if(!held)run()
   else if(opts.ifAvailable)resolve(callback(null))
   else queue.push(run)
  })
 }}
}
function storage(){
 const data=new Map([['mapzero.solo.1','old']])
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
}
test('Ordinary save and restore cannot race a promotion; old slot remains readable',async()=>{
 const manager=locks(),disk=storage(),a=saveOwnership(manager),b=saveOwnership(manager)
 assert(await a.ready);assert.equal(await b.ready,false)
 const first=saveSlot(disk,{canWrite:a.writable}),second=saveSlot(disk,{canWrite:b.writable})
 assert.equal(second.write('ordinary'),false)
 assert.equal(second.write('private cloud restore'),false)
 assert.equal(first.write('promoted'),true)
 assert.equal(disk.getItem('mapzero.solo.1'),'promoted')
 // Crash/tab close relinquishes ownership. The waiting tab cannot
 // overwrite the successful purchase with its pre-purchase world.
 a.stop();await tick();assert(b.writable())
 assert.equal(second.write('stale ordinary'),false);assert(second.stale)
 const fresh=saveSlot(disk,{canWrite:b.writable})
 assert.equal(fresh.text,'promoted');assert(fresh.write('fresh save'))
 b.stop()
})
test('A quota failure changes neither disk nor eligibility of a waiting writer',async()=>{
 const manager=locks(),disk=storage(),a=saveOwnership(manager),b=saveOwnership(manager)
 await a.ready;await b.ready
 const original=disk.setItem;disk.setItem=()=>{throw Object.assign(Error('quota'),{name:'QuotaExceededError'})}
 const first=saveSlot(disk,{canWrite:a.writable})
 assert.throws(()=>first.write('new district'),/quota/)
 assert.equal(disk.getItem('mapzero.solo.1'),'old')
 disk.setItem=original;a.stop();await tick()
 assert(b.writable());const second=saveSlot(disk,{canWrite:b.writable})
 assert.equal(second.text,'old');assert(second.write('ordinary'))
 b.stop()
})

test('A browser without Web Locks preserves legacy ordinary saves but has no safe purchase capability',async()=>{
 const owner=saveOwnership(null),disk=storage()
 assert(await owner.ready);assert(owner.writable());assert.equal(owner.supported,false)
 assert(saveSlot(disk,{canWrite:owner.writable}).write('legacy save'))
})
