import test from 'node:test'
import assert from 'node:assert/strict'
import redirect from '../../tools/https/redirect.mjs'

test('The HTTP route keeps the town path and query on the HTTPS game origin',()=>{
 for(const path of ['/','/fr/jouer/','/guide/?lang=fr&local','//example.com']){
  const response=redirect.fetch(new Request('http://plop.town'+path))
  assert.equal(response.status,308)
  assert.equal(response.headers.get('location'),'https://plop.town'+path)
 }
 for(const url of ['https://plop.town/','http://example.org/']){
  assert.equal(redirect.fetch(new Request(url)).status,404)
 }
})
