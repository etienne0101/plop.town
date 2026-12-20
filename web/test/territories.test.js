import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nearbyName} from '../src/places.js'
import {solarPosition} from '../src/solar.js'

const layer=(...rows)=>({length:rows.length,feature(i){
 const [name,kind,x,fr]=rows[i]
 return {type:1,extent:1000,properties:{name,class:kind,'name:fr':fr},loadGeometry:()=>[[{x,y:0}]]}
}})

test('Local names follow the closest eligible label across tile boundaries',()=>{
 const local=layer(['County','state',990],['Town','town',420],['House','isolated_dwelling',500])
 const best=nearbyName(local,-1,0,1000,'en')
 assert.equal(best.text,'Town')
 const other=layer(['Mill','hamlet',200,'Moulin'])
 assert.equal(nearbyName(other,0,0,1000,'fr',best).text,'Moulin')
 assert.equal(nearbyName(local,-1,0,1000,'en',nearbyName(other,0,0,1000,'en')).text,'Mill')
 assert.equal(nearbyName(null,0,0,1000,'en'),undefined)
 assert.equal(nearbyName(local,5,0,1000,'en'),undefined)
})

test('Fractional solar minutes reuse one output and move the sun continuously',()=>{
 const out={}
 let previous=solarPosition(48,.2,9,out).x
 for(let i=1;i<=120;i++){
  assert.equal(solarPosition(48,.2,9+i/3600,out),out)
  assert.ok(previous>out.x&&previous-out.x<.0001)
  previous=out.x
 }
})
