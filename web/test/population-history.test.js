import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,advance,migrate} from '../src/game.js'
import {series} from '../src/stats.js'

test('population series align new camps with the current day without backfilling',()=>{
 const a={pop:9,populationHistory:[5,7,8]},b={pop:4,populationHistory:[3]}
 assert.deepEqual(series([a,b]),[5,7,11,13])
 assert.deepEqual(series([{pop:8}]),[8])
})
test('population history records completed days and retains the first day across migration',()=>{
 const g=initial(),c={name:'Test',cells:{},stock:[1,1,1,1,1],site:{region:'Plaine'},pop:6}
 g.camps.push(c)
 migrate(g)
 assert.deepEqual(c.populationHistory,[])
 for(let day=0;day<372;day++)advance(g)
 const restored=migrate(JSON.parse(JSON.stringify(g)))
 assert.equal(restored.camps[0].populationHistory.length,372)
 assert.equal(series(restored.camps).length,373)
 assert.equal(series(restored.camps).at(-1),6)
})
