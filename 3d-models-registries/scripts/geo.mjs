// One GeoJSON per style: the regions and cities where the game proposes it.
// The answer comes from the game itself, so maps and towns always agree.
import {load,put,folder,root,web,json,outlines} from './lib/registry.mjs'
const round=v=>+v.toFixed(2)
const area=r=>{let a=0;for(let i=1;i<r.length;i++)a+=r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1];return a/2}
const circle=(lon,lat,km)=>Array.from({length:25},(_,i)=>{const a=i/24*Math.PI*2;return [round(lon+km/111.2/Math.cos(lat*Math.PI/180)*Math.cos(a)),round(lat+km/111.2*Math.sin(a))]})
export const names=()=>{const n=json(root+'architecture/region-names.json'),en=new Intl.DisplayNames(['en'],{type:'region'}),fr=new Intl.DisplayNames(['fr'],{type:'region'});return code=>n[code]??(/^[A-Z]{2}$/.test(code)?[en.of(code),fr.of(code)]:[code,code])}
export async function places(){
 const {options,era}=await import(web+'src/styles.js'),{areas}=await import(web+'src/registry.js'),centres=json(web+'src/localRegions.json'),found=new Map()
 const pick=(code,lon,lat)=>{const list=options(code,lat,lon,era),country=code.split('-')[0];return areas.third[code]||areas.third[country]||areas.third[country+'-*']||areas.fresh[code]||areas.fresh[country]||areas.fresh[country+'-*']?list:options(code,lat,lon,1)}
 for(const [code,rings] of outlines()){
  const [lon,lat]=centres[code],parts=new Map()
  for(const ring of rings){
   const p=ring.map(([x,y])=>[round(x),round(y)]).filter((q,i,a)=>!i||q.join()!==a[i-1].join());if(p.length<4)continue
   // Islands may differ from the mainland, as in Japan.
   const c=ring.reduce((a,q)=>[a[0]+q[0]/ring.length,a[1]+q[1]/ring.length],[0,0]),id=pick(code,...(code==='JP'?c:[lon,lat]))[0]
   if(!parts.has(id))parts.set(id,[]);parts.get(id).push(area(p)<0?p.reverse():p)
  }
  found.set(code,{code,center:[lon,lat],styles:pick(code,lon,lat),parts})
 }
 return found
}
export async function geo(styles=load(),where){
 where??=await places();const name=names();let changed=0
 for(const s of styles){
  const look={fill:s.build.wall,'fill-opacity':.6,stroke:s.build.trim,'stroke-width':1},features=[]
  for(const [code,p] of where)if(p.parts.has(s.id))features.push({type:'Feature',properties:{style:s.id,code,name:name(code)[0],nom:name(code)[1],...look},geometry:{type:'MultiPolygon',coordinates:p.parts.get(s.id).map(r=>[r])}})
  for(const c of s.where.cities)features.push({type:'Feature',properties:{style:s.id,name:c.name,radius_km:c.km,...look},geometry:{type:'Polygon',coordinates:[circle(c.lon,c.lat,c.km)]}})
  if(['montreal','plateau'].includes(s.id))features.push({type:'Feature',properties:{style:s.id,name:'Greater Montréal',role:s.id==='plateau'?'alternative':'default',...look},geometry:{type:'Polygon',coordinates:[[[-74.1,45.35],[-73.3,45.35],[-73.3,45.76],[-74.1,45.76],[-74.1,45.35]]]}})
  if(s.id==='savanna')features.push({type:'Feature',properties:{style:s.id,name:'Savanna and semi-arid climates of Africa, where no outline says otherwise',...look},geometry:{type:'Polygon',coordinates:[[[-18,-25],[45,-25],[45,17],[-18,17],[-18,-25]]]}})
  // A style that is nowhere the first choice shows where players may pick it.
  if(!features.length)for(const [code,p] of where)if(p.styles.includes(s.id))features.push({type:'Feature',properties:{style:s.id,code,name:name(code)[0],role:'alternative',...look},geometry:{type:'MultiPolygon',coordinates:[...p.parts.values()].flat().map(r=>[r])}})
  changed+=put(folder(s.id)+s.id+'.geojson','{"type":"FeatureCollection","features":[\n'+features.map(f=>JSON.stringify(f)).join(',\n')+'\n]}\n')
 }
 return changed
}
