import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,defaults} from '../src/game.js'
import {N,C,M,shape} from '../src/land.js'
import {stageDistrict} from '../src/districtPromotion.js'
import {townMesh} from '../src/mesh.js'
import {traceStreet} from '../src/lines.js'
import {readSave} from '../src/saves.js'
import {seamOf,saved,matchSeam,seamLinks,validSeam} from '../src/seam.js'

const field=()=>({h:new Float32Array(N*N),water:new Uint8Array(N*N),cover:new Uint8Array(N*N)})
const save=g=>JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
const pick=(g,f)=>g.lots.filter(l=>l.open&&f(l)).sort((a,b)=>Math.abs(a.z)-Math.abs(b.z))[0]
async function towns(){
 const game=initial(),f=field(),site=shape(f,defaults)
 for(let i=0;i<=M-2;i++)for(let j=-3;j<=3;j++)site.mask[C+i+N*j]=1
 const c={name:'Original',center:[10,45],site,field:f,cells:{},stock:[150,50,10,0,20],pop:6,plans:[],books:0,gridVersion:3,contourGrid:1}
 game.camps.push(c)
 const staged=await stageDistrict(game,c,'east',()=>field())
 return {game:staged.game,a:staged.game.camps[0],b:staged.district}
}
function street(camp,grid,from,to,id){
 const plan=traceStreet(grid,camp.cells,pick(grid,from),pick(grid,to),id)
 assert.equal(plan.error,'');Object.assign(camp.cells,plan.patch)
}

test('A street drawn to each side of the seam meets the other one',async()=>{
 const {game,a,b}=await towns(),ga=townMesh(a),gb=townMesh(b)
 street(a,ga,l=>l.x>55&&l.x<57,l=>l.x>69.3,'avenue')
 const mine=seamOf(ga,a.cells)
 assert.deepEqual(saved(mine),[['e',0,'avenue']])
 // Before the neighbour continues it, nothing is joined.
 b.seam=saved(seamOf(gb,b.cells))
 assert.deepEqual(seamLinks(mine,[{camp:b,x:1,y:0}])[0].joined,[])
 street(b,gb,l=>l.x>-57&&l.x<-55,l=>l.x<-69.3,'path')
 b.seam=saved(seamOf(gb,b.cells))
 const [link]=seamLinks(mine,[{camp:b,x:1,y:0}])
 assert.equal(link.side,'e');assert.equal(link.joined.length,1);assert.equal(link.arrivals.length,0)
 // The other side sees an arrival until the first town is summarised.
 a.seam=saved(mine)
 assert.equal(seamLinks(seamOf(gb,b.cells),[{camp:a,x:-1,y:0}])[0].joined.length,1)
 // Diagonal or unvisited neighbours show nothing.
 assert.deepEqual(seamLinks(mine,[{camp:b,x:1,y:1},{camp:{},x:0,y:1}]),[])
 const loaded=readSave(save(game))
 assert.deepEqual(loaded.camps[1].seam,b.seam);assert.deepEqual(loaded.camps[1].cells,b.cells)
})

test('Only street ends count, nearest pairs first, within a lot and a half',()=>{
 // A street turning out of the town, then running along the edge.
 const lot=(x,z,neighbors)=>({x,z,neighbors})
 const grid={lots:[lot(68,0,[1]),lot(70,0,[0,2]),lot(70,1,[1,3]),lot(70,2,[2])]}
 const cells={0:{id:'roman'},1:{id:'roman'},2:{id:'roman'},3:{id:'roman'}}
 assert.deepEqual(saved(seamOf(grid,cells)),[['e',0,'roman']])
 cells[1]={id:'home'}
 assert.deepEqual(seamOf(grid,cells),[])
 const {joined,arrivals}=matchSeam([{t:0},{t:3}],[{t:2.6},{t:.4},{t:9}])
 assert.deepEqual(joined.map(j=>[j.mine.t,j.theirs.t]),[[3,2.6],[0,.4]])
 assert.deepEqual(arrivals,[{t:9}])
})

test('Saves without the summary load unchanged and a damaged one is dropped',async()=>{
 const {game}=await towns()
 const before=save(game)
 assert.equal(save(readSave(before)).includes('"seam"'),false)
 const g=JSON.parse(before);g.camps[1].seam=[['x',0,'avenue']]
 assert.equal(readSave(JSON.stringify(g)).camps[1].seam,undefined)
 assert.equal(validSeam([['e',0,'boulevard']]),false)
})
