import test from 'node:test'
import assert from 'node:assert/strict'
import {cloudSaves} from '../src/cloudSaves.js'

function fixture(){
 const rows=[]
 const transport={
  async list(){return rows.map(({revision,saved_at})=>({revision,saved_at}))},
  async read(id){return rows.find(r=>r.revision===id)?.payload},
  async insert(row){
   if(row.parent!==(rows[0]?.revision??null))throw Error('Conflict')
   rows.unshift({...row,saved_at:new Date().toISOString()})
  }
 }
 return {transport,rows}
}
test('A cloud save is acknowledged only after reading the exact bytes in a new request',async()=>{
 const {transport,rows}=fixture(),client=cloudSaves(transport)
 await client.list()
 const read=transport.read
 transport.read=async()=>null
 await assert.rejects(client.save('first'))
 transport.read=read
 await client.save('first')
 assert.equal(rows.length,1)
 await client.save('second')
 const other=cloudSaves(transport)
 const versions=await other.list()
 assert.equal(await other.read(versions[0].revision),'second')
 assert.equal(await other.read(versions[1].revision),'first')
})
test('A stale device, interrupted upload and double click cannot overwrite a newer version',async()=>{
 const {transport,rows}=fixture(),a=cloudSaves(transport),b=cloudSaves(transport)
 await a.list();await b.list()
 const write=transport.insert
 transport.insert=async row=>{await write(row);throw Error('Offline')}
 await assert.rejects(a.save('town'))
 transport.insert=write
 await a.save('town')
 await assert.rejects(b.save('old'))
 const saving=a.save('new')
 await assert.rejects(a.save('new'))
 await saving
 assert.deepEqual(rows.map(r=>r.payload),['new','town'])
})
test('Missing writes and mismatched readbacks cannot report success',async()=>{
 const {transport}=fixture(),client=cloudSaves(transport)
 await client.list()
 transport.insert=async()=>{}
 await assert.rejects(client.save('town'))
 transport.read=async()=>'different'
 await assert.rejects(client.save('town'))
})

test('Refreshing the version list after an interrupted response does not duplicate the save',async()=>{
 const {transport,rows}=fixture()
 const insert=transport.insert
 transport.insert=async row=>{await insert(row);throw Error('Response lost')}
 const client=cloudSaves(transport)
 await client.list()
 await assert.rejects(client.save('same'))
 await client.list()
 await client.save('same')
 await client.save('same')
 assert.equal(rows.length,1)
})

test('An unchanged game cannot report a verified save while offline',async()=>{
 const {transport,rows}=fixture(),client=cloudSaves(transport)
 await client.list()
 await client.save('town')
 transport.read=async()=>{throw Error('Offline')}
 await assert.rejects(client.save('town'))
 assert.equal(rows.length,1)
})

test('A newer device writing during confirmation requires an explicit refresh',async()=>{
 const {transport,rows}=fixture(),a=cloudSaves(transport)
 await a.list()
 const read=transport.read
 transport.read=async id=>{
  transport.read=read
  await transport.insert({revision:crypto.randomUUID(),parent:id,payload:'newer'})
  return read(id)
 }
 await assert.rejects(a.save('first'))
 await assert.rejects(a.save('retry'))
 assert.equal(rows.length,2)
 assert.equal((await a.list())[0].revision,rows[0].revision)
})
