// Run after Vite has written every asset. Never benchmark a player's browser.
import {execFileSync} from 'node:child_process'
import {writeFileSync,readFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {buildSize,limits} from './size.mjs'

const script=fileURLToPath(new URL('./memory.mjs',import.meta.url))
function sample(){
 const result=execFileSync(process.execPath,['--expose-gc',script,'18','24','--json'],{encoding:'utf8'})
 const {cells,retained,ms}=JSON.parse(result)
 if(![cells,retained,ms].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid benchmark')
 return {cells,retained,ms}
}
sample() // Warm up filesystem caches, outside the five trials.
const runs=Array.from({length:5},sample)
if(!runs.every(r=>r.cells===runs[0].cells))throw Error('Inconsistent benchmark scene')
const mean=k=>runs.reduce((total,r)=>total+r[k],0)/runs.length
const history=existsSync('.benchmark-history.json')?JSON.parse(readFileSync('.benchmark-history.json')):[]
const {audio,maxClip}=buildSize('dist')
const report={audio,maxClip,history,date:new Date().toISOString(),platform:process.platform,arch:process.arch,node:process.version,
 cells:runs[0].cells,ms:+mean('ms').toFixed(1),retained:Math.round(mean('retained')),runs,limits}
const path='dist/measurements.json'
// Reserve a fixed length for the report so the total includes its own bytes.
// Gzip totals are shown to the nearest kB.
const reserved=JSON.stringify(history).length+1024
function write(raw,compressed,js){
 const json=JSON.stringify({...report,raw,compressed,js,total:raw+audio})
 if(json.length>reserved)throw Error('Report too long')
 writeFileSync(path,json.padEnd(reserved))
}
write(0,0,0)
const {raw,compressed,js}=buildSize('dist')
write(raw,compressed,js)
write(raw,Math.round(buildSize('dist').compressed/1000)*1000,js)
console.log('Five dense town runs',report.ms,'ms',report.retained,'bytes retained',raw,'game bytes',audio,'on-demand audio bytes')
