// Prepares the townspeople from animated glTF characters.
//   node scripts/cast.mjs <folder with the .glb files> [path to meshoptimizer]
// The source files are listed in LANDSCAPES.md. They are CC0 characters by
// Quaternius. This script only runs when the cast changes: the game loads the
// small src/people.bin it writes. Requires `npm i --no-save meshoptimizer`.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
globalThis.self=globalThis
const T=await import('three')
const {GLTFLoader}=await import('three/examples/jsm/loaders/GLTFLoader.js')
const [folder,tool]=process.argv.slice(2)
const {MeshoptSimplifier}=await import(tool?pathToFileURL(tool).href:'meshoptimizer')
await MeshoptSimplifier.ready
const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4(),TAU=Math.PI*2

// Colour slots: skin, hair, top, bottom, shoes, accent, eyes, white.
const people={
 dress:{file:'nIItLV9nxS',rig:0,slots:{Formad_Head:{Red:1,Brown:6},Formal_Body:{LimeGreen:2,Gold:5},Formal_Legs:{LimeGreen:[2,.93]},Formal_Feet:{Red:4}}},
 blouse:{file:'qJ2gsTUBHL',rig:0,slots:{Casual_Body:{White:2},Casual_Legs:{Orange:3},Casual_Feet:{Grey:4},Casual_Head:{Hair_Blond:1,Hair_Brown:[1,.6],Brown:6}}},
 punk:{file:'djXoqejw6w',rig:0,slots:{Punk_Body:{Pink:2,Black:5},Punk_Legs:{Black:3},Punk_Feet:{Black:4,Grey:5},Punk_Head:{Pink:1,Black:5,Hair_Brown:[1,.6],Brown:6}}},
 suit:{file:'JFrLIKqvCH',rig:1,slots:{Suit_Legs:{Suit:3},Suit_Feet:{Black:4},Suit_Body:{Suit:2,White:7,Tie:5}}},
 farmer:{file:'7pn3R6hPvE',rig:1,slots:{Farmer_Feet:{Brown2:[4,.8],Brown:4},Farmer_Pants:{LightBlue:3},Farmer_Body:{Brown:2,LightBlue:3,Beige:[5,.8]},Farmer_Head:{Beige:5,Red:2}}},
 hoodie:{file:'gKLBoRsyKe',rig:1,slots:{Casual_Feet:{White:7,Purple:4},Casual_Legs:{LightBlue:3},Casual_Body:{Purple:2}}},
 tee:{file:'kZ3DmIoGip',rig:1,slots:{Casual2_Feet:{White:7,Red_Dark:4},Casual2_Body:{LightBrown:2},Casual2_Legs:{LightBlue:3}}}
}
const common={Skin:0,Skin_Darker:[0,.9],Hair:1,Eyebrows:[1,.6],Eye:6}
const load=file=>new Promise((yes,no)=>{
 const b=readFileSync(join(folder,file+'.glb'))
 new GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'',yes,no)
})

// ---- Skeleton. Fingers follow the wrist, in the curl of the idle pose.
const joints=['Hips','Abdomen','Torso','Chest','Neck','Head','ShoulderL','UpperArmL','LowerArmL','WristL','ShoulderR','UpperArmR','LowerArmR','WristR','UpperLegL','LowerLegL','FootL','UpperLegR','LowerLegR','FootR']
// Frames that keep the axes of the model, to hang hats and bags from.
const anchors=['head','chest','hips','handL','handR']
const parentOf={Body:'Hips',Root:'Hips',PTL:'FootL',PTR:'FootR'}
function home(bone){
 for(let b=bone;b;b=b.parent){
  if(joints.includes(b.name))return b.name
  if(parentOf[b.name])return parentOf[b.name]
 }
 return 'Hips'
}
const children={UpperArmL:['LowerArmL','WristL'],LowerArmL:['WristL'],UpperArmR:['LowerArmR','WristR'],LowerArmR:['WristR'],UpperLegL:['LowerLegL','FootL'],LowerLegL:['FootL'],UpperLegR:['LowerLegR','FootR'],LowerLegR:['FootR'],
 Chest:['Neck','Head','ShoulderL','UpperArmL','LowerArmL','WristL','ShoulderR','UpperArmR','LowerArmR','WristR'],Head:[],Neck:['Head'],FootL:[],FootR:[],WristL:[],WristR:[]}
