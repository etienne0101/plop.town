import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {C,N,ids} from '../src/land.js'
import {architecture} from '../src/architecture.js'
import {options,styles} from '../src/styles.js'
import {CORNICE,DOOR,LACE,LATTICE,LAUNDRY,LOUVRE,RAILING,SIGN,trimsGLSL} from '../src/trims.js'
import {woodwork} from '../src/plex.js'
import {snowmanSpots} from '../src/delights.js'

const build=(style,cells)=>{
 const parts=[],place=(...p)=>{assert.ok(p.every(v=>v===undefined||typeof v==='string'||typeof v==='boolean'||Number.isFinite(v)),style+' '+p);parts.push(p)}
 const geo=architecture({style,code:'',cells},new Float32Array(ids.length),place,(...p)=>place(0,...p))
 geo.dispose()
 return parts
}
const row=(id='home',h=3)=>{
 const cells={}
 for(let k=-4;k<=4;k++){cells[C+k]={id:'avenue',h:0};cells[C+k-N]={id,h};cells[C+k+N]={id,h}}
 return cells
}
const trims=parts=>new Set(parts.filter(p=>p[0]===15&&p[6]>=6).map(p=>Math.round(p[6])))

test('Every style adds ornament to its houses and stays repeatable',()=>{
 for(const id of Object.keys(styles)){
  const a=build(id,row()),b=build(id,row())
  assert.deepEqual(a,b)
  assert.ok(trims(a).size>=2,id+' '+[...trims(a)])
  assert.ok(a.length/18<190,id+' uses '+a.length/18+' parts per lot')
 }
 assert.ok(trims(build('maghreb',row())).has(LATTICE))
 assert.ok(trims(build('paris',row())).has(LACE))
 assert.ok(trims(build('ligure',row())).has(LOUVRE))
 assert.ok(trims(build('loire',row('bakery',2))).has(SIGN))
})
test('Every ornament selected by a facade has its own drawing in the shader',()=>{
 for(let code=RAILING;code<SIGN;code++)assert.ok(new RegExp('code=='+code+'\\b').test(trimsGLSL),String(code))
})
test('Montréal rows combine street stairs, painted doors, galleries and spiral stairs',()=>{
 assert.equal(options('CA-QC',45.52,-73.58)[0],'montreal')
 assert.equal(options('CA-QC',46.81,-71.2)[0],'quebec')
 assert.ok(options('CA-QC',46.81,-71.2).includes('plateau'))
 for(const id of ['montreal','plateau']){
  const parts=build(id,row()),seen=trims(parts)
  for(const code of [DOOR,RAILING,CORNICE,LAUNDRY])assert.ok(seen.has(code),id+' '+code)
  // Treads of the outdoor stairs are the only steps rotated freely.
  const treads=parts.filter(p=>p[0]===0&&(p[5]===.013||p[5]===.011))
  assert.ok(treads.length>18*8,id+' '+treads.length)
  assert.ok(woodwork.some(c=>parts.some(p=>p[7]===c)))
  assert.ok(build(id,row('home',1)).length&&build(id,row('home',6)).length)
 }
})
test('New style names are translated',()=>{
 const en=JSON.parse(readFileSync(new URL('../src/en.json',import.meta.url)))
 for(const id of ['montreal','plateau'])assert.ok(en[styles[id].name])
})
test('Snowmen stand on open ground beside a street',()=>{
 const lots=[],cells={}
 for(let k=0;k<30;k++){lots.push({x:k,z:0,neighbors:[]});cells[k]={id:'avenue'}}
 for(let k=0;k<30;k++){lots.push({x:k,z:1,neighbors:[]});cells[30+k]={id:'home'}}
 const spots=snowmanSpots({cells},{lots},()=>0)
 assert.ok(spots.length>0&&spots.length<=14)
 for(const s of spots)assert.ok(s.z<-.7&&Object.keys(cells).every(k=>Math.hypot(lots[k].x-s.x,lots[k].z-s.z)>.7))
})
