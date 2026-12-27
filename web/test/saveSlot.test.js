import test from 'node:test'
import assert from 'node:assert/strict'
import {saveSlot} from '../src/saveSlot.js'

const key='mapzero.solo.1'
function store(value=null){
 return {
  getItem:k=>k===key?value:null,
  setItem(k,v){assert.equal(k,key);value=v}
 }
}

test('Leaving an old tab cannot undo an import, even before its storage event',()=>{
 const storage=store('old town')
 const old=saveSlot(storage),active=saveSlot(storage)
 assert.equal(active.write('imported town'),true)
 assert.equal(old.write('old town'),false)
 assert.equal(old.stale,true)
 assert.equal(old.text,'old town')
 assert.equal(active.write('imported town with a park'),true)
 assert.equal(old.write('another import'),false)
 assert.equal(storage.getItem(key),'imported town with a park')
})

test('An empty tab cannot replace the first save and clearing cannot resurrect a town',()=>{
 const storage=store(),empty=saveSlot(storage),active=saveSlot(storage)
 assert.equal(active.write('first town'),true)
 assert.equal(empty.write('empty'),false)
 storage.setItem(key,null)
 assert.equal(active.onStorage({storageArea:storage,key:null}),true)
 assert.equal(active.write('first town'),false)
 assert.equal(storage.getItem(key),null)
})

test('Only a different game in the same storage area stops saving',()=>{
 const storage=store('town'),tab=saveSlot(storage)
 assert.equal(tab.onStorage({storageArea:storage,key}),false)
 storage.setItem(key,'newer')
 assert.equal(tab.onStorage({storageArea:store(),key}),false)
 assert.equal(tab.onStorage({storageArea:storage,key:'mapzero.view.1'}),false)
 assert.equal(tab.stale,false)
 assert.equal(tab.onStorage({storageArea:storage,key}),true)
 assert.equal(tab.write('older'),false)
})

test('A quota failure can be retried without losing the last successful save',()=>{
 const storage=store(),tab=saveSlot(storage),write=storage.setItem
 assert.equal(tab.write('one'),true)
 storage.setItem=()=>{throw new DOMException('Full','QuotaExceededError')}
 assert.throws(()=>tab.write('two'),{name:'QuotaExceededError'})
 assert.equal(tab.text,'one')
 storage.setItem=write
 assert.equal(tab.write('three'),true)
 assert.equal(storage.getItem(key),'three')
})

test('A changed camera survives the old tab leaving with an identical town',()=>{
 const view='mapzero.view.1'
 const data=new Map([[key,'town'],[view,'first']])
 const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 const a=saveSlot(storage),b=saveSlot(storage)
 assert.equal(b.writeView('second'),true)
 assert.equal(b.writeView('third'),true)
 assert.equal(a.onStorage({storageArea:storage,key:view}),false)
 assert.equal(a.write('town'),true)
 assert.equal(a.writeView('first'),false)
 assert.equal(data.get(view),'third')
 assert.equal(a.stale,false)
})

test('A timer cannot replace the view of a different save before the storage event',()=>{
 const storage=store('old'),tab=saveSlot(storage)
 storage.setItem(key,'new')
 assert.equal(tab.writeView('old camera'),false)
 assert.equal(tab.stale,true)
})

test('After a view-only change, the tab that advances the game can resume its own town',()=>{
 const view='mapzero.view.1'
 const data=new Map([[key,'day one'],[view,'globe']])
 const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 const list=saveSlot(storage),player=saveSlot(storage)
 assert.equal(list.writeView('town list'),true)
 assert.equal(player.writeView('town'),false)
 assert.equal(player.write('day two'),true)
 assert.equal(data.get(view),'town list')
 assert.equal(player.writeView('town'),true)
 assert.equal(list.write('day one'),false)
 assert.equal(list.writeView('town list'),false)
 assert.equal(data.get(key),'day two')
 assert.equal(data.get(view),'town')
})

test('A failed save does not give a tab permission to overwrite the other view',()=>{
 const view='mapzero.view.1'
 const data=new Map([[key,'town'],[view,'first']])
 const storage={getItem:k=>data.get(k),setItem(k,v){
  if(k===key)throw new DOMException('Full','QuotaExceededError')
  data.set(k,v)
 }}
 const tab=saveSlot(storage)
 data.set(view,'new camera')
 assert.throws(()=>tab.write('day two'),{name:'QuotaExceededError'})
 assert.equal(tab.writeView('first'),false)
 assert.equal(data.get(view),'new camera')
})

