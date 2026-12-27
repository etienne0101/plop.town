import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {brittany} from '../src/brittany.js'
import {initial} from '../src/game.js'
import {snapshot} from '../src/visits.js'
import {readSave} from '../src/saves.js'
import {conditions,chooseTracks,joinStroke,contains,mercator,normalize} from '../src/soundRules.js'

test('Share only one town without email, private state or a write handle',()=>{
 const g=initial(),bytes=readFileSync(new URL('../src/brittany.bin',import.meta.url))
 const c={...brittany(Uint8Array.from(bytes).buffer),cells:{},pop:6,name:'Harbour',cloudId:crypto.randomUUID(),broadcast:true}
 g.camps=[c,{...c,name:'Inland'}];g.mail.push({letter:'Private'})
 const json=snapshot(g,c)
 for(const value of [c.cloudId,'Inland','Private','broadcast'])assert.ok(!json.includes(value))
 const view=readSave(json)
 assert.equal(view.camps.length,1)
 assert.deepEqual(view.camps[0].site.mask,c.site.mask)
 assert.equal(view.camps[0].name,'Harbour')
})

test('Paint separate patches and close a loop on the second stroke',()=>{
 const areas=[]
 const add=p=>joinStroke(areas,{points:p.map(mercator),r:.0001})
 add([[-1,-1],[-1,1],[1,1]])
 assert.equal(contains(areas,[0,0]),false)
 add([[1,1],[1,-1],[-1,-1]])
 assert.ok(contains(areas,[0,0]))
 add([[4,4]])
 assert.ok(contains(areas,[4,4]))
 assert.ok(!contains(areas,[2,2]))
})

test('Combine category proximity, zoom, population, monument and overnight windows',()=>{
 const r={population:1001,time:'hours',hours:[[23,4],[13,15]],min:.3,max:3,radius:6,falloff:1,target:'some',ids:['@shops','school'],monument:true}
 const play=(hour,id='cafe',zoom=1,pop=1100,mon=true)=>conditions(r,{hour,zoom},{pop},{x:0,z:0},new Map([[id,1]]),mon)
 assert.ok(play(0)>0&&play(14,'school')>0)
 for(const args of [[4],[20],[13,'home'],[23,'bar',4],[1,'bar',1,1000],[1,'bar',1,1100,false]])assert.equal(play(...args),0)
})

test('Priority orders eligible audio, with no cap until one is selected',()=>{
 const tracks=[1,5,2,8].map(priority=>({rules:{priority,limit:0}}))
 assert.equal(chooseTracks(tracks).chosen.length,4)
 tracks[0].rules.limit=2
 assert.deepEqual(chooseTracks(tracks).chosen.map(v=>v.rules.priority),[8,5])
})
test('Normalization attenuates loud sources, boosts quiet ones and preserves silence',()=>{
 const gain=v=>normalize({numberOfChannels:1,getChannelData:()=>[v,0,-v]})
 assert.ok(gain(.9)<1&&gain(.01)>1)
 assert.equal(gain(0),1)
})

import {pieces,assemble} from '../src/audioEdit.js'
test('Trimming and removing a split passage preserves source timing and both channels',()=>{
 const original=[[0,100]]
 const cropped=pieces(original,10,90,'keep')
 const split=pieces(pieces(cropped,30,30,'cut'),65,65,'cut')
 assert.deepEqual(split,[[10,30],[30,65],[65,90]])
 const kept=pieces(split,30,65,'cut')
 assert.deepEqual(kept,[[10,30],[65,90]])
 assert.deepEqual(pieces(kept,15,75,'keep'),[[15,30],[65,75]])
 assert.deepEqual(original,[[0,100]])
 const ctx={createBuffer(numberOfChannels,length,sampleRate){
  const channels=Array.from({length:numberOfChannels},()=>new Float32Array(length))
  return {numberOfChannels,length,sampleRate,getChannelData:c=>channels[c]}
 }}
 const input=ctx.createBuffer(2,100,1000)
 for(let c=0;c<2;c++)for(let i=0;i<100;i++)input.getChannelData(c)[i]=i+100*c
 assert.equal(assemble(ctx,input,pieces(original,40,40,'cut')),input)
 const edited=assemble(ctx,input,kept)
 assert.equal(edited.length,45)
 assert.equal(edited.getChannelData(0)[7],17)
 assert.equal(edited.getChannelData(1)[27],172)
 assert.equal(edited.getChannelData(1)[20],0)
 assert.equal(input.getChannelData(1)[65],165)
})

import {opportunities,playbackRules,hourlyLimit} from '../src/soundRules.js'
test('Old recordings are hourly unless a curator explicitly chooses a new playback mode',()=>{
 for(const once of [false,true]){
  assert.equal(playbackRules({once}).hourly,true)
  assert.deepEqual(playbackRules({once,hourly:false}),{once,hourly:false})
 }
})
test('The hour survives mixer restarts even without writable browser storage',()=>{
 const blocked=()=>{throw Error('Unavailable')}
 hourlyLimit(blocked).started('old',100)
 const limit=hourlyLimit(blocked)
 assert.ok(limit.active('old',3600099))
 assert.equal(limit.active('old',3600100),false)
 assert.equal(limit.active('different',100),false)
 assert.ok(hourlyLimit(()=>({getItem:()=>String(3600100)})).active('after-reload',101))
})
test('A later opportunity counts distinct entries, independent of mixer tick rate',()=>{
 const event=opportunities(),a={id:'a',rules:{occasion:2}}
 assert.equal(event(a,true),false)
 assert.equal(event(a,true),false)
 event(a,false)
 assert.equal(event(a,true),true)
 assert.equal(event(a,true),true)
 event(a,false)
 assert.equal(event(a,true),false)
})
test('Erasing a painted area is local and a newer brush stroke can repair it',()=>{
 const one=mercator([2,46]),brush={points:[one],r:.01}
 const strokes=[brush,{points:[one],r:.001,erase:true}]
 assert.equal(contains(strokes,[2,46]),false)
 assert.equal(contains(strokes,[3,46]),true)
 assert.equal(contains([...strokes,brush],[2,46]),true)
})

import {townFixture} from '../scripts/townFixture.mjs'
import {newDesign} from '../src/designs.js'
test('A public visit keeps drawn plots but excludes the private regional map',()=>{
 const {game,c,grid}=townFixture(2,1)
 c.name='Bay'
 const design=newDesign('Stone')
 design.areas.features.push({private:'other location'})
 design.owner='private account'
 design.variants=[{parts:design.parts,source:'another town'}]
 game.designs=[design];c.style=design.id
 const i=grid.base
 c.free={v:1,lots:{[i]:[0,0,1,0,1,1,0,1]}}
 c.cells[i]={id:'home',h:1}
 const json=snapshot(game,c)
 for(const key of ['other location','private account','another town'])assert.ok(!json.includes(key))
 assert.deepEqual(readSave(json).camps[0].free,c.free)
})
