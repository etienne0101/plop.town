// Fixed-rate MPEG-2 Layer III. A split never depends on an earlier frame.
import {cpSync,readFileSync,createReadStream,mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve,sep} from 'node:path'
import bank from '../soundbank/catalog.json' with {type:'json'}
export const bytesPerFrame=168,framesPerClip=768
export function slices(track){
 const count=Math.ceil(track.frames/framesPerClip)
 const offset=n=>Math.floor(n*track.frames/count)*bytesPerFrame
 return Array.from({length:count},(_,i)=>({start:offset(i),end:offset(i+1),name:track.key+'-'+i+'.mp3'}))
}
const segments=new Map(),index=[]
for(const track of bank){
 const parts=slices(track)
 for(const part of parts)segments.set(part.name,{...part,path:resolve('soundbank',track.key+'.mp3')})
 const {cue,area,key,loudness,peak}=track
 index.push({cue,area,key,loudness,peak,count:parts.length})
}
const catalog=JSON.stringify(index)
export function soundBank(){
 return {
  name:'plop-town-audio',
  configureServer(server){
   server.middlewares.use('/ambience',(req,res,next)=>{
    const name=req.url.slice(1).split('?')[0]
    if(name==='index.json'){
     res.setHeader('Content-Type','application/json')
     res.end(catalog);return
    }
    const part=segments.get(name)
    if(!part)return next()
    res.setHeader('Content-Type','audio/mpeg')
    res.setHeader('Cache-Control','public, max-age=31536000, immutable')
    res.setHeader('Content-Length',part.end-part.start)
    createReadStream(part.path,{start:part.start,end:part.end-1}).on('error',next).pipe(res)
   })
  },
  writeBundle({dir}){
   // The full-resolution recordings stay on the author's machine. Only
   // addressable clips are shipped. Preserve public credits and other assets.
   cpSync('public',dir,{recursive:true,filter:p=>!p.endsWith('.DS_Store')&&
    !(resolve(p).startsWith(resolve('public/sounds')+sep)&&p.endsWith('.mp3'))})
   const out=join(dir,'ambience')
   mkdirSync(out,{recursive:true})
   writeFileSync(join(out,'index.json'),catalog)
   cpSync('soundbank/catalog.json',join(out,'sources.json'))
   for(const track of bank){
    const data=readFileSync(join('soundbank',track.key+'.mp3'))
    if(data.length!==track.frames*bytesPerFrame)throw Error('Invalid MP3 length for '+track.key)
    for(const {start,end,name} of slices(track))writeFileSync(join(out,name),data.subarray(start,end))
   }
  }
 }
}