test('Reading camera preferences is optional even when saving a new day',()=>{
 const storage=store('day one'),tab=saveSlot(storage)
 const read=storage.getItem
 storage.getItem=k=>{
  if(k!==key)throw new DOMException('Blocked','SecurityError')
  return read(k)
 }
 assert.equal(tab.write('day two'),true)
 assert.equal(read(key),'day two')
 storage.getItem=read
 assert.equal(tab.writeView('unknown camera'),false)
})

const compactKey='mapzero.solo.compact.1'
const sized=(chars,name)=>JSON.stringify({camps:[{name,terrain:'1234567890'.repeat(Math.ceil(chars/10)).slice(0,chars-100)}]})
function quotaStore(initial,extra=0){
 const data=new Map([[key,initial],['other','x'.repeat(extra)]])
 let limit=5*1024*1024
 return {
  data,setLimit(n){limit=n},
  getItem:k=>data.get(k)??null,
  setItem(k,v){
   const total=2*(k.length+String(v).length+[...data].filter(([other])=>other!==k).reduce((sum,[other,value])=>sum+other.length+value.length,0))
   if(total>limit)throw new DOMException('Full','QuotaExceededError')
   data.set(k,v)
  }
 }
}

test('A larger mobile restore uses a compact sidecar and retains the complete legacy game',()=>{
 const old=sized(1350000,'Older town'),next=sized(3300000,'New œ town')
 const storage=quotaStore(old),writer=saveSlot(storage),previous=saveSlot(storage)
 assert.equal(writer.write(next),true)
 assert.equal(storage.getItem(key),old)
 assert.equal(writer.text,next)
 assert.equal(saveSlot(storage).text,next)
 assert.ok(storage.getItem(compactKey))
 assert.equal(previous.write('stale'),false)
 assert.equal(previous.onStorage({storageArea:storage,key:compactKey}),true)
 const reopened=saveSlot(storage),later=sized(3300000,'Edited new œ town')
 assert.equal(reopened.write(later),true)
 assert.equal(storage.getItem(key),old)
 assert.equal(saveSlot(storage).text,later)
 assert.equal(writer.write('stale'),false)
 assert.equal(reopened.write(old),true)
 assert.equal(saveSlot(storage).text,old)
 assert.equal(storage.getItem(key),old)
})

test('Exhaustion never deletes the old raw or the last compact copy',()=>{
 const old=sized(1350000,'Old'),next=sized(3300000,'Next')
 const storage=quotaStore(old),tab=saveSlot(storage)
 storage.setLimit(2*(old.length+key.length+10))
 assert.throws(()=>tab.write(next),{name:'QuotaExceededError'})
 assert.equal(storage.getItem(key),old)
 assert.equal(storage.getItem(compactKey),null)
 assert.equal(tab.text,old)
 storage.setLimit(5*1024*1024)
 assert.equal(tab.write(next),true)
 const prior=storage.getItem(compactKey)
 storage.setLimit(1)
 assert.throws(()=>tab.write(sized(3300000,'Later')),{name:'QuotaExceededError'})
 assert.equal(tab.text,next)
 assert.equal(storage.getItem(key),old)
 assert.equal(storage.getItem(compactKey),prior)
 assert.equal(saveSlot(storage).text,next)
})

test('An older app can read the unchanged plain JSON, and a divergent legacy write preserves both copies',()=>{
 const old=sized(1350000,'Before'),next=sized(3300000,'Cloud'),newLegacy=sized(1350000,'Rollback edit')
 const storage=quotaStore(old),tab=saveSlot(storage)
 assert.equal(tab.write(next),true)
 assert.equal(JSON.parse(storage.getItem(key)).camps[0].name,'Before')
 const compact=storage.getItem(compactKey)
 storage.setItem(key,newLegacy)
 const reopened=saveSlot(storage)
 assert.equal(reopened.text,newLegacy)
 assert.equal(reopened.stale,true)
 assert.equal(reopened.write('newer'),false)
 assert.equal(storage.getItem(key),newLegacy)
 assert.equal(storage.getItem(compactKey),compact)
 assert.equal(reopened.recovery.conflict,true)
 assert.equal(reopened.resolveCompact(false),true)
 assert.equal(saveSlot(storage).text,newLegacy)
 assert.equal(saveSlot(storage).stale,false)
 assert.equal(saveSlot(storage).recovery.conflict,false)
 const rawTab=saveSlot(storage)
 const edited=sized(1350000,'Post-rollback edit')
 assert.equal(rawTab.write(edited),true)
 assert.equal(saveSlot(storage).text,edited)
 assert.equal(rawTab.resolveCompact(true),true)
 assert.equal(saveSlot(storage).text,next)
 assert.equal(storage.getItem(key),edited)
})

