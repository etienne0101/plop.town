import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import cues from '../scripts/soundCues.json' with {type:'json'}
import tracks from '../soundbank/catalog.json' with {type:'json'}
import {slices} from '../scripts/bank.mjs'
import {matchesArea,localBank,sceneMix,eventClock,correction} from '../src/soundscape.js'
import {soundMap,neighbourhoodSound} from '../src/ambience.js'
import {drawTree} from '../src/biomes.js'

const coast={code:'FR-29',center:[-3.85,48.69]}
const state={zoom:2,night:false,hour:12,weather:'clear',near:{},sea:0,lake:0,voices:0,hooves:0}

test('all recordings have independent bounded segments and true-peak limited loudness',()=>{
 assert.deepEqual(tracks.flatMap(t=>t.sources).sort(),Object.keys(cues).sort())
 assert.equal(new Set(tracks.map(t=>t.key)).size,tracks.length)
 for(const t of tracks){
  for(const s of t.sources)assert.equal(cues[s],[t.cue,t.area].filter(Boolean).join(' '))
  const bytes=readFileSync(new URL('../soundbank/'+t.key+'.mp3',import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,16),t.key)
  const gain=20*Math.log10(correction(t))
  assert.ok(t.peak+gain<=-1.999&&t.loudness+gain<=-22.999)
  let cursor=0
  for(const {start,end} of slices(t)){
   assert.equal(cursor,start)
   assert.ok(end-start<=131072&&end>start)
   assert.equal(bytes.readUInt16BE(start),0xfff3)
   assert.equal(bytes[start+4],0) // MPEG-2 main_data_begin
   cursor=end
  }
  assert.equal(cursor,bytes.length)
 }
})

test('speech stays inside its geographic area even if the style is overridden',()=>{
 const has=(area,code,center)=>matchesArea(area,{code,center,style:'breton'})
 for(const [area,where,elsewhere] of [
  ['FR','FR-29','CA-QC'],['MA','MA','DZ'],['TR','TR','GR'],['provence','FR-13','FR-29'],
  ['southernFR','FR-05','FR-75'],['scotland','GB-EDH','MA'],['angloNA','CA-ON','CA-QC'],
  ['anglo','GB-LND','CA-QC'],['CA-ON','CA-ON','US-NY'],['celtic','FR-29','FR-13']
 ]){
  assert.ok(has(area,where))
  assert.ok(!has(area,elsewhere)&&!has(area,''))
 }
 assert.ok(has('lagos','',[3.4,6.5])&&!has('lagos','',[0,0]))
 assert.ok(has('astana','',[71.4,51.2])&&!has('astana','RU',[71.4,51.2]))
 assert.ok(!localBank(tracks,coast).has('distant'))
 assert.ok(localBank(tracks,{code:'TR'}).has('distant'))
})

test('a brief flyover never rings a bell and returning cannot reset the cooldown',()=>{
 const bank=localBank(tracks,coast)
 const {events}=sceneMix({...state,near:{church:1}},bank)
 const clock=eventClock(()=>0)
 assert.equal(clock.choose(0,events),undefined)
 assert.equal(clock.choose(7,[]),undefined)
 assert.equal(clock.choose(8,events),undefined)
 const event=clock.choose(16,events)
 assert.ok(event.cues.includes('bells'))
 clock.played(16,event,5)
 clock.choose(18,[])
 clock.choose(19,events)
 assert.equal(clock.choose(115,events),undefined)
 assert.equal(clock.choose(116,events).family,'parish')
})

test('only nearby completed monuments and businesses inform the listener',()=>{
 const bins=soundMap({lots:[0,1,1,36].map(x=>({x,z:0}))},{
  cells:[{id:'monument',zone:0},{id:'monument',zone:1},{id:'cafe'},{id:'bar'}],
  zones:[{kind:'cathedral',done:2,days:2},{kind:'clock',done:1,days:2}]
 })
 const near={}
 neighbourhoodSound(bins,null,{x:0,z:0},2,[],false,0,near)
 assert.equal(near.church,1)
 assert.ok(near.cafe&&!near.clock&&!near.pub)
})

test('every cue can play in a matching scene and the zoom bounds the number of layers',()=>{
 const seen=new Set(),areas=new Set()
 const sites=['FR-29','FR-13','TR','GB-EDH','JP','PT','CH','ES','GR','IR','IT','ME','IN','JO','ID','KH','RU','MA','MX','CA-ON','US-HI','BR'].map(code=>({code}))
 sites.push({code:'ID',center:[115,1]},{code:'SE',center:[17,59]},{center:[71.4,51.2]},{center:[3.4,6.5]},coast)
 for(const site of sites){
  const bank=localBank(tracks,site)
  for(const t of [...bank.values()].flat())areas.add(t.area)
  const near={town:true,cafe:1,pub:1,market:1,church:1,clock:1,stage:1,square:1,farm:1,school:1,private:1,home:1,port:1,street:1,tall:3,wood:1,metal:1}
  for(const weather of ['clear','storm','rain','snow'])for(const zoom of [.2,.5,2])for(const hour of [5,7,12,23]){
   for(const patch of [{},{sea:1},{lake:1},{near,voices:.5,hooves:1},{near:{market:1}},{near:{town:true}}]){
    const {beds,events,limit}=sceneMix({...state,...patch,weather,zoom,hour,night:hour===23,town:!!patch.near},bank)
    assert.ok(beds.length>=1&&beds.length<=limit)
    if(zoom===2)assert.ok(beds.length>=2&&beds.length<=3)
    if(zoom===.2)assert.ok(limit===1&&!events.length)
    for(const b of beds)seen.add(b.cue)
    for(const e of events)for(const c of e.cues)seen.add(c)
   }
  }
 }
 assert.deepEqual(new Set(tracks.map(t=>t.area)),areas)
 assert.deepEqual(new Set(tracks.map(t=>t.cue)),seen)
})

test('close branches preserve the original tree and distant silhouette',()=>{
 const parts=close=>{
  const result=[]
  drawTree((...p)=>result.push(p),'oak',1,2,3,1.2,.42,true,close)
  return result
 }
 const ordinary=parts(false),close=parts(true)
 // A grown tree is one piece of wood and one of leaves, denser up close.
 assert.equal(close.length,ordinary.length)
 assert.deepEqual(close.map(p=>p.slice(1)),ordinary.map(p=>p.slice(1)))
 assert.equal(ordinary[1][0]-close[1][0],1)
 assert.deepEqual(close.filter(p=>p.at(-1)==='far'),ordinary.filter(p=>p.at(-1)==='far'))
})
