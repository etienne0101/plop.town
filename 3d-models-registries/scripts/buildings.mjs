// Draws the buildings registry with the game's own menu drawings: each one
// in the style named in buildings/registry.json, over a shared card.
import {root,web,json,put} from './lib/registry.mjs'
export const groups={homes:'Homes and strongholds',monuments:'Monuments',shops:'Shops',services:'Services',workshops:'Workshops',waterfront:'Waterfront',farms:'Farms',gardens:'Gardens'}
export async function buildings(){
 const {preview,lookOf}=await import(web+'src/previews.js'),{styles}=await import(web+'src/styles.js'),list=json(root+'buildings/registry.json');let n=0
 for(const [id,[,en,,,,style]] of Object.entries(list)){
  const svg=preview(id,lookOf(styles[style],[3,47])).replace('<svg class="vista" aria-hidden="true"','<svg xmlns="http://www.w3.org/2000/svg" width="480" height="304" role="img"').replace('>','><title>'+en+'</title><rect width="120" height="76" fill="#fbf7ec"/>')
  n+=put(root+`buildings/${id}.svg`,svg+'\n')
 }
 return n
}
