// Keep only changed lots, never copies of the elevation map. Restore the
// contents of cells in place because the renderer keeps that reference.
export function edits(c){
 const past=[],future=[]
 let before,lot,intermediate,tunnel,restore
 // A single home edit cannot change neighbours, zones or free-drawn corners.
 const subset=obj=>lot==null?obj??{}:Object.fromEntries((Array.isArray(lot)?lot:[lot]).map(i=>[i,obj?.[i]??null]))
 const snapshot=()=>structuredClone({
  cells:subset(c.cells),
  free:subset(c.free?.lots),corners:lot==null?c.corners??{}:{},zones:lot==null?c.zones??{}:{},squares:lot==null?c.squares??{}:{},canals:lot==null?c.canals??{}:{},yards:lot==null?c.yards??{}:{},
  stock:c.stock,pop:c.pop,style:c.style
 })
 function begin(i,raw,proposal){
  if(before)return
  tunnel=proposal
  lot=raw?[...new Set([...i,...Object.keys(raw.patch).map(Number)])]:i
  before=snapshot()
  if(raw){
   intermediate=structuredClone(before)
   Object.assign(intermediate.cells,structuredClone(raw.patch))
   Object.assign(intermediate.free,structuredClone(raw.lots))
   raw.quote.cost.forEach((v,j)=>intermediate.stock[j]-=v)
  }
 }
 function end(){
  if(!before)return
  const after=snapshot()
  if(intermediate&&JSON.stringify(after)!==JSON.stringify(before)){
   record(before,structuredClone(intermediate))
   before=intermediate
  }
  record(before,after)
  intermediate=before=null
 }
 function record(before,after){
  for(const type of ['cells','zones','corners','free','squares','yards','canals']){
   for(const k of new Set([...Object.keys(before[type]),...Object.keys(after[type])])){
    if(JSON.stringify(before[type][k])===JSON.stringify(after[type][k])){
     delete before[type][k];delete after[type][k]
    }else{
     before[type][k]??=null;after[type][k]??=null
    }
   }
  }
  if(Object.keys(before.free).length||Object.keys(before.corners).length||Object.keys(before.squares).length||Object.keys(before.yards).length||Object.keys(before.canals).length||Object.keys(before.cells).length||Object.keys(before.zones).length||before.style!==after.style){
   past.push({before,after,tunnel});future.length=0
   if(past.length>60)past.shift()
  }
 }
 function move(redo=false){
  end()
  const entry=(redo?future:past).pop()
  restore=redo?null:entry?.tunnel
  if(!entry)return false
  const state=structuredClone(redo?entry.after:entry.before)
  c.zones??={};c.corners??={};c.squares??={};c.yards??={}
  // Tables of the waterways live as long as their list: always replace it.
  c.canals={...c.canals}
  for(const type of ['cells','zones','corners','free','squares','yards','canals'])for(const [key,value] of Object.entries(state[type])){
   const target=type==='free'?(c.free??={v:1,lots:{}}).lots:c[type]
   if(value!=null)target[key]=value
   else delete target[key]
  }
  if(c.free&&!Object.keys(c.free.lots).length)delete c.free
  if(!Object.keys(c.canals).length)delete c.canals
  c.stock=state.stock;c.pop=state.pop;c.style=state.style
  ;(redo?past:future).push(entry)
  return true
 }
 // Deleting a style must not discard unrelated construction history, or
 // allow undo to restore a reference missing from the exported library.
 function forgetStyle(id,fallback){
  for(const stack of [past,future])for(let i=stack.length-1;i>=0;i--){
   const {before,after}=stack[i]
   if(before.style!==id&&after.style!==id)continue
   for(const state of [before,after])if(state.style===id)state.style=fallback
   if(before.style===after.style&&['cells','corners','zones','free','squares','yards','canals'].every(k=>!Object.keys(before[k]??{}).length))stack.splice(i,1)
  }
 }
 return {begin,end,move,forgetStyle,get restore(){return restore},clear(){past.length=future.length=0;intermediate=before=null}}
}
