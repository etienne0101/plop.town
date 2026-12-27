// Palettes are artistic interpretations of vernacular building families.
// They come from the architecture registry (3d-models-registries): change a
// style.json there and compile, never this file.
import {climate} from './biomes.js'
import {palette,areas,cities,alternatives} from './registry.js'
export const styles=Object.fromEntries(Object.entries(palette).map(([id,style])=>[id,{id,...style}]))
// Plexes keep their garden stairs inside the plot. Behind their yards runs a
// back lane, wide enough for a cart.
for(const id of ['montreal','plateau'])styles[id].garden={front:0,back:.72,alley:.36}
// Decode only polygons intersecting the requested point. Older
// cached copies of the region file still contain coordinate arrays.
export function ring(encoded){
 if(typeof encoded!=='string')return encoded
 const p=[],axes=[0,0]
 let value=0,shift=0
 for(let i=0;i<encoded.length;i++){
  const v=encoded.charCodeAt(i)-63
  value|=(v&31)<<shift
  if(v>=32){shift+=5;continue}
  const k=p.length%2
  axes[k]+=(value>>>1)^-(value&1)
  p.push(axes[k]/1000)
  value=shift=0
 }
 return p
}
export function locate([x,y],regions){
 let nearest=.055**2,key=''
 for(const [id,l,b,r,t,encoded] of regions){
  if(x<l-.06||x>r+.06||y<b-.06||y>t+.06)continue
  const p=ring(encoded)
  let inside=false
  for(let i=2;i<p.length;i+=2){
   const a=p[i-2],v=p[i-1],dx=p[i]-a,dy=p[i+1]-v
   if((v>y)!==(p[i+1]>y)&&x<a+dx*(y-v)/dy)inside=!inside
   const u=Math.max(0,Math.min(1,((x-a)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)))
   const d=(x-a-u*dx)**2+(y-v-u*dy)**2
   if(d<nearest){nearest=d;key=id}
  }
  if(inside)return id
 }
 return key
}
// Towns founded before the registry keep the reference they had: only newer
// ones look up its cities and later styles.
export const era=3
const book=(table,code,country)=>table[code]??table[country]??table[country+'-*']
function nearby(lat,lon){
 let best,least=1
 for(const [id,x,y,km] of cities){
  const d=Math.hypot((lon-x)*Math.cos(y*Math.PI/180),lat-y)*111.2/km
  if(d<least){least=d;best=id}
 }
 return best
}
// A site that is still a proposal has no cells yet and counts as new.
export const optionsOf=c=>options(c.code,c.center?.[1],c.center?.[0],c.cells?c.era??1:era)
export function options(code='',lat=0,lon,age=era){
 const [country]=code.split('-')
 const legacy=book(areas.old,code,country),fresh=age>=2?(Number.isFinite(lon)?nearby(lat,lon):undefined)??book(areas.fresh,code,country):undefined
 const newest=age>=3?book(areas.third,code,country):undefined
 if(newest)return choicesFor(newest,legacy,lat)
 let id=fresh??legacy
 if(!id&&lon>=-18&&lon<=45){
  const biome=climate(lon,lat)
  // Include the northern coast if the regional outlines are offline.
  const coast=!country&&lat>=28&&lat<37.3&&lon>=-10&&lon<35&&(lat<35.8||lon>=-2&&lon<=11)
  if(coast||lat>=17&&lat<=34&&biome==='desert')id='maghreb'
  else if(biome==='savanna'||biome==='semiarid')id='savanna'
 }
 if(fresh)return choicesFor(fresh,legacy,lat)
 if(country==='GB'&&lat>55)id='breton'
 // Montréal and its suburbs keep their rows of plexes.
 if(id==='quebec'&&lon>-74.1&&lon<-73.3&&lat>45.35&&lat<45.76)id='montreal'
 // Japan: tin roofs in snowy Hokkaido, red tiles in the Ryukyu islands.
 if(country==='JP')id=lat>41.35?'hokkaido':lat<28.6?'okinawa':'jp'
 id??=Math.abs(lat)>50?'cabin':'local'
 return choicesFor(id,null,lat,country)
}
function choicesFor(id,legacy,lat,country){
 const kin=country?[...new Set(Object.entries(areas.old).filter(([k])=>k.startsWith(country+'-')).map(([,v])=>v))]:[]
 const extras=alternatives[id]??[...kin,'local',Math.abs(lat)>45?'east':'provence']
 return [...new Set([id,...extras,...(legacy?[legacy]:[])])].slice(0,styles[id]?.since===3?6:legacy||['loire','quebec','montreal','plateau'].includes(id)?4:3)
}
// A newer style may borrow the façade treatment of an established one.
export const kin=style=>style.like??style.id
// Saved custom palettes carry their own colours. Use the location for
// the architectural features that are not part of a workshop design.
export function arcadeFamily(c,style){
 const id=!style||style.custom||style.id==='local'?optionsOf(c)[0]:kin(style)
 if(id==='maghreb')return 'maghreb'
 if(['south','provence','romanTile','greek','tuscan','apulia','ligure','catalan'].includes(id))return 'med'
 return ''
}
let data
export async function region(center){
 try{
  data??=fetch(import.meta.env.BASE_URL+'regions.json').then(r=>r.json())
  return locate(center,await data)
 }catch{data=null;return ''}
}
