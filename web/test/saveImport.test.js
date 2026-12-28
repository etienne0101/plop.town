import test from 'node:test'
import assert from 'node:assert/strict'
import {initial} from '../src/game.js'
import {shape} from '../src/land.js'
import {generateLand} from '../src/localLand.js'
import {packGame} from '../src/designArchive.js'
import {prepareImport} from '../src/prepareImport.js'
import {checkImport} from '../src/saveImport.js'

function fixture(){
 const game=initial(),land=generateLand('AD',1,false,.42)
 game.camps.push({...land,name:'Town 1',site:shape(land.field,game.rules),cells:{},pop:6})
 return JSON.parse(JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v))
}

test('JSON and ZIP previews preserve the original save except for live sharing',async()=>{
 const game=fixture()
 game.designs=[]
 const shared=structuredClone(game)
 Object.assign(shared.camps[0],{cloudId:'remote',broadcast:true})
 const text=JSON.stringify(shared)
 for(const file of [new File([text],'town.json'),new File([packGame(text)],'town.ZIP')]){
  const result=await prepareImport(file)
  assert.deepEqual(result.names,['Town 1'])
  assert.equal(result.day,game.day)
  assert.deepEqual(JSON.parse(result.text),game)
 }
})

test('Incomplete terrain, broken archives and oversized files cannot reach confirmation',async()=>{
 const game=fixture()
 game.camps[0].field.h.pop()
 await assert.rejects(prepareImport(new File([JSON.stringify(game)],'bad.json')))
 await assert.rejects(prepareImport(new File(['broken'],'bad.zip')))
 await assert.rejects(checkImport({size:32*1024*1024+1},new AbortController().signal),/large/)
})

test('Cancelling a pending check releases the worker and ignores a late reply',async t=>{
 let worker,stopped=false
 t.after(()=>{delete globalThis.Worker})
 globalThis.Worker=class{
  postMessage(){worker=this}
  terminate(){stopped=true}
 }
 const controller=new AbortController()
 const pending=checkImport(new File(['{}'],'town.json'),controller.signal)
 controller.abort()
 worker.onmessage({data:{text:'late'}})
 assert.equal(await pending,null)
 assert.ok(stopped)
})

test('A worker failure during validation never reads the file again on the main thread',async t=>{
 let worker,reads=0,stopped=false
 t.after(()=>{delete globalThis.Worker})
 globalThis.Worker=class{
  postMessage(){worker=this}
  terminate(){stopped=true}
 }
 const file={size:2,name:'town.json',text(){reads++;return '{}'}}
 const pending=checkImport(file,new AbortController().signal)
 worker.onmessage({data:'ready'})
 worker.onerror(new Event('error'))
 await assert.rejects(pending)
 assert.equal(reads,0)
 assert.ok(stopped)
})

test('Private restore retains the town handle for revocation without resuming broadcasts',async()=>{
 const game=fixture()
 const cloudId=crypto.randomUUID()
 Object.assign(game.camps[0],{cloudId,broadcast:true})
 const file=new File([JSON.stringify(game)],'cloud.json')
 const restored=JSON.parse((await prepareImport(file,true)).text).camps[0]
 assert.equal(restored.cloudId,cloudId)
 assert.equal(restored.broadcast,undefined)
 assert.equal(JSON.parse((await prepareImport(file)).text).camps[0].cloudId,undefined)
})

test('Cloud preview uses the selected valid town or the first for a legacy checkpoint',async()=>{
 const game=fixture()
 game.camps.push({...structuredClone(game.camps[0]),name:'Town 2'})
 for(const [marker,expected] of [[1,1],[9,0],[-1,0],[undefined,0]]){
  const input={...game,cloudResumeCamp:marker}
  const result=await prepareImport(new File([JSON.stringify(input)],'cloud.json'),true)
  assert.equal(result.resumeCamp,expected)
  assert.equal(JSON.parse(result.text).cloudResumeCamp,undefined)
  assert.equal((await prepareImport(new File([JSON.stringify(input)],'town.json'))).resumeCamp,null)
 }
})
