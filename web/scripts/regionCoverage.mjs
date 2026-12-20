// Supplement the workshop map only. Preserve the finer gameplay regions.
// Source (public domain) https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/
// node scripts/regionCoverage.mjs ne_50m_admin_0_countries.geojson
import {readFileSync,writeFileSync} from 'node:fs'
const covered=new Set(JSON.parse(readFileSync('public/regions.json')).map(([code])=>code.split('-')[0]))
const rings=[]
function encode(points){
 let str=''
 const last=[0,0]
 for(const point of points)for(let i=0;i<2;i++){
  const v=Math.round(point[i]*1000),d=v-last[i]
  last[i]=v
  let n=d<<1^d>>31
  while(n>=32){str+=String.fromCharCode(95+(n&31));n>>>=5}
  str+=String.fromCharCode(63+n)
 }
 return str
}
for(const {geometry:g,properties:p} of JSON.parse(readFileSync(process.argv[2])).features){
 if(covered.has(p.ISO_A2)||p.ISO_A2==='AQ')continue
 for(const [ring] of g.type==='MultiPolygon'?g.coordinates:[g.coordinates])rings.push(encode(ring))
}
writeFileSync('public/region-coverage.json',JSON.stringify(rings))
