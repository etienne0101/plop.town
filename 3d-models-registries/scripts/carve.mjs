// Reduces photogrammetry scans to light rocks for the game.
//   node 3d-models-registries/scripts/carve.mjs <scans folder> [rock,rock]
// Each scan is a folder `<id>/m.gltf` with its buffers and 1k textures, as
// downloaded from polyhaven.com (CC0). Needs `npm i --no-save meshoptimizer
// jpeg-js` in web/, or MESH_TOOLS=<folder holding node_modules>.
// The result is web/src/boulders.js: positions, normals and baked shades.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {pathToFileURL,fileURLToPath} from 'node:url'
import path from 'node:path'
const here=p=>fileURLToPath(new URL(p,import.meta.url))
const {rocks}=JSON.parse(readFileSync(here('../terrain/rocks.json'),'utf8'))
const out=here('../../web/src/boulders.js'),old=existsSync(out)?(await import(pathToFileURL(out).href)).boulders:{}
const [scans,only]=process.argv.slice(2)
const need=createRequire(path.join(process.env.MESH_TOOLS??here('../../web'),'package.json'))
let simplifier,jpeg

function read(id){
 const dir=path.join(scans,id),g=JSON.parse(readFileSync(path.join(dir,'m.gltf'),'utf8'))
 const bins=g.buffers.map(b=>readFileSync(path.join(dir,decodeURIComponent(b.uri))))
 const array=k=>{
  const a=g.accessors[k],v=g.bufferViews[a.bufferView],size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
  const from=(v.byteOffset??0)+(a.byteOffset??0),bytes=bins[v.buffer].subarray(from,from+a.count*size*Type.BYTES_PER_ELEMENT)
  return new Type(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
 }
 const p=[],n=[],uv=[],index=[],shade=[]
 for(const node of g.nodes){
  if(node.mesh===undefined)continue
  const [tx,ty,tz]=node.translation??[0,0,0],[sx]=node.scale??[1],[qx,qy,qz,qw]=node.rotation??[0,0,0,1]
  const turn=(x,y,z)=>{const a=2*(qy*z-qz*y),b=2*(qz*x-qx*z),c=2*(qx*y-qy*x);return [x+qw*a+qy*c-qz*b,y+qw*b+qz*a-qx*c,z+qw*c+qx*b-qy*a]}
  for(const part of g.meshes[node.mesh].primitives){
   const P=array(part.attributes.POSITION),N=array(part.attributes.NORMAL),U=array(part.attributes.TEXCOORD_0),I=array(part.indices),base=p.length/3
   const image=g.images[g.textures[g.materials[part.material].pbrMetallicRoughness.baseColorTexture.index].source]
   const picture=jpeg.decode(readFileSync(path.join(dir,decodeURIComponent(image.uri))),{useTArray:true})
   for(let k=0;k<P.length;k+=3){
    const a=turn(P[k]*sx,P[k+1]*sx,P[k+2]*sx),b=turn(N[k],N[k+1],N[k+2])
    p.push(a[0]+tx,a[1]+ty,a[2]+tz);n.push(...b)
   }
   // Average a small window of the photograph around every vertex.
   for(let k=0;k<U.length;k+=2){
    const w=picture.width,h=picture.height,x=(U[k]%1+1)%1*w|0,y=(U[k+1]%1+1)%1*h|0,r=9,c=[0,0,0]
    let m=0
    for(let j=-r;j<=r;j+=3)for(let i=-r;i<=r;i+=3){const q=4*(((y+j+h)%h)*w+(x+i+w)%w);for(let e=0;e<3;e++)c[e]+=picture.data[q+e];m++}
    shade.push(...c.map(v=>v/m))
   }
   for(const i of I)index.push(base+i)
  }
 }
 return {p:new Float32Array(p),n,shade,index:new Uint32Array(index)}
}
function carve({p,n,shade,index},triangles){
 // Weld positions first: the seams of the texture atlas must not hold back
 // the reduction. Shades and normals come from the first copy.
 const at=new Map(),same=new Uint32Array(p.length/3)
 for(let i=0;i<same.length;i++){
  const key=[0,1,2].map(j=>Math.round(p[3*i+j]*20000)).join()
  if(!at.has(key))at.set(key,i)
  same[i]=at.get(key)
 }
 const welded=index.map(i=>same[i])
 let [kept,error]=simplifier.simplify(welded,p,3,triangles*3,1,[])
 if(kept.length>triangles*3.6)[kept,error]=simplifier.simplifySloppy(welded,p,3,null,triangles*3,1)
 const use=[...new Set(kept)],to=new Map(use.map((v,k)=>[v,k]))
 const box=[0,1,2].map(j=>{let a=Infinity,b=-Infinity;for(const v of use){a=Math.min(a,p[3*v+j]);b=Math.max(b,p[3*v+j])}return [a,b]})
 const mean=[0,1,2].map(j=>use.reduce((s,v)=>s+shade[3*v+j],0)/use.length)
 // Soft contact shadow: the lower and inward parts of a rock are darker.
 const bytes=[]
 const short=v=>{const q=Math.round(v)&65535;bytes.push(q&255,q>>8)}
 for(const v of use)for(let j=0;j<3;j++)short(((p[3*v+j]-box[j][0])/(box[j][1]-box[j][0]))*65535)
 for(const v of use)for(let j=0;j<3;j++)bytes.push(Math.round(n[3*v+j]*127)&255)
 for(const v of use)for(let j=0;j<3;j++)bytes.push(Math.max(0,Math.min(255,Math.round(shade[3*v+j]/mean[j]*150))))
 for(const v of kept)short(to.get(v))
 const size=box.map(([a,b])=>b-a),big=Math.max(size[0],size[2])
 return {size:size.map(v=>+(v/big).toFixed(3)),vertices:use.length,data:Buffer.from(bytes).toString('base64')}
}
const boulders={}
for(const [id,rock] of Object.entries(rocks)){
 const key=createHash('sha1').update(JSON.stringify([2,rock.scan,rock.triangles])).digest('hex').slice(0,10)
 if(old[id]?.key===key&&!only?.split(',').includes(id)){boulders[id]=old[id];continue}
 if(!simplifier){
  simplifier=(await import(pathToFileURL(need.resolve('meshoptimizer')).href)).MeshoptSimplifier
  await simplifier.ready;jpeg=need('jpeg-js')
 }
 const scan=read(rock.scan)
 // A second, much lighter copy stands in for distant rocks.
 boulders[id]={key,near:carve(scan,rock.triangles),far:carve(scan,Math.min(90,rock.triangles/4))}
 console.log('carved',id,boulders[id].near.vertices,boulders[id].far.vertices,'vertices',boulders[id].near.size)
}
writeFileSync(out,'// Generated by 3d-models-registries/scripts/carve.mjs. Edit terrain/rocks.json instead.\nexport const boulders='+JSON.stringify(boulders)+'\n')
