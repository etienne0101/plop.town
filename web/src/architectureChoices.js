// A preference for future constructions only. Neither the town base style nor
// a previously placed cell is rewritten when the player changes this list.
import {recommendedFor,styles} from './styles.js'
import {baseStyle} from './localStyles.js'
const valid=id=>typeof id==='string'&&Object.hasOwn(styles,id)
export const defaultChoices=camp=>{
 const base=baseStyle(camp),regional=recommendedFor(camp)
 return [...new Set([...(valid(base)?[base]:[]),...regional])]
}
export const cleanChoices=ids=>Array.isArray(ids)?[...new Set(ids.filter(valid))]:[]
export const chosenStyles=camp=>{
 const saved=cleanChoices(camp.architectureChoices)
 return saved.length?saved:defaultChoices(camp)
}
export const customChoices=camp=>cleanChoices(camp.architectureChoices).length>0
export const initialConstructionStyle=camp=>{
 const base=baseStyle(camp)
 if(!camp.architectureChoices?.length)return base
 const choices=cleanChoices(camp.architectureChoices)
 return !choices.length||choices.includes(base)?base:choices[0]
}
export function setChoices(camp,ids){
 const next=cleanChoices(ids)
 if(!next.length)return false
 const defaults=defaultChoices(camp)
 if(next.length===defaults.length&&defaults.every(id=>next.includes(id)))delete camp.architectureChoices
 else camp.architectureChoices=next
 return true
}

// Keep published regional defaults and custom designs beyond the built-in
// recommendation cap. An explicit reduced list overrides built-in offers,
// but never hides custom designs or rewrites the town's existing base.
export function exposedStyles(camp,candidates,publishedIds=[]){
 const selected=new Set(chosenStyles(camp)),explicit=customChoices(camp),base=baseStyle(camp),published=new Set(publishedIds)
 return candidates.filter(d=>!valid(d.id)||selected.has(d.id)||!explicit&&(d.id===base||published.has(d.id)))
}
