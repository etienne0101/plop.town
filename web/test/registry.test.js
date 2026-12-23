import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {load,check,root,web,folder,json,digest,read,rgb} from '../../3d-models-registries/scripts/lib/registry.mjs'
import {compile} from '../../3d-models-registries/scripts/compile.mjs'
import {plate,drawings} from '../../3d-models-registries/scripts/draw.mjs'
import {options,styles,era} from '../src/styles.js'
import {facadePaints} from '../src/architecture.js'
import {formOf} from '../src/biomes.js'

const list=load()
test('the game reads exactly what the architecture registry says',()=>{
 assert.deepEqual(list.flatMap(check),[])
 const {text,en}=compile(list)
 assert.equal(readFileSync(web+'src/registry.js','utf8'),text,'run node 3d-models-registries/scripts/build.mjs')
 assert.equal(en,null,'names are translated')
 for(const s of list){
  assert.equal(styles[s.id].name,s.name.fr)
  assert.deepEqual(facadePaints[s.id].map(p=>p[0]),s.paints.map(p=>rgb(p[0])))
 }
})
test('every style has its plates, map and fiche, drawn from its current data',()=>{
 const done=json(root+'architecture/build.json'),engine=digest(...['../../web/src/houseModel.js','lib/plates.mjs','lib/view.mjs','lib/sheet.mjs','draw.mjs'].map(f=>read(root+'scripts/'+f)))
 for(const s of list){
  for(const f of ['front.svg','back.svg','roof.svg','above.svg','closeup.svg','section.svg','details.svg','house.svg','plate.pdf','README.md',s.id+'.geojson'])assert.ok(existsSync(folder(s.id)+f),s.id+' '+f)
  assert.equal(done[s.id],digest(engine,read(folder(s.id)+'style.json')),s.id+' is out of date: run build.mjs')
  const map=json(folder(s.id)+s.id+'.geojson');assert.equal(map.type,'FeatureCollection')
  for(const f of map.features)for(const [ring] of f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates)assert.deepEqual(ring[0],ring.at(-1),s.id)
 }
})
test('plates are finite, light and complete',()=>{
 for(const s of [list[0],list.at(-1)]){
  const d=drawings(s)
  for(const [name,sheet] of Object.entries(d)){const svg=sheet.svg(name);assert.ok(!/NaN|undefined|Infinity/.test(svg),s.id+' '+name);assert.ok(svg.length<160000)}
  const pdf=plate(s,d);assert.equal(pdf.subarray(0,8).toString(),'%PDF-1.4');assert.match(pdf.toString('latin1'),/\/Count 5/)
 }
})
test('cities pick their own style for new towns, and old towns keep theirs',()=>{
 for(const [id,code,lat,lon,before] of [['porto','PT',41.15,-8.61,'south'],['amsterdam','NL',52.37,4.9,'flamand'],['venice','IT-VE',45.43,12.33,'po'],['prague','CZ',50.09,14.42,'danube'],['painted','US-CA',37.76,-122.44,options('US-CA',37.76,-122.44,1)[0]]]){
  assert.equal(options(code,lat,lon,era)[0],id);assert.equal(options(code,lat,lon,1)[0],before)
 }
 assert.equal(options('FR-29',48.2,-4,era)[0],'breton')
})
test('the wiki links every style, and trees named by climates exist',()=>{
 const page=readFileSync(root+'architecture.md','utf8'),anchors=new Set([...page.matchAll(/<a id="([^"]+)"/g)].map(m=>m[1]))
 for(const [,id] of page.matchAll(/\]\(#([^)]+)\)/g))if(!/^(styles|regions|climates|change)/.test(id))assert.ok(anchors.has(id),id)
 for(const [,path] of page.matchAll(/(?:\]\(|src=")([\w./-]+\.(?:svg|pdf|geojson|md|webp))/g))assert.ok(existsSync(root+path),path)
 assert.ok(formOf('oak'))
})
