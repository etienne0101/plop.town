// Edits the architecture registry without opening a file.
//   node scripts/style.mjs list
//   node scripts/style.mjs show paris [variants.2.door]
//   node scripts/style.mjs set paris variants.2.door=#1f3b33 build.rise=0.4
//   node scripts/style.mjs unset haveli traits.lattice
//   node scripts/style.mjs new lyon --from paris en="Lyon canut house" fr="Immeuble canut"
// Values are JSON when they parse, plain text otherwise. Run build.mjs after.
import {existsSync} from 'node:fs'
import {load,folder,json,save,check,put,root} from './lib/registry.mjs'
const [command,id,...rest]=process.argv.slice(2)
const value=v=>{try{return JSON.parse(v)}catch{return v}}
const at=(o,path)=>path.split('.').reduce((v,k)=>v?.[k],o)
function assign(o,path,v){
 const keys=path.split('.'),last=keys.pop(),into=keys.reduce((x,k)=>x[k]??=({}),o)
 if(v===undefined)delete into[last];else into[last]=v
}
const open=id=>{if(!existsSync(folder(id)+'style.json'))throw Error('Unknown style '+id);return json(folder(id)+'style.json')}
function finish(style){
 const errors=check(style);if(errors.length){console.error(errors.join('\n'));process.exit(1)}
 console.log(save(style)?style.id+' saved, now run build.mjs '+style.id:style.id+' unchanged')
}
if(command==='list')for(const s of load())console.log(s.id.padEnd(12),s.name.en.padEnd(34),s.build.kind.padEnd(8),[...s.where.regions,...s.where.countries,...s.where.cities.map(c=>c.name)].slice(0,6).join(' '))
else if(command==='show'){const s=open(id);console.log(JSON.stringify(rest[0]?at(s,rest[0]):s,null,1))}
else if(command==='set'||command==='unset'){
 const s=open(id)
 for(const r of rest){const k=r.indexOf('=');if(command==='unset')assign(s,r);else assign(s,r.slice(0,k),value(r.slice(k+1)))}
 finish(s)
}else if(command==='new'){
 if(!/^[a-zA-Z]{3,16}$/.test(id)||existsSync(folder(id)))throw Error('Pick a new id of 3 to 16 letters')
 const from=open(rest[rest.indexOf('--from')+1]),o=Object.fromEntries(rest.filter(r=>r.includes('=')).map(r=>[r.slice(0,r.indexOf('=')),r.slice(r.indexOf('=')+1)]))
 const s={...structuredClone(from),id,name:{en:o.en,fr:o.fr},title:o.title??o.en,text:o.text??from.text,references:{commons:[],wikipedia:''},where:{regions:[],countries:[],cities:[]},alternatives:[from.id],like:from.like??from.id,since:2}
 finish(s);put(root+'architecture/order.json',JSON.stringify([...json(root+'architecture/order.json'),id])+'\n')
}else console.log('list | show <id> [path] | set <id> path=value… | unset <id> path… | new <id> --from <id> en=… fr=…')
