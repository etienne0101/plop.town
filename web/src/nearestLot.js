// The lot whose centre is closest to a point, without visiting the whole map.
// Survey lots only move on a corner adjustment and free lots only change on a
// sync, so both are filed once in square bins. A search walks outward ring by
// ring and stops when no farther ring can hold a closer centre.
const size=2,reach=48,width=2*reach+1
const cell=v=>Math.max(-reach,Math.min(reach,Math.floor(v/size)))

export function nearestLots(lots){
 let base,survey,added
 function file(from,to){
  const bins=new Map()
  for(let i=from;i<to;i++){
   const l=lots[i]
   if(!l||l.empty)continue
   const k=cell(l.x)+width*cell(l.z),list=bins.get(k)
   if(list)list.push(l);else bins.set(k,[l])
  }
  return bins
 }
 function find(x,z,accept){
  // While the survey is being assembled its lots are not filed yet.
  survey??=file(0,base??lots.length)
  added??=base==null?new Map():file(base,lots.length)
  const u=cell(x),v=cell(z)
  let min=Infinity,id=-1
  const visit=k=>{
   for(const bins of [survey,added]){
    const list=bins.get(k)
    if(!list)continue
    for(const l of list){
     const d=(x-l.x)**2+(z-l.z)**2
     if((d<min||d===min&&l.i<id)&&(!accept||accept(l))){min=d;id=l.i}
    }
   }
  }
  for(let r=0;r<=2*reach;r++){
   if(r>1&&min<=((r-1)*size)**2)break
   for(let a=Math.max(-reach,u-r);a<=Math.min(reach,u+r);a++){
    if(Math.abs(a-u)===r)for(let b=Math.max(-reach,v-r);b<=Math.min(reach,v+r);b++)visit(a+width*b)
    else{
     if(v-r>=-reach)visit(a+width*(v-r))
     if(r&&v+r<=reach)visit(a+width*(v+r))
    }
   }
  }
  return id
 }
 return {find,
  // Survey lots end here: everything filed later was drawn by the player.
  settle(){base=lots.length;survey=added=undefined},
  moved(){survey=undefined},
  synced(){added=undefined}}
}
