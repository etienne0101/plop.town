import test from 'node:test'
import assert from 'node:assert/strict'
import {readView,takeResume,tabPreferences,viewKey,resumeTownUrl} from '../src/resume.js'

function storage(view,resume){
 const data=new Map([[viewKey,view],['plop.resume',resume],['mapzero.solo.1','saved town']])
 return {getItem:key=>data.get(key)??null,removeItem:key=>data.delete(key)}
}

test('Unreadable view preferences cannot block startup or discard a town',()=>{
 for(const raw of ['{','null','[]','{"camp":"length"}','{"camp":-1}','{"camp":0.5}']){
  const s=storage(raw)
  assert.deepEqual(readView(s),{})
  assert.equal(s.getItem('mapzero.solo.1'),'saved town')
 }
})

test('Keep the town and globe when only the camera is damaged',()=>{
 const globe={center:[2,47],zoom:5}
 const camera={t:[0,0,0],c:[2,5,4],zoom:.5}
 const view={camp:0,camera,globe}
 const read=v=>readView(storage(JSON.stringify(v)))
 assert.deepEqual(read(view),view)
 for(const bad of [{t:{},c:[]},{...camera,t:[1,2,null]},{...camera,zoom:'near'}])
  assert.deepEqual(read({...view,camera:bad}),{camp:0,globe})
 assert.deepEqual(read({...view,globe:{center:[0,91],zoom:1}}),{camp:0,camera})
})

test('Discard a broken language switch once, without losing valid tool choices',()=>{
 const take=s=>takeResume(s,{ways:true},{roman:true},['Paris'])
 const context={tab:'ways',selected:'roman',picked:true,folded:false,globeMode:'places',placeIndex:0}
 for(const raw of ['{','null',JSON.stringify({...context,tab:'obsolete'}),JSON.stringify({...context,placeIndex:1})]){
  const s=storage('{}',raw)
  assert.equal(take(s),null)
  assert.equal(s.getItem('plop.resume'),null)
  assert.equal(s.getItem('mapzero.solo.1'),'saved town')
 }
 const s=storage('{}',JSON.stringify(context))
 assert.deepEqual(take(s),context)
 assert.equal(take(s),null)
})

test('Tab settings stay optional if the browser denies session storage',()=>{
 const blocked=()=>{throw new DOMException('Blocked','SecurityError')}
 for(const browser of [{get sessionStorage(){return blocked()}},{sessionStorage:{getItem:blocked}}]){
  const prefs=tabPreferences(browser)
  assert.equal(takeResume(prefs,{}, {},[]),null)
  prefs.setItem('mapzero.offline','1')
  assert.equal(prefs.getItem('mapzero.offline'),'1')
  assert.equal(tabPreferences(browser).getItem('mapzero.offline'),null)
 }
})

test('A full tab can still switch to offline play and clear the old status',()=>{
 const full=()=>{throw new DOMException('Full','QuotaExceededError')}
 const prefs=tabPreferences({sessionStorage:{getItem:()=>'-1',setItem:full,removeItem:full}})
 assert.equal(prefs.getItem('mapzero.status'),'-1')
 prefs.setItem('mapzero.status','429')
 prefs.setItem('mapzero.offline','1')
 assert.equal(prefs.getItem('mapzero.status'),'429')
 assert.equal(prefs.getItem('mapzero.offline'),'1')
 prefs.removeItem('mapzero.status')
 assert.equal(prefs.getItem('mapzero.status'),null)
})

test('Replacement and renew navigation cannot inherit the previous cloud town hint',()=>{
 const from='https://example.invalid/?local&resumeTown=8#anchor'
 for(const camp of [null,undefined,-1,NaN,1.5]){
  const next=new URL(resumeTownUrl(from,camp))
  assert.equal(next.searchParams.has('resumeTown'),false)
  assert.equal(next.searchParams.has('local'),true)
  assert.equal(next.hash,'#anchor')
 }
 for(const camp of [0,1,8])assert.equal(new URL(resumeTownUrl(from,camp)).searchParams.get('resumeTown'),String(camp))
})