children.Torso=['Chest',...children.Chest];children.Abdomen=['Torso',...children.Torso]
children.Hips=['Abdomen',...children.Abdomen]

async function rig(gltf){
 gltf.scene.updateMatrixWorld(true)
 let skeleton,root
 gltf.scene.traverse(o=>{if(o.isSkinnedMesh)skeleton??=o.skeleton;if(o.isBone&&!o.parent.isBone)root??=o.parent})
 const space=root.matrixWorld.clone(),back=space.clone().invert()
 const rest={},bind={}
 skeleton.bones.forEach((b,i)=>{rest[b.name]=space.clone().multiply(skeleton.boneInverses[i].clone().invert());bind[b.name]=skeleton.boneInverses[i].clone().multiply(back)})
 const mixer=new T.AnimationMixer(gltf.scene),bones=Object.fromEntries(skeleton.bones.map(b=>[b.name,b]))
 const clip=name=>gltf.animations.find(a=>a.name.endsWith('|'+name))
 const at=(name,f)=>{
  const c=clip(name)
  mixer.stopAllAction();mixer.clipAction(c).play();mixer.setTime(c.duration*(f%1));gltf.scene.updateMatrixWorld(true)
  return Object.fromEntries(Object.entries(bones).map(([n,b])=>[n,b.matrixWorld.clone()]))
 }
 return {space,rest,bind,at,skeleton,where:n=>V().setFromMatrixPosition(rest[n])}
}
// ---- Pose tools, working on world matrices.
const pos=(p,n)=>V().setFromMatrixPosition(p[n])
function apply(p,names,m){for(const n of names)p[n].premultiply(m)}
function turnAt(p,name,q){
 const o=pos(p,name),m=M().makeTranslation(o.x,o.y,o.z).multiply(M().makeRotationFromQuaternion(q)).multiply(M().makeTranslation(-o.x,-o.y,-o.z))
 apply(p,[name,...children[name]],m)
}
const spin=(axis,a)=>new T.Quaternion().setFromAxisAngle(axis,a)
const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
// Two bones reach a target, bending towards the pole.
function reach(p,[a,b,c],target,pole){
 const A=pos(p,a),B=pos(p,b),C=pos(p,c),l=A.distanceTo(B),m=B.distanceTo(C)
 const to=target.clone().sub(A),d=Math.min(to.length(),l+m-1e-3),dir=to.normalize()
 const side=pole.clone().sub(A).addScaledVector(dir,-pole.clone().sub(A).dot(dir)).normalize()
 const x=(l*l-m*m+d*d)/(2*d),h=Math.sqrt(Math.max(0,l*l-x*x))
 const elbow=A.clone().addScaledVector(dir,x).addScaledVector(side,h)
 turnAt(p,a,new T.Quaternion().setFromUnitVectors(B.sub(A).normalize(),elbow.clone().sub(A).normalize()))
 const b2=pos(p,b),c2=pos(p,c),end=A.clone().addScaledVector(dir,d)
 turnAt(p,b,new T.Quaternion().setFromUnitVectors(c2.sub(b2).normalize(),end.sub(b2).normalize()))
}
const arm=s=>['UpperArm'+s,'LowerArm'+s,'Wrist'+s],leg=s=>['UpperLeg'+s,'LowerLeg'+s,'Foot'+s]
const shift=(p,x,y,z)=>apply(p,['Hips',...children.Hips,'UpperLegL','LowerLegL','FootL','UpperLegR','LowerLegR','FootR'],M().makeTranslation(x,y,z))
// Keeps the sole level, or on tiptoe with a negative angle.
function sole(p,s,r,pitch=0,yaw=0){
 const o=pos(p,'Foot'+s),q=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ')),base=new T.Quaternion(),t=V(),k=V()
 r.rest['Foot'+s].decompose(t,base,k)
 p['Foot'+s].compose(o,q.multiply(base),k)
}
const L=s=>s==='L'?1:-1

