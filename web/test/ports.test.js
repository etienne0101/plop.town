import {test} from 'node:test'
import assert from 'node:assert/strict'
import {edits} from '../src/history.js'
import {readSave} from '../src/saves.js'
import {initial,build,advance,send,production,removePort} from '../src/game.js'
import {berth,openLine,approach,remaining} from '../src/ports.js'
import {C,ids,X,Y,shape} from '../src/land.js'
import {townMesh} from '../src/mesh.js'
import {trafficPlan,gatesFor,position} from '../src/traffic.js'

const field={water:Uint8Array.from(ids,i=>X(i)>7),h:new Float32Array(ids.length),cover:new Uint8Array(ids.length)}
const site=shape(field,initial().rules)
const camp=lat=>({center:[5.4,lat],name:'Garrigue',style:'provence',field,site,stock:[36,30,0,0,0],cells:{},books:0,plans:[],pop:6,gridVersion:3})
const grid=townMesh(camp(43.5))
const dock=grid.lots.find(l=>Math.abs(l.z)<1&&berth({field},l))
function pair(){
 const g=initial()
 g.camps.push(camp(43.5),camp(43.6))
 for(const c of g.camps){
  assert.equal(build(g,c,dock.i,'port',false,grid),'')
  let l=dock
  for(const id of ['roman','roman','roman','market']){
   l=l.neighbors.map(j=>grid.lots[j]).sort((a,b)=>a.x-b.x)[0]
   c.cells[l.i]={id,h:1}
  }
 }
 assert.equal(openLine(g,0,1),'')
 return g
}
test('carrière provençale disponible dès le premier jour',()=>{
 const g=initial(),c=camp(43.5)
 g.camps.push(c)
 const stone=production(g,c)[1]
 assert.equal(build(g,c,grid.hubs[0],'quarry',false,grid),'')
 assert.equal(c.stock[0],28)
 assert.ok(production(g,c)[1]>stone)
})
test('un chenal large atteint le bord de carte, un ruisseau ou bassin fermé ne suffit pas',()=>{
 for(const [width,limit,allowed] of [[1,73,false],[2,73,false],[3,73,true],[9,30,false],[72,73,true]]){
  const water=Uint8Array.from(ids,i=>X(i)>0&&X(i)<=width&&Math.abs(Y(i))<limit)
  assert.equal(!!berth({field:{water}},{r:C,open:true}),allowed)
 }
 const g=initial(),c=camp(43.5)
 assert.ok(build(g,c,grid.hubs[0],'port',false,grid))
 assert.equal(c.stock[0],36)
})
test('voyageurs et fret, une livraison, retour et relais par les rues du port',()=>{
 const g=pair(),[a,b]=g.camps
 g.shipping[0].paused=true
 const ship=n=>send(g,0,1,[4,0,0,0,0],0,'','Bonjour',true,n)
 assert.equal(ship(3),'')
 assert.ok(ship(4))
 assert.equal(a.stock[0],18)
 assert.ok(build(g,a,dock.i,'remove',false,grid))
 const flow=c=>trafficPlan(c,grid,g,gatesFor(g,c,grid)).trips.filter(t=>t.sea)
 const outbound=flow(a)
 assert.equal(outbound.filter(t=>t.boat).length,1)
 assert.equal(outbound.filter(t=>!t.boat).length,4)
 const start=b.stock[0],perDay=production(g,b)[0]
 advance(g)
 assert.equal(b.stock[0],start+perDay+4)
 const incoming=flow(b).filter(t=>t.inbound)
 const boat=incoming.find(t=>t.boat)
 assert.equal(boat.visitors,3)
 const p=position(boat,boat.start+boat.crossing+1)
 assert.equal(p.x,approach(b,dock.i)[0].x)
 assert.equal(incoming.filter(t=>!t.boat&&!t.cargo).length,3)
 const cart=incoming.find(t=>t.cargo)
 assert.equal(cart.cargo.qty,4)
 assert.equal(cart.path.length,3)
 assert.ok(cart.start>boat.start+boat.crossing)
 assert.ok(flow(b).some(t=>t.boat&&!t.inbound))
 advance(g)
 assert.equal(b.stock[0],start+2*perDay+4)
 assert.equal(g.transit[0].returning,true)
})
test('échanges automatiques sans route et traversées maintenues après fermeture',()=>{
 const g=pair(),[a,b]=g.camps
 a.stock[0]=200
 advance(g)
 const load=g.transit.find(m=>m.a===0)
 assert.ok(load.sea&&load.goods[0]&&load.visitors)
 const stock=b.stock[0]
 g.shipping=[]
 advance(g)
 assert.equal(b.stock[0],stock+production(g,b)[0]+load.goods[0])
 assert.equal(gatesFor(g,b,grid).length,1)
})
test('le port s’agrandit librement : niveaux au-delà de 4 et ailes le long de la rive',async()=>{
 const {portLevel,portCapacity,portOf}=await import('../src/ports.js')
 const g=initial(),c=camp(43.5)
 c.stock=[999,999,0,0,0]
 g.camps.push(c)
 assert.equal(build(g,c,dock.i,'port',false,grid),'')
 for(let k=1;k<6;k++)assert.equal(build(g,c,dock.i,'port',false,grid),'')
 assert.equal(c.cells[dock.i].h,6)
 // A bank parcel next to the port becomes a wing; a far one does not.
 const water=l=>c.field.water[l.r]
 const bank=l=>l.open&&!c.cells[l.i]&&(l.neighbors.some(j=>grid.lots[j]&&water(grid.lots[j]))||[1,-1].some(d=>water[l.r+d]))
 const near=grid.lots.filter(l=>bank(l)&&Math.hypot(l.x-dock.x,l.z-dock.z)<1.6)[0]
 const far=grid.lots.filter(l=>bank(l)&&Math.hypot(l.x-dock.x,l.z-dock.z)>8)[0]
 assert.ok(near&&far)
 assert.equal(build(g,c,near.i,'port',false,grid),'')
 assert.equal(c.cells[near.i].wing,dock.i)
 assert.equal(portOf(c),dock.i)
 assert.match(build(g,c,far.i,'port',false,grid),/rive voisine/)
 assert.equal(build(g,c,near.i,'port',false,grid),'')
 assert.equal(portLevel(c),8)
 // The main port keeps its last level while wings stand.
 for(let k=0;k<5;k++)build(g,c,dock.i,'remove',false,grid)
 assert.match(build(g,c,dock.i,'remove',false,grid),/ailes/)
})

