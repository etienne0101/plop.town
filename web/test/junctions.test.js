import test from 'node:test'
import assert from 'node:assert/strict'
import {draft,commitFree} from '../src/drawing.js'
import {network,ribbon,inJunction} from '../src/junctions.js'
import {docked} from '../src/reroute.js'
import {resolveIntent} from '../src/intent.js'
import {overlaps,distance,validQuad} from '../src/stroke.js'
import {ids,shape} from '../src/land.js'
import {initial} from '../src/game.js'
import {townMesh} from '../src/mesh.js'

const kinds=['path','cycleway','pedestrian','roman','avenue','boulevard']
function town(sample=()=>0){
 const game=initial(),field={water:new Uint8Array(ids.length),h:new Float32Array(ids.length),cover:new Uint8Array(ids.length)}
 for(const b of Object.values(game.catalog)){b.open=true;b.requires=null}
 const c={name:'Test',code:'FR',gridVersion:3,field,center:[1,48],site:shape(field,game.rules),cells:{},zones:{},stock:Array(5).fill(9e5),pop:9,plans:[]}
 game.camps=[c]
 const grid=townMesh(c)
 const line=(...ps)=>ps.flatMap((p,k)=>k?Array.from({length:24},(_,j)=>({x:ps[k-1][0]+(p[0]-ps[k-1][0])*(j+1)/24,z:ps[k-1][1]+(p[1]-ps[k-1][1])*(j+1)/24})):[{x:p[0],z:p[1]}]).map(p=>({...p,i:grid.nearest(p.x,p.z)}))
 const plan=(id,ps,o={},anchor)=>draft(game,c,grid,line(...ps),{id,...o},sample,anchor)
 const build=(id,ps,o)=>{const d=plan(id,ps,o);assert.equal(d.error,'',id+' '+d.obstacle);commitFree(c,d);grid.syncFree(c,null);return d}
 return {c,grid,plan,build,net:()=>network(grid,c.cells,c.squares)}
}
const rim=node=>node.corners.flatMap(c=>c.outer)
// The paving of a junction and the streets around it never lie on top of
// each other, and every kerb is a finite line.
function clean({grid,net},label){
 const {nodes,cover}=net()
 assert.ok(nodes.length,label+' has a junction')
 for(const node of nodes){
  for(const c of node.corners){
   assert.equal(c.outer.length,c.inner.length)
   for(const p of [...c.outer,...c.inner])assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.z),label)
  }
  for(const a of node.arms)assert.ok(a.cut<=a.room+1e-9,label+' cuts within its own street')
  assert.ok(inJunction(node,node.p),label+' paves its centre')
  const ps=rim(node)
  let area=0
  for(let k=0;k<ps.length;k++){const a=ps[k],b=ps[(k+1)%ps.length];area+=(a.x*b.z-b.x*a.z)/2}
  assert.ok(area>.05,label+' keeps one outline, area '+area)
  for(const a of node.arms)for(const {i} of a.parts){
   const {at}=ribbon(grid.lots[i]),hidden=cover.get(i)??[]
   for(let u=.02;u<1;u+=.06){
    if(hidden.some(([lo,hi])=>u>lo-.03&&u<hi+.03))continue
    for(const v of [.2,.5,.8]){
     const q=at(u,v)
     assert.ok(!inJunction({...node,arms:[],reach:9},q),label+' overlaps its street at '+u.toFixed(2))
    }
   }
  }
 }
}
test('Every pair of street types joins in one clean outline, square or slanted',()=>{
 for(const a of kinds)for(const b of kinds)for(const lean of [0,1.4,3]){
  const t=town()
  t.build(a,[[-6,0],[6,0]]);t.build(b,[[lean,4.5],[0,.1]])
  clean(t,a+' + '+b+' lean '+lean)
 }
})
test('Crossings, bends, width changes and stars share the same clean outline',()=>{
 const cases={
  cross:t=>{t.build('roman',[[-6,0],[6,0]]);t.build('boulevard',[[0,-5],[.8,5]])},
  bend:t=>{t.build('roman',[[-5,0],[0,0]]);t.build('avenue',[[0,0],[0,5]])},
  taper:t=>{t.build('pedestrian',[[-5,0],[0,0]]);t.build('boulevard',[[0,0],[5,.6]])},
  star:t=>{t.build('roman',[[-6,0],[6,0]]);t.build('avenue',[[0,-6],[0,6]]);t.build('pedestrian',[[4,4],[.1,.1]])},
  acute:t=>{t.build('roman',[[-7,0],[7,0]]);t.build('roman',[[-6,-2.5],[5,2.5]])}
 }
 for(const name in cases){const t=town();cases[name](t);clean(t,name)}
})
test('Streets drawn where they cannot fit are offered a way that does',()=>{
 for(const a of kinds)for(const b of kinds)for(const [name,first,stroke] of [
  ['shallow',[[[-7,0],[7,0]]],[[-5,-1.3],[5,1.3]]],
  ['beside an arm',[[[-6,0],[6,0]],[[0,0],[0,5]]],[[1.6,4],[.7,.1]]],
  ['into a crossing',[[[-6,0],[6,0]],[[0,-5],[0,5]]],[[1.2,-4],[.3,.1]]]
 ]){
  const t=town()
  for(const ps of first)t.build(a,ps)
  const d=t.plan(b,stroke),label=name+' '+a+' '+b
  assert.equal(d.error,'',label);assert.equal(d.bad.length,0);assert.ok(d.good.length||d.square,label)
  for(const [k,q] of d.good.entries()){
   assert.ok(validQuad(q,.03,.999),label)
   for(const r of d.good.slice(k+2))assert.ok(!overlaps(q,r)||distance(q[0],r[0])<1.6,label+' folds over itself')
  }
  if(d.square)continue
  assert.equal(new Set(Object.keys(d.patch)).size,Object.keys(d.lots).length)
  commitFree(t.c,d);t.grid.syncFree(t.c,null);t.net()
 }
})
test('A shallow crossing reuses the street in its middle and pays only for its ends',()=>{
 const t=town();t.build('path',[[-7,0],[7,0]])
 const d=t.plan('path',[[-6,-1.2],[6,1.2]])
 assert.equal(d.error,'');assert.ok(d.alternative)
 assert.ok(d.quote.cost.every(Number.isFinite))
})
test('A footway climbs a steep slope on steps, a gentle one stays a street',()=>{
 const steep=town(x=>.5*x),gentle=town(x=>.1*x)
 for(const id of ['pedestrian','path']){
  const d=steep.plan(id,[[-3,0],[3,0]])
  assert.equal(d.error,'');assert.equal(d.reason,'Stairs')
  assert.ok(Object.values(d.patch).every(v=>v.graded&&Number.isFinite(v.point.deck)))
  assert.notEqual(gentle.plan(id,[[-3,0],[3,0]]).reason,'Stairs')
 }
})
test('A house follows the pointer without turning red between two places',()=>{
 const t=town();t.build('roman',[[-6,0],[6,0]]);t.build('home',[[-4,-.8],[-1,-.8]])
 let anchor,leaps=0,at
 for(let k=0;k<=80;k++){
  const p=[-5+k*.12,-1.4+Math.sin(k*.21)*.5],d=t.plan('home',[p],{},anchor)
  assert.equal(d.error,'','step '+k)
  const m=d.intent.at
  if(at&&distance(m,at)>1.5)leaps++
  at=m;anchor={...d.snap,intent:d.intent}
 }
 assert.ok(leaps<=2,'leaps '+leaps)
})
test('Two readings that fit about as well keep the one already shown',()=>{
 const at=x=>()=>({error:'',good:[[{x,z:0},{x:x+1,z:0},{x:x+1,z:1},{x,z:1}]],bad:[]})
 const previous={intent:{kind:'other',tip:{x:0,z:0},at:{x:.5,z:.5}}}
 const options=[{kind:'far',regularity:1.2,plan:at(3)},{kind:'near',regularity:1,plan:at(0)}]
 assert.equal(resolveIntent(options,previous,{x:.05,z:0}).intent.kind,'near')
 assert.equal(resolveIntent(options,undefined,{x:.05,z:0}).intent.kind,'far')
 assert.equal(resolveIntent(options,previous,{x:4,z:0}).intent.kind,'far','a real move is free')
})
test('A street drawn onto a quay stops at its paving, one that crosses is kept',()=>{
 const quay=(x,z,next)=>({id:'quay',point:{x,z},next})
 const cells={1:quay(-4,0,2),2:quay(0,0,3),3:quay(4,0)}
 const stroke=(from,to)=>Array.from({length:30},(_,k)=>({x:1,z:from+(to-from)*k/29}))
 const end=docked(stroke(-4,.2),cells).at(-1)
 assert.ok(Math.abs(end.z)>.3&&Math.abs(end.z)<.42,'stops on the near side')
 assert.ok(Math.abs(docked(stroke(-4,-.55),cells).at(-1).z+.4)<.05,'reaches the paving')
 assert.ok(Math.abs(docked(stroke(.2,-4),cells)[0].z)<.42,'the same from the quay')
 const across=stroke(-4,4),short=stroke(-.3,.3)
 assert.equal(docked(across,cells),across);assert.equal(docked(short,cells),short)
 assert.equal(docked(across,{}),across)
})
test('A stroke running a little past a street joins it, a longer one crosses',()=>{
 for(const id of kinds)for(const lean of [0,2])for(const over of [.3,.6,.8,1,1.9]){
  const t=town();t.build('roman',[[-6,0],[6,0]])
  t.build(id,[[-lean,-4],[lean*over/4,over]])
  const [node]=t.net().nodes
  assert.equal(node.arms.length,over>1.5?4:3,id+' lean '+lean+' over '+over)
 }
})
test('Redrawing a street up to its junction takes it over instead of doubling it',()=>{
 for(const id of kinds)for(const over of [-.1,.3,.8]){
  const t=town();t.build('roman',[[-6,0],[6,0]])
  const line=[[-1.4,-5],[1.4*over/5,over]]
  t.build(id,line);const count=Object.keys(t.c.cells).length
  const d=t.build(id,line)
  assert.ok(d.remove.size>0,id+' '+over)
  assert.ok(Math.abs(Object.keys(t.c.cells).length-count)<=1,id+' '+over)
  assert.equal(t.net().nodes[0].arms.length,3)
 }
})

