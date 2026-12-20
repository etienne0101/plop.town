// IGN BD TOPO, Open Licence 2.0, December 2026. See scripts/deuxMers.py.
// Only the engineered channels and lower Garonne use fixed centre lines.
// Sea passages, harbours, the lagoon and estuary still require a wet path.
export function readCorridor(buffer){
 const view=new DataView(buffer)
 let offset=0
 function line(){
  const count=view.getUint16(offset,true)
  let x=view.getInt32(offset+2,true),y=view.getInt32(offset+6,true)
  offset+=10
  const points=[[x/1e6,y/1e6]]
  for(let i=1;i<count;i++){
   x+=view.getInt16(offset,true);y+=view.getInt16(offset+2,true)
   offset+=4;points.push([x/1e6,y/1e6])
  }
  return points
 }
 return [line(),line()]
}

export async function crossFrance(med,atlantic,trace){
 const response=await fetch(new URL('./deuxMers.bin',import.meta.url))
 if(!response.ok)throw Error('Carte indisponible. Réessaie une fois l’atlas chargé.')
 const [sete,canals]=readCorridor(await response.arrayBuffer())
 const path=[]
 async function join(a,b){
  const reach=await trace(a,b)
  for(const point of reach.path)path.push(point)
 }
 await join(med,sete[0])
 path.push(...sete.slice(1,-1))
 await join(sete.at(-1),canals[0])
 path.push(...canals.slice(1,-1))
 const mouth=[-1.30,45.63]
 await join(canals.at(-1),mouth)
 if(atlantic[1]>48.45&&atlantic[0]<-2.7){
  // Islets vanish at ocean survey scale. Approach the north coast locally.
  const offshore=[atlantic[0],Math.max(48.78,atlantic[1]+.095)]
  await join(mouth,offshore)
  await join(offshore,atlantic)
 }else await join(mouth,atlantic)
 return path
}
