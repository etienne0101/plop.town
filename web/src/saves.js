import {validDistrict,districtOrigin} from './districtPromotion.js'
import {roads} from './streets.js'
import {validFree} from './footprints.js'
import {validCanals} from './waterways.js'
import {nearShores,validShores} from './shores.js'
import {validDesigns} from './designs.js'
import {ids} from './land.js'
import {townMesh} from './mesh.js'
import {migrate,validate,production} from './game.js'

export function revive(k,v){
 if(k==='shores')return nearShores(v)
 if(!Array.isArray(v))return v
 if(['mask','water','cover','ground'].includes(k))return Uint8Array.from(v)
 return k==='h'?Float32Array.from(v):v
}

// The local slot needs the same bottom-up conversions as revive, but a
// JSON.parse reviver also calls into JS for every terrain sample. Walk only
// containers after parsing. File and cloud imports keep their full validation.
export function parseLocalSave(text){
 function restore(key,value){
  if(Array.isArray(value)){
   for(let i=0;i<value.length;i++){
    const item=value[i]
    if(item&&typeof item==='object')value[i]=restore('',item)
   }
  }else{
   for(const k of Object.keys(value)){
    const item=value[k]
    if(item&&typeof item==='object')value[k]=restore(k,item)
   }
  }
  return revive(key,value)
 }
 const game=JSON.parse(text)
 return game&&typeof game==='object'?restore('',game):game
}

const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite)
function requireValid(ok){
 if(!ok)throw Error('Invalid Plop Town save')
}

export function readSave(text){
 const game=JSON.parse(text,(k,v)=>{
  requireValid(!['__proto__','constructor','prototype'].includes(k)&&!/[<>"\x00-\x1f]/.test(k))
  if(typeof v==='string'&&!['name','letter'].includes(k))requireValid(!/[<>"]/.test(v))
  return v
 })
 requireValid(record(game)&&Number.isSafeInteger(game.day)&&game.day>=1&&Array.isArray(game.camps)&&vector(game.stock,5)&&record(game.rules)&&record(game.rates))
 if(game.designs!=null)requireValid(validDesigns(game.designs))
 const districtKeys=new Set()
 for(const c of game.camps){
  if(c.district!==undefined){
   requireValid(validDistrict(c.district))
   const {root,origin,x,y}=c.district,key=[root,x,y].join('/')
   requireValid(!districtKeys.has(key));districtKeys.add(key)
   const expected=districtOrigin(origin,x,y).center
   requireValid(Math.abs(((expected[0]-c.center[0]+540)%360)-180)<1e-7&&Math.abs(expected[1]-c.center[1])<1e-7)
  }
  requireValid(!Object.hasOwn(c,'draftDesign'))
  if(c.style?.startsWith?.('custom-'))requireValid(game.designs?.some(d=>d.id===c.style))
  requireValid(typeof c.name==='string'&&vector(c.center,2)&&record(c.cells)&&Number.isFinite(c.pop)&&Array.isArray(c.site?.bridges))
  requireValid(vector(game.rates[c.site.region],5)&&Number.isInteger(c.site.anchor)&&c.site.mask?.[c.site.anchor])
  requireValid(c.stock==null||vector(c.stock,5))
  for(const a of [c.field?.h,c.field?.water,c.field?.cover,c.site.mask,c.field?.ground??c.field.cover])requireValid(vector(a,ids.length))
  requireValid(c.site.mask.some(Boolean))
  const limit=c.gridVersion>=2?townMesh({...structuredClone(c),free:undefined},c.gridVersion===2).lots.length:ids.length
  requireValid(validFree(c,limit))
  requireValid(validCanals(c.canals))
  if(c.field.shores!==undefined)requireValid(validShores(nearShores(c.field.shores)))
  if(c.squares!==undefined)requireValid(record(c.squares)&&Object.entries(c.squares).every(([key,r])=>
   /^-?\d{1,3},-?\d{1,3}$/.test(key)&&Number.isFinite(r)&&r>=0&&r<=2.6))
  if(c.streetNames!==undefined)requireValid(Array.isArray(c.streetNames)&&c.streetNames.every(names=>
   Array.isArray(names)&&names.length>=1&&names.length<=2&&names.every(n=>typeof n==='string'&&n.length<=40)))
  if(c.squareNames!==undefined)requireValid(record(c.squareNames)&&Object.entries(c.squareNames).every(([key,sn])=>
   /^-?\d{1,3},-?\d{1,3}$/.test(key)&&Number.isInteger(sn)&&!!c.streetNames?.[sn]))
  if(c.yards!==undefined)requireValid(record(c.yards)&&Object.values(c.yards).every(v=>['lane','shared','joined','garden','paved','trees'].includes(v)))
  for(const [index,cell] of Object.entries(c.cells)){
   requireValid(/^\d+$/.test(index)&&typeof cell?.id==='string')
   if(cell.plaza!=null)requireValid(cell.plaza===true&&cell.id==='pedestrian'&&c.free?.lots[index])
   if(cell.apron)requireValid(Number.isInteger(cell.apron.k)&&cell.apron.k>=0&&cell.apron.k<4&&typeof cell.apron.deep==='boolean'&&
    (cell.apron.width===undefined||Number.isFinite(cell.apron.width)&&cell.apron.width>=.3&&cell.apron.width<=1.2))
   if(cell.trestle!=null)requireValid(cell.trestle===true&&cell.graded&&roads.includes(cell.id)&&c.free?.lots[index])
   if(cell.graded)requireValid(cell.graded===true&&[cell.point?.x,cell.point?.z,cell.point?.deck].every(Number.isFinite))
   if(cell.beacon)requireValid(cell.id==='quay'&&[cell.beacon.x,cell.beacon.z,cell.beacon.deck].every(Number.isFinite))
  }
 }
 if(game.routeStats!=null){
  requireValid(Array.isArray(game.routeStats))
  for(const r of game.routeStats){
   requireValid(record(r)&&Number.isInteger(r.a)&&Number.isInteger(r.b)&&r.a>=0&&r.a<r.b&&r.b<game.camps.length&&typeof r.sea==='boolean')
   requireValid(Number.isSafeInteger(r.first)&&r.first>=1&&r.first<=game.day&&Array.isArray(r.rows))
   let last=r.first-1
   for(const row of r.rows){
    requireValid(vector(row,4)&&row.every(n=>Number.isSafeInteger(n)&&n>=0)&&row[0]>last&&row[0]<game.day)
    last=row[0]
   }
  }
 }
 for(const key of ['roads','shipping','trails','transit','mail'])requireValid(game[key]==null||Array.isArray(game[key]))
 for(const route of [...game.roads??[],...game.shipping??[],...game.trails??[]]){
  requireValid(game.camps[route.a]&&game.camps[route.b])
 }
 const restored=migrate(JSON.parse(text,revive))
 for(const [id,item] of Object.entries(restored.catalog)){
  requireValid(/^[a-zA-Z0-9_-]+$/.test(id)&&typeof item?.name==='string'&&vector(item.cost,5))
 }
 requireValid(!validate(restored))
 for(const c of restored.camps){
  for(const key in c.free?.lots)requireValid(Object.hasOwn(restored.catalog,c.cells[key].id))
  requireValid(vector(production(restored,c),5))
 }
 return restored
}