// Seeded, so a failure can be replayed by its number.
function dice(seed){let s=Math.imul(seed+7,2654435761)>>>0;return ()=>{s=Math.imul(s^s>>>15,1|s);s^=s+Math.imul(s^s>>>7,61|s);return ((s^s>>>14)>>>0)/4294967296}}
const crossed=ps=>{
 const side=(p,q,r)=>(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x),e=1e-6,n=ps.length
 for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){
  if(!i&&j===n-1)continue
  const a=ps[i],b=ps[i+1],c=ps[j],d=ps[(j+1)%n],u=side(a,b,c),v=side(a,b,d),w=side(c,d,a),x=side(c,d,b)
  if((u>e&&v<-e||u<-e&&v>e)&&(w>e&&x<-e||w<-e&&x>e))return true
 }
 return false
}
test('Streets thrown at random around a crowded centre never tangle their kerbs',()=>{
 let merged=0
 for(const seed of [1,12,22,62,101,106,135,151]){
  const r=dice(seed),t=town(),hub=r()<.5,n=3+Math.floor(r()*4)
  for(let k=0;k<n;k++){
   const id=kinds[Math.floor(r()*6)],a=r()*6.283,b=hub?0:r()*6.283
   const p=[6*Math.cos(a),6*Math.sin(a)],q=hub&&r()<.7?[.3*r(),.3*r()]:[5*Math.cos(b)*r(),5*Math.sin(b)*r()]
   if(Math.hypot(p[0]-q[0],p[1]-q[1])<2)continue
   const d=t.plan(id,[p,q])
   if(!d.error&&!d.bad.length){commitFree(t.c,d);t.grid.syncFree(t.c,null)}
  }
  for(const node of t.net().nodes){
   const loops=node.merged?[...node.merged.outer,...node.merged.inner].flatMap(r=>r.loops):[rim(node).filter((p,k,l)=>!k||distance(p,l[k-1])>1e-4)]
   merged+=!!node.merged
   for(const ps of loops){
    assert.ok(ps.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)),'seed '+seed)
    assert.ok(!crossed(ps),'seed '+seed+' keeps its kerbs apart')
   }
   if(node.merged)assert.ok(node.merged.outer.length===1,'seed '+seed+' paves one piece')
  }
 }
 assert.ok(merged>4,'the crowded cases go through the merged outline')
})
