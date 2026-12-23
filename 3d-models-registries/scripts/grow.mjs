// Grows the vegetation of the game from trees/forms.json.
//   node 3d-models-registries/scripts/grow.mjs [path to ez-tree.es.js] [form,form]
// Broadleaf skeletons use ez-tree by Daniel Greenheck (MIT). Install it with
// `npm i --no-save @dgreenheck/ez-tree` in web/, or pass the path of its build.
// The result is web/src/grown.js: limbs and leaf cards as small integers, which
// foliage.js unfolds into geometry when a town opens.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
const here=p=>fileURLToPath(new URL(p,import.meta.url))
const T=await import(pathToFileURL(createRequire(here('../../web/package.json')).resolve('three')).href.replace('three.cjs','three.module.js'))
const {forms}=JSON.parse(readFileSync(here('../trees/forms.json'),'utf8'))
const out=here('../../web/src/grown.js'),old=existsSync(out)?(await import(pathToFileURL(out).href)).grown:{}
const [lib,only]=process.argv.slice(2)
// The generator loads bark and leaf pictures. Only its skeletons matter here.
globalThis.document??={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})}
let ez
const random=seed=>()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=t+Math.imul(t^(t>>>7),61|t)^t;return ((t^(t>>>14))>>>0)/4294967296}
const V=(...a)=>new T.Vector3(...a)