function clips(r){
 const walk=f=>r.at('Walk',f),idle=f=>r.at('Idle_Neutral',f)
 const ankle=r.where('FootL').y
 // The free hand stays relaxed near the thigh, or holds what it carries.
 const hold=(p,f)=>{reach(p,arm('R'),V(-.27,1.17+.012*Math.sin(TAU*2*f),.22),V(-.6,.9,-.3));return p}
 const push=(p,f)=>{for(const s of 'LR')reach(p,arm(s),V(L(s)*.22,1.02+.01*Math.sin(TAU*2*f),.44),V(L(s)*.7,.8,-.2));return p}
 // The pole rests on the shoulder. The arm on that side steadies it.
 const carry=side=>(p,f)=>{const c=pos(p,'Shoulder'+side);reach(p,arm(side),V(c.x+L(side)*.2,1.5,.2),V(L(side)*.95,1.05,-.05));return p}
 function sit(p,f,seat=.55,out=.5){
  shift(p,0,seat-pos(p,'UpperLegL').y+.02,0)
  const h=pos(p,'Hips')
  shift(p,0,0,-h.z-.02)
  for(const s of 'LR'){reach(p,leg(s),V(L(s)*.115,ankle,out),V(L(s)*.2,1.4,.9));sole(p,s,r)}
  return p
 }
 const table=(p,f)=>{sit(p,f);const up=Math.max(0,Math.sin(TAU*f))**3;reach(p,arm('R'),V(-.2+.14*up,.92+.36*up,.4-.13*up),V(-.6,.6,-.2));reach(p,arm('L'),V(.2,.9,.38),V(.6,.6,-.2));return p}
 const drive=(p,f)=>{sit(p,f,.55,.42);for(const s of 'LR')reach(p,arm(s),V(L(s)*.1,.95+.012*Math.sin(TAU*f),.42),V(L(s)*.6,.6,-.1));return p}
 const ride=(p,f)=>{
  shift(p,0,1.16-pos(p,'UpperLegL').y,-.24-pos(p,'Hips').z)
  turnAt(p,'Abdomen',spin(X,.2));turnAt(p,'Head',spin(X,-.17))
  for(const s of 'LR'){
   const a=TAU*f,k=L(s)
   reach(p,leg(s),V(k*.13,.6+k*.229*Math.sin(a),-.05+k*.229*Math.cos(a)),V(k*.22,1.4,1.2));sole(p,s,r,.18+.14*k*Math.sin(a))
   reach(p,arm(s),V(k*.29,1.46,.4),V(k*.6,1.1,-.1))
  }
  return p
 }
 // A catwalk: feet on one line, heels high, hips swinging over each step.
 const heels=(p,f,going)=>{
  const beat=Math.sin(TAU*f+heelPhase),feet=Object.fromEntries([...'LR'].map(s=>[s,pos(p,'Foot'+s)]))
  shift(p,going?beat*.035:.02,.085,0)
  turnAt(p,'Hips',new T.Quaternion().setFromEuler(new T.Euler(0,going?-beat*.2:0,going?beat*.13:.06)))
  turnAt(p,'Torso',new T.Quaternion().setFromEuler(new T.Euler(-.05,going?beat*.28:0,going?-beat*.17:-.07)))
  turnAt(p,'Head',new T.Quaternion().setFromEuler(new T.Euler(-.05,going?-beat*.08:0,going?beat*.05:.04)))
  for(const s of 'LR'){
   const q=feet[s],lift=Math.max(0,q.y-ankle)
   reach(p,leg(s),V(going?q.x*.34:L(s)*.09,ankle+.085+lift,q.z+(going?0:s==='L'?.1:0)),V(going?q.x*.6:L(s)*.14,.7,1.6))
   sole(p,s,r,.62+(going?Math.min(.5,lift*2.2):0),going?0:L(s)*.16)
  }
  return p
 }
 const queenArms=(p,f,going)=>{
  const beat=Math.sin(TAU*f+heelPhase),h=pos(p,'Hips'),c=pos(p,'UpperArmR')
  reach(p,arm('L'),V(h.x+.17,h.y+.06,h.z+.05),V(.75,1.15,-.35))
  if(going)reach(p,arm('R'),V(c.x-.2,1.04+.05*Math.abs(beat),c.z-.3*beat+.03),V(-.8,1.1,-.5))
  else reach(p,arm('R'),V(c.x-.2,1.27+.03*Math.sin(TAU*f),.34),V(-.7,.9,-.1))
  return p
 }
 let heelPhase=0
 // Heel contacts of the walk, and the length of one cycle in metres.
 const n=48,track=Array.from({length:n},(_,i)=>{const p=walk(i/n);return {L:pos(p,'FootL'),R:pos(p,'FootR')}})
 let gait=0,count=0
 for(const s of 'LR'){
  const low=Math.min(...track.map(t=>t[s].y))
  for(let i=0;i<n;i++){const a=track[i][s],b=track[(i+1)%n][s];if(a.y<low+.02&&b.y<low+.02&&b.z<a.z){gait+=(a.z-b.z)*n;count++}}
 }
 const stride=gait/count
 const strike=s=>{let k=0;for(let i=0;i<n;i++)if(track[i][s].z>track[k][s].z)k=i;return k/n}
 const beats=[strike('L'),strike('R')]
 heelPhase=Math.PI/2-TAU*(beats[0]+.12)
 const royal=(p,f)=>{
  sit(p,f,.62,.5)
  const h=pos(p,'Hips');turnAt(p,'Torso',new T.Quaternion().setFromEuler(new T.Euler(-.06,.1*Math.sin(TAU*f),.05*Math.sin(TAU*f))))
  // Legs crossed at the knee, one heel in the air.
  reach(p,leg('L'),V(.02,.2,.62),V(.1,1.5,.9));sole(p,'L',r,.55)
  reach(p,leg('R'),V(-.05,.32,.72),V(-.05,1.7,.8));sole(p,'R',r,.75,.1)
  reach(p,arm('L'),V(.36,.9,.18),V(.8,.8,-.3))
  const a=TAU*2*f;reach(p,arm('R'),V(-.44-.1*Math.sin(a),1.52+.03*Math.cos(a),.24),V(-.8,.8,.1))
  return p
 }
 const list={
  walk:[24,walk],idle:[12,idle],walkHold:[24,f=>hold(walk(f),f)],idleHold:[12,f=>hold(idle(f),f)],
  walkPush:[24,f=>push(walk(f),f)],idlePush:[8,f=>push(idle(f),f)],wave:[20,f=>r.at('Wave',f)],
  table:[24,f=>table(idle(f),f)],sit:[12,f=>sit(idle(f),f)],drive:[12,f=>drive(idle(f),f)],ride:[24,f=>ride(idle(f),f)]
 }
 return {list,stride,beats,
  bearer:{walkL:[24,f=>carry('L')(walk(f),f)],idleL:[8,f=>carry('L')(idle(f),f)],walkR:[24,f=>carry('R')(walk(f),f)],idleR:[8,f=>carry('R')(idle(f),f)]},
  queen:{strut:[32,f=>queenArms(heels(walk(f),f,true),f,true)],pose:[16,f=>queenArms(heels(idle(f),f,false),f,false)],throne:[32,f=>royal(idle(f),f)]}}
}