test('A damaged compact sidecar is not cleared or silently replaced',()=>{
 const old=sized(1350000,'Before'),next=sized(3300000,'Cloud')
 const storage=quotaStore(old)
 assert.equal(saveSlot(storage).write(next),true)
 const record=JSON.parse(storage.getItem(compactKey)),bytes=atob(record.text)
 record.text=btoa(bytes.slice(0,-8)+String.fromCharCode(bytes.charCodeAt(bytes.length-8)^1)+bytes.slice(-7))
 const broken=JSON.stringify(record)
 storage.setItem(compactKey,broken)
 const tab=saveSlot(storage)
 assert.equal(tab.stale,true)
 assert.equal(tab.text,old)
 assert.equal(tab.write('replacement'),false)
 assert.equal(storage.getItem(key),old)
 assert.equal(storage.getItem(compactKey),broken)
})

test('Storage security failures are not treated as quota or retried elsewhere',()=>{
 const old=sized(1350000,'Old'),next=sized(3300000,'Next')
 const storage=quotaStore(old),tab=saveSlot(storage)
 storage.setItem=()=>{throw new DOMException('Denied','SecurityError')}
 assert.throws(()=>tab.write(next),{name:'SecurityError'})
 assert.equal(storage.getItem(compactKey),null)
 assert.equal(tab.text,old)
})

test('Explicit raw recovery leaves invalid CRC bytes unchanged, including after save and restart',()=>{
 const old=sized(1350000,'Before'),next=sized(3300000,'Cloud')
 const storage=quotaStore(old)
 assert.equal(saveSlot(storage).write(next),true)
 const record=JSON.parse(storage.getItem(compactKey)),bytes=atob(record.text)
 record.text=btoa(bytes.slice(0,-8)+String.fromCharCode(bytes.charCodeAt(bytes.length-8)^1)+bytes.slice(-7))
 const broken=JSON.stringify(record)
 storage.setItem(compactKey,broken)
 const tab=saveSlot(storage),other=saveSlot(storage)
 assert.equal(tab.damagePaused,true)
 assert.equal(tab.retainedSidecar,true)
 assert.equal(tab.write('No consent'),false)
 assert.equal(tab.resumeDamaged(),true)
 assert.equal(tab.stale,false)
 assert.equal(tab.damagePaused,false)
 assert.equal(tab.damaged,true)
 assert.equal(tab.resumeDamaged(),false)
 const edited=sized(1350000,'Edited raw')
 assert.equal(tab.write(edited),true)
 assert.equal(storage.getItem(key),edited)
 assert.equal(storage.getItem(compactKey),broken)
 assert.throws(()=>tab.write(next),{name:'QuotaExceededError'})
 assert.equal(tab.text,edited)
 assert.equal(storage.getItem(key),edited)
 assert.equal(storage.getItem(compactKey),broken)
 assert.equal(other.resumeDamaged(),false)
 assert.equal(other.stale,true)
 const reopened=saveSlot(storage)
 assert.equal(reopened.text,edited)
 assert.equal(reopened.damagePaused,true)
 assert.equal(reopened.resumeDamaged(),true)
 storage.setItem(compactKey,'different broken bytes')
 assert.equal(reopened.onStorage({storageArea:storage,key:compactKey}),true)
 assert.equal(reopened.write('Stale tab'),false)
 assert.equal(reopened.resumeDamaged(),false)
 assert.equal(storage.getItem(compactKey),'different broken bytes')
})

test('A retained archive blocks another oversized write, but remains recoverable after quota failure and restart',()=>{
 const old=sized(1350000,'Before'),next=sized(3300000,'Cloud'),newRaw=sized(1350000,'Rollback edit'),large=sized(3300000,'Next cloud')
 const storage=quotaStore(old)
 assert.equal(saveSlot(storage).write(next),true)
 storage.setItem(key,newRaw)
 const tab=saveSlot(storage)
 assert.equal(tab.resolveCompact(false),true)
 const archive=storage.getItem(compactKey)
 assert.equal(tab.retainedSidecar,true)
 assert.throws(()=>tab.write(large),{name:'QuotaExceededError'})
 assert.equal(storage.getItem(key),newRaw)
 assert.equal(storage.getItem(compactKey),archive)
 const reopened=saveSlot(storage)
 assert.equal(reopened.text,newRaw)
 assert.equal(reopened.recovery.conflict,false)
 storage.setLimit(1)
 assert.throws(()=>reopened.resolveCompact(true),{name:'QuotaExceededError'})
 assert.equal(storage.getItem(key),newRaw)
 assert.equal(storage.getItem(compactKey),archive)
 assert.equal(reopened.text,newRaw)
 storage.setLimit(5*1024*1024)
 assert.equal(reopened.resolveCompact(true),true)
 assert.equal(saveSlot(storage).text,next)
 assert.equal(storage.getItem(key),newRaw)
 assert.equal(tab.write('Stale tab'),false)
})
