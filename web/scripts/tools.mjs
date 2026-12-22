import {categoryOf} from '../src/toolbox.js'
// Click a construction control the way a player reaches it: the category
// brings the list back, and the options sit on the chosen tool.
export const player=page=>async id=>{
 const button=page.locator('[data-act="'+id+'"]:visible').first(),[kind,tool]=id.split(':')
 if(!await button.count()){
  const listed=kind==='choose'?tool:kind==='span'?'bridge':kind==='variant'?tool:''
  const way=listed?'[data-act="'+categoryOf(listed)+'"]':'#dock .items .gold'
  if(await page.locator(way).count())await page.locator(way).first().click({timeout:3000})
 }
 await button.click({timeout:3000})
}