// ---- Meshes
function build(gltf,r,who){
 const curl=r.at('Idle_Neutral',0)
 const verts=[],index=[],known=new Map()
 const names=r.skeleton.bones.map(b=>b.name),to=r.skeleton.bones.map(b=>joints.indexOf(home(b)))
 // Where a finger sits once its hand has the relaxed pose.
 const relaxed=r.skeleton.bones.map((b,i)=>{
  const h=home(b);if(h===b.name)return null
  return r.rest[h].clone().multiply(curl[h].clone().invert()).multiply(curl[b.name]).multiply(r.bind[b.name])
 })
 gltf.scene.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const part=o.name.replace(/_\d+$/,''),map=who.slots[part]?.[o.material.name]??common[o.material.name]
  if(map==null)throw new Error(part+' '+o.material.name)
  const [slot,shade]=Array.isArray(map)?map:[map,1],g=o.geometry,p=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight
  const ids=[]
  for(let v=0;v<p.count;v++){
   const raw=V().fromBufferAttribute(p,v).applyMatrix4(r.space),at=V(),weights=new Map()
   let total=0
   for(let k=0;k<4;k++){
    const w=sw.getComponent(v,k);if(w<=.001)continue
    const j=si.getComponent(v,k);total+=w
    at.addScaledVector(relaxed[j]?raw.clone().applyMatrix4(relaxed[j]):raw,w);weights.set(to[j],(weights.get(to[j])??0)+w)
   }
   at.divideScalar(total||1)
   const best=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,3),sum=best.reduce((n,b)=>n+b[1],0)
   let tone=slot
   if(who===people.farmer&&slot===2&&['WristL','WristR'].includes(joints[best[0][0]]))tone=0
   const key=[raw.x,raw.y,raw.z].map(v=>Math.round(v*2e4)).join()+'|'+tone+'|'+shade
   let id=known.get(key)
   if(id==null){id=verts.length;known.set(key,id);verts.push({at,slot:tone,shade,j:best.map(b=>b[0]),w:best.map(b=>b[1]/sum)})}
   ids.push(id)
  }
  for(let k=0;k<g.index.count;k+=3){
   const t=[0,1,2].map(j=>ids[g.index.getX(k+j)])
   if(new Set(t).size===3)index.push(...t)
  }
 })
 return finish(verts,index)
}
function finish(verts,index){
 const place=new Map(),normal=verts.map(()=>V())
 // One smooth normal per position, shared across colours.
 const key=v=>[v.at.x,v.at.y,v.at.z].map(n=>Math.round(n*1e4)).join()
 for(let k=0;k<index.length;k+=3){
  const [a,b,c]=[0,1,2].map(j=>verts[index[k+j]].at),n=b.clone().sub(a).cross(c.clone().sub(a))
  for(let j=0;j<3;j++){const id=key(verts[index[k+j]]);if(!place.has(id))place.set(id,V());place.get(id).add(n)}
 }
 verts.forEach((v,i)=>normal[i].copy(place.get(key(v))??Y).normalize())
 return {verts,normal,index:Uint32Array.from(index)}
}
function lighten({verts,normal,index},target,error=.03){
 const p=new Float32Array(verts.flatMap(v=>v.at.toArray())),n=new Float32Array(normal.flatMap(v=>v.toArray()))
 const [out]=MeshoptSimplifier.simplifyWithAttributes(index,p,3,n,3,[.35,.35,.35],null,Math.min(index.length,target*3),error,[])
 const used=new Map(),list=[],nn=[]
 for(const i of out)if(!used.has(i)){used.set(i,list.length);list.push(verts[i]);nn.push(normal[i])}
 return {verts:list,normal:nn,index:Uint32Array.from(out,i=>used.get(i))}
}

