import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate'
import {validDesigns} from './designs.js'

export function packGame(text){
 const {designs,...game}=JSON.parse(text)
 if(!validDesigns(designs))throw Error('Invalid style library')
 const files={'game.json':strToU8(JSON.stringify(game))}
 for(const {areas,...style} of designs){
  files['styles/'+style.id+'.json']=strToU8(JSON.stringify(style))
  files['styles/'+style.id+'.geojson']=strToU8(JSON.stringify(areas))
 }
 // Store without compression so archive reads are bounded by file size.
 return zipSync(files,{level:0})
}
export function unpackGame(bytes){
 if(bytes.length>32*1024*1024)throw Error('Archive too large')
 const names=new Set()
 let total=0
 const files=unzipSync(bytes,{filter:entry=>{
  const {name,size,originalSize,compression}=entry
  total+=size
  if(compression!==0||originalSize!==size||total>bytes.length||names.size>200||names.has(name)||
    name!=='game.json'&&!/^styles\/custom-[a-f0-9-]{36}\.(geojson|json)$/.test(name))throw Error('Invalid archive entry')
  names.add(name)
  return true
 }})
 const read=name=>JSON.parse(strFromU8(files[name]))
 const game=read('game.json')
 const styles=[...names].filter(n=>n.startsWith('styles/')&&n.endsWith('.json'))
 game.designs=styles.map(name=>{
  const d=read(name)
  if(name!=='styles/'+d.id+'.json')throw Error('Invalid style filename')
  return {...d,areas:read(name.slice(0,-5)+'.geojson')}
 })
 if(names.size!==1+2*styles.length||!validDesigns(game.designs))throw Error('Invalid style library')
 return JSON.stringify(game)
}
