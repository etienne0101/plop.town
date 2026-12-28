import {nearbyName} from './places.js'
import {VectorTile} from '@mapbox/vector-tile'
import {PbfReader} from 'pbf'
import {ids,N,S,X,Y} from './land.js'
import {outlines} from './shores.js'
const cache=new Map()
// Metadata is immutable during a session. Share concurrent tile requests
// and retry failures instead of caching a rejected promise.
const metadata=new Map(),pending=new Map()
export async function json(url){
 if(!metadata.has(url))metadata.set(url,readJSON(url).catch(e=>{metadata.delete(url);throw e}))
 return structuredClone(await metadata.get(url))
}
async function readJSON(url){
 const res=await fetch(url,{signal:AbortSignal.timeout(16000)})
 if(!res.ok)throw Object.assign(Error('MapTiler indisponible ('+res.status+'). Vérifie la clé et le quota.'),{status:res.status})
 return res.json()
}
export async function load(template,x,y,dem,z=13){
 const url=template.replace('{z}',z).replace('{x}',(x+2**z)%2**z).replace('{y}',y)
 if(cache.has(url))return cache.get(url)
 if(!pending.has(url))pending.set(url,readTile(url,dem).finally(()=>pending.delete(url)))
 return pending.get(url)
}
async function readTile(url,dem){
 const res=await fetch(url,{signal:AbortSignal.timeout(16000)})
 if(!res.ok)throw Object.assign(Error('Tuile manquante. Impossible de vérifier le site ('+res.status+').'),{status:res.status})
 let result
 if(dem){
  const im=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none'})
  const c=new OffscreenCanvas(im.width,im.height).getContext('2d')
  c.drawImage(im,0,0)
  result=c.getImageData(0,0,im.width,im.height);im.close()
 }else result=new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer())))
 cache.set(url,result)
 if(cache.size>16)cache.delete(cache.keys().next().value)
 return result
}
export function surveyRefused(error){
 return [401,402,403,429].includes(error?.status)
}
// A transient error can arrive before an access or quota refusal in the
// same batch. Only failed wide surveys need to wait for their siblings.
function batch(requests,wide){
 const result=Promise.all(requests)
 if(!wide)return result
 return result.catch(async error=>{
  const results=await Promise.allSettled(requests)
  const refusal=results.find(r=>r.status==='rejected'&&surveyRefused(r.reason))
  throw refusal?.reason??error
 })
}
export async function survey(center,style,wide=false,suggestion=null,projection=null){
 let best
 const zoom=wide?11:13,tiles=2**zoom
 const [height,vector]=await batch(['terrain_rgb','maptiler_planet_v4'].map(k=>json(style.sources[k].url)),wide)
 const lat=center[1]*Math.PI/180, cx=(center[0]+180)/360*tiles,cy=(1-Math.asinh(Math.tan(lat))/Math.PI)*tiles/2
 if(Math.abs(center[1])>79)throw Error('Hors de la zone de relevé disponible.')
 // District surveys use the root camp scale so their cut margins share a lattice.
 const reference=projection?.latitude??center[1]
 if(!Number.isFinite(reference)||Math.abs(reference)>79)throw Error('Invalid survey projection')
 const scale=40075016.69*Math.cos(reference*Math.PI/180)/tiles/S/(wide?6:1)
 const h=new Float32Array(N*N),water=new Uint8Array(N*N),cover=water.slice(),ground=water.slice()
 // Canvases 0-3 keep the original cover (water, wood, rock, sand or
 // wetland). Canvases 4-9 refine the ground for the natural landscape.
 const canvases=[0,1,2,3,4,5,6,7,8,9].map(()=>new OffscreenCanvas(N,N).getContext('2d'))
 const layers={water:[0],waterway:[0],wood:[1],forest:[1],rock:[2],sand:[3],wetland:[3,4],scrub:[5],grass:[6],farmland:[7],ice:[8]}
 const heightTiles=new Map(), tasks=[], mapped=[]
 const margin=N/2/scale+.005
 for(let x=Math.floor(cx-margin);x<=cx+margin;x++)for(let y=Math.floor(cy-margin);y<=cy+margin;y++)tasks.push((async()=>{
  const [dem,tile]=await batch([load(height.tiles[0],x,y,true,zoom),load(vector.tiles[0],x,y,false,zoom)],wide)
  if(suggestion)best=nearbyName(tile.layers.place_label,x-cx,y-cy,scale*S,suggestion.locale,best)
  heightTiles.set(x+','+y,dem);mapped.push({tile,x,y})
  for(const [name,targets] of Object.entries(layers)){
   let layer=tile.layers[name]
   if(!layer)continue
   for(let k=0;k<layer.length;k++){
    const f=layer.feature(k)
    if(f.properties.intermittent||f.properties.brunnel==='tunnel'||(name==='waterway'&&!['river','stream','canal'].includes(f.properties.class)))continue
    for(const index of name==='water'&&['ocean','sea','bay','strait'].includes(f.properties.class)?[0,9]:targets){
    const ctx=canvases[index]
    ctx.beginPath()
    for(const line of f.loadGeometry())line.forEach(({x:a,y:b},i)=>ctx[i?'lineTo':'moveTo']((x-cx+a/f.extent)*scale+N/2,(y-cy+b/f.extent)*scale+N/2))
    if(f.type===3)ctx.fill('evenodd')
    if(f.type===2){ctx.lineWidth=f.properties.class==='river'?1.6:1.05;ctx.stroke()}
    }
   }
  }
 })())
 await batch(tasks,wide)
 const pixels=canvases.map(c=>c.getImageData(0,0,N,N).data)
 const size=heightTiles.values().next().value.width
 function sample(x,y){
  const t=heightTiles.get(Math.floor(x/size)+','+Math.floor(y/size))
  // Wrapped tile coordinates can be negative at the antimeridian.
  const k=(((x%size+size)%size)+((y%size+size)%size)*size)*4,p=t.data
  if(!p[k+3])throw Error('Altitude absente sur cette tuile.')
  return ((p[k]*256+p[k+1])*256+p[k+2])/10-10000
 }
 for(const i of ids){
  const x=(cx+X(i)/scale)*size-.5,y=(cy+Y(i)/scale)*size-.5,a=Math.floor(x),b=Math.floor(y)
  h[i]=(1-y+b)*((1-x+a)*sample(a,b)+(x-a)*sample(a+1,b))+(y-b)*((1-x+a)*sample(a,b+1)+(x-a)*sample(a+1,b+1))
  for(let j=0;j<4;j++)if(pixels[j][4*i+3]>85){if(j===0)water[i]=1;else cover[i]=j}
  // Ground classes, by increasing priority: grass 6, farmland 7,
  // scrub 5, wood 1, rock 2, sand 3, wetland 4, ice 8. Sea is 9.
  const on=j=>pixels[j][4*i+3]>85
  if(water[i])ground[i]=on(9)?9:0
  else for(const [j,k] of [[6,6],[7,7],[5,5],[1,1],[2,2],[3,3],[4,4],[8,8]])if(on(j))ground[i]=k
 }
 if(suggestion)suggestion.text=best?.text
 // The true banks, kept beside the mask that rules building.
 return wide?{h,water,cover,ground}:{h,water,cover,ground,shores:outlines(mapped,cx,cy,scale)}
}
