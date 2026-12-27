// Only keep an approximate climate reference for the largest polygon per code.
import {readFileSync,writeFileSync} from 'node:fs'
const regions=new Map()
for(const [code,w,s,e,n] of JSON.parse(readFileSync(new URL('../public/regions.json',import.meta.url)))){
 const area=(e-w)*(n-s)
 if((regions.get(code)?.area??-1)<area)regions.set(code,{area,point:[+( (w+e)/2 ).toFixed(2),+( (s+n)/2 ).toFixed(2)]})
}
// Add a representative centre for countries outside the bundled fine data.
const known=new Set([...regions.keys()].map(code=>code.split('-')[0]))
for(const [code,w,s,e,n,,point] of JSON.parse(readFileSync(new URL('../public/architecture-countries.json',import.meta.url))).countries){
 if(known.has(code))continue
 const area=(e-w)*(n-s)
 if((regions.get(code)?.area??-1)<area)regions.set(code,{area,point})
}
writeFileSync(new URL('../src/localRegions.json',import.meta.url),JSON.stringify(Object.fromEntries([...regions].sort().map(([id,r])=>[id,r.point])))+'\n')
