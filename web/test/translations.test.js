import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {parseAst} from 'vite'
import {translate} from '../src/i18n.js'
import {clockText} from '../src/solar.js'

const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8')
const en=JSON.parse(read('en.json')),fr=JSON.parse(read('fr.json'))
const visible=s=>s.replace(/<[^>]*>?/g,'\n').split('\n').filter(s=>/[a-z]{2}/i.test(s))

// Collect the English side of tr(fr,en), t(fr,en) and language ternaries.
function englishCopy(){
 const found=new Map()
 for(const file of readdirSync(new URL('../src/',import.meta.url)).filter(f=>f.endsWith('.js'))){
  const code=read(file),source=n=>code.slice(n.start,n.end)
  const strings=n=>!n?[]:n.type==='Literal'?typeof n.value==='string'?[n.value]:[]:
   n.type==='TemplateLiteral'?n.quasis.map(q=>q.value.cooked):
   n.type==='BinaryExpression'?[...strings(n.left),...strings(n.right)]:
   n.type==='ArrayExpression'?n.elements.flatMap(strings):[]
  const add=n=>strings(n).flatMap(visible).forEach(s=>found.set(s,file))
  const walk=n=>{
   if(!n||typeof n!=='object')return
   if(Array.isArray(n))return n.forEach(walk)
   if(n.type==='CallExpression'&&/^(t|tr|label)$/.test(source(n.callee)))add(strings(n.arguments[1]).length?n.arguments[1]:n.arguments[0])
   if(n.type==='ConditionalExpression'){
    const when=source(n.test)
    if(/^(en|english)$|language==='en'/.test(when))add(n.consequent)
    if(/^(fr|french)$|language==='fr'/.test(when))add(n.alternate)
   }
   for(const k in n)if(k!=='type')walk(n[k])
  }
  walk(parseAst(code))
 }
 return found
}

test('English copy passes through the French dictionary unchanged',()=>{
 const copy=englishCopy()
 assert.ok(copy.has('Sign in or create an account'))
 for(const s of Object.keys(fr))copy.set(s,'fr.json')
 for(const s of Object.values(en))copy.set(s,'en.json')
 const damaged=[...copy].filter(([s])=>translate(s)!==s).map(([s,file])=>file+': '+s+' => '+translate(s))
 assert.deepEqual(damaged,[])
})

test('Gold is a resource and never replaces the English word or',()=>{
 for(const [source,expected] of Object.entries({
  'Or':'Gold','Or · 12 · Production brute +3 / j':'Gold · 12 · Gross production +3 / d',
  'Agrandir · 100 or':'Expand · 100 gold','Manque 5 bois, 3 or':'Missing 5 wood, 3 gold',
  'Il manque 5 d’or':'Missing 5 gold','Route':'Road','Mine d’or':'Gold mine'
 }))assert.equal(translate(source),expected)
 for(const s of ['Sign in or create an account','Select 3 or more points','Or try another town','Route closed'])assert.equal(translate(s),s)
})

test('The clock follows the language of the interface',()=>{
 assert.equal(clockText(7.5,'en'),'07:30')
 assert.equal(clockText(7.5,'fr'),'07 h 30')
})
