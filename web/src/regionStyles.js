import {styles} from './styles.js'
import {validDesigns,applies,installDesigns} from './designs.js'

// Never trust IDs, publication flags or unrelated fields in a proposal.
// Keep the public copy compatible with the local save and ZIP readers.
export function regionalDesign({id,design,official}){
 try{
  const {name,areas,parts,levels,variants,districts}=design
  const d={id:'custom-'+id,name,areas,parts,levels,variants,districts}
  if(!validDesigns([d])||!areas.features.length)return
  if(official&&Object.hasOwn(styles,design.builtIn))return {...styles[design.builtIn],areas}
  // Discard unrecognized metadata before exposing a design to saves.
  d.areas={type:'FeatureCollection',features:areas.features.map(f=>({
   type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:f.geometry.coordinates}
  }))}
  if(variants)d.variants=variants.map(({parts,levels})=>({parts,levels}))
  if(districts)d.districts=districts.map(({name})=>({name}))
  const copy=JSON.stringify(d)
  if(/[<>]|"(__proto__|constructor|prototype)":/.test(copy))return
  return JSON.parse(copy)
 }catch{return}
}
export function regionalChoices(rows,center,library,regional,current){
 const matched=rows.filter(r=>r.state!=='pending'&&applies(r.design,center))
 const primary=matched.find(r=>r.official&&r.state==='default')
 const choices=new Map()
 const add=d=>{if(!choices.has(d.id))choices.set(d.id,d)}
 if(primary)add(primary.design)
 add(regional[0])
 for(const r of matched)add(r.design)
 for(const d of library)if(!d.fromCloud||current===d.id||applies(d,center))add(d)
 regional.forEach(add)
 return [...choices.values()]
}
export function keepStyle(game,id,rows){
 const row=rows.find(r=>r.design.id===id)
 if(!row||Object.hasOwn(styles,id)||game.designs?.some(d=>d.id===id))return true
 const list=[...(game.designs??[]),{...structuredClone(row.design),fromCloud:true}]
 if(!validDesigns(list))return false
 game.designs=list
 installDesigns(list)
 return true
}

let request,updated=0
export let published=[]
export function invalidateStyles(){updated=0}
export async function loadStyles(){
 if(!import.meta.env?.VITE_SUPABASE_URL||Date.now()-updated<60000)return
 if(request)return request
 // Resolve polygons on the device. Never send the selected coordinates.
 // A public read needs neither an auth session nor the Cloud SDK.
 const endpoint=import.meta.env.VITE_SUPABASE_URL+'/rest/v1/plop_styles?state=neq.pending&order=changed.desc'
 request=fetch(endpoint,{headers:{apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY},
  signal:AbortSignal.timeout(2200),credentials:'omit',referrerPolicy:'no-referrer'}).then(async response=>{
  if(!response.ok)return
  const rows=await response.json()
  published=rows.map(r=>({...r,design:regionalDesign(r)})).filter(r=>r.design)
  updated=Date.now()
 }).catch(()=>{}).finally(()=>{request=null})
 return request
}