// ---- The queen: the dress model with a wig, a crown, gloves and heels.
function dressQueen(mesh,r){
 const {verts,index}=mesh,v=[...verts].map(q=>({...q,at:q.at.clone()})),ix=[...index]
 const J=n=>joints.indexOf(n),head=r.where('Head')
 for(const q of v){
  // The original hair disappears under the wig. Long satin gloves, a
  // deeper neckline and a full sequined skirt.
  if(q.slot===1&&q.shade===1)q.at.lerp(V(head.x,head.y+.1,head.z-.01),.12)
  if(q.slot===0&&['LowerArmL','LowerArmR','WristL','WristR'].includes(joints[q.j[0]]))q.slot=5
 }
 const add=(geo,m,slot,shade,joint)=>{
  geo=geo.index?geo:geo;const p=geo.attributes.position,base=v.length,w=V()
  for(let i=0;i<p.count;i++){
   w.fromBufferAttribute(p,i).applyMatrix4(m)
   const skin=typeof joint==='function'?joint(w):[[J(joint)],[1]]
   v.push({at:w.clone(),slot,shade,j:skin[0],w:skin[1]})
  }
  const n=geo.index?geo.index.count:p.count
  for(let i=0;i<n;i++)ix.push(base+(geo.index?geo.index.getX(i):i))
 }
 const put=(x,y,z,a=1,b=a,c=a,rx=0,ry=0,rz=0)=>M().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(a,b,c))
 const ball=(x,y,z,a,b,c,slot,shade=1,joint='Head',rz=0)=>add(new T.SphereGeometry(1,a>.05?14:9,a>.05?10:6),put(x,y,z,a,b,c,0,0,rz),slot,shade,joint)
 const h=head.y
 // A towering wig in two tones, rolled curls down to the shoulders.
 ball(0,h+.2,-.035,.145,.13,.14,1);ball(0,h+.33,-.03,.135,.12,.125,1,1.16);ball(0,h+.45,-.015,.1,.095,.095,1)
 for(const s of [-1,1]){
  ball(s*.075,h+.39,.055,.07,.08,.06,1,1.2,'Head',s*.5);ball(s*.11,h+.26,.03,.055,.09,.075,1,1.05)
  for(let k=0;k<5;k++)ball(s*(.125+.018*Math.sin(k*2.1)),h+.14-k*.072,-.035-.012*k,.052-.003*k,.05,.055,1,k%2?1.2:.95)
 }
 for(let k=0;k<4;k++)ball(-.05+k*.033,h+.12-k*.05,-.13,.075,.07,.05,1,k%2?1.15:.95)
 // Crown with points and pearls.
 add(new T.CylinderGeometry(.092,.086,.035,18,1,true),put(0,h+.5,-.005),5,1.5,'Head')
 add(new T.CylinderGeometry(.09,.084,.035,18,1,true).scale(-1,1,1),put(0,h+.5,-.005,.97),5,1.1,'Head')
 for(let k=0;k<9;k++){const a=k*TAU/9;add(new T.ConeGeometry(.016,.075,5),put(Math.sin(a)*.09,h+.55,Math.cos(a)*.09-.005),5,1.55,'Head');ball(Math.sin(a)*.091,h+.592,Math.cos(a)*.091-.005,.011,.011,.011,7,1)}
 // Make-up, placed from the eyes of the model itself.
 const eyes=verts.filter(q=>q.slot===6)
 for(const s of [-1,1]){
  const side=eyes.filter(q=>q.at.x*s>0),box=new T.Box3().setFromPoints(side.map(q=>q.at)),c=box.getCenter(V()),z=box.max.z
  if(process.env.LOOK)console.log('eye',s,c.toArray().map(n=>n.toFixed(3)),'top',box.max.y.toFixed(3),'low',box.min.y.toFixed(3),'z',z.toFixed(3))
  const y=box.min.y+.011,x=c.x+s*.002,tilt=s*.16
  // Shadow in two tones, the white of the eye, a green iris and full lashes.
  ball(x+s*.004,y+.013,z-.011,.027,.017,.012,2,1.3,'Head',tilt);ball(x+s*.012,y+.024,z-.015,.024,.008,.011,5,1.35,'Head',s*.36)
  ball(x,y,z-.006,.0195,.0105,.01,7,1.1,'Head',tilt);ball(x-s*.001,y+.0008,z+.0005,.0078,.0088,.0045,3,.42);ball(x-s*.001,y+.0008,z+.0032,.0042,.005,.0025,6);ball(x+.0022,y+.0038,z+.0052,.0016,.0016,.001,7,1.2)
  ball(x+s*.001,y+.0098,z-.0015,.021,.0032,.0075,6,1,'Head',tilt)
  for(let k=0;k<6;k++)add(new T.ConeGeometry(.0024,.02,4),put(x+s*(-.012+k*.0068),y+.0165+k*.0011,z+.004-k*.0016,1,1,1,.5,0,-s*(-.25+k*.19)),6,1,'Head')
  ball(x+s*.022,y-.036,z-.02,.02,.012,.012,2,1.15)
  // Chandelier earrings.
  ball(s*.096,h+.03,.01,.012,.016,.01,5,1.4);ball(s*.097,h,.012,.016,.022,.012,7);ball(s*.097,h-.032,.012,.01,.014,.009,5,1.4)
 }
 const front=V(0,0,-9);for(const q of verts)if(q.slot===0&&Math.abs(q.at.x)<.02&&q.at.y>h+.0&&q.at.y<h+.06&&q.at.z>front.z)front.copy(q.at)
 if(process.env.LOOK)console.log('chin',front.toArray().map(n=>n.toFixed(3)))
 const lipY=h+.018,lipZ=Math.max(...verts.filter(q=>q.slot===0&&Math.abs(q.at.x)<.02&&Math.abs(q.at.y-lipY)<.02).map(q=>q.at.z))
 for(const s of [-1,1])ball(s*.009,lipY+.005,lipZ-.001,.012,.0055,.006,4,1.5,'Head',-s*.3)
 ball(0,lipY-.004,lipZ-.001,.0165,.0065,.007,4,1.7)
 ball(.03,lipY+.014,lipZ-.012,.003,.003,.003,6)
 // Sequins caught by the light all over the dress.
 const skin=finish(v.slice(0,verts.length),ix.slice(0,index.length)).normal,sheet=new T.PlaneGeometry(.0105,.0105),q4=new T.Quaternion()
 let glitter=0
 for(let k=0;k<index.length;k+=3){
  const t=[0,1,2].map(j=>index[k+j])
  if(t.some(i=>verts[i].slot!==2))continue
  const [A,B,C]=t.map(i=>verts[i].at),area=B.clone().sub(A).cross(C.clone().sub(A)).length()/2
  for(let n=Math.floor(area*1500+((k*.618)%1));n>0;n--){
   const u=(glitter*.7548)%1,w=((glitter*.5698)%1)*(1-u),o=A.clone().multiplyScalar(1-u-w).addScaledVector(B,u).addScaledVector(C,w),m=skin[t[0]]
   q4.setFromUnitVectors(Z,m.clone().add(V(Math.sin(glitter*2.1)*.35,Math.cos(glitter*1.3)*.35,0)).normalize())
   add(sheet,M().compose(o.addScaledVector(m,.004),q4,V(1,1,1)),glitter%5?2:7,[1.9,1.35,.8,1.6,1.15][glitter%5],()=>[verts[t[0]].j,verts[t[0]].w]);glitter++
  }
 }
 // A feather boa across the shoulders, falling on both sides.
 const chest=r.where('Chest')
 for(let k=0;k<150;k++){
  const t=k/149*2-1,a=Math.abs(t),drop=Math.max(0,a-.5)*2,x=Math.sign(t)*Math.min(.2,a*.4)+(drop?Math.sign(t)*.035*Math.sin(drop*5):0)
  const y=chest.y+.2-.05*a-drop*.62,z=chest.z-.12*Math.cos(Math.min(1,a*2)*Math.PI/2)+.13*Math.min(1,a*1.7),n=k*2.4,o=.024
  add(new T.TetrahedronGeometry(.041+.012*((k*.618)%1),1),put(x+Math.sin(n)*o,y+Math.cos(n)*o,z+Math.sin(n*1.7)*o,1,1.15,1,k,k*1.7),7,.94+.2*((k*.37)%1),drop>.15?'Torso':'Chest')
 }
 // Platform stilettos.
 for(const s of 'LR'){
  const shoe=verts.filter(q=>q.slot===4&&q.at.x*L(s)>0).map(q=>q.at),b=new T.Box3().setFromPoints(shoe),cx=(b.min.x+b.max.x)/2,j='Foot'+s
  if(process.env.LOOK)console.log('shoe',s,b.min.toArray().map(n=>n.toFixed(3)),b.max.toArray().map(n=>n.toFixed(3)))
  // Drawn in the flat rest pose: the tilt of the foot stands them upright.
  const heel=M().makeTranslation(cx,b.min.y+.012,b.min.z+.022).multiply(M().makeRotationX(-.62)).multiply(M().makeTranslation(0,-.052,0))
  add(new T.CylinderGeometry(.021,.007,.112,10),heel,4,1.35,j)
  ball(cx,b.min.y+.002,b.max.z-.055,.042,.018,.062,4,1.35,j)
  ball(cx,b.min.y+.055,b.max.z-.06,.016,.012,.012,5,1.5,j)
 }
 return {close:()=>finish(v,ix)}
}
// A tulle train open at the front. It stays behind when she takes her seat.
function train(r){
 const v=[],ix=[],hip=r.where('Hips'),turns=40,rings=12,J=n=>joints.indexOf(n)
 for(let i=0;i<=rings;i++)for(let k=0;k<=turns;k++){
  const t=i/rings,a=Math.PI+(k/turns-.5)*2*(2.35-.35*t),fold=1+.075*t*Math.sin(k*2.05),flare=(.135+.2*t**.8+.1*t*t)*fold
  const back=.36*t*(.35+.65*t)*Math.max(0,-Math.cos(a)),y=hip.y+.05-(hip.y+.03)*t+(i===rings?.012*Math.sin(k*2.05):0)
  const leg=.32*t*(Math.sin(a)>.25||Math.sin(a)<-.25?1:0)
  v.push({at:V(Math.sin(a)*flare,y,hip.z+Math.cos(a)*flare-back),slot:i===rings?5:2,shade:(1.15-.3*t)*(1+.12*Math.sin(k*2.05)),j:[J('Hips'),J(Math.sin(a)>0?'UpperLegL':'UpperLegR')],w:[1-leg,leg]})
 }
 const w=turns+1
 for(let i=0;i<rings;i++)for(let k=0;k<turns;k++){const a=i*w+k;ix.push(a,a+w,a+1,a+1,a+w,a+w+1)}
 // The lining is its own surface so both sides catch the light.
 const n=v.length,m=ix.length;for(let i=0;i<n;i++)v.push({...v[i],at:v[i].at.clone().add(V(0,0,.002)),slot:v[i].slot===5?5:4,shade:1.1})
 for(let k=0;k<m;k+=3)ix.push(ix[k]+n,ix[k+2]+n,ix[k+1]+n)
 return finish(v,ix)
}