function skeleton(form){
 const tree=new ez.Tree(),limbs=[],tips=[]
 const indices=tree.generateBranchIndices.bind(tree)
 tree.generateBranchIndices=(offset,b)=>{
  const v=tree.branches.verts,n=b.segmentCount,line=[]
  for(let i=0;i<=b.sectionCount;i++){
   const c=V(),p=V(),at=3*(offset+i*(n+1))
   for(let j=0;j<n;j++)c.add(p.set(v[at+3*j],v[at+3*j+1],v[at+3*j+2]))
   c.divideScalar(n);p.set(v[at],v[at+1],v[at+2])
   line.push([c.x,c.y,c.z,c.distanceTo(p)])
  }
  limbs.push({level:b.level,line});indices(offset,b)
 }
 tree.generateLeaf=(o,e)=>tips.push({p:o.clone(),d:V(0,1,0).applyEuler(e)})
 const base=new ez.Tree();base.generate=()=>{};base.loadPreset(form.preset)
 const options=JSON.parse(JSON.stringify(base.options))
 for(const [key,value] of Object.entries(form.branch??{}))Object.assign(options.branch[key],value)
 options.seed=form.seed;options.leaves.count=Math.max(3,options.leaves.count)
 tree.options.copy?.(options);Object.assign(tree.options,options)
 tree.generate()
 return {limbs,tips}
}
// Pick leaf cards that spread evenly over the crown: farthest point first.
function spread(tips,count){
 const picked=[tips[0]],d=tips.map(t=>t.p.distanceToSquared(tips[0].p))
 while(picked.length<Math.min(count,tips.length)){
  let k=0
  for(let i=1;i<d.length;i++)if(d[i]>d[k])k=i
  picked.push(tips[k])
  for(let i=0;i<d.length;i++)d[i]=Math.min(d[i],tips[i].p.distanceToSquared(tips[k].p))
 }
 return picked
}
function broadleaf(form){
 const {limbs,tips}=skeleton(form),rand=random(form.seed)
 const box=new T.Box3().setFromPoints(tips.map(t=>t.p)),h=box.max.y
 // Fit the crown to its proportions: a height of one, a width of `ratio`.
 const c=box.getCenter(V()),wide=Math.max(box.max.x-box.min.x,box.max.z-box.min.z)
 const k=form.ratio/wide*.88,low=box.min.y/h
 const fit=p=>{
  let y=p.y/h*.95
  if(form.flat&&y>low)y=low+(y-low)*1
  return V((p.x-c.x*Math.min(1,p.y/h))*k,y,(p.z-c.z*Math.min(1,p.y/h))*k)
 }
 const cards=spread(tips,form.cards).map(({p,d},i)=>({p:fit(p),d,s:form.size*(.82+.4*rand()),turn:rand()*6.283}))
 // Cards near the rim come last: distant trees draw a prefix of the list.
 return {limbs:limbs.map(({level,line})=>({level,line:line.map(([x,y,z,r])=>{const q=fit(V(x,y,z));return [q.x,q.y,q.z,r/h]})})),cards,
  curtain:form.curtain?curtain(cards,form.curtain,rand):[]}
}
function curtain(cards,count,rand){
 const rim=[...cards].sort((a,b)=>Math.hypot(b.p.x,b.p.z)-Math.hypot(a.p.x,a.p.z)).slice(0,count)
 return rim.map(c=>({p:c.p.clone(),l:Math.min(c.p.y-.04,.26+.34*rand()),w:.075+.03*rand(),turn:rand()*6.283}))
}
// Conifers: whorls of flat boughs around a straight stem.
function conifer(form){
 const rand=random(form.seed),boughs=[]
 for(let i=0;i<form.whorls;i++){
  const t=(i+.2)/form.whorls,y=form.foot+(1-form.foot)*t**.94
  const reach=.5*form.ratio*Math.pow(1-t,form.profile)*(.9+.2*rand())+.012,n=Math.max(4,Math.round(form.arms*(1-.45*t)))
  for(let j=0;j<n;j++){
   const a=6.283*(j/n)+i*2.4+.35*(rand()-.5),l=reach*(.8+.34*rand())
   boughs.push({y:y-.012*rand(),a,l,s:form.slope*(1-t*1.5)+.08*(rand()-.5),d:form.droop,w:Math.max(.028,l*.62)})
  }
 }
 return {limbs:[{level:0,line:[[0,-.02,0,.021],[0,.5,0,.012],[0,.985,0,.002]]}],cards:[],boughs,curtain:[]}
}
// Cypress and juniper: small upright sprays wrapped around a slim body.
function flame(form){
 const rand=random(form.seed),cards=[]
 for(let i=0;i<form.flame;i++){
  const t=(i+.5)/form.flame,a=i*2.39996,r=.5*form.ratio*Math.pow(Math.sin(Math.PI*Math.min(1,.1+.9*t)**.62),.8)*(.76+.2*rand())
  cards.push({p:V(r*Math.cos(a),.035+.93*t,r*Math.sin(a)),d:V(.25*Math.cos(a),1,.25*Math.sin(a)).normalize(),s:.05*(.8+.5*rand()),turn:a})
 }
 // Interleave, so that a prefix still covers the full height.
 const order=cards.map((c,i)=>[c,(i*61)%form.flame]).sort((a,b)=>a[1]-b[1]).map(([c])=>c)
 return {limbs:[{level:0,line:[[0,-.02,0,.02],[0,.6,0,.01]]}],cards:order,curtain:[]}
}
const q=(v,s=1)=>Math.max(-32767,Math.min(32767,Math.round(v*8192*s)))
function packed(form,{limbs,cards,boughs=[],curtain}){
 const keep=limbs.filter(l=>l.level<=2).sort((a,b)=>a.level-b.level||b.line[0][3]-a.line[0][3]).slice(0,46)
 const limb=keep.map(({level,line})=>{
  // Three or four stations are plenty once leaves cover the branch.
  const n=level?2:4,pick=Array.from({length:Math.min(n+1,line.length)},(_,k,m=Math.min(n+1,line.length))=>line[Math.round(k*(line.length-1)/(m-1))])
  return pick.flatMap(([x,y,z,r])=>[q(x),q(y),q(z),q(Math.max(.0022,r))])
 })
 return {limbs:limb,cards:cards.flatMap(c=>[q(c.p.x),q(c.p.y),q(c.p.z),q(c.d.x),q(c.d.y),q(c.d.z),q(c.s),q(c.turn,.5)]),
  boughs:boughs.flatMap(b=>[q(b.y),q(b.a,.4),q(b.l),q(b.s),q(b.d),q(b.w)]),curtain:curtain.flatMap(c=>[q(c.p.x),q(c.p.y),q(c.p.z),q(c.l),q(c.w),q(c.turn,.5)])}
}
const grown={}
for(const [id,form] of Object.entries(forms)){
 const key=createHash('sha1').update(JSON.stringify(form)).digest('hex').slice(0,10)
 if(old[id]?.key===key&&!only?.split(',').includes(id)){grown[id]=old[id];continue}
 if(form.preset&&!ez)ez=await import(lib?pathToFileURL(lib).href:'@dgreenheck/ez-tree')
 const tree=form.preset?broadleaf(form):form.flame?flame(form):conifer(form)
 grown[id]={key,ratio:form.ratio,leaf:form.leaf??'needle',...packed(form,tree)}
 console.log('grown',id,'limbs',grown[id].limbs.length,'cards',grown[id].cards.length/8,'boughs',grown[id].boughs.length/6)
}
writeFileSync(out,'// Generated by 3d-models-registries/scripts/grow.mjs. Edit trees/forms.json instead.\nexport const grown='+JSON.stringify(grown)+'\n')
