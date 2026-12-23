// Portraits of the trees and rocks, photographed from the game's own models.
// Needs the dev server and Playwright, only when a model changes:
//   PORT=5184 PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/portraits.mjs
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import {root,json} from './lib/registry.mjs'
const lib=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright'),{chromium}=lib.default??lib
const base='http://localhost:'+(process.env.PORT??5173),browser=await chromium.launch({args:['--enable-gpu','--ignore-gpu-blocklist']}),page=await browser.newPage()
page.on('pageerror',e=>console.log(e.message));page.on('console',m=>m.type()==='error'&&console.log(m.text().slice(0,400)))
await page.goto(base+'/guide/')
const shots=await page.evaluate(async rocks=>{
 const T=await import((await(await fetch('/src/foliage.js')).text()).match(/from\s*"([^"]*three[^"]*)"/)[1]),F=await import('/src/foliage.js'),S=await import('/src/stones.js'),B=await import('/src/biomes.js')
 const W=420,H=460,r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);r.setPixelRatio(1);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
 let done;const ready=new Promise(f=>done=f),sheet=F.leafSheet(256,()=>done());await Promise.race([ready,new Promise(f=>setTimeout(f,3000))])
 const leaves=new T.MeshLambertMaterial({side:T.DoubleSide});leaves.onBeforeCompile=s=>F.leafy(s,{},sheet)
 const wood=new T.MeshLambertMaterial(),stone=new T.MeshLambertMaterial({vertexColors:true}),out={}
 function shoot(name,parts,height,wide){
  const scene=new T.Scene();scene.background=new T.Color(0xfbf7ec);scene.add(new T.HemisphereLight(0xe6f0ff,0xc8b898,2.1))
  const sun=new T.DirectionalLight(0xfff0d2,3);sun.position.set(-3,5,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2});sun.shadow.normalBias=.02;scene.add(sun)
  const ground=new T.Mesh(new T.CircleGeometry(.95,48).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0xb9c78e}));ground.receiveShadow=true;ground.position.y=-.001;scene.add(ground)
  for(const [geo,mat,color] of parts){const m=new T.InstancedMesh(geo,mat,1),M=new T.Matrix4().compose(new T.Vector3(0,height/2,0),new T.Quaternion(),new T.Vector3(wide,height,wide));m.setMatrixAt(0,M);m.setColorAt(0,new T.Color(color));m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}
  const k=.92,cam=new T.OrthographicCamera(-k,k,k*H/W,-k*H/W,.1,20);cam.position.set(2.4,2.1,5);cam.lookAt(0,.62,0);r.render(scene,cam);out[name]=r.domElement.toDataURL('image/webp',.86)
 }
 const look={oak:'oak',maple:'maple',lime:'lime',birch:'birch',poplar:'poplar',willow:'willow',olive:'olive',umbrella:'stonePine',acacia:'acacia',pine:'pine',spruce:'spruce',fir:'fir',cedar:'cedar',cypress:'cypress',shrub:'tamarisk'}
 const plants=F.foliageShapes(),tree=(id,level)=>plants[plants.length-4*Object.keys(F.forms).length+4*Object.keys(F.forms).indexOf(id)+level]
 for(const id of Object.keys(F.forms)){const s=B.species[look[id]]??B.species.oak,leaf=s.leaf??s.leaves??s.c??0x5a7832;shoot('trees/forms/'+id,[[tree(id,F.WOOD),wood,s.bark??s.trunk??0x5b4632],[tree(id,F.LEAVES),leaves,Array.isArray(leaf)?leaf[0]:leaf]],id==='shrub'?.7:1.38,id==='shrub'?.9:1.38)}
 const shapes=S.stoneShapes();Object.keys(S.stones).forEach((id,k)=>{const [x,y,z]=S.sizeOf(id),m=1.25/Math.max(x,y,z);const g=shapes[2*k].clone();g.scale(x*m,1,z*m);shoot('terrain/'+id,[[g,stone,0xc9bda6]],y*m,1)})
 return {out,species:Object.keys(B.species.oak)}
},json(root+'terrain/rocks.json'))
console.log(shots.species.join())
for(const [name,url] of Object.entries(shots.out)){mkdirSync(root+name.slice(0,name.lastIndexOf('/')),{recursive:true});writeFileSync(root+name+'.webp',Buffer.from(url.split(',')[1],'base64'))}
await browser.close();console.log(Object.keys(shots.out).length,'portraits')
