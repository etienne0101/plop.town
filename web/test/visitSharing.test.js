import {test} from 'node:test'
import assert from 'node:assert/strict'
import {share,broadcast} from '../src/visits.js'
test('Looking up a restored town never resumes sharing without an explicit start',async t=>{
 const before=globalThis.location
 globalThis.location={origin:'https://example.invalid'}
 t.after(()=>{if(before===undefined)delete globalThis.location;else globalThis.location=before})
 let token='old-link',refreshes=0,connections=0
 const calls=[]
 const connect=async()=>{
  connections++
  return {db:{auth:{getSession:async()=>({data:{session:{}}})},rpc:async(name,args)=>{
   calls.push({name,...args})
   if(name==='plop_refresh'){refreshes++;return true}
   if(args.stop)token=null
   else if(args.payload)token ||= 'new-link'
   return token
  }},result:async promise=>promise}
 }
 const c={cloudId:'existing-town',name:'Bay',broadcast:true},g={camps:[c],day:1}
 assert.equal(await share(g,c,undefined,connect),'https://example.invalid/#visit=old-link')
 assert.equal(c.broadcast,true)
 delete c.broadcast
 assert.equal(await share(g,c,undefined,connect),'https://example.invalid/#visit=old-link')
 assert.equal(c.broadcast,undefined)
 assert.equal(calls.at(-1).payload,null)
 const beforeBroadcast=connections
 broadcast(g,c,connect)
 assert.equal(connections,beforeBroadcast)
 assert.equal(refreshes,0)
 assert.equal(await share(g,c,'start',connect),'https://example.invalid/#visit=old-link')
 assert.equal(c.broadcast,true)
 assert.ok(calls.at(-1).payload)
 broadcast(g,c,connect)
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(refreshes,1)
 assert.equal(await share(g,c,'stop',connect),null)
 assert.equal(c.broadcast,undefined)
 assert.equal(await share(g,c,undefined,connect),null)
 assert.equal(c.broadcast,undefined)
})
