import {preferences} from './resume.js'
import base from './globeStyle.json' with {type:'json'}

export const keySlot='mapzero.maptiler.public'

// Existing deployments pass a style URL. Only its public key is needed.
export function atlasKey(value){
 let key=value?.trim()
 if(key?.startsWith('https://')){
  try{
   const url=new URL(key)
   if(url.origin!=='https://api.maptiler.com')return null
   key=url.searchParams.get('key')
  }catch{return null}
 }
 return /^[a-zA-Z0-9_-]{8,128}$/.test(key||'')?key:null
}

export function configuredStyle(){
 const key=atlasKey(preferences.getItem(keySlot))||atlasKey(import.meta.env.VITE_MAPTILER_STYLE)
 return key?personalStyle(key):null
}

export function personalStyle(key){
 const url=id=>'https://api.maptiler.com/tiles/'+id+'/tiles.json?key='+encodeURIComponent(key)
 // The globe edits paints and adds sources. Keep the export immutable.
 return {...structuredClone(base),sources:{
  contours:{url:url('contours-v2'),type:'vector'},
  maptiler_planet_v4:{url:url('v4'),type:'vector'},
  terrain_rgb:{url:url('terrain-rgb-v2'),type:'raster-dem'}
 }}
}
