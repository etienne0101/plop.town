import test from 'node:test'
import assert from 'node:assert/strict'
import {N,ids} from '../src/land.js'
import {contextArtData,contextArtTexture} from '../src/terrainContextArt.js'

const fixture=()=>({h:new Float32Array(N*N).fill(150),water:new Uint8Array(N*N),ground:new Uint8Array(N*N)})
const pixel=(data,i)=>Array.from(data.slice(i*4,i*4+4))

test('Surveyed water, forest, cultivation, rock and ice have distinct atlas colours',()=>{
 const f=fixture()
 f.ground.set([1,2,3,4,5,6,7,8,9]);f.water[8]=1
 const data=contextArtData(f,47),[wood,rock,sand,wet,scrub,grass,farm,ice,sea]=Array.from({length:9},(_,i)=>pixel(data,i))
 assert(wood[1]>wood[0]&&wood[1]>wood[2])
 assert(rock[0]>rock[1]&&sand[0]>sand[1])
 assert(wet[1]>wet[0])
 assert(grass[1]>wood[1]&&farm[0]>wood[0]&&scrub[0]>wood[0])
 assert(Math.min(...ice.slice(0,3))>200)
 assert(sea[2]>sea[1]&&sea[1]>sea[0])
 assert.equal(data.length,4*N*N)
})
test('High bare terrain is not fabricated ice; snow is a seasonal uniform',()=>{
 const f=fixture();f.h.fill(3300)
 const high=pixel(contextArtData(f,47),0)
 assert(Math.min(...high.slice(0,3))<180)
 f.ground[0]=8
 assert(Math.min(...pixel(contextArtData(f,47),0).slice(0,3))>200)
})
test('The raster shades true DEM slopes, without altering terrain or save data',()=>{
 const f=fixture(),flat=contextArtData(f,47)
 for(const i of ids)f.h[i]=500+80*(i%N)
 const before=f.h.slice(),hill=contextArtData(f,47)
 assert.notEqual(pixel(hill,100)[3],pixel(flat,100)[3])
 assert.deepEqual(f.h,before)
 const tex=contextArtTexture(f,47)
 assert.equal(tex.image.data.byteLength,84100)
 assert.equal(tex.image.width,N);assert.equal(tex.generateMipmaps,false)
 tex.dispose()
})
