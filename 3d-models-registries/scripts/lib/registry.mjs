// Shared access to the architecture registry. One folder per style:
// styles/<id>/style.json is written by people, every other file is generated.
import {readFileSync,writeFileSync,readdirSync,existsSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
export const root=fileURLToPath(new URL('../../',import.meta.url))
export const web=fileURLToPath(new URL('../../../web/',import.meta.url))
export const folder=id=>`${root}architecture/styles/${id}/`
export const read=f=>readFileSync(f,'utf8')
export const json=f=>JSON.parse(read(f))
export const rgb=h=>parseInt(h.slice(1),16)
export function load(){
 const order=json(root+'architecture/order.json')
 const ids=readdirSync(root+'architecture/styles',{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name)
 const missing=ids.filter(id=>!order.includes(id))
 return [...order.filter(id=>ids.includes(id)),...missing].map(id=>json(folder(id)+'style.json'))
}
export const digest=(...parts)=>createHash('sha1').update(parts.map(p=>typeof p==='string'?p:JSON.stringify(p)).join('\n')).digest('hex').slice(0,12)
// Write only when the content changed, so that git and watchers stay quiet.
export function put(file,content){
 if(existsSync(file)){const old=readFileSync(file);if(Buffer.isBuffer(content)?old.equals(content):old.toString()===content)return false}
 mkdirSync(file.slice(0,file.lastIndexOf('/')),{recursive:true});writeFileSync(file,content);return true
}
export function save(style){
 const lines=Object.entries(style).map(([k,v])=>' '+JSON.stringify(k)+': '+(['variants','paints'].includes(k)?'[\n'+v.map(x=>'  '+JSON.stringify(x)).join(',\n')+'\n ]':JSON.stringify(v)))
 return put(folder(style.id)+'style.json','{\n'+lines.join(',\n')+'\n}\n')
}
// Regional outlines shipped with the game, decoded to rings of [lon,lat].
export function outlines(){
 const areas=new Map()
 for(const [code,,,,,text] of json(web+'public/regions.json')){
  const p=[],axes=[0,0];let value=0,shift=0
  for(let i=0;i<text.length;i++){
   const v=text.charCodeAt(i)-63
   value|=(v&31)<<shift
   if(v>=32){shift+=5;continue}
   const k=p.length%2;axes[k]+=(value>>>1)^-(value&1);p.push(axes[k]/1000);value=shift=0
  }
  const ring=[];for(let i=0;i<p.length;i+=2)ring.push([p[i],p[i+1]])
  if(ring[0].join()!==ring.at(-1).join())ring.push(ring[0])
  if(!areas.has(code))areas.set(code,[])
  areas.get(code).push(ring)
 }
 return areas
}
// Which style owns a region code, for old towns and for new ones.
export function owners(styles,codes){
 const pass=list=>{
  const map=new Map()
  for(const code of codes){
   const country=code.split('-')[0],hit=list.find(s=>s.where.regions.includes(code))??list.find(s=>s.where.countries.includes(code)||s.where.countries.includes(country))??list.find(s=>s.where.regions.includes(country+'-*'))
   if(hit)map.set(code,hit.id)
  }
  return map
 }
 const old=pass(styles.filter(s=>!s.since)),fresh=pass(styles.filter(s=>s.since))
 return new Map([...old,...fresh])
}
export function check(style){
 const bad=[],need=(ok,text)=>{if(!ok)bad.push(`${style.id}: ${text}`)}
 const colour=/^#[0-9a-f]{6}$/
 need(style.name?.en&&style.name?.fr,'name.en and name.fr are required')
 need(style.text?.length>40,'text is too short')
 need(style.variants?.length===5,'exactly five variants')
 for(const v of style.variants??[])for(const k of ['wall','trim','roof','door'])need(colour.test(v[k]),`variant ${k} is not a colour`)
 const kinds=['ashlar','stone','brick','board','log','frame','lime','balcony','quebec']
 for(const v of style.variants??[]){need(!v.kind||kinds.includes(v.kind),'unknown variant kind');need(!v.levels||['low','tall'].includes(v.levels),'variant levels is low or tall');need(!v.details||Array.isArray(v.details),'variant details is a list')}
 for(const p of style.paints??[])need(p.length>1&&p.every(c=>colour.test(c)),'paint is [wall, trim, roof?]')
 for(const k of ['wall','roof','trim'])need(colour.test(style.build?.[k]),`build.${k} is not a colour`)
 need(kinds.includes(style.build?.kind),'unknown build.kind')
 for(const c of style.where.cities)need(c.km>0&&c.km<=60&&Math.abs(c.lon)<=180&&Math.abs(c.lat)<=85,`city ${c.name} is out of range`)
 return bad
}
