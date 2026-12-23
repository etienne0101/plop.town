// Rebuilds what changed in the registries.
//   node scripts/build.mjs            everything that is out of date
//   node scripts/build.mjs paris      one style
//   node scripts/build.mjs --force    everything
import {existsSync} from 'node:fs'
import {load,digest,read,put,root,folder,json,check} from './lib/registry.mjs'
import {write} from './compile.mjs'
const args=process.argv.slice(2),force=args.includes('--force'),only=args.filter(a=>!a.startsWith('--')),styles=load(),start=Date.now()
const errors=styles.flatMap(check);if(errors.length){console.error(errors.join('\n'));process.exit(1)}
write()
const {draw}=await import('./draw.mjs'),{places,geo}=await import('./geo.mjs'),{buildings}=await import('./buildings.mjs'),{wiki}=await import('./wiki.mjs')
const engine=digest(...['../../web/src/houseModel.js','lib/plates.mjs','lib/view.mjs','lib/sheet.mjs','draw.mjs'].map(f=>read(root+'scripts/'+f))),log=root+'architecture/build.json',done=existsSync(log)?json(log):{}
let n=0
for(const s of styles){
 const key=digest(engine,read(folder(s.id)+'style.json'))
 if(only.length?!only.includes(s.id):!force&&done[s.id]===key&&existsSync(folder(s.id)+'plate.pdf'))continue
 draw(s);done[s.id]=key;n++
}
put(log,'{\n'+styles.map(s=>` "${s.id}": "${done[s.id]??''}"`).join(',\n')+'\n}\n')
const where=await places();await geo(styles,where);await buildings();await wiki(styles,where)
console.log(`${n} styles drawn, ${styles.length} in the registry, ${Date.now()-start} ms`)
