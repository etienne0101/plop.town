import test from 'node:test'
import assert from 'node:assert/strict'
import {replaced} from '../src/release.js'

const page=(script,ok=true)=>async()=>({ok,text:async()=>'<!doctype html><script type="module" crossorigin src="'+script+'"></script>'})
test('A tab knows that a release replaced its files, and never reloads without an answer',async()=>{
 const before=globalThis.location
 globalThis.location={pathname:'/'}
 try{
  const mine='/assets/index-old.js'
  assert.equal(await replaced(mine,page('/assets/index-new.js')),true)
  assert.equal(await replaced(mine,page(mine)),false)
  // A dead connection, a broken server and a hotel sign-in page are not releases.
  assert.equal(await replaced(mine,async()=>{throw Error('offline')}),false)
  assert.equal(await replaced(mine,page('/assets/index-new.js',false)),false)
  assert.equal(await replaced(mine,async()=>({ok:true,text:async()=>'<h1>Wi-Fi</h1>'})),false)
 }finally{globalThis.location=before}
})