test('le surplus agricole utilise le chenal même sans camp destinataire',()=>{
 const g=initial(),c=camp(43.5)
 g.camps.push(c)
 assert.equal(build(g,c,dock.i,'port',false,grid),'')
 for(const l of grid.lots.filter(l=>l.open&&l.i!==dock.i).slice(0,16))c.cells[l.i]={id:'pasture',h:1}
 advance(g)
 assert.equal(c.balance.river,40)
 assert.equal(remaining(g,{a:0,b:0},0).goods,0)
 assert.ok(gatesFor(g,c,grid).some(g=>g.name==='Hors territoire'&&g.water.length>1))
 assert.equal(c.balance.outside,74)
 const boats=trafficPlan(c,grid,g).trips.filter(t=>t.boat&&t.external)
 assert.equal(boats.length,2)
 assert.ok(boats[1].start>boats[0].start+boats[0].duration)
 assert.equal(g.transit.length,0)
})

test('un seul camp accueille puis rembarque les touristes par la mer',()=>{
 const g=initial(),c=camp(43.5)
 g.camps.push(c)
 c.cells[grid.hubs[0]]={id:'monument',h:1}
 advance(g)
 assert.equal(c.balance.arrival,undefined)
 assert.equal(build(g,c,dock.i,'port',false,grid),'')
 advance(g)
 assert.equal(g.camps.length,1)
 assert.equal(g.roads.length,0)
 assert.ok(c.balance.arrival.tourists>0)
 assert.ok(c.balance.arrival.goods.some(Boolean))
 const gates=gatesFor(g,c,grid)
 assert.ok(gates.every(g=>g.water))
 const boats=trafficPlan(c,grid,g,gates).trips.filter(t=>t.boat&&t.visitors)
 assert.equal(boats.length,2)
 assert.ok(boats.find(t=>t.inbound).start<boats.find(t=>!t.inbound).start)
})

test('Removing a whole harbour is one reversible edit, even with upgraded wings',()=>{
 const g=initial(),c=camp(43.5)
 g.camps.push(c)
 c.stock=[500,500,0,0,0]
 const wing=dock.neighbors.map(i=>grid.lots[i]).find(l=>l.open&&berth(c,l))
 for(const l of [dock,wing,wing])assert.equal(build(g,c,l.i,'port',false,grid),'')
 const home=grid.hubs[0]
 c.cells[home]={id:'home',h:1}
 const before=structuredClone(c.cells),stock=c.stock.slice(),history=edits(c)
 const saved=()=>readSave(JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?[...v]:v)).camps[0].cells
 assert.match(build(g,c,dock.i,'remove',false,grid),/ailes/)
 history.begin()
 assert.equal(removePort(g,c),'')
 history.end()
 assert.deepEqual(c.cells,{[home]:before[home]})
 assert.deepEqual(c.stock,stock)
 assert.deepEqual(saved(),c.cells)
 assert.ok(history.move())
 assert.deepEqual(saved(),before)
 assert.ok(history.move(true))
 assert.equal(build(g,c,dock.i,'port',false,grid),'')
 assert.deepEqual(c.cells[home],before[home])
})
test('Routes and crossings protect the entire port before any wing is removed',()=>{
 const g=pair(),[c]=g.camps
 const wing=dock.neighbors.map(i=>grid.lots[i]).find(l=>l.open&&!c.cells[l.i]&&berth(c,l))
 c.cells[wing.i]={id:'port',wing:dock.i,h:1}
 const before=structuredClone(c.cells)
 g.shipping[0].paused=true
 assert.ok(removePort(g,c))
 assert.deepEqual(c.cells,before)
 g.shipping=[]
 g.transit.push({sea:true,a:1,b:0,due:g.day})
 assert.ok(removePort(g,c))
 assert.deepEqual(c.cells,before)
})

test('A new connection clears pending demolition redo just like other town edits',()=>{
 const g=pair(),[c]=g.camps,history=edits(c)
 g.shipping=[]
 history.begin()
 assert.equal(removePort(g,c),'')
 history.end()
 assert.ok(history.move())
 assert.equal(openLine(g,0,1),'')
 // The connections panel commits its edits outside construction history.
 history.clear()
 assert.equal(history.move(true),false)
 assert.equal(c.cells[dock.i].id,'port')
 assert.equal(g.shipping.length,1)
})

test('Ambiguous ownership in a legacy town never erases a second harbour',()=>{
 const g=initial(),c=camp(43.5)
 g.camps.push(c)
 assert.equal(build(g,c,dock.i,'port',false,grid),'')
 c.cells[grid.hubs[0]]={id:'port',h:1}
 const before=structuredClone(c.cells)
 assert.ok(removePort(g,c))
 assert.deepEqual(c.cells,before)
})
