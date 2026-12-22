import test from 'node:test'
import assert from 'node:assert/strict'
import {atlasKey,personalStyle} from '../src/atlasKey.js'

test('raw keys and legacy style URLs use the same local globe',()=>{
 const key='demo_key_123'
 assert.equal(atlasKey(' '+key+' '),key)
 assert.equal(atlasKey('https://api.maptiler.com/maps/old/style.json?key='+key),key)
 assert.equal(atlasKey('https://example.org/?key='+key),null)
 assert.equal(atlasKey('https://api.maptiler.com/maps/old/style.json'),null)
 assert.equal(atlasKey(undefined),null)
 const style=personalStyle(key)
 assert.equal(style.layers.length,15)
 assert.ok(style.layers.every(l=>!l.source||style.sources[l.source]))
 assert.deepEqual(Object.values(style.sources).map(s=>new URL(s.url).pathname),[
  '/tiles/contours-v2/tiles.json','/tiles/v4/tiles.json','/tiles/terrain-rgb-v2/tiles.json'
 ])
 style.layers[0].paint['background-color']='edited'
 const fresh=personalStyle('other_key')
 assert.notEqual(fresh.layers[0].paint['background-color'],'edited')
 assert.ok(!JSON.stringify(fresh).includes(key))
})
