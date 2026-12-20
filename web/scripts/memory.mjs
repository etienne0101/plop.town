import {limits} from './size.mjs'
// Reproduce the heavy benchmark's terrain and town without a browser.
// Report retained model data and packed building buffers, excluding WebGL.
import {execFileSync} from 'node:child_process'
import {townFixture} from './townFixture.mjs'
import {architecture} from '../src/architecture.js'
import {batches} from '../src/batches.js'

function measure(){
 global.gc();global.gc()
 const {heapUsed,arrayBuffers}=process.memoryUsage()
 return heapUsed+arrayBuffers
}
function run(W,n){
 const start=measure(),t=performance.now()
 const {game,c,field,grid,cells}=townFixture(W,n)
 const batch=batches(null,null,null,grid)
 let active
 batch.record()
 const put=(s,x,y,z,w,h,d,color,angle,roll)=>batch.add(s,x,y,z,w,h,d,color,angle,roll,active)
 const geo=architecture(c,field.h,put,(...args)=>put(0,...args),grid,i=>active=i)
 const packed=batch.stop()
 const ms=performance.now()-t
 const bytes=[...packed.values()].reduce((sum,p)=>sum+p.matrices.byteLength+p.colors.byteLength+p.lots.byteLength,0)
 globalThis.fixture={game,grid,packed,geo}
 const retained=measure()-start
 if(process.argv[4]==='--json')console.log(JSON.stringify({cells,ms,retained}))
 else console.log({cells,packedBytes:bytes,retainedNodeMB:retained/1e6,lots:grid.lots.length,vertices:geo?.attributes.position.count,camps:game.camps.length, batches:packed.size})
 if(W===18&&n===24&&(!(retained>0)||retained>limits.retained))throw Error("Dense model exceeds memory budget or returned an invalid measurement")
 geo?.dispose()
}

// Each scene gets a fresh process so GC cannot reclaim an earlier town.
if(process.argv[2])run(Number(process.argv[2]),Number(process.argv[3]))
else for(const size of [['6','8'],['12','16'],['18','24']]){
 execFileSync(process.execPath,['--expose-gc',process.argv[1],...size],{stdio:'inherit'})
}
