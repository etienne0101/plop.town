import test from 'node:test'
import assert from 'node:assert/strict'
import {demonstrate} from '../src/drawView.js'

test('A full store skips the first stroke hint without interrupting town setup',()=>{
 let attempted
 const browser={
  location:{search:''},matchMedia:()=>({matches:false}),
  localStorage:{
   getItem:()=>null,
   setItem(key){attempted=key;throw new DOMException('Full','QuotaExceededError')}
  }
 }
 assert.equal(demonstrate(null,null,browser),undefined)
 assert.equal(attempted,'plop.firstStroke')
})
