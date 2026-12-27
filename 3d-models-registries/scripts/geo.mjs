// Maps and game suggestions share the repaired, versioned contours and the
// same ranking function. Region polygons show ranked alternatives; smaller
// city catchments are illustrative overlays, not claims of historical limits.
import {load,put,folder,root,web,json} from './lib/registry.mjs'
const circle=(lon,lat,km)=>Array.from({length:49},(_,i)=>{const a=i/48*Math.PI*2;return [+(lon+km/111.2/Math.cos(lat*Math.PI/180)*Math.cos(a)).toFixed(4),+(lat+km/111.2*Math.sin(a)).toFixed(4)]})
export const names=()=>{const n=json(root+'architecture/region-names.json'),en=new Intl.DisplayNames(['en'],{type:'region'}),fr=new Intl.DisplayNames(['fr'],{type:'region'});return code=>n[code]??(/^[A-Z]{2}$/.test(code)?[en.of(code),fr.of(code)]:[code,code])}
export async function places(){
 const {recommended,ring,regionalCountry}=await import(web+'src/styles.js'),{fine}=json(web+'public/architecture-regions.json'),{countries}=json(web+'public/architecture-countries.json'),found=new Map()
 const covered=new Set(fine.map(([code])=>regionalCountry(code)))
 // The coarser country outlines supplement missing countries. Countries with
 // detailed subdivisions already have their own polygons in the catalogue.
 const rows=[...fine,...countries.filter(([code])=>!covered.has(code))]
 for(const [code,,,,,encoded,center] of rows){
  const xy=ring(encoded),p=[];for(let i=0;i<xy.length;i+=2)p.push([xy[i],xy[i+1]])
  if(p[0].join()!==p.at(-1).join())p.push(p[0])
  const styles=recommended(code,center[1],center[0]),id=styles[0]
  let place=found.get(code)
  if(!place){place={code,center,styles,parts:new Map(),coverage:new Map()};found.set(code,place)}
  // Rows are sorted by area, so the largest island/mainland determines the
  // summary. Every ring keeps its own style list for latitude-sensitive cases.
  place.center=center;place.styles=styles
  if(!place.parts.has(id))place.parts.set(id,[])
  place.parts.get(id).push(p)
  for(const [rank,style] of styles.entries()){
   const key=style+':'+rank
   if(!place.coverage.has(key))place.coverage.set(key,[])
   place.coverage.get(key).push(p)
  }
 }
 return found
}
export async function geo(styles=load(),where){
 where??=await places();const name=names();let changed=0
 const {recommended,locate}=await import(web+'src/styles.js'),{fine}=json(web+'public/architecture-regions.json'),{countries}=json(web+'public/architecture-countries.json')
 const cityCode=(x,y)=>locate([x,y],fine,0)||locate([x,y],countries,0)||locate([x,y],fine)||locate([x,y],countries)
 const cities=styles.flatMap(s=>s.where.cities.map(c=>({...c,styles:recommended(cityCode(c.lon,c.lat),c.lat,c.lon)})))
 const montreal={name:'Greater Montréal',styles:recommended('CA-QC',45.5,-73.6),geometry:{type:'Polygon',coordinates:[[[-74.1,45.35],[-73.3,45.35],[-73.3,45.76],[-74.1,45.76],[-74.1,45.35]]]}}
 for(const s of styles){
  const look={fill:s.build.wall,'fill-opacity':.6,stroke:s.build.trim,'stroke-width':1},features=[]
  for(const [code,p] of where)for(const [key,rings] of p.coverage){
   const [id,rank]=key.split(':')
   if(id!==s.id)continue
   features.push({type:'Feature',properties:{style:s.id,code,name:name(code)[0],nom:name(code)[1],rank:+rank+1,role:rank==='0'?(id==='local'?'fallback':'default'):'alternative',...look},geometry:{type:'MultiPolygon',coordinates:rings.map(r=>[r])}})
  }
  for(const c of cities){const rank=c.styles.indexOf(s.id);if(rank<0)continue;features.push({type:'Feature',properties:{style:s.id,name:c.name,radius_km:c.km,rank:rank+1,role:'city',...look},geometry:{type:'Polygon',coordinates:[circle(c.lon,c.lat,c.km)]}})}
  const rank=montreal.styles.indexOf(s.id);if(rank>=0)features.push({type:'Feature',properties:{style:s.id,name:montreal.name,rank:rank+1,role:'city',...look},geometry:montreal.geometry})
  changed+=put(folder(s.id)+s.id+'.geojson','{"type":"FeatureCollection","features":[\n'+features.map(f=>JSON.stringify(f)).join(',\n')+'\n]}\n')
 }
 // A lightweight geographic overview of the default regions (not all
 // overlapping alternatives). Source shells are already projected lon/lat.
 const paths=[]
 for(const p of where.values())for(const [id,rings] of p.parts){
  const color=id==='local'?'#b9b9b2':styles.find(s=>s.id===id).build.wall
  const path=rings.map(r=>'M'+r.map(([x,y])=>[(x+180).toFixed(2),(90-y).toFixed(2)].join(',')).join('L')+'Z').join('')
  paths.push('<path fill="'+color+'" stroke="#6f777b" stroke-width=".05" d="'+path+'"/>')
 }
 put(root+'architecture/coverage.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 180" role="img"><title>Architecture regional recommendations, gray for neutral fallback</title><rect width="360" height="180" fill="#dce9ed"/>'+paths.join('')+'</svg>\n')
 return changed
}
