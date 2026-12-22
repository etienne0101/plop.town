import en from './en.json' with {type:'json'}

import {language} from './labels.js'
export {language}
const escapePattern=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
// These French words are also ordinary English words. Only translate them as
// a label or a quantity, so "Sign in or create" never becomes "Sign in gold create".
const end='(?=\\s*(?:$|[,.;:·/)]))'
const homographs={Or:'Or'+end,or:'(?<=\\d\\s)or'+end,Route:'Route'+end}
const phrases=Object.keys(en).sort((a,b)=>b.length-a.length).map(key=>homographs[key]??escapePattern(key))
const pattern=new RegExp('(?<!\\p{L})(?:'+phrases.join('|')+')(?!\\p{L})','gu')
export const translate=s=>language==='fr'?s:s.replace(pattern,key=>en[key])

// The HUD is rebuilt from HTML fragments. Keep the model, form values,
// map labels and saved catalogue in their original language.
export function localize(game){
 document.documentElement.lang=language
 if(language==='fr')return
 const attributes=['title','aria-label','placeholder','alt']
 const seen=new WeakMap()
 let names=[],protectedNames
 function refresh(){
  const next=game.camps.map(c=>c.name).filter(Boolean)
  if(next.length===names.length&&next.every((s,i)=>s===names[i]))return
  names=next
  protectedNames=names.length?new RegExp('('+names.map(name=>'(?<!\\p{L})'+escapePattern(name)+'(?!\\p{L})').join('|')+')','gu'):null
 }
 function label(s){
  if(!s||!/[a-zÀ-ÿ]/i.test(s))return s
  return protectedNames?s.split(protectedNames).map((part,i)=>i%2?part:translate(part)).join(''):translate(s)
 }
 function visit(node,attr){
  if(node.nodeType===3){
   if(seen.get(node)===node.data)return
   const value=label(node.data)
   if(value!==node.data)node.data=value
   seen.set(node,value)
  }else if(node.nodeType===1){
   if(node.matches('script,style,svg,textarea,canvas,#map,[translate=no]'))return
   if(node.tagName==='OPTION'&&!node.hasAttribute('value'))node.value=node.value
   for(const key of attr?[attr]:attributes){
    const old=node.getAttribute(key),value=label(old)
    if(old!==value)node.setAttribute(key,value)
   }
   if(!attr)for(const child of node.childNodes)visit(child)
  }
 }
 refresh()
 visit(document.body)
 const map=document.getElementById('map')
 const observer=new MutationObserver(records=>{
  records=records.filter(r=>!map?.contains(r.target))
  if(records.every(r=>r.type==='childList'&&r.addedNodes.length===1&&r.addedNodes[0].nodeType===3&&!/[a-zÀ-ÿ]/i.test(r.addedNodes[0].data)))return
  refresh()
  for(const r of records){
   if(r.type==='childList'){
    for(const n of r.addedNodes){
     visit(n)
    }
   }
   else visit(r.target,r.attributeName)
  }
  observer.takeRecords()
 })
 const options={subtree:true,childList:true,characterData:true,attributeFilter:attributes}
 observer.observe(document.body,options)
}
