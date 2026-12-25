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
