import {gardens,monuments} from './zones.js'
import {canGrowVines} from './biomes.js'

// Preserve the first five keyboard shortcuts. Zone variants share their
// underlying catalogue entry, even when displayed in different tabs.
export const categories={buildings:'Bâtir',ways:'Voirie',shops:'Commerces',garden:'Jardins',monument:'Monuments',farms:'Agriculture',services:'Services',industry:'Production',canals:'Canaux'}
const lists={
 buildings:['home','manor','castle','fortress','wall'],
 ways:['path','pedestrian','avenue','roman','cycleway','boulevard','bridge','quay','port','marina'],
 shops:['market','grocer','bakery','pastry','butcher','cheese','cellar','cafe','restaurant','bar','jeweler','brothel','fence'],
 services:['doctor','school','library','college','playhouse','parish','abbey','post','bank','notary'],
 garden:['wild','formal','flowerDeck','woodDeck'],
 farms:['crops','vegetable','pasture','vineyard'],
 industry:['saw','quarry','kiln','paper','iron','gold','brewery','distillery'],
 canals:['ditch','leat','smallCanal','canal','grandCanal'],
 monument:Object.keys(monuments)
}
export const toolId=k=>gardens[k]?'garden':monuments[k]?'monument':k
export const categoryOf=k=>Object.keys(lists).find(t=>lists[t].includes(k))??k
// Artistic catalogue defaults only. Unmapped sites and unlocked items
// still allow personal choices outside these broad regional families.
const churchRegions=new Set('FR IT DE CH AT BE ES PT IE GB LU NL LI AD SM VA MC PL SK CZ SI HR HU RO MD BG GR CY MT DK SE NO FI IS FO UA RU BY EE LV LT RS ME MK GE AM CA US MX PE CL AR UY BO PY BR CO VE CR CU DO SV GT HT HN NI PA EC BZ PH AU NZ ZA ET KE UG GH CD AO'.split(' '))
export function toolsFor(tab,c,catalog){
 const country=c.code?.split('-')[0]
 return lists[tab].filter(k=>{
  const item=catalog[toolId(k)]
  if(!item?.enabled)return false
  if(k==='vineyard')return canGrowVines(c)
  if(item.open)return true
  if(k==='parish'||k==='abbey')return !country||churchRegions.has(country)
  return true
 })
}