// ---- Bake
const gltf={},rigs=[]
for(const [name,who] of Object.entries(people))gltf[name]=await load(who.file)
rigs[0]=await rig(gltf.dress);rigs[1]=await rig(gltf.suit)
for(const [name,who] of Object.entries(people)){
 const own=await rig(gltf[name])
 for(const j of joints)if(own.where(j).distanceTo(rigs[who.rig].where(j))>.002)throw new Error(name+' has another skeleton: '+j)
}
const rows=[],table=[]
const texels=(joints.length+anchors.length)*3
function record(r,p){
 const row=new Float32Array(texels*4)
 const store=(k,m)=>{const e=m.elements;for(let i=0;i<3;i++)row.set([e[i],e[4+i],e[8+i],e[12+i]],4*(3*k+i))}
 joints.forEach((n,k)=>store(k,p[n].clone().multiply(r.bind[n])))
 const frame=n=>{const o=r.where(n);return p[n].clone().multiply(r.bind[n]).multiply(M().makeTranslation(o.x,o.y,o.z))}
 store(joints.length,frame('Head'));store(joints.length+1,frame('Chest'));store(joints.length+2,frame('Hips'))
 for(const [k,s] of [[3,'L'],[4,'R']]){
  // Bags and umbrellas hang upright whatever the arm does.
  const o=pos(p,'Wrist'+s),d=o.clone().sub(pos(p,'LowerArm'+s)).normalize().multiplyScalar(.075)
  store(joints.length+k,M().makeTranslation(o.x+d.x,o.y+d.y,o.z+d.z))
 }
 rows.push(row)
}
for(const [k,r] of rigs.entries()){
 const {list,stride,beats,bearer,queen}=clips(r),entry={stride,beats,clips:{},head:r.where('Head').y}
 for(const [name,[n,pose]] of Object.entries({...list,...k?bearer:queen})){
  entry.clips[name]=[rows.length,n]
  for(let f=0;f<=n;f++)record(r,pose(f===n?0:f/n))
 }
 table.push(entry)
}
const parts=[],chunks=[]
let offset=0
const push=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength),pad=(4-b.length%4)%4;chunks.push(b,Buffer.alloc(pad));const at=offset;offset+=b.length+pad;return at}
function pack(name,rigId,level,m){
 const n=m.verts.length,p=new Int16Array(n*4),q=new Int8Array(n*4),j=new Uint8Array(n*4),w=new Uint8Array(n*4)
 m.verts.forEach((v,i)=>{
  p.set([v.at.x,v.at.y,v.at.z].map(c=>Math.round(c*12000)),4*i);p[4*i+3]=v.slot
  q.set(m.normal[i].toArray().map(c=>Math.round(c*127)),4*i);q[4*i+3]=Math.round((v.shade-1)*100)
  v.j.forEach((b,k)=>j[4*i+k]=b);v.w.forEach((b,k)=>w[4*i+k]=Math.round(b*255))
 })
 parts.push({name,rig:rigId,level,count:n,index:m.index.length,at:{p:push(p),q:push(q),j:push(j),w:push(w),i:push(n<65536?Uint16Array.from(m.index):m.index)}})
 console.log(name,level,m.index.length/3,'triangles',n,'vertices')
}
for(const [name,who] of Object.entries(people)){
 const full=build(gltf[name],rigs[who.rig],who)
 pack(name,who.rig,'near',lighten(full,2600,.006))
 pack(name,who.rig,'far',lighten(full,620,.05))
}
const base=lighten(build(gltf.dress,rigs[0],people.dress),5200,.003),q=dressQueen(base,rigs[0])
pack('queen',0,'near',q.close());pack('train',0,'near',train(rigs[0]))
const pixels=Uint16Array.from(rows.flatMap(r=>[...r]),v=>T.DataUtils.toHalfFloat(v))
const head=JSON.stringify({texels,rows:rows.length,joints,anchors,rigs:table,parts,pixels:push(pixels)})
const json=Buffer.from(head.padEnd(Math.ceil(head.length/4)*4)),size=Buffer.alloc(8);size.write('CAST');size.writeUInt32LE(json.length,4)
const out=Buffer.concat([size,json,...chunks])
writeFileSync(new URL('../src/people.bin',import.meta.url),out)
console.log(rows.length,'poses',out.length,'bytes',table.map(t=>[t.stride.toFixed(2),t.beats.map(b=>b.toFixed(2)).join('/'),t.head.toFixed(2)].join(' ')))
