// Preserve the previous build before Vite clears dist. Clean release
// runners inherit the most recent published series from the public site.
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
const rows=new Map()
function add(row){
 const {date,platform,arch,node,cells,ms,retained,raw,compressed,js}=row
 if(![cells,ms,retained,raw,compressed,js].every(x=>Number.isFinite(x)&&x>0))return
 if(![platform,arch,node].every(x=>typeof x==='string'&&/^[\w.-]{1,30}$/.test(x)))return
 if(typeof date!=='string'||!Number.isFinite(Date.parse(date)))return
 const audio=Number.isFinite(row.audio)&&row.audio>=0?row.audio:0
 rows.set(date,{date,platform,arch,node,cells,ms,retained,raw,compressed,js,audio,total:raw+audio})
}
function merge(report){
 for(const row of report.history??[])add(row)
 if(report.runs?.length===5)add(report)
}
const file='.benchmark-history.json'
if(existsSync(file))for(const row of JSON.parse(readFileSync(file)))add(row)
if(existsSync('dist/measurements.json'))merge(JSON.parse(readFileSync('dist/measurements.json')))
if(process.env.CI||process.env.CF_PAGES||process.env.WORKERS_CI||process.env.PLOP_RELEASE){
 try{
  const res=await fetch('https://plop.town/measurements.json',{signal:AbortSignal.timeout(5000)})
  if(res.ok)merge(await res.json())
 }catch{console.warn('Published benchmark history unavailable. Using local records.')}
}
writeFileSync(file,JSON.stringify([...rows.values()].sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)).slice(-24)))
