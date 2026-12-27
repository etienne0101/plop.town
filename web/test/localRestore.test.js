import assert from 'node:assert/strict'
import test from 'node:test'
import {townFixture} from '../scripts/townFixture.mjs'
import {parseLocalSave,revive} from '../src/saves.js'

test('Local restore matches the previous reader through edits and a second reload',()=>{
 const {game,c}=townFixture(18,24)
 game.day=11
 c.populationHistory=[8,13,21,34]
 c.name='Cité'
 const pack=g=>JSON.stringify(g,(_,v)=>ArrayBuffer.isView(v)?Array.from(v,x=>Math.round(x*10)/10):v)
 const original=pack(game)
 const first=parseLocalSave(original)
 assert.deepEqual(first,JSON.parse(original,revive))
 first.camps[0].field.h[2]=12.5
 first.camps[0].name+=' II'
 const edited=pack(first)
 assert.deepEqual(parseLocalSave(edited),JSON.parse(edited,revive))
 assert.equal(parseLocalSave(original).camps[0].name,'Cité')
})

test('Legacy shores, nested terrain, ordinary numbers and empty slots retain their types',()=>{
 const text=JSON.stringify({camps:[{shores:{areas:[],lines:[{kind:'river',at:[0,1,5500,3]}]},
  field:{h:[3,-1.2,0],water:[0,1],cover:[2],ground:[6]},site:{mask:[0,1]},cells:{3:{h:2}}},
  {field:{h:[],water:[]},shores:null}],routes:[null,[1,2],{mask:[1]}]})
 assert.deepEqual(parseLocalSave(text),JSON.parse(text,revive))
 assert.equal(parseLocalSave('null'),null)
 assert.throws(()=>parseLocalSave('{'),SyntaxError)
})
