import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {materials,unusedChunks,withoutUnused} from '../scripts/shaders.mjs'

const src=new URL('../src/',import.meta.url)
const sources=readdirSync(src).filter(f=>f.endsWith('.js')).map(f=>readFileSync(new URL(f,src),'utf8')).join('\n')
const three=readFileSync(new URL('../node_modules/three/build/three.module.js',import.meta.url),'utf8')
test('Every material in the game keeps its shaders in the build',()=>{
 const used=new Set([...sources.matchAll(/new (?:\w+\.)?(\w+Material)\(/g)].map(m=>m[1]))
 assert(used.size>3)
 for(const name of used)assert(materials.includes(name),name+' needs an entry in scripts/shaders.mjs')
 assert(!/new (?:T|THREE)\.(Sprite|PMREMGenerator|CubeTexture)\(|scene\.environment|envMap/.test(sources),'needs shaders that the build empties')
})
test('Only shader text that no used program includes is emptied',()=>{
 const drop=unusedChunks(three,sources),out=withoutUnused(three,sources)
 assert(drop.length>20)
 assert(out.length<three.length-40000)
 assert.equal(out.split('\n').length,three.split('\n').length)
 const kept=name=>!drop.includes(name)
 for(const name of ['lights_fragment_begin','lights_lambert_pars_fragment','shadowmap_pars_fragment','fog_fragment','common','tonemapping_pars_fragment','colorspace_pars_fragment'])assert(kept(name),name)
 for(const name of ['lights_physical_pars_fragment','transmission_pars_fragment','lights_toon_pars_fragment'])assert(!kept(name),name)
})
