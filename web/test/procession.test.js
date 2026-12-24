import test from 'node:test'
import assert from 'node:assert/strict'
import {promenade} from '../src/procession.js'

test('A procession follows bends and elevated cycleways without jumping to a disconnected street',()=>{
 const grid={lots:[{x:0,z:0,neighbors:[1]},{x:1,z:0,neighbors:[0]},{x:1,z:2,neighbors:[]},{x:1,z:1,neighbors:[]}]}
 const cells=[{id:'path'},{id:'avenue',over:{a:1,b:2,id:'cycleway',points:[{x:1,z:0,deck:0},{x:1,z:1,deck:.48},{x:1,z:2,deck:0}]}},{id:'cycleway'},{id:'path'}]
 const walk=promenade(grid,cells,()=>0,{x:0,z:0,dx:1,dz:0})
 walk.step(4,Math.PI/2)
 assert.equal(walk.state.x,1)
 walk.step(2,0)
 assert.equal(walk.state.bike,true)
 assert.equal(walk.state.y,.48)
 walk.step(2,0)
 assert.equal(walk.state.z,2)
 assert.equal(walk.step(.1,0),false)
 walk.step(.2,Math.PI,false)
 const z=walk.state.z
 assert.ok(z<2)
 walk.step(.1,0)
 assert.ok(walk.state.z>z)
 assert.equal(promenade(grid,{},()=>0,{}),undefined)
})
