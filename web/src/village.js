import {canalView} from './canals.js'
import {canalDraft,isWaterway} from './waterways.js'
import {sideView} from './sideView.js'
import {borders,contact} from './plotFit.js'
import {drawApron,shore} from './shoreBuilding.js'
import {draft,farmAccess,detached,setback} from './drawing.js'
import {append,appendRoad,distance,project} from './stroke.js'
import {quaySides} from './reroute.js'
import {demonstrate,hints,roadSurface,roadSteps,yardSurface,exposed} from './drawView.js'
import {weatheredGLSL,weatherUniforms,glossOut} from './weathered.js'
import {wedge,prow} from './recompose.js'
import {pocketPlan,pocketKinds,doorPaths} from './pockets.js'
import {pocketSurface,furnishPocket} from './pocketView.js'
import {reshapeCourt} from './courtDrawing.js'
import {forecourtMaterial,backyards,gardenStyle,courtKinds} from './backyards.js'
import {label} from './labels.js'
import {icon} from './hud.js'
import {lookout,opening} from './lookout.js'
import {designFor,tierFor} from './designs.js'
import {landforms} from './landforms.js'
import {escarpments} from './escarpment.js'
import {shoreLots,drySoil,CUTS,SEA} from './rivers.js'
import {scenery} from './scenery.js'
import {beyondSquare,reliefShade,openCorners} from './diorama.js'
import {contextMinZoom} from './wireland.js'
import {groundProfile} from './foundations.js'
import {limestoneSites,ledges} from './limestone.js'
import {marineTool,pierPoint,pierPlan,drawPier,marina,lightModel,waterfrontStyle,lighthouse} from './marina.js'
import {patrols,place,watchtower} from './defence.js'
import {styles} from './styles.js'
import {neighbourhoodGuide} from './advice.js'
import {profiles,urbanPlan,dailyEvent,streetscape,fair} from './urban.js'
import {shoreRock,slopeRock,granite} from './coast.js'
import {streetLabels} from './streetNames.js'
import {squareKey,squareRadius,squareNodes,roundabout} from './streetNet.js'
import {network,inJunction,aprons} from './junctions.js'
import {liftOf} from './junctionView.js'
import {seamOverlay} from './seamView.js'
import {crossings,spatial} from './footprints.js'
import {automaticCrossing,boulevardCrossing,overpass,drawOverpass} from './overpass.js'
import {textiles} from './festoons.js'
import {pastures,drawPasture,layout} from './pastures.js'
import {flocks} from './herds.js'
import {patio} from './patio.js'
import {porchDraft,buildingDraft} from './freebuild.js'
import {terrace,crossesStreet,outlineLot,terraceGroups,terraceFloor,furnishTerrace} from './roadside.js'
import {summits} from './sky.js'
import {mistStrength,skyline,framing} from './mist.js'
import {harbour} from './harbour.js'
import {snapQuay} from './promenade.js'
import {waterfront,freeWall,crossing,drawDeck,riverDeck,riverSpans,piers} from './waterfront.js'
import {enclosures,courtPlans} from './courtyard.js'
import {encampment} from './society.js'
import {smooth} from './footpaths.js'
import {berth,portLevel,portMax,portOf,wingAt} from './ports.js'
import {eveningWeight} from './routines.js'
import {isShop,shopLevel,shopTitle} from './commerce.js'
import {passage,canArch} from './game.js'
import {furnish} from './squares.js'
import {gardenMaterial} from './gardens.js'
import {approaches} from './traffic.js'
import {life} from './life.js'
import {houses,modelFor,FLOATS} from './houses.js'
import {batches,tilesFor,releaseGroup,recycle,pickSectors,gather} from './batches.js'
import {landscapes} from './landmarks.js'
import {isZone,zonePlan,zoneName,divisions,monumentSize} from './zones.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {ids,X,Y,surfaceHeight,outline,neighbours} from './land'

import {townMesh,convert,sample as elevate,raster} from './mesh.js'
import {isLine,traceLine,composeStreet,improveTrail,hasEdge,edgeDistance,streetMask,walk} from './lines.js'
import {isStreet} from './streets.js'
import {paving,warpInstances,softenBuildingShadows} from './paving.js'
import {architecture} from './architecture.js'
import {foliageShapes,CROWN,CLUMP,isWood} from './foliage.js'
import {stoneShapes,stones,STONES} from './stones.js'
import {tussocks,margin} from './fields.js'
import {lookFor,localStyle} from './localStyles.js'
import {furnishPlot,furnishLane} from './plotLife.js'
import {landscape,plantsFor,drawTree,drawRelief,soilColor,species} from './biomes.js'


// A barchan has a long windward slope and an abrupt slip face.
// Duplicate the crest to keep a sharp normal between the two faces.
function dune(){
 const points=[],indices=[]
 for(const slope of [[[-.5,0],[-.27,.24],[-.1,.66],[.035,1]],[[.035,1],[.15,.4],[.29,0]]]){
  for(let k=0;k<=10;k++){
   const u=k/5-1,arch=1-u*u
   for(const [j,[z,h]] of slope.entries()){
    const i=points.length/3,n=slope.length
    points.push(u*.5,h*arch-.5,z*(.38+.62*arch)+.37*u*u+.045*u+.065*Math.sin(u*5))
    if(k&&j)indices.push(i-n-1,i-n,i,i-n-1,i,i-1)
   }
  }
 }
 const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}
// Flared roof of a round tower: smooth from the eaves to the finial.
const spire=()=>new T.LatheGeometry([[.3,-.5],[.5,-.5],[.485,-.46],[.38,-.29],[.25,-.02],[.12,.27],[0,.5]].map(p=>new T.Vector2(...p)),14)
function archPanel(round=false){
 const shape=new T.Shape()
 const w=round?.5:.39,angle=round?0:.67
 shape.moveTo(-w,-.5)
 shape.lineTo(-w,round?.15:.09)
 shape.absellipse(0,round?.15:.245,.5,round?.35:.255,Math.PI+angle,-angle,true)
 shape.lineTo(w,-.5)
 return new T.ShapeGeometry(shape,10)
}

export function village(root,camp,onBuild,preview=false,tool=()=>({}),play){
 const grid=townMesh(camp)
 convert(camp,grid)
 const {field,site,cells}=camp,{mask,anchor}=site
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.1,440)
 // Biome, soils and plants follow the climate and the surveyed cover.
 const scape=landscape(camp)
 scene.background=new T.Color(scape.biome.sky)
 // Street trees adopt a species of the region. Temperate towns keep
 // the original plane-tree silhouette.
 const avenue={desert:'date',americanDesert:'date',island:'coconut',rainforest:'royalPalm',cloudforest:'treeFern',savanna:'flame',semiarid:'ghaf',monsoon:'flame',subtropical:'sabal',mediterranean:'cypress',australian:'eucalyptus',boreal:'downy',steppe:'poplar',coldDesert:'poplar',montane:'larch',alpine:'arolla'}[scape.id]

 const renderer=new T.WebGLRenderer({antialias:true})
 renderer.setPixelRatio(Math.min(1.6,devicePixelRatio))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.type=T.PCFShadowMap
 const canvas=renderer.domElement
 root.append(canvas)
 // Three keeps the scene through a lost GPU context, but this view only
 // draws on demand and caches shadows and the town backdrop: redraw them
 // all once the browser restores the context.
 function restored(){
  renderer.shadowMap.needsUpdate=true
  activity?.restore()
  draw()
 }
 canvas.addEventListener('webglcontextrestored',restored)
 const controls=new OrbitControls(camera,canvas)
 controls.touches.ONE=T.TOUCH.PAN
 controls.touches.TWO=T.TOUCH.DOLLY_ROTATE
 controls.maxPolarAngle=preview?1.36:1.466
 controls.minZoom=.036;controls.maxZoom=4;controls.zoomToCursor=true
 controls.screenSpacePanning=false
 controls.rotateSpeed=.74
 let orbitFrame=0
 function cameraStep(action){
  const direction=action==='left'?1:action==='right'?-1:0
  const zoom=direction?1:action==='plus'?1.38:1/1.38
  const start=performance.now(),initial=camera.zoom,goal=T.MathUtils.clamp(initial*zoom,controls.minZoom,controls.maxZoom)
  let last=0
  cancelAnimationFrame(orbitFrame)
  function update(now){
   const progress=Math.max(0,Math.min(1,(now-start)/210)),v=progress*progress*(3-2*progress)
   if(direction)controls.rotateLeft(direction*Math.PI/4*(v-last))
   else{
    camera.zoom=initial+(goal-initial)*v
    camera.updateProjectionMatrix()
    controls.update();draw()
   }
   last=v
   orbitFrame=progress<1?requestAnimationFrame(update):0
  }
  orbitFrame=requestAnimationFrame(update)
 }
 controls.addEventListener('start',()=>cancelAnimationFrame(orbitFrame))
 controls.mouseButtons={LEFT:T.MOUSE.PAN,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}
 const source=field.h.map((v,i)=>surfaceHeight(field.h,site,i))
 const river=grid.riverbed()
 const asMetres=v=>v*12.5+field.h[anchor]
 const relief=preview?{}:escarpments(source,field,mask,scape)
 river.settle(source)
 // The natural ground, then the same with the humps of canal bridges.
 const terra=(x,z)=>river.bank(elevate(source,x,z),x,z)
 let canals=null
 const sample=(x,z)=>canals?terra(x,z)+canals.lift(x,z):terra(x,z)
 let active=-1
 const altitude=(x,z)=>sample(...grid.at(active,x-X(active),z-Y(active)))
 const height=grid.lots.map(l=>sample(l.x,l.z))
 const geometry=new T.BufferGeometry(),banks=new Map(river.wet?shoreLots(grid,river.shore).map((i,k)=>[i,grid.base*5+k*(CUTS+1)**2]):[])
 const size=grid.base*5+banks.size*(CUTS+1)**2
 // Corners repeat across parcels. Sample a shared normal from the
 // height field so slope-based rock and beach colours meet at the seam.
 const frozen=relief.ice&&new Uint8Array(size)
 const normals=new Int16Array(size*3),up=new T.Vector3()
 const pos=new Float32Array(size*3),colors=new Uint8Array(size*3),uv=new Uint16Array(size*2),lotId=new Uint16Array(size),index=[]
 const rand=i=>Math.abs(Math.sin(i*753.31)*973.71)%1
 function terrainVertex(i,x,z,into=pos,normal=normals,at=i){
  into[at]=x;into[at+1]=terra(x,z);into[at+2]=z
  // Look closer beside the water, where the bank is narrow. The surface
  // itself only takes the slope of its own current.
  const s=river.shore(x,z),r=.3+.42*Math.min(1,Math.abs(s)/1.3),f=s<=0?river.top:terra
  up.set(f(x-r,z)-f(x+r,z),2*r,f(x,z-r)-f(x,z+r)).setLength(32767)
  up.toArray(normal,at)
 }
 const carved=preview?null:reliefShade(source)
 const lend=drySoil(field.water)
 const shades=ids.map(i=>{
  const k=lend[i]<0?i:lend[i],wet=field.water[k],c=new T.Color(soilColor(scape,k,wet))
  return c.multiplyScalar((.95+.1*rand(i))*(carved&&!wet?carved[k]:1))
 })
 for(const lot of grid.lots){
  if(lot.i>=grid.base)break
  const {i,corners}=lot,k=i*5
  for(let j=0;j<5;j++){
   const {x,z}=j===4?lot:corners[j],u=j===4?.5:Number(j===1||j===2),v=j===4?.5:Number(j>1)
   terrainVertex(3*(k+j),x,z)
   uv.set([Math.round(u*65535),Math.round(v*65535)],2*(k+j));lotId[k+j]=i
   const r=raster(x,z),c=shades[r]
   if(frozen)frozen[k+j]=relief.ice[r]
   colors.set([Math.round(255*c.r),Math.round(255*c.g),Math.round(255*c.b)],3*(k+j))
   if(j<4)index.push(k+4,k+(j+1)%4,k+j)
  }
 }
 // Bank lots: a grid of sixteen squares, sewn to the plain edge of any
 // neighbour that keeps its four triangles.
 function bankVertices(i){
  const start=banks.get(i),lot=grid.lots[i],[a,b,c,d]=lot.corners,n=CUTS+1
  for(let q=0;q<n;q++)for(let p=0;p<n;p++){
   const u=p/CUTS,v=q/CUTS,k=start+q*n+p,mix=key=>(a[key]*(1-u)+b[key]*u)*(1-v)+(d[key]*(1-u)+c[key]*u)*v
   terrainVertex(3*k,mix('x'),mix('z'))
   const side=p===CUTS?0:q===CUTS?1:p===0?2:q===0?3:-1
   if(side>=0&&p%CUTS+q%CUTS&&!banks.has(lot.neighbors[side])){
    const y=e=>terra(e.x,e.z),t=side%2?u:v,[e,f]=side===0?[b,c]:side===1?[d,c]:side===2?[a,d]:[a,b]
    pos[3*k+1]=y(e)*(1-t)+y(f)*t
   }
   uv.set([Math.round(u*65535),Math.round(v*65535)],2*k);lotId[k]=i
   const cell=raster(pos[3*k],pos[3*k+2]),tone=shades[cell]
   if(frozen)frozen[k]=relief.ice[cell]
   colors.set([Math.round(255*tone.r),Math.round(255*tone.g),Math.round(255*tone.b)],3*k)
  }
 }
 const bankFaces=new Map()
 for(const [i,start] of banks){
  bankVertices(i)
  const faces=[],n=CUTS+1,y=k=>pos[3*k+1]
  for(let q=0;q<CUTS;q++)for(let p=0;p<CUTS;p++){
   const a=start+q*n+p,b=a+1,d=a+n,c=d+1
   if(Math.abs(y(a)-y(c))<Math.abs(y(b)-y(d)))faces.push(a,c,b,a,d,c)
   else faces.push(a,d,b,b,d,c)
  }
  bankFaces.set(i,faces)
 }
 geometry.setIndex(index)
 for(const [name,data,n] of [['position',pos,3],['uv',uv,2],['color',colors,3],['lotIndex',lotId,1]])
  geometry.setAttribute(name,new T.BufferAttribute(data,n,name==='color'||name==='uv'))
 geometry.setAttribute('normal',new T.BufferAttribute(normals,3,true))
 // The ground outside the lattice, up to the four corners of the model.
 const patch=preview?[]:openCorners(grid.lots,grid.base),edging=patch.length?new T.BufferGeometry():null
 if(edging){
  const n=patch.length*4,p=new Float32Array(n*3),tone=new Uint8Array(n*3),up=new Int16Array(n*3),middle=new Uint16Array(n*2).fill(32768),plot=new Uint16Array(n),ice=frozen&&new Uint8Array(n),order=[]
  patch.forEach(([x,z],k)=>{
   for(const [j,[a,b]] of [[0,0],[1,0],[1,1],[0,1]].entries()){
    const v=4*k+j,r=raster(x+a,z+b),c=shades[r],at=grid.nearest(x+a,z+b)
    terrainVertex(0,x+a,z+b,p,up,3*v);p[3*v+1]-=.012
    tone.set([255*c.r,255*c.g,255*c.b],3*v);plot[v]=at;if(ice)ice[v]=relief.ice[r]
   }
   order.push(4*k,4*k+2,4*k+1,4*k,4*k+3,4*k+2)
  })
  edging.setIndex(order)
  edging.setAttribute('position',new T.BufferAttribute(p,3));edging.setAttribute('color',new T.BufferAttribute(tone,3,true))
  edging.setAttribute('normal',new T.BufferAttribute(up,3,true));edging.setAttribute('uv',new T.BufferAttribute(middle,2,true));edging.setAttribute('lotIndex',new T.BufferAttribute(plot,1))
  if(ice)edging.setAttribute('iceCover',new T.BufferAttribute(ice,1,true))
 }
 const terrain=new T.MeshLambertMaterial({vertexColors:true})
 if(frozen)geometry.setAttribute('iceCover',new T.BufferAttribute(frozen,1,true))
 relief.framed=!preview
 const paint=paving(camp,terrain,grid,scape,relief,shades,river,lend)
 const ground=tilesFor(grid,geometry,terrain,bankFaces)
 // Open terrain surfaces need their sun-facing side in the shadow pass.
 terrain.shadowSide=T.FrontSide
 for(const tile of ground)tile.castShadow=!preview
 paint.onCarve=depth=>{
  for(const tile of ground)tile.customDepthMaterial=depth??undefined
  renderer.shadowMap.needsUpdate=true
 }
 geometry.setIndex(null)
 scene.add(...ground)
 if(edging){
  const mesh=new T.Mesh(edging,terrain)
  mesh.name='corners';mesh.receiveShadow=true
  scene.add(mesh)
 }
 const surroundings=!preview&&scenery(camp,scene,paint,source,shades,play?.scenery,draw,{sample,river,districts:play?.districts})
 const sun=new T.DirectionalLight(0xffe2af,2.45)
 sun.position.set(-36,67,32)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 // A negative near plane keeps peaks taller than the lamp in its light.
 Object.assign(sun.shadow.camera,{left:-77,right:77,top:77,bottom:-77,near:-160,far:265})
 sun.shadow.normalBias=.026;sun.shadow.bias=-.00011
 scene.add(sun,sun.target,new T.HemisphereLight(0xfff8df,scape.biome.bounce,1.75))
 const shapes=[new T.BoxGeometry(),new T.ConeGeometry(.71,1,4).rotateY(Math.PI/4),new T.IcosahedronGeometry(.5,1),new T.CylinderGeometry(.14,.5,1,8)]
 const gable=new T.Shape()
 gable.moveTo(-.5,-.5);gable.lineTo(.5,-.5);gable.lineTo(0,.5);gable.closePath()
 const prism=new T.ExtrudeGeometry(gable,{depth:1,bevelEnabled:false})
 prism.translate(0,0,-.5)
 shapes.push(prism)
 shapes.push(new T.IcosahedronGeometry(.5,0),new T.CylinderGeometry(.5,.5,1,16),
  new T.TorusGeometry(.433,.066,5,20),new T.CylinderGeometry(.32,.5,1,4).rotateY(Math.PI/4),new T.PlaneGeometry(),
  new T.ConeGeometry(.5,1,7),new T.CylinderGeometry(.5,.5,1,6),new T.BufferGeometry(),new T.BufferGeometry(),new T.BufferGeometry(),new T.PlaneGeometry(),dune(),archPanel(),archPanel(true),spire(),...foliageShapes(),...stoneShapes())
 for(const [k,id] of ['tor','block','shard'].entries()){shapes[12+k].dispose();shapes[12+k]=shapes[stones[id]].clone()}
 const futureLawn=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.67})
 const lawn=gardenMaterial(paint)
 const mat=new T.MeshLambertMaterial()
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 const ghostMat=new T.MeshLambertMaterial({transparent:true,opacity:.62,depthWrite:true})
 const warp=warpInstances(mat,depth,grid,ghostMat,paint.texture)
 warp.onLeaves=()=>draw()
 shapes[15].userData.surface=warp.glazing
 for(let k=CROWN;k<STONES;k++)if(!isWood(k))shapes[k].userData.surface=warp.leaves
 for(const k of [12,13,14,...shapes.keys()])if(k<15&&k>11||k>=STONES)shapes[k].userData.surface=warp.stone
 const objects=new T.Group(),ghosts=new T.Group(),forest=new T.Group()
 const homes=houses(objects,warp)
 const buildings=new T.Group(),streets=new T.Group(),plots=new Map()
 const festival=new T.Group()
 objects.add(festival)
 let urban
 const trails=new T.Group()
 objects.add(buildings,streets,trails)
 scene.add(objects,ghosts,forest)
 const real=batches(shapes,mat,depth,grid),ghost=batches(shapes,ghostMat,depth,grid)
 let target=real,buildShell=false
 // CPU picking uses only the structural envelope, not thousands of
 // windows, trees and details that could intercept a street stroke.
 const pickMaterial=new T.MeshBasicMaterial({side:T.DoubleSide})
 const shell=[],owners=[]
 let walls=[],roofs=[]
 function envelope(x,y,z,w,h,d){
  const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>grid.at(active,a*w/2,b*d/2))
  const owner=active
  const emit=(j,t)=>shell.push(ring[j][0],t,ring[j][1])
  for(let a=0;a<4;a++){
   const b=(a+1)%4
   emit(a,y);emit(b,y);emit(a,y+h)
   emit(b,y);emit(b,y+h);emit(a,y+h)
   owners.push(owner,owner)
  }
  for(const k of [0,1,2,2,3,0])emit(k,y+h)
  owners.push(owner,owner)
 }
 const green=c=>{const r=c>>16&255,g=c>>8&255,b=c&255;return g>r*1.02&&g>b*1.3&&g<200}
 function put(shape,x,y,z,w,h,d,color,angle=0,roll=0,landmark=false){
  // Shape -1 is the outline of a building whose walls stand back from its lot.
  if(shape<0){if(buildShell&&active>=0)envelope(x,y,z,w,h,d);return}
  if(buildShell&&active>=0&&shape===6&&(w===.946||w===.994))envelope(x,y,z,.9,.86,.9)
  if(buildShell&&active>=0&&!shape&&w===1&&(d===1||d===.3)&&Number.isInteger(x)&&Number.isInteger(z))envelope(x,y,z,w,h,d)
  if(active>=0){x-=X(active);z-=Y(active)}
  const detail=landmark?false:buildShell&&(Math.min(w,h,d)<.013||Math.max(w,h,d)<.075)?'fine':shape===15||Math.max(w,h,d)<.32||Math.min(w,h,d)<.061
  // Tiny round pieces reuse the existing low-poly solids, including
  // during motion. Keep table tops, tree trunks and lanterns together.
  if(shape===6&&Math.max(w,d)<.19)shape=11
  if(shape===2&&Math.max(w,d,h)<.17)shape=5
  // Bushes, hedges and planters all grow leaves.
  if((shape===2||shape===3||shape===5)&&green(color))shape=Math.max(w,d,h)<.13?CLUMP:CROWN
  target.add(shape,x,y,z,w,h,d,color,angle,roll,active,detail)
 }
 const box=(...a)=>put(0,...a)
 const lines=[]
 for(const ring of outline(site))for(let i=1;i<ring.length;i++){
  const [x,z]=ring[i-1],dx=ring[i][0]-x,dz=ring[i][1]-z,n=Math.ceil(Math.hypot(dx,dz)*2)
  for(let k=0;k<n;k++)for(const t of [k/n,(k+1)/n]){
   const u=x+t*dx,v=z+t*dz
   if(scape.near[raster(x+(k+.5)*dx/n,z+(k+.5)*dz/n)]>1)lines.push(u,sample(u,v)+.09,v)
  }
 }
 const border=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3)),new T.LineBasicMaterial({color:0xffdf8b}))
 scene.add(border)
 let roofMesh
 function landscaping(i,cell,cells){
  const x=X(i),z=Y(i),bits=streetMask(grid,cells,i)
  const l=grid.lots[i],external=camp.cells[i]!==cell
  const vertical=bits===10&&cell.id!=='boulevard'
  const point=(a,b)=>vertical?[x+b,z+a]:[x+a,z+b]
  // Junctions and their crossings stay free of benches, trees and lamps.
  const near=external||!l.free?null:network(grid,cells,camp.squares).around.get(i)
  const keep=near&&((a,b)=>{const [x,z]=grid.at(i,a,b);return !near.some(n=>inJunction(n,{x,z}))})
  const tree=(a,b,scale)=>{
   const [x,z]=point(a,b),y=altitude(x,z)
   if(keep&&!keep(x-X(i),z-Y(i))||canals?.covers(...grid.at(i,x-X(i),z-Y(i)),.05))return
   if(avenue){
    drawTree((k,u,h,v,w,t,d,c,angle,roll,detail)=>detail!=='far'&&put(k,u,h,v,w,t,d,c,angle,roll),avenue,x,y,z,.7*scale*species[avenue].h[0],rand(i),'full')
    return
   }
   box(x,y-.065,z,.04,.55*scale,.04,0x604130)
   put(2,x,y+.32*scale,z,.39*scale,.56*scale,.39*scale,0x49672f)
   put(2,x-.022,y+.49*scale,z,.33*scale,.421*scale,.34*scale,0x76973b)
  }
  const lamp=(a,b)=>{
   const [x,z]=point(a,b),y=altitude(x,z)
   if(keep&&!keep(x-X(i),z-Y(i)))return
   if(target===real)paint.lamp(i,x-X(i),z-Y(i))
   box(x,y-.04,z,.026,.39,.026,0x423728)
   box(x,y,z,.071,.064,.071,0x4b443a)
   box(x,y+.34,z,.074,.104,.074,0xffdb8d)
   put(1,x,y+.444,z,.11,.062,.11,0x342f29)
  }
  if(cell.id==='boulevard'){
   for(let j=0;j<4;j++)if(cell.edges&(1<<j)){
    const e=grid.lots[i].edges[j]
    const u=[1,0,-1,0][j],v=[0,1,0,-1][j]
    if(i===e.a&&(!external||i%3!==0)){
     tree(.5*u,.5*v,1.04)
     if(cell.profile===1)for(const s of [-1,1]){
      const a=x+.5*u+s*.24*v,b=z+.5*v+s*.24*u,y=altitude(a,b)
      put(5,a,y,b,.154,.124,.154,0x547735)
      put(5,a,y+.09,b,.114,.062,.114,s>0?0xf4846f:0xfbe3af)
     }
    }
    if((l.col+l.row)%3===0&&!(bits&(1<<((j+2)%4)))&&!(cell.edges&(cell.edges-1)))lamp(-.31*u,-.31*v)
   }
  }
  if(external){if(cell.id==='boulevard'&&i%6===0)lamp(0,.36);return}
  if(!cell.plaza&&profiles[cell.id])streetscape(i,grid,cells,urban,
   (k,a,h,b,w,t,d,color,r,roll)=>(!keep||keep(a,b))&&put(k,x+a,h,z+b,w,t,d,color,r,roll),
   (a,b)=>altitude(x+a,z+b),(a,b,s)=>vertical?tree(b,a,s):tree(a,b,s),lamp)
  if(target===real){
   const side=l.neighbors.findIndex(j=>eveningWeight[cells[j]?.id])
   if(side>=0)paint.lamp(i,[.28,0,-.28,0][side],[0,.28,0,-.28][side])
  }
  if(cell.id==='pedestrian'&&cell.profile>=2)return
  furnish(grid,cells,i,(shape,dx,h,dz,w,t,d,c,angle)=>{
    const u=x+dx,v=z+dz
    if(c===0xffdd85&&target===real)paint.lamp(i,dx,dz)
    put(shape,u,altitude(u,v)+h+(cell.plaza?.042:l.free?liftOf(cell.id):0),v,w,t,d,c,angle)
  },avenue&&((dx,dz)=>{
    const u=x+dx,v=z+dz
    drawTree((k,a,b,c,w,t,d,color,angle,roll,detail)=>detail!=='far'&&put(k,a,b,c,w,t,d,color,angle,roll),avenue,u,altitude(u,v),v,.55*species[avenue].h[0],rand(i),'full')
  }),keep)
 }
 // Tiles, thatch or zinc, building by building.
 const roofKind=cell=>{
  const id=cell?.style&&styles[cell.style]?cell.style:camp.style??localStyle(camp)
  return ['romanTile','provence','tuscan','south'].includes(id)?1:['savanna','thatch','fjord'].includes(id)?2:id==='paris'?3:0
 }
 const designIds=new WeakMap();let designCount=0
 const designKey=d=>{if(!d)return '';if(!designIds.has(d))designIds.set(d,++designCount);return '|d'+designIds.get(d)}
 const roofMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 roofMat.onBeforeCompile=shader=>{
  softenBuildingShadows(shader)
  weatherUniforms(shader,paint)
  // Snow lies on the slope with some thickness instead of tinting it.
  shader.vertexShader='attribute float roofFinish; uniform float snow; varying float vFinish; varying vec3 roofPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n roofPoint=position;vFinish=roofFinish;transformed.y+=.035*smoothstep(.1,1.,snow)*smoothstep(.2,.6,abs(normal.y));')
  shader.fragmentShader=weatheredGLSL+'varying float vFinish; varying vec3 roofPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 n=normalize(cross(dFdx(roofPoint),dFdy(roofPoint)));
   vec2 axis=vec2(-n.z,n.x)/max(.001,length(n.xz));
   float u=dot(roofPoint.xz,axis);
   int roofKind=int(vFinish+.5);
   float v=roofPoint.y*(roofKind==1?18.:25.);
   float tile=fract(v),seam=fract(u*15.+floor(v)*.5);
   float detail=(1.-smoothstep(.005,.042,length(fwidth(roofPoint))))*smoothstep(.03,.25,abs(n.y));
   float grain=.18*tile-.22*(1.-smoothstep(.0,.19,tile))-.14*(1.-smoothstep(.0,.12,seam));
   if(roofKind==1)grain=.21*sin(u*70.)-.23*(1.-smoothstep(.0,.2,tile));
   if(roofKind==2)grain=.13*sin(u*177.+sin(u*37.)+tile*.18)+.065*sin(u*81.)+.09*tile;
   if(roofKind==3)grain=.04-.25*(1.-smoothstep(.0,.12,fract(u*4.)));
   diffuseColor.rgb*=1.+detail*grain;
   diffuseColor.rgb=weathered(diffuseColor.rgb,roofPoint,abs(n.y),.3);
  `).replace('#include <dithering_fragment>',glossOut)
 }
 // Trails worn by people walking off-road: a band of trodden earth, wider
 // and paler where more people pass, laid over the terrain's slopes.
 function wear(list){
  recycle(trails)
  const prev=active
  active=-1
  const seen=new Map()
  for(const {path,count} of list)for(let k=1;k<path.length;k++){
   const a=Math.min(path[k-1],path[k]),b=Math.max(path[k-1],path[k]),key=a*65536+b
   seen.set(key,(seen.get(key)??0)+count)
  }
  for(const {path} of list){
   const pts=smooth(path.map(i=>({x:grid.lots[i].x,z:grid.lots[i].z,i})))
   for(let k=1;k<pts.length;k++){
    const p=pts[k-1],q=pts[k],len=Math.hypot(q.x-p.x,q.z-p.z)
    if(len<.01)continue
    const near=path[Math.min(path.length-1,Math.round(k/(pts.length-1)*(path.length-1)))]
    if(isStreet(camp.cells[near]?.id))continue
    const j=Math.max(1,Math.min(path.length-1,Math.round(k*(path.length-1)/(pts.length-1))))
    const use=seen.get(Math.min(path[j-1],path[j])*65536+Math.max(path[j-1],path[j]))??1
    const x=(p.x+q.x)/2,z=(p.z+q.z)/2,ya=sample(p.x,p.z),yb=sample(q.x,q.z)
    const w=.047+.021*Math.min(12,use),tone=use>7?0xc2a77b:use>3?0xa79464:0x93a056
    put(0,x,(ya+yb)/2+.004,z,len+.04,.008,w,tone,Math.atan2(-(q.z-p.z),q.x-p.x),Math.atan2(yb-ya,len))
   }
  }
  real.flush(trails)
  active=prev
 }
 // Retain the user's azimuth and focus. Restore the pitch on exit only
 // if the player hasn't already changed the angle.
 let previousPolar
 function horizon(enter,direction){
  if(direction){
   controls.rotateLeft(controls.getAzimuthalAngle()-Math.atan2(-direction.x,-direction.z))
  }
  const current=controls.getPolarAngle()
  if(!enter){
   if(previousPolar!=null&&Math.abs(current-1.445)<.002)controls.rotateUp(current-previousPolar)
   previousPolar=null
  }else if(current<1.44){
   previousPolar=current
   controls.rotateUp(current-1.445)
  }
 }
 const peaks=()=>summits(objects,grid,height,field.water)
 // Plane trees, or whatever lines the streets of this climate.
 const shade=(x,y,z,size,seed)=>{
  if(avenue){drawTree((k,u,h,v,w,t,d,c,angle,roll,detail)=>detail!=='far'&&put(k,u,h,v,w,t,d,c,angle,roll),avenue,x,y,z,size*.72*species[avenue].h[0],rand(seed),'full');return}
  put(0,x,y-.03,z,.036,.5*size,.036,0x6d5a45)
  for(const [dx,h,dz,w,c] of [[0,.34,0,.42,0x5c7c37],[.09,.47,.05,.32,0x739443],[-.09,.45,-.07,.31,0x668a3c],[.01,.6,-.02,.27,0x82a24c]])put(2,x+dx*size,y+h*size,z+dz*size,w*size,w*.86*size,w*size,c,seed+dx*9)
 }
 if(!preview)paint.canals=canals=canalView({objects,paint,grid,camp,river,ground:terra,put,real,tree:shade,
  plant:(shape,x,y,z,w,h,color,angle)=>real.add(shape,x,y,z,w,h,w,color,angle,0,-2-grid.nearest(x,z),'near')})
 const activity=play&&life({root,peaks,horizon,focus:controls.target,camp,game:play.game,grid,scene,renderer,camera,sample,paint,draw,drawPending:()=>!!frame,save:play.save,demo:play.demo,wear,neighbourhood:()=>urban})
 const climate=activity?.climate
 if(climate){
  paint.frost=warp.frost=climate.frost
  paint.snow=climate.snow;paint.night=climate.dark;paint.wet=climate.wet
  if(paint.wire){
   paint.wire.uniforms.night=climate.dark;paint.wire.uniforms.snow=climate.snow;paint.wire.uniforms.frost=climate.frost
  }
  warp.dark=climate.dark;warp.snow=climate.snow;warp.wet=climate.wet;warp.sheen=paint.sheen
  warp.breeze=paint.breeze;warp.autumn=climate.autumn
 }
 const mist=new T.Fog(scene.background,140,165)
 activity?.onGate(({x,z,dx=0,dz=-1,district=false})=>{
  cancelAnimationFrame(orbitFrame)
  const outward=new T.Vector3(dx,0,dz).normalize()
  controls.target.set(x,sample(x,z),z).addScaledVector(outward,district?0:1.8)
  const delta=new T.Vector3(-outward.x+.24*outward.z,.52,-outward.z-.24*outward.x)
  camera.position.copy(controls.target).add(delta.setLength(140))
  camera.zoom=.665;camera.updateProjectionMatrix();controls.update();refresh()
 })
 const links=new Set(site.bridges.flat())
 const trees=[],rockSites=new Set()
 if(relief.ice)scape.frozen=true
 const forms=preview?null:landforms({camp,scape,mask,sample,terrain,parent:scene,grid,anchor})
 const groundAt=forms?.sandy?(x,z)=>sample(x,z)+forms.at(x,z):sample
 const karst=!preview&&scape.id==='mediterranean'?limestoneSites(grid,scape,links,grid.lots[grid.hubs[0]],field.h):null
 if(!preview)for(const lot of grid.lots){
  if(lot.i>=grid.base)break
  const {i,r,x,z,corners}=lot
  if(beyondSquare(x,z)>-.6)continue
  // Along a brook the survey counts whole cells as wet. Their dry margins
  // grow reeds and tall grass.
  if(field.water[r]){
   const s=river.shore(x,z)
   if(s>.12&&river.kind[r]!==SEA&&rand(i+91)<.8)trees.push({i,x,z,near:[i],plants:[{turf:margin(rand(i+92),x,z)}]})
   continue
  }
  if(links.has(r)||Math.hypot(x-X(anchor),z-Y(anchor))<=2)continue
  if(karst?.taken.has(i)){
   const p=karst.sites.get(i)
   if(p)trees.push({i,x,z,near:p.near,plants:[p]})
   continue
  }
  if(relief.ice?.[r]>120)continue
  const rock=!rockSites.has(r)&&(shoreRock(scape,camp,r,rand)||
   !mask[r]&&rand(r+374)<.34&&slopeRock(scape,camp,r,rand))
  if(rock)rockSites.add(r)
  // Continuous walls replace the separate blocks of a sea cliff.
  if(rock&&forms?.covers(rock.x,rock.z))continue
  const plants=rock?[rock]:rockSites.has(r)?[]:plantsFor(scape,lot,r,rand(i+7),field.h).filter(p=>!p.species||river.shore(p.x,p.z)>.34)
  if(!plants.length)continue
  const near=new Set(corners.flatMap(v=>v.faces))
  // Keep long wings out of water and clear the entire ridge when a
  // player builds on it, including the lots beyond the first ring.
  if(plants[0].relief==='dunes'){
   if(forms)continue
   const p=plants[0],radius=Math.ceil((1.65+1.2*p.seed)*p.s)
   for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++){
    const other=grid.lotAt(lot.col+a,lot.row+b)
    if(other&&Math.hypot(other.x-p.x,other.z-p.z)<radius+.55)near.add(other.i)
   }
   if([...near].some(j=>field.water[grid.lots[j].r]))continue
  }
  trees.push({i,x,z,near:[...near],plants,tone:soilColor(scape,r,false)})
 }
 // Keep the forest between edits. Only rebuild tiles affected by the
 // footprint of a new building, a removal, or a boulevard median.
 const woods=new Map(),groves=new Map(),treeTiles=new Map(),dirtyForest=new Set()
 for(const tree of trees){
  const key=Math.floor(tree.x/12)+100*Math.floor(tree.z/12)
  if(!woods.has(key))woods.set(key,{group:new T.Group(),list:[],switchZoom:.245+.12*rand(key),x:12*Math.floor(tree.x/12)+6,z:12*Math.floor(tree.z/12)+6,detailed:false})
  const tile=woods.get(key)
  tile.list.push(tree);dirtyForest.add(tile)
  for(const i of tree.near){
   if(!treeTiles.has(i))treeTiles.set(i,new Set())
   treeTiles.get(i).add(tile)
  }
 }
 let occupied=new Map()
 function updateForest(cells){
  const next=new Map(Object.keys(cells).map(i=>[+i,cells[i].fly?'span':cells[i].id]))
  // Whatever is drawn freely clears the wild lots it covers, out in the
  // hills too.
  for(const key in cells){
   const i=+key,c=cells[key],l=grid.lots[i]
   if(i<grid.base||!l?.free||c.tunnel||c.zone!=null)continue
   for(const p of [l,...l.corners]){const j=grid.nearest(p.x,p.z);if(j>=0&&!next.has(j))next.set(j,isStreet(c.id)?'street':c.id)}
  }
  for(const [i,id] of occupied)if(next.get(i)!==id)for(const t of treeTiles.get(i)??[])dirtyForest.add(t)
  for(const [i,id] of next)if(occupied.get(i)!==id)for(const t of treeTiles.get(i)??[])dirtyForest.add(t)
  occupied=next
  forms?.clear(occupied)
 }
 // The whole map keeps cheap silhouettes. Only materialise the nearby
 // crowns, branches and scree. A second radius keeps panning across a
 // tile boundary from repeatedly allocating and evicting the same tile.
 // Stagger the switch across neighbouring tiles. Rotation and adaptive
 // pixel density must never remove both representations of a tree.
 let forestZoom
 function forestWindow(distant){
  const {x,z}=controls.target
  const range=12+Math.hypot(camera.right,4/Math.max(.22,Math.cos(controls.getPolarAngle())))/camera.zoom
  if(!distant)for(const tile of woods.values()){
   const d2=(tile.x-x)**2+(tile.z-z)**2
   const detailed=d2<(range+(tile.detailed?14:0))**2
   const close=detailed&&camera.zoom>(tile.close?.84:1.02)&&d2<(tile.close?20:16)**2
   if(tile.detailed===detailed&&!!tile.close===close)continue
   if(!!tile.close!==close)renderer.shadowMap.needsUpdate=true
   tile.close=close
   tile.detailed=detailed
   dirtyForest.add(tile)
  }
  if(!dirtyForest.size&&forestZoom===camera.zoom)return
  // From here on most of the map is in view and every tile shows silhouettes.
  const wide=camera.zoom<.16
  forestZoom=camera.zoom
  for(const tile of woods.values()){
   const coarse=!tile.detailed||forestZoom<tile.switchZoom+(tile.coarse?.012:-.012)
   tile.group.visible=!wide
   if(!dirtyForest.has(tile)&&tile.coarse===coarse)continue
   tile.coarse=coarse
   if(dirtyForest.has(tile))buildTile(tile)
   for(const mesh of tile.group.children)mesh.visible=(mesh.userData.detail==='far')===coarse
  }
  dirtyForest.clear()
  gatherForest(wide)
 }
 // The silhouettes of two by two tiles, joined by shape.
 let regrown=true
 function gatherForest(wide){
  if(wide&&!groves.size)for(const tile of woods.values()){
   const key=Math.floor(tile.x/24)+100*Math.floor(tile.z/24)
   if(!groves.has(key)){const group=new T.Group();groves.set(key,{group,tiles:[],from:[]});forest.add(group)}
   groves.get(key).tiles.push(tile)
  }
  for(const grove of groves.values()){
   grove.group.visible=wide
   if(!wide||!regrown)continue
   const from=grove.tiles.flatMap(t=>t.group.children.filter(m=>m.userData.detail==='far'))
   if(from.length===grove.from.length&&from.every((m,k)=>m===grove.from[k]))continue
   grove.from=from;releaseGroup(grove.group)
   const shapes=new Map()
   for(const mesh of from){const id=mesh.geometry.index??mesh.geometry.attributes.position;shapes.get(id)?.push(mesh)??shapes.set(id,[mesh])}
   for(const list of shapes.values())grove.group.add(gather(list))
  }
  if(wide)regrown=false
 }
 function buildTile({group,list,detailed,close}){
  recycle(group);regrown=true
  for(const {i,near,plants,tone} of list){
   if(occupied.has(i)||near.some(j=>occupied.get(j)==='port'||occupied.get(j)==='boulevard'||occupied.get(j)==='span'))continue
   let sways=false,grass=false
   const emit=(shape,x,y,z,w,h,d,color,angle,roll,detail,stone=false)=>{
    // Fractional tags share the existing lot attribute. Values below .5
    // preserve the integer land-use lookup even on a large map.
    if(!sways&&!grass&&!stone&&detail==='near'&&w<.5)y=Math.min(y,groundAt(x,z)-h*.28)
    if(detailed||detail==='far')real.add(shape,x,y,z,w,h,d,color,angle,roll,-2-i-(stone?.25:grass?.375:0),detail)
   }
   for(const p of plants){
    if(p.turf){
     if(!detailed)continue
     sways=true
     const plant=(shape,x,z,w,h,color,angle)=>{
      if(river.shore(x,z)>.05&&!canals?.covers(x,z,.03)&&(!camp.free||!grid.space?.at({x,z})))emit(shape,x,groundAt(x,z)-.006,z,w,h,w,color,angle,0,'near')
     }
     tussocks(p.turf,i,plant)
     continue
    }
    if(camp.free&&grid.space?.at(p)||canals?.covers(p.x,p.z,p.species?.12+.4*Math.min(1,p.s??.5):.4*(p.s??.5)))continue
    sways=!!p.species
    grass=p.relief==='tufts'||p.relief==='tussocks'
    if(p.limestone){if(!near.some(j=>occupied.has(j)))ledges(emit,p,sample,rand,detailed);continue}
    if(p.rock){if(!near.some(j=>occupied.has(j)))granite(emit,p,groundAt,rand);continue}
    if(p.relief&&(p.s>.75||p.relief==='dunes')&&near.some(j=>occupied.has(j)))continue
    const y=groundAt(p.x,p.z)
    if(p.species)drawTree(emit,p.species,p.x,y,p.z,p.s,p.seed,detailed,close)
    else drawRelief(emit,p.relief,p.x,y,p.z,p.s,p.seed,tone,p.angle,groundAt)
   }
  }
  real.flush(group)
  for(const mesh of group.children)mesh.castShadow=close?mesh.userData.detail==='near':mesh.userData.detail==='far'
  if(!group.parent)forest.add(group)
 }
 function wallSegments(l,cell,posts){
  active=-1
  for(const [p,q] of cell.spans??[]){
   const len=Math.hypot(q.x-p.x,q.z-p.z),a=sample(p.x,p.z),b=sample(q.x,q.z)
   const angle=Math.atan2(p.z-q.z,q.x-p.x),slope=Math.atan2(b-a,len)
   const beam=(base,h,w,col)=>put(0,(p.x+q.x)/2,(a+b)/2+base,(p.z+q.z)/2,Math.hypot(len,b-a)+.012,h,w,col,angle,slope)
   if(p.fortified){
    const style=designFor(camp)?.parts.default??styles[camp.style]
    beam(-.23,.88,.285,style?.wall??0xafa08a)
    beam(.65,.08,.348,0xe3d4b5)
    for(const s of [-1,1]){
     const n=Math.ceil(len/.245)
     for(let j=0;j<n;j++){
      const t=(j+.5)/n
      put(0,p.x+(q.x-p.x)*t+s*.142*Math.sin(angle),a+(b-a)*t+.72,p.z+(q.z-p.z)*t+s*.142*Math.cos(angle),len/n*.55,.088,.056,style?.wall??0xb8aa96,angle,slope)
     }
    }
    continue
   }
   const stone=styles[camp.style]?.wall??0xb9a484
   beam(-.14,.443,.146,stone);beam(.303,.043,.174,0xdac9ad)
   const pier=v=>{
    const k=Math.round(v.x*8)+2048*Math.round(v.z*8)
    if(posts.has(k))return
    posts.add(k)
    const y=sample(v.x,v.z)
    put(0,v.x,y-.074,v.z,.205,.457,.205,stone,angle)
    put(0,v.x,y+.383,v.z,.238,.046,.238,0xeadbbd,angle)
    put(8,v.x,y+.429,v.z,.264,.038,.264,0x9a8973,angle)
   }
   if(p.d==null){pier(p);pier(q);continue}
   // Corners always, then a pier every 1.4 parcels along the stroke.
   for(const v of [p,q])if(v.end)pier(v)
   for(let d=Math.ceil(Math.min(p.d,q.d)/1.4+1e-6)*1.4;d<Math.max(p.d,q.d)-1e-6;d+=1.4){
    const t=(d-p.d)/(q.d-p.d)
    if(t>.02&&t<.98)pier({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t})
   }
  }
  l.edges.forEach((e,j)=>{
   if(!(cell.edges&(1<<j)))return
   const {p,q}=e,dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz)
   const a=sample(p.x,p.z),b=sample(q.x,q.z),angle=Math.atan2(-dz,dx),slope=Math.atan2(b-a,len)
   const block=(y,h,d,color)=>put(0,(p.x+q.x)/2,(a+b)/2+y,(p.z+q.z)/2,Math.hypot(len,b-a)+.03,h,d,color,angle,slope)
   block(-.14,.58,.156,0x968370);block(.415,.062,.196,0xdac7a1)
   for(const v of [p,q])if(!posts.has(v)){
    posts.add(v)
    const h=sample(v.x,v.z)
    box(v.x,h-.1,v.z,.223,.63,.223,0xb49c7e,angle)
    box(v.x,h+.51,v.z,.267,.075,.267,0xe2d1ad,angle)
   }
  })
 }
 function mine(i,id,h){
  const ground=groundProfile(i,height,grid,sample)
  const x=X(i),z=Y(i),y=Math.max(height[i],ground.high-.05)
  const gold=id==='gold',level=Math.min(h,7),timber=0x674630
  box(x,ground.low-.18,z,1,y-ground.low+.25,1,gold?0x77604a:0x817867)
  for(let j=0;j<level;j++){
   const w=.93-.052*j
   box(x,y+.07+j*.084,z-.38+j*.027,w,.09,.23,gold?0x907352:0xa9a08d)
   for(const s of [-1,1])box(x+s*w*.41,y+.07+j*.084,z-.16,.14,.09,.43,gold?0x76614d:0x948978)
  }
  for(let j=0;j<7;j++){
   const a=j*1.47,r=.295
   put(12+j%3,x+Math.cos(a)*r,y+.047,z+Math.sin(a)*r,.22,.13+rand(i+j)*.18,.21,gold?0xb28a47:0xbcb8a5,a)
   if(gold&&j%2)put(5,x+Math.cos(a)*r,y+.17,z+Math.sin(a)*r,.095,.12,.09,0xffc64b,a)
  }
  const top=y+.56+.095*level
  for(const s of [-1,1]){
   box(x+s*.215,y,z,.071,top-y,.083,timber)
   box(x+s*.086,y+.088,z+.26,.023,.025,.47,0x4f4a42)
  }
  box(x,top,z,.66,.071,.124,timber)
  box(x,top-.23,z,.017,.23,.017,0x392e26)
  box(x,top-.29,z,.135,.085,.125,0x96603b)
  if(level>=2||gold){
   box(x,y+.126,z+.31,.225,.112,.19,timber)
   put(5,x,y+.199,z+.31,.192,.096,.16,gold?0xd6a035:0xbeb8aa)
   put(4,x,top+.066,z,.74,.15,.36,gold?0x495260:0xab5435)
  }
  if(level>=4)for(let j=0;j<6;j++)box(x-.216,y+.14+j*.13,z+.055,.164,.024,.035,0xe1b077)
 }
 // Makeshift housing for workers the town cannot lodge: hide tipis, earth
 // huts and tarpaulins, a fire and a few idle figures. Building over the
 // parcel simply clears it, as the camp is recomputed from the town.
 let shelters=[],courts=[]
 const clothMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 // Switch at dusk using the weather uniform. No new lights, geometry
 // rebuilds or extra frame callbacks when the player changes the hour.
 clothMat.onBeforeCompile=shader=>{
  shader.uniforms.dusk=climate?.dark??{value:0}
  shader.vertexShader='attribute float decoration; varying float hanging;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   hanging=decoration;`)
  shader.fragmentShader='uniform float dusk; varying float hanging;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(hanging>.5 && ((hanging>1.5)!=(dusk>.5)))discard;
   if(hanging>1.5)totalEmissiveRadiance+=diffuseColor.rgb*1.85;`)
 }
 let cloth
 function fabrics(cells){
  if(cloth){objects.remove(cloth);cloth.geometry.dispose();cloth=null}
  const vertices=[],colors=[],modes=[],tone=new T.Color()
  const shaded=textiles(grid,cells,height,courts.filter(p=>!p.corner),(a,b,c,color,mode=0)=>{
   modes.push(mode,mode,mode)
   tone.setHex(color)
   for(const p of [a,b,c]){vertices.push(...p);colors.push(tone.r,tone.g,tone.b)}
  })
  if(!vertices.length)return shaded
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  geo.setAttribute('decoration',new T.Uint8BufferAttribute(modes,1))
  cloth=new T.Mesh(geo,clothMat)
  cloth.castShadow=cloth.receiveShadow=true
  cloth.userData.detail='fabric'
  cloth.raycast=()=>{}
  objects.add(cloth)
  return shaded
 }
 function shelter({i,kind,fire,people}){
  active=i
  const x=X(i),z=Y(i),y=height[i],r=rand(i),turn=r*6.28,ox=(rand(i+1)-.5)*.22,oz=(rand(i+2)-.5)*.22
  const cx=x+ox,cz=z+oz
  put(6,cx,y-.025,cz,.72,.03,.64,0xa58b66,turn)
  if(kind==='tipi'){
   const hide=[0xd8c39a,0xcdb48a,0xe2cfa9][Math.floor(r*3)]
   put(10,cx,y,cz,.5,.62,.5,hide,turn)
   put(10,cx,y+.18,cz,.39,.08,.39,[0x9b4a33,0x3f6a77,0x7a5a2f][Math.floor(r*3)],turn)
   for(let k=0;k<3;k++){
    const a=turn+k*2.1
    put(0,cx+Math.cos(a)*.035,y+.5,cz+Math.sin(a)*.035,.022,.26,.022,0x5a3d26,a,.35)
   }
   put(0,cx+Math.cos(turn)*.21,y,cz+Math.sin(turn)*.21,.1,.2,.025,0x3a2a1e,turn)
  }else if(kind==='hut'){
   put(0,cx,y,cz,.5,.3,.44,0xa8794f,turn)
   put(0,cx,y+.3,cz,.6,.07,.54,0x8f7b4c,turn)
   put(0,cx,y+.37,cz,.48,.04,.42,0xa38d58,turn)
   put(0,cx+Math.sin(turn)*.222,y,cz+Math.cos(turn)*.222,.13,.2,.02,0x3b2a1f,turn)
   put(0,cx-Math.cos(turn)*.15,y+.13,cz+Math.sin(turn)*.15,.08,.07,.46,0x6e5236,turn)
  }else{
   put(4,cx,y,cz,.52,.28,.62,0x8e8670,turn)
   put(0,cx,y,cz,.012,.3,.64,0x5a3d26,turn)
   put(0,cx+Math.cos(turn)*.3,y,cz-Math.sin(turn)*.3,.16,.12,.16,0x6c5a41,turn)
  }
  if(fire){
   const fx=x-ox*1.6,fz=z-oz*1.6+.25
   for(let k=0;k<5;k++)put(5,fx+Math.cos(k*1.26)*.07,y,fz+Math.sin(k*1.26)*.07,.05,.04,.05,0x6f6a62)
   put(5,fx,y+.02,fz,.07,.1,.07,0xf0912f)
   put(5,fx,y+.07,fz,.04,.07,.04,0xffd36a)
  }
  for(let k=0;k<people;k++){
   const a=turn+2+k*1.9,px=x-ox+Math.cos(a)*.3,pz=z-oz+.1+Math.sin(a)*.3
   const coat=[0x6b5a48,0x5b6650,0x7a4b3a,0x4e5560][Math.floor(rand(i+k+5)*4)]
   const sit=rand(i+k+9)<.6,h=sit?.07:.15
   put(0,px,y,pz,.07,h,.06,coat,a)
   put(5,px,y+h,pz,.06,.06,.06,0xc99a74)
   if(!sit)put(0,px,y+h+.05,pz,.08,.02,.08,0x4a3a2c)
  }
 }
 const deckMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 deckMat.shadowSide=T.BackSide
 deckMat.paint=paint
 deckMat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 yardPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n yardPoint=position;')
  shader.fragmentShader='varying vec3 yardPoint;\n'+shader.fragmentShader
  exposed(shader,paint,'yardPoint','.25')
 }
 const deckGhost=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.78})
 // Streets that continue into a claimed neighbouring district.
 const seams=!preview&&camp.district&&play?.districts?.length?seamOverlay(scene,camp,grid,cells,sample,play.districts,deckMat):null
 seams?.refresh()
 const names=preview?null:streetLabels(root)
 // Gardens follow the houses after each change, and a small garden button
 // in each block lets the player choose lanes, touching gardens or a court.
 let yardTimer=0,yardMesh=null,yards={plots:[],courts:[],fronts:[],paving:[],lanes:[]}
 // Every place with a choice: garden courts, then the planted pockets.
 let spots=[],trial=null,pocketFrame=0,known=null,settled=null,edited=null
 const pocketCache=new Map(),pocketMeshes=new Map(),pocketGroup=new T.Group(),pocketPlants=new T.Group()
 objects.add(pocketGroup,pocketPlants)
 const aridGround=['desert','americanDesert','coldDesert','semiarid'].includes(scape.id)
 const gardenTrees=Object.keys(scape.biome.trees).filter(k=>species[k].h[1]>=.6&&species[k].h[1]<2)
 const courtLayer=document.createElement('div')
 courtLayer.className='court-choices'
 if(!preview)root.append(courtLayer)
 const choiceNames={lane:['Individual gardens','plots'],joined:['Join gardens','joined'],shared:['Shared court','court'],
  corner:['Corner building','prow'],square:['Larger square','plaza'],
  garden:['Flower garden','garden'],paved:['Paved corner','paving'],trees:['Small grove','grove']}
 const picks=()=>trial?{...camp.yards,[trial.key]:trial.kind}:camp.yards??{}
 let courtMenu
 function closeCourt(){
  courtMenu?.remove();courtMenu=null
  if(trial){trial=null;refreshYards()}
 }
 // Two or three glass buttons beside the place itself. Hovering or
 // focusing one shows the result, a click keeps it, and undo comes back.
 function openCourt(c,focus=true){
  closeCourt()
  const strip=courtMenu=document.createElement('div')
  strip.className='choice-strip';strip.translate=false;strip.spot=c;strip.docked=!focus
  strip.setAttribute('role','group');strip.ariaLabel=label('Choose a layout')
  const action=(title,name,green,fn,chosen=false,show)=>{
   const button=document.createElement('button')
   button.type='button';button.innerHTML=icon(name,20)+'<span></span>'
   button.lastChild.textContent=label(title)
   if(green)button.className='green'
   button.setAttribute('aria-pressed',String(chosen))
   if(show){button.onpointerenter=e=>{if(e.pointerType!=='touch')show()};button.onfocus=()=>{if(button.matches(':focus-visible'))show()}}
   button.onclick=e=>{e.stopPropagation();trial=null;courtMenu?.remove();courtMenu=null;fn()}
   strip.append(button)
  }
  const attempt=kind=>{
   if((trial?.kind??c.kind)===kind)return
   trial={key:c.key,kind};refreshYards()
  }
  // Between two streets of a crossing, the place can also become the prow
  // of a building or go to the square itself.
  const extra=c.pocket?cornerChoices(c):[]
  const kinds=c.pocket?extra.length?[...new Set([c.kind,'garden'])]:pocketKinds:courtKinds
  for(const kind of kinds){
   if(c.lots&&kind==='joined')continue
   const [title,name]=choiceNames[kind]
   action(title,name,kind!=='paved',()=>{
    play.begin()
    camp.yards={...camp.yards,[c.key]:kind}
    play.end();settled={key:c.key,held:()=>camp.yards?.[c.key]===kind};refreshYards()
   },kind===c.kind,()=>attempt(kind))
  }
  for(const {kind,show,build,held} of extra.slice(0,3-kinds.length))action(...choiceNames[kind],false,()=>{
   inkView.hide();settled={key:c.key,held};build()
  },false,()=>{if(trial){trial=null;refreshYards()}show()})
  if(c.lots)action(c.round?'Square court':'Round court','paving',false,()=>{
   const next=reshapeCourt(camp,grid,c,sample)
   if(!next){status.textContent=label('No room here');return}
   play.begin()
   Object.assign(camp.free.lots,next)
   if(!camp.yards?.[c.key])camp.yards={...camp.yards,[c.key]:c.round?'lane':'shared'}
   play.end();redraw()
  })
  strip.onpointerleave=()=>{if(extra.length)inkView.hide();if(trial){trial=null;refreshYards()}}
  strip.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();closeCourt()}}
  root.append(strip)
  if(focus)strip.querySelector('[aria-pressed=true]')?.focus()
  draw()
 }
 function cornerChoices(c){
  const place=wedge(nodes,c)
  if(!place)return []
  const {node}=place,out=[],id=play.game.catalog[tool().id]&&canArch({id:tool().id})&&!detached(tool().id)?tool().id:'home'
  const lots=place.angle<1.36?prow(place,setback(play.game,camp,id)):[]
  for(let n=lots.length;n;n--){
   let h=2
   grid.space.near(node.p,o=>{if(!o.road&&canArch(o.cell)&&distance(o.l,node.p)<4)h=Math.max(h,Math.min(4,o.cell.h))})
   const plan=()=>draft(play.game,camp,grid,[{...c,i:grid.nearest(c.x,c.z)}],{id,quads:lots.slice(0,n),levels:h},sample)
   const d=plan()
   if(d.error||d.bad?.length||!d.good.length)continue
   const ids=Object.keys(d.patch).map(Number)
   out.push({kind:'corner',show(){inkView.show(d,id,grid);status.textContent=play.price?.(d.quote)??'';draw()},held:()=>ids.every(i=>camp.cells[i]),
    build(){const next=plan();if(!next.error)onBuild(Object.keys(next.patch).map(Number),grid,null,{...next,built:id})}})
   break
  }
  const r=Math.min(node.limit,Math.max(.82,node.r+.35)),key=squareKey(node.p)
  if(r>node.r+.15)out.push({kind:'square',show(){inkView.show({square:{...node.p,r},good:[],bad:[],remove:new Set(),path:[node.p]},'pedestrian',grid);draw()},
   held:()=>camp.squares?.[key]===r,build(){play.begin();camp.squares={...camp.squares,[key]:r};play.end();redraw()}})
  return out
 }
 function layoutStrip(w,h){
  const c=courtMenu?.spot
  if(!c)return
  const v=mapHandle.set(c.x,sample(c.x,c.z)+.1,c.z).project(camera)
  const off=Math.abs(v.x)>1||Math.abs(v.y)>1
  courtMenu.hidden=off
  if(off)return
  // Buttons that appear on their own stay clear of the building site.
  if(courtMenu.docked){courtMenu.style.transform=`translate(${(w/2).toFixed(1)}px,118px) translate(-50%,-100%)`;return}
  const a=courtMenu.offsetWidth/2,x=Math.max(a+8,Math.min(w-a-8,(1+v.x)*w/2)),y=Math.max(70,Math.min(h-90,(1-v.y)*h/2-34))
  courtMenu.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`
 }
 function refreshYards(){
  clearTimeout(yardTimer);yardTimer=0
  refreshCrossings()
  if(yardMesh){yardMesh.parent?.remove(yardMesh);yardMesh.geometry.dispose();yardMesh=null}
  if(!grid.space||!camp.free){yards={plots:[],courts:[],fronts:[],paving:[],lanes:[]};showSpots([]);plantPockets({pockets:[],at:new Map()});draw();return}
  const habit=cell=>{const {design,standard}=lookFor(camp,cell);return gardenStyle(camp.code,camp.center?.[1],design??standard)}
  const design=lookFor(camp).design,habits=new Map()
  yards=backyards(grid,camp.cells,habit(),picks(),play?.forecourts?.(),cell=>{
   if(!cell.style)return null
   if(!habits.has(cell.style))habits.set(cell.style,habit(cell))
   return habits.get(cell.style)
  })
  // Use the same deferred batch for the hedge and its gate. A new
  // neighbour or an undo updates the entrance without changing the save.
  const surfaces=new Set(),levels=new Map()
  for(const key in camp.free.lots){
   const cell=cells[key]
   if(cell?.id==='garden'||cell?.id==='pasture'||terrace(cell?.id)||camp.zones?.[cell?.zone]?.kind==='plaza')surfaces.add(+key)
  }
  for(const {levels:platform} of plots.values())if(platform)for(const [i,h] of platform)levels.set(i,h)
  yards.borders=borders(grid,surfaces,levels)
  yards.material=forecourtMaterial(design??styles[camp.style])
  yardMesh=yardSurface(yards,sample,deckMat,objects)??null
  // Large towns spread the first survey of their pockets over frames.
  cancelAnimationFrame(pocketFrame)
  const job=pocketPlan(grid,{cells:camp.cells,yards:picks()},yards,nodes,sample,pocketCache,aprons(grid.space?network(grid,camp.cells,camp.squares).nodes:[]))
  const work=()=>{
   const end=performance.now()+7
   let step
   do step=job.next();while(!step.done&&performance.now()<end)
   if(step.done){plantPockets(step.value);return}
   pocketFrame=requestAnimationFrame(work)
  }
  work()
  renderer.shadowMap.needsUpdate=true
  draw()
 }
 function plantPockets(plan){
  const {pockets,at}=plan,paths=pockets.length?doorPaths(grid,camp.cells,at):[]
  pocketSurface(plan,paths,sample,deckMat,pocketGroup,pocketMeshes,aridGround)
  recycle(pocketPlants);active=-1;target=real
  for(const p of pockets)furnishPocket(p,at,paths,put,(x,z,s,seed)=>{
   const id=gardenTrees[Math.floor(seed*gardenTrees.length)]
   if(id)drawTree((k,u,h,v,w,t,d,c,angle,roll,detail)=>detail!=='far'&&put(k,u,h,v,w,t,d,c,angle,roll),id,x,sample(x,z),z,s*Math.min(1.15,species[id].h[0]),seed,'full')
  },sample,aridGround)
  // Gardens share one allowance of pieces, so a large town stays light.
  let pieces=9000,trunks=140
  for(const p of yards.plots){
   if(p.court==='shared')continue
   if(pieces<0)break
   pieces-=furnishPlot(p,sample,put,(x,z,s,seed)=>{
    const id=gardenTrees[Math.floor(seed*gardenTrees.length)]
    if(id&&trunks-->0)drawTree((k,u,h,v,w,t,d,c,angle,roll,detail)=>detail!=='far'&&put(k,u,h,v,w,t,d,c,angle,roll),id,x,sample(x,z),z,s*Math.min(1.1,species[id].h[0]),seed,'full')
   },{lane:p.alley,trees:yards.trees!==false})
  }
  furnishLane(yards.lanes??[],sample,put)
  real.flush(pocketPlants)
  showSpots([...yards.courts,...pockets.filter(p=>p.street&&p.area>.3&&p.radius>.16)])
  renderer.shadowMap.needsUpdate=true
  draw()
 }
 function showSpots(list){
  spots=list
  courtLayer.replaceChildren(...spots.map(c=>{
   const b=document.createElement('button')
   b.type='button';b.className='court-choice';b.dataset.key=c.key
   b.innerHTML=icon(c.pocket?choiceNames[c.kind][1]:'garden',16)
   b.title=b.ariaLabel=label(choiceNames[c.kind][0])
   b.onclick=e=>{
    e.stopPropagation()
    openCourt(c)
   }
   return b
  }))
  if(courtMenu&&!trial){
   const c=spots.find(c=>c.key===courtMenu.spot.key)
   if(!c)closeCourt()
  }
  // Undoing a choice brings its buttons back. A new place next to the
  // last stroke offers them once, without taking the keyboard focus.
  if(!trial&&settled&&!settled.held()){
   const c=spots.find(c=>c.key===settled.key)
   settled=null
   if(c)openCourt(c,false)
  }else if(!trial&&!courtMenu&&edited&&known){
   const c=spots.filter(c=>!known.has(c.key)&&!camp.yards?.[c.key]&&(c.area??2)>.55&&distance(c,edited)<5&&![...known.values()].some(o=>distance(o,c)<.8))
    .sort((a,b)=>(b.area??2)-(a.area??2))[0]
   if(c)openCourt(c,false)
  }
  if(!trial){known=new Map(spots.map(c=>[c.key,c]));edited=null}
 }
 // Crossings show a soft handle in their centre while a street tool is in
 // hand. Dragging it opens a square, then a roundabout, up to the houses.
 const crossLayer=document.createElement('div')
 crossLayer.className='crossing-handles'
 if(!preview)root.append(crossLayer)
 let nodes=[],squareRing=null
 function refreshCrossings(){
  nodes=grid.space?squareNodes(grid,camp.squares,crossings(grid,camp.cells)):[]
  crossLayer.replaceChildren(...nodes.map(n=>{
   const b=document.createElement('button')
   b.type='button';b.className='crossing-handle'
   b.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>'
   b.title=b.ariaLabel=label('Resize roundabout')
   b.onpointerdown=e=>{if(!e.button&&e.isPrimary)widen(e,n,b)}
   b.onclick=e=>{
    if(e.detail)return
    const r=squareRadius(n,camp.squares)
    changeRadius(n,Math.min(n.limit,r>=n.limit-.01?Math.min(1,n.limit):r+.25))
   }
   return b
  }))
 }
 function changeRadius(n,r){
  const key=squareKey(n.p)
  if(r===squareRadius(n,camp.squares))return
  play?.begin?.()
  camp.squares={...camp.squares,[key]:Math.max(0,r)}
  play?.end?.()
  refreshStreets(cells)
  activity?.population()
  refreshCrossings()
  draw()
 }
 function widen(e,n,b){
  e.preventDefault();e.stopPropagation()
  b.setPointerCapture(e.pointerId)
  const max=n.limit
  const min=n.arms.length>4?Math.min(1,max):0
  let r=squareRadius(n,camp.squares)
  squareRing??=new T.Mesh(new T.RingGeometry(.94,1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xfff1c4,transparent:true,opacity:.85,depthTest:false}))
  squareRing.renderOrder=9
  objects.add(squareRing)
  const show=()=>{
   squareRing.position.set(n.p.x,sample(n.p.x,n.p.z)+.08,n.p.z);squareRing.scale.setScalar(Math.max(.05,r))
   const ring=roundabout(r,n.arms)
   if(ring)inkView.show({island:{...ring,p:n.p},good:[],bad:[],path:[],remove:[]},'roman',grid)
   else inkView.hide()
   const caption=ring?label(ring.lanes===1?'1 lane':'2 lanes'):label('Small square')
   status.textContent=r<.3?label('Plain crossing'):caption+' · Ø '+Math.round(r*25)+' m'
   status.classList.remove('invalid');draw()
  }
  show()
  b.onpointermove=m=>{
   const p=inkPoint(m)
   if(!p)return
   r=Math.min(max,Math.max(min,distance(p,n.p)))
   show()
  }
  b.onpointerup=b.onpointercancel=event=>{
   b.onpointermove=b.onpointerup=b.onpointercancel=null
   objects.remove(squareRing);inkView.hide()
   status.textContent='';status.classList.remove('invalid')
   if(event.type==='pointercancel'){draw();return}
   if(Math.hypot(event.clientX-e.clientX,event.clientY-e.clientY)<5)r=Math.min(max,r<.3?.82:r+.2)
   changeRadius(n,r<.3?0:Math.min(max,Math.round(r*20)/20))
   draw()
  }
 }
 // Show the glass controls only near the pointer. A coarse pointer
 // has no hover, so the larger touch targets stay visible.
 let hot
 function reveal(e){
  if(e.pointerType==='touch'||e.buttons||strokeState||!nodes.length&&!spots.length)return
  const r=root.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
  let next,best=1
  for(const layer of [crossLayer,courtLayer])if(!layer.hidden){
   for(const b of layer.children){
    if(b.hidden)continue
    const f=Math.hypot(x-b.mapX,y-b.mapY)/b.reach
    if(f<best){best=f;next=b}
   }
  }
  if(hot===next)return
  hot?.classList.remove('near')
  hot=next
  hot?.classList.add('near')
 }
 if(!preview)root.addEventListener('pointermove',reveal,{passive:true,capture:true})
 function handlePosition(b,v,w,h,reach){
  b.mapX=(1+v.x)*w/2;b.mapY=(1-v.y)*h/2;b.reach=reach
  b.style.transform=`translate(${b.mapX.toFixed(1)}px,${b.mapY.toFixed(1)}px) translate(-50%,-50%)`
 }
 const mapHandle=new T.Vector3()
 function layoutCrossings(show,w,h){
  const hide=!show||!nodes.length
  if(crossLayer.hidden!==hide)crossLayer.hidden=hide
  if(hide)return
  const v=mapHandle
  nodes.forEach((n,k)=>{
   const b=crossLayer.children[k]
   if(!b)return
   v.set(n.p.x,sample(n.p.x,n.p.z)+.06,n.p.z).project(camera)
   const off=Math.abs(v.x)>1||Math.abs(v.y)>1
   if(b.hidden!==off)b.hidden=off
   if(!off)handlePosition(b,v,w,h,Math.max(39,Math.min(118,squareRadius(n,camp.squares)*camera.zoom*h/8)))
  })
 }
 function layoutCourts(show,w,h){
  const hide=!show||!spots.length
  if(courtLayer.hidden!==hide)courtLayer.hidden=hide
  if(hide)return
  // Handles of planted corners never sit under a building or road click.
  const v=mapHandle,still=tool().id==='nav'
  spots.forEach((c,k)=>{
   const b=courtLayer.children[k]
   if(!b)return
   v.set(c.x,sample(c.x,c.z)+.1,c.z).project(camera)
   const off=c.pocket&&!still||Math.abs(v.x)>1||Math.abs(v.y)>1
   if(b.hidden!==off)b.hidden=off
   if(!off)handlePosition(b,v,w,h,Math.max(38,Math.min(190,(c.radius??1)*camera.zoom*h/8)))
  })
 }
 function bridgeSurface(deck,parent){
  const {vertices,colors}=drawOverpass(deck,sample,put)
  if(deck.id==='bridge')piers(deck,sample,put)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,parent===ghosts?deckGhost:deckMat)
  mesh.castShadow=mesh.receiveShadow=parent!==ghosts
  parent.add(mesh)
 }
 const carriageway=new T.Group()
 objects.add(carriageway)
 let landings=new Map()
 // Two passes: the plots, then the junctions and the finished mesh.
 function carriagewayPasses(cells){
  let steps
  return [()=>{
   steps=roadSteps(grid,cells,sample,deckMat,carriageway,undefined,camp.squares,{put,landings,quays:quaySides(cells)})
   steps.next()
  },()=>{
   active=-1
   recycle(carriageway)
   while(!steps.next().done);
   real.flush(carriageway)
  }]
 }
 function refreshCarriageway(cells){for(const pass of carriagewayPasses(cells))pass()}
 function refreshStreets(cells,later=false){
  active=-1
  recycle(streets);paint.resetLights()
  for(const [a,b] of site.bridges){
   const deck=riverDeck([a,b].map(i=>({x:X(i),z:Y(i)})),'wood',sample,.56)
   if(deck)bridgeSurface(deck,streets)
  }
  riverSpans(cells,sample,deck=>bridgeSurface(deck,streets))
  landings=new Map()
  names?.rebuild(camp,grid)
  const posts=new Set()
  // No benches or lamps left standing inside a square or a roundabout.
  const opened=grid.space?squareNodes(grid,camp.squares,crossings(grid,cells)).filter(n=>n.r>=.3):[]
  for(const {p,r,arms} of opened)if(roundabout(r,arms)){
   const y=sample(p.x,p.z)+.08
   const island=roundabout(r,arms)?.island??0
   if(island>.79)for(let k=0;k<8;k++){
    const a=k*Math.PI/4,x=p.x+Math.cos(a)*island*.69,z=p.z+Math.sin(a)*island*.69
    put(2,x,sample(x,z)+.085,z,.24,.17,.24,k%2?0x688b42:0x4c7436)
    put(2,x,sample(x,z)+.21,z,.12,.065,.12,k%2?0xfbd175:0xf08d66)
   }
   for(const [h,w,d,color] of [[0,.38,.06,0xa29380],[.06,.31,.012,0x68b2bf],[.07,.08,.17,0xe4d6b8],[.24,.18,.032,0xc8b39c]]){
    put(6,p.x,y+h,p.z,Math.min(w,r),d,Math.min(w,r),color)
   }
  }
  const inSquare=l=>opened.some(n=>Math.hypot(l.x-n.p.x,l.z-n.p.z)<n.r+.35)
  for(const key of Object.keys(cells)){
   const i=+key,l=grid.lots[i],cell=cells[i]
   const x=X(i),z=Y(i),y=height[i]
   if(cell.zone!=null)continue
   active=i
   const {id,h}=cell
   if(cell.over){active=-1;bridgeSurface(cell.over,streets);active=i}
   if(canArch(cell)){
    const apron=cell.apron??(l.bankEdge??=shore(camp,l.corners)??false)
    if(apron){
     active=-1
     const pier=drawApron(l,apron,grid,camp,sample,put)
     if(pier?.road?.cell.trestle){
      const road=pier.road.l.i
      if(!landings.has(road))landings.set(road,[])
      landings.get(road).push(pier.b)
     }
     active=i
    }
   }
   if(cell.detached&&l.free&&!l.neighbors.some(j=>cells[j]?.id===id)){
    const y=altitude(x+.57,z)
    put(5,x+.57,y+.09,z,.12,.23,.47,0x678147)
   }
   if(id==='span')continue
   if(id==='bridge')continue
   if(cell.piers){
    active=-1;drawPier(cell,sample,put)
    if(cell.beacon)lighthouse(cell.beacon,2,waterfrontStyle(camp,'port'),put,lightModel(camp))
    continue
   }
   if(id==='quay'){
    // Nothing planted or moored where a street runs over the promenade.
    const q=cells[cell.next]?.point,taken=q&&grid.space&&[.1,.5,.9].some(u=>[-.4,0,.4].some(v=>{
     const d=Math.hypot(q.x-cell.point.x,q.z-cell.point.z)||1
     return grid.space.at({x:cell.point.x+(q.x-cell.point.x)*u-(q.z-cell.point.z)/d*v,z:cell.point.z+(q.z-cell.point.z)*u+(q.x-cell.point.x)/d*v})?.road
    }))
    active=-1;drawDeck(taken?{...cell,ornament:-1,bollard:false}:cell,cells,sample,put,camp.center[1]);continue
   }
   if(isStreet(id)){if(!cell.fly&&!cell.tunnel&&!cell.graded&&!l.links?.some(j=>cells[j]?.id==='bridge')&&!(l.free&&opened.length&&inSquare(l)))landscaping(i,cell,cells);continue}
   if(id==='wall'){wallSegments(l,cell,posts);continue}
   if(id==='garden'){
    // Kitchen plot level with the ground: box edging, earthed-up rows.
    box(x,y-.06,z,.94,.08,.94,0x7a5940)
    for(const s of [-1,1]){box(x+s*.44,y-.02,z,.07,.09,.94,0x56723a);box(x,y-.02,z+s*.44,.94,.09,.07,0x56723a)}
    for(let j=-1;j<=1;j++){
     box(x+j*.26,y-.01,z,.17,.04,.72,0x6d4f37)
     for(let n=-1;n<=1;n++){
      const g=rand(i*7+j*3+n)
      put(5,x+j*.26,y+.02,z+n*.23,.15+.04*g,.1+.04*g,.15+.04*g,[0x7f9a4a,0x8fa58a,0x6d8c3f][(j+1+i)%3],g*3)
     }
    }
    continue
   }
   if(id==='port')continue
   if(id==='quarry'||id==='gold'){
    mine(i,id,h)
    continue
   }
  }
  active=-1
  for(const spot of shelters)shelter(spot)
  active=-1
  for(const route of patrols(cells))watchtower(put,place(route,0,sample),styles[camp.style]?.wall??0xb8aa96,styles[camp.style]?.roof??0x3c465b)
  const shaded=fabrics(cells)
  const decks=[],tones=[]
  active=-1
  const tone=new T.Color()
  marina(camp,grid,sample,put)
  harbour(camp,grid,sample,put,(a,b,c,color)=>{
   tone.setHex(color)
   for(const p of [a,b,c]){
    decks.push(p.x,p.y,p.z)
    tones.push(tone.r,tone.g,tone.b)
   }
  })
  const farms=pastures(grid,camp.cells).map(farm=>layout(farm,grid,sample,scape.id))
  activity?.graze(flocks(farms,grid))
  activity?.moved()
  for(const farm of farms){
   drawPasture(farm,grid,sample,put,i=>active=i,(_,a,b,c,color)=>{
    tone.setHex(color)
    for(const p of [a,b,c]){
     decks.push(p.x,sample(p.x,p.z)+.022+(p.lift??0),p.z)
     tones.push(tone.r,tone.g,tone.b)
    }
   },scape.id,!activity)
  }
  active=-1
  for(const group of terraceGroups(grid,cells)){
   terraceFloor(grid,group,(i,strip,color)=>{
    const tone=new T.Color(color)
    for(let k=1;k<strip.length-1;k++)for(const p of [strip[0],strip[k+1],strip[k]]){
     const [x,z]=grid.at(i,...p)
     decks.push(x,sample(x,z)+.042,z);tones.push(tone.r,tone.g,tone.b)
    }
   })
   furnishTerrace(group,(shape,x,h,z,w,t,d,c,angle)=>{
    put(shape,x,sample(x,z)+.043+h,z,w,t,d,c,angle)
   },(a,b)=>contact(grid.space,a,b))
  }
  if(decks.length){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(decks,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(tones,3))
   geo.computeVertexNormals()
   const mesh=new T.Mesh(geo,yardMat)
   mesh.receiveShadow=true;streets.add(mesh)
  }
  for(const plan of courts)patio(plan,put,i=>active=i,height,shaded)
  active=-1
  for(const gate of activity?.gates()??[]){
   const {water,dx=1,dz=0}=gate
   if(water)continue
   const offset=(gate.ground?.41:1.07)/(Math.hypot(dx,dz)||1)
   const x=gate.x-dz*offset,z=gate.z+dx*offset,r=Math.atan2(dx,dz)
   const h=sample(x,z)
   box(x,h-.08,z,.064,.66,.064,0x714831)
   box(x,h+.43,z,.56,.16,.062,0x2a5348,r)
   box(x,h+.59,z,.59,.03,.08,0xe9c782,r)
  }
  real.flush(streets)
  courtyards(cells)
  if(!later)refreshCarriageway(cells)
 }
 // Ground inside a closed wall: raked gravel, cut exactly along the wall.
 const yardMat=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})
 yardMat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 yardPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n yardPoint=position;')
  shader.fragmentShader='varying vec3 yardPoint;\n'+shader.fragmentShader
  exposed(shader,paint,'yardPoint','.6')
 }
 let yard=null
 function courtyards(cells){
  if(yard){objects.remove(yard);yard.geometry.dispose();yard=null}
  const fill=enclosures(grid,cells)
  if(!fill.length)return
  const position=[],color=[],normal=[],tone=new T.Color()
  for(const {lot,points} of fill){
   const at=p=>{
    const shade=.975+.025*Math.sin(p.x*1.7+p.z*.9)*Math.sin(p.z*1.3-p.x*.6)
    tone.setRGB(.7*shade,.62*shade,.48*shade,T.SRGBColorSpace)
    position.push(p.x,sample(p.x,p.z)+.012,p.z);normal.push(0,1,0);color.push(tone.r,tone.g,tone.b)
   }
   for(let k=1;k<points.length-1;k++){at(points[0]);at(points[k+1]);at(points[k])}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  yard=new T.Mesh(geo,yardMat)
  yard.receiveShadow=true;yard.raycast=()=>{}
  objects.add(yard)
 }
 const bases=new Map()
 const floorBase=i=>cells[i]&&bases.has(i)?bases.get(i):height[i]+.065
 let buildingCache=new Map()
 // A detached extension can be drawn in its own batch until a neighbouring
 // edit joins the roofs. Bound the number of temporary draw groups.
 const extensions=[]
 function detachedHomes(display){
  if(extensions.length>=6||shelters.length||courts.length)return false
  const added={}
  let count=0
  for(const key in display){
   const i=+key
   if(occupied.has(i))continue
   if(display[i].id!=='home'||display[i].porch!=null)return false
   for(const j of grid.lots[i].neighbors){
    if(occupied.has(j)||grid.lots[j]?.neighbors.some(k=>occupied.has(k)))return false
   }
   added[i]=display[i];count++
  }
  if(!count)return false
  appendHomes(added)
  updateForest(display)
  return true
 }
 // A home in the form the shader reads.
 function inhabit(h){
  const m=modelFor(h,2),data=new Float32Array(FLOATS)
  h.quad.forEach((p,k)=>data.set(p,2*k))
  data.set([h.level,(h.top-h.level)/m.H,m.w,m.D,h.seed,m.H,h.tone,h.low],8)
  return {i:h.i,x:h.x,z:h.z,key:h.key,style:h.style,k:h.k,options:h.options,data}
 }
 function appendHomes(added){
  const fresh=[]
  const group=new T.Group(),start=shell.length,offset=owners.length
  buildShell=true
  const roof=architecture({...camp,cells:added},height,put,box,grid,i=>active=i,null,sample,bases,urban,h=>fresh.push(inhabit(h)))
  buildShell=false
  if(fresh.length)group.userData.homes=homes.append(fresh)
  if(roof){
   roof.setAttribute('roofFinish',new T.Float32BufferAttribute(new Float32Array(roof.attributes.position.count).fill(roofKind(Object.values(added)[0])),1))
   const mesh=new T.Mesh(roof,roofMat)
   mesh.castShadow=mesh.receiveShadow=true
   group.add(mesh)
   roofs.push(...pickSectors(roof.attributes.position.array,pickMaterial,'roof'))
  }
  for(const m of pickSectors(shell.slice(start),pickMaterial,'wall')){
   const faces=m.userData.faces
   for(let k=0;k<faces.length;k++)faces[k]+=offset
   walls.push(m)
  }
  real.flush(group)
  extensions.push(group);objects.add(group)
 }
 function refreshBuildings(){
  for(const group of extensions){objects.remove(group);releaseGroup(group)}
  extensions.length=0
  recycle(buildings)
  for(const m of [...walls,...roofs])m.geometry.dispose()
  walls=roofs=[];roofMesh=null;shell.length=owners.length=0
  buildShell=true
  // A building depends only on its own lots, the ring of lots around it
  // and the camp style. Unchanged buildings replay their cached parts.
  const residents=[]
  const kinds=[],next=new Map(),theme=camp.style+'/'+camp.code+'/'+camp.center
  const roof=architecture(camp,height,put,box,grid,i=>active=i,(group,generate,positions,colors)=>{
   const ring=new Set()
   for(const i of group)for(const v of grid.lots[i].corners)for(const j of v.faces)ring.add(j)
   let key=theme+'|'+group.join(',')+'|'
   for(const j of [...ring].sort((a,b)=>a-b))if(cells[j])key+=j+JSON.stringify(cells[j])
   for(const i of group)key+=(urban.areas.get(i)?.score??0)>=50?'1':'0'
   if(lastDesign)key+='|'+tierFor(urban.areas.get(group[0])?.renown??35)
   if(grid.lots[group[0]].free)for(const i of group)key+='|'+camp.free.lots[i]+'|'+grid.lots[i].neighbors
   if(cells[group[0]].style)key+=designKey(lookFor(camp,cells[group[0]]).design)
   let cached=buildingCache.get(key)
   const first=positions.length
   if(cached){
    real.replay(cached.part)
    for(const v of cached.positions)positions.push(v)
    for(const v of cached.colors)colors.push(v)
    for(const v of cached.shell)shell.push(v)
    for(const v of cached.owners)owners.push(v)
    for(const v of cached.homes)residents.push(v)
   }else{
    const p=positions.length,s=shell.length,o=owners.length,q=residents.length
    real.record();generate()
    cached={part:real.stop(),positions:positions.slice(p),colors:colors.slice(p),shell:shell.slice(s),owners:owners.slice(o),homes:residents.slice(q)}
    real.replay(cached.part)
   }
   next.set(key,cached)
   for(let k=(positions.length-first)/3,kind=roofKind(cells[group[0]]);k>0;k--)kinds.push(kind)
  },sample,bases,urban,h=>residents.push(inhabit(h)))
  homes.set(residents)
  roof?.setAttribute('roofFinish',new T.Float32BufferAttribute(kinds,1))
  buildingCache=next
  buildShell=false
  if(roof){
   const mesh=roofMesh=new T.Mesh(roof,roofMat)
   mesh.castShadow=mesh.receiveShadow=true
   buildings.add(mesh)
   roofs=pickSectors(roof.index?roof.toNonIndexed().attributes.position.array:roof.attributes.position.array,pickMaterial,'roof')
  }
  if(shell.length)walls=pickSectors(shell,pickMaterial,'wall')
  real.flush(buildings)
 }
 const advice=play?.suggest&&!preview?neighbourhoodGuide(root,play.game,camp,grid,camera,sample,play.suggest,l=>{
  cancelAnimationFrame(orbitFrame)
  controls.target.set(l.x,height[l.i],l.z)
  camera.position.copy(controls.target).add(new T.Vector3(.43,1.65,.65).setLength(140))
  camera.zoom=.93;camera.updateProjectionMatrix();controls.update();draw()
 }):null
 let harbourMain,capacityLevel,lastStyle,lastDesign
 // Render the new house in the click frame. Merge shared roofs, furniture,
 // traffic and district scores once after a burst of edits in a busy town.
 // New houses use the same bounded extension batches as a single edit.
 // Move the complete mesh including its roof. A later pass joins the
 // surrounding roofs once, even if the player is still placing rows.
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let growthFrame=0
 const rising=new Map()
 function rise(now){
  growthFrame=0
  for(const [group,at] of rising){
   const t=reduce.matches||document.hidden?1:Math.max(0,Math.min(1,(now-at)/170))
   group.position.y=-.94*(1-t)**3
   group.userData.homes?.lift(group.position.y)
   if(t===1||!group.parent)rising.delete(group)
  }
  draw()
  if(rising.size)growthFrame=requestAnimationFrame(rise)
 }
 function placeHomes(proposal){
  const entries=Object.entries(proposal.patch)
  const count=reduce.matches?1:Math.min(5,entries.length)
  const start=performance.now()
  for(let k=0;k<count;k++){
   const slice=entries.slice(Math.floor(entries.length*k/count),Math.floor(entries.length*(k+1)/count))
   appendHomes(Object.fromEntries(slice))
   for(const [key] of slice)occupied.set(+key,'home')
   if(!reduce.matches&&entries.length>1){
    const group=extensions.at(-1)
    group.position.y=-.94;group.userData.homes?.lift(-.94);rising.set(group,start+k*34)
   }
  }
  if(rising.size&&!growthFrame)growthFrame=requestAnimationFrame(rise)
  renderer.shadowMap.needsUpdate=true;draw()
  mergeSoon(340)
 }
 // Gardens follow the merge: surveying them before it would do the work twice.
 function mergeSoon(wait){
  clearTimeout(yardTimer);yardTimer=0
  clearTimeout(mergeTimer);mergeTimer=setTimeout(mergeHomes,wait)
 }
 let mergeTimer=0,joinFrame=0,settledOnce=false
 // Run the first pass now and one more in each following frame. A newer edit
 // takes over: it starts from the same saved town and repeats every pass.
 function inTurn(passes){
  cancelAnimationFrame(joinFrame);joinFrame=0
  passes.shift()()
  renderer.shadowMap.needsUpdate=true;draw()
  if(passes.length)joinFrame=requestAnimationFrame(()=>inTurn(passes))
 }
 function mergeHomes(){
  if(!mergeTimer)return
  clearTimeout(mergeTimer);mergeTimer=0
  redraw('merge')
 }
 // Canals and the bridges over them, whenever either changed.
 function waterworks(){
  const edit=canals?.refresh(cells)
  if(!edit)return
  for(const tile of woods.values())if(edit.near.some(p=>Math.abs(p.x-tile.x)<9&&Math.abs(p.z-tile.z)<9))dirtyForest.add(tile)
  for(const l of grid.lots)if(l.free||l.i<grid.base&&cells[l.i])height[l.i]=sample(l.x,l.z)
  renderer.shadowMap.needsUpdate=true
 }
 function redraw(change,homeLot,projectChanged=false,proposal){
  const merging=change==='merge'
  if(change!=='day')seams?.schedule(draw)
  if(proposal?.good?.length&&!proposal.remove?.size)edited=proposal.good.at(-1)[0]
  if(change!=='day'&&!preview){if(courtMenu&&!trial){courtMenu.remove();courtMenu=null}clearTimeout(yardTimer);yardTimer=setTimeout(refreshYards,change==='merge'?70:160)}
  if(change!=='day'&&change!=='merge'){
   if(camp.free||grid.lots.length>grid.base){
    const changed=grid.syncFree(camp,proposal&&!proposal.remove.size?proposal.lots:null)
    waterworks()
    for(const i of changed){
     const l=grid.lots[i]
     warp.reshape(l);height[i]=sample(l.x,l.z)
    }
    for(const tile of woods.values())if(!proposal||proposal.good.some(q=>Math.abs(q[0].x-tile.x)<9&&Math.abs(q[0].z-tile.z)<9))dirtyForest.add(tile)
    if(proposal&&!proposal.remove.size&&extensions.length<18){
     if(change==='home'){placeHomes(proposal);return}
     // Submit the carriageway on release. Batch the more expensive
     // junctions, street furniture and route updates with the next merge.
     if(isStreet(change)&&!proposal.place&&!proposal.remove.size){
      const group=new T.Group()
      roadSurface(grid,cells,sample,deckMat,group,changed)
      extensions.push(group);objects.add(group)
      for(const i of changed)occupied.set(i,change)
      draw()
      mergeSoon(220)
      return
     }
    }
   }else{grid.space=camp.squares?spatial(grid,cells):null;waterworks()}
  }
  if(homeLot!=null&&!occupied.has(homeLot)&&occupied.size>120&&extensions.length<18&&cells[homeLot].id==='home'&&cells[homeLot].porch==null){
   appendHomes({[homeLot]:cells[homeLot]})
   occupied.set(homeLot,'home')
   for(const tile of treeTiles.get(homeLot)??[])dirtyForest.add(tile)
   paint.home(homeLot,cells)
   renderer.shadowMap.needsUpdate=true
   draw()
   mergeSoon(extensions.length>=10?60:310)
   return
  }
  if(mergeTimer){
   clearTimeout(mergeTimer);mergeTimer=0
   homeLot=null
   if(change==='day'||change==='remove'||change==='port'||change==='post')activity?.connections()
   change=undefined
  }
  const dirty=grid.reshape(camp.corners)
  if(dirty.size){
   buildingCache.clear()
   for(const i of dirty){
    const l=grid.lots[i]
    warp.reshape(l)
    height[i]=sample(l.x,l.z)
    for(const [j,{x,z}] of [...l.corners,l].entries())terrainVertex((5*i+j)*3,x,z)
    if(banks.has(i))bankVertices(i)
   }
   geometry.attributes.position.needsUpdate=true
   geometry.attributes.normal.needsUpdate=true
   for(const tile of ground)if(tile.userData.lots.some(l=>dirty.has(l.i))){
    const box=tile.geometry.boundingBox.makeEmpty(),v=new T.Vector3()
    for(const l of tile.userData.lots)for(let k=0;k<5;k++)box.expandByPoint(v.fromBufferAttribute(geometry.attributes.position,l.i*5+k))
    box.getBoundingSphere(tile.geometry.boundingSphere)
   }
   for(const entry of plots.values())entry.done=-1
  }
  if(change==='post'||change==='port'||change==='remove'||change==='day'&&(camp.balance?.arrival||camp.balance?.river||activity?.gates().some(g=>g.water)))activity?.connections()
  const day=play?.game.day
  urban=change==='day'&&!projectChanged&&!dirty.size&&urban
   ?dailyEvent(urban,grid,day):urbanPlan(camp,grid,day)
  advice?.update(urban)
  activity?.population()
  active=-1;recycle(festival)
  fair(urban,grid,cells,put,sample,play?.game.day??1)
  real.flush(festival)
  const design=designFor(camp)
  const styleChanged=lastStyle!==camp.style||lastDesign!==design
  if(lastDesign!==design)buildingCache.clear()
  lastDesign=design
  lastStyle=camp.style
  // Edits in the free workshop can replace the entire layout. During play
  // a new day only invalidates projects which actually received supplies.
  if(change!=='day'){
   harbourMain=portOf(camp);capacityLevel=harbourMain==null?0:portLevel(camp)
   const display=approaches(camp,grid)
   paint.areas=urban.areas
   const single=homeLot!=null&&!dirty.size&&!styleChanged&&!Object.keys(camp.gates??{}).length
   if(single)paint.home(homeLot,display)
   if(change==='home'&&!dirty.size&&!styleChanged&&detachedHomes(display)){
    if(!single)paint.repaint(null,display)
    renderer.shadowMap.needsUpdate=true
    draw();return
   }
   const hadCourts=courts.length
   courts=courtPlans(grid,display,isStreet)
   const reserved=courts.flatMap(p=>p.lots)
   const clear=new Set(reserved)
   if(harbourMain!=null)for(const i in cells)if(cells[i].id==='port'){
    for(const v of grid.lots[i].corners)for(const j of v.faces)clear.add(j)
   }
   shelters=play?.game&&!preview?encampment(play.game,camp,grid,undefined,5,clear):[]
   updateForest({...display,...Object.fromEntries([...shelters.map(s=>s.i),...reserved].map(i=>[i,{id:'shelter'}]))})
   if(!single)paint.repaint(null,display)
   // An edit costs a few passes over the town: street furniture, the
   // carriageway and the buildings. Give each its own frame. After a stroke
   // the new pieces already stand in their own batch, so buildings join last;
   // otherwise the building the player touched comes first.
   const furniture=!isZone(change)||hadCourts||courts.length,walls=styleChanged||(!isZone(change)&&change!=='wall')
   const spread=!preview&&!styleChanged&&!dirty.size&&furniture&&walls&&settledOnce
   settledOnce=true
   // The plan of the junctions is shared by the last two and comes first.
   const joints=()=>grid.space&&network(grid,display,camp.squares)
   if(spread)inTurn(merging
    ?[joints,()=>refreshStreets(display,true),...carriagewayPasses(display),refreshBuildings]
    :[refreshBuildings,joints,()=>refreshStreets(display,true),...carriagewayPasses(display)])
   else{
    if(furniture)refreshStreets(display)
    if(walls)refreshBuildings()
   }
  }
  for(const [zone,{group}] of plots)if(!camp.zones?.[zone.lots[0]]||camp.zones[zone.lots[0]]!==zone){
   objects.remove(group);releaseGroup(group);plots.delete(zone)
  }
  for(const zone of Object.values(camp.zones??{})){
   const cached=plots.get(zone)
   if(!styleChanged&&cached?.done===zone.done)continue
   const group=cached?.group??new T.Group()
   if(cached)recycle(group)
   else objects.add(group)
   const levels=zone.kind==='plaza'?new Map():null
   landscapes({...camp,zones:[zone]},grid,height,put,i=>active=i,{sample,levels,scape,code:camp.code,tree:(shape,x,y,z,w,h,d,color,angle,roll,detail)=>real.add(shape,x,y,z,w,h,d,color,angle,roll,-1,detail),add(geo){
    const surface=new T.Mesh(geo,lawn)
    surface.receiveShadow=true;group.add(surface)
   }})
   real.flush(group)
   if(zone.id==='monument')for(const mesh of group.children)mesh.material=warp.masonry
   plots.set(zone,{group,levels,done:zone.done})
  }
  renderer.shadowMap.needsUpdate=true
  draw()
 }
 // Snap the shadow map to a neighborhood. Camera motion within it and
 // pointer previews reuse the cached depth pass.
 const previousSun=new T.Vector3()
 function lightWindow(){
  const x=Math.round(controls.target.x/12)*12,z=Math.round(controls.target.z/12)*12
  const span=Math.min(108,Math.ceil((Math.hypot(camera.right,4)/camera.zoom+15)/12)*12)
  const shadow=sun.shadow.camera
  if(x===sun.target.position.x&&z===sun.target.position.z&&span===shadow.right&&previousSun.equals(sun.position))return
  sun.position.sub(sun.target.position)
  sun.target.position.set(x,0,z);sun.position.add(sun.target.position)
  previousSun.copy(sun.position)
  // The model throws one long, soft shadow over the sheet it stands on.
  const reach=Math.min(2.2,1/Math.max(.2,(sun.position.y-sun.target.position.y)/60))*16
  paint.cast.value.set(sun.target.position.x-sun.position.x,sun.target.position.z-sun.position.z,0).setLength(reach).setZ(1)
  Object.assign(shadow,{left:-span,right:span,top:span,bottom:-span})
  shadow.updateProjectionMatrix()
  renderer.shadowMap.needsUpdate=true
 }
 let frame=0,far,fine,sparse
 // While the camera moves on a loaded machine, render at a lower pixel
 // ratio; full sharpness comes back a quarter second after it stops.
 const sharp=renderer.getPixelRatio(),rough=Math.min(sharp,.86),seen=new T.Vector4()
 let pace=16,lastFrame=0,settle=0,moving=false,light=false
 function motion(){
  const now=performance.now()
  const moved=seen.x!==camera.position.x||seen.y!==camera.position.y||seen.z!==camera.position.z||seen.w!==camera.zoom
  seen.set(camera.position.x,camera.position.y,camera.position.z,camera.zoom)
  if(!moved)return
  if(now-lastFrame<120)pace=pace*.75+(now-lastFrame)*.25
  lastFrame=now
  if(!moving){moving=true;root.classList.add('travelling')}
  // Start the existing motion-only detail reduction before repeated
  // misses of the 20 ms frame target. Static views keep full resolution.
  if(pace>19.5&&!light){
   light=true;renderer.setPixelRatio(rough)
   renderer.shadowMap.needsUpdate=true
  }
  clearTimeout(settle)
  settle=setTimeout(()=>{
   moving=false;root.classList.remove('travelling')
   pace=Math.min(pace,24)
   if(light){light=false;renderer.setPixelRatio(sharp);renderer.shadowMap.needsUpdate=true;draw()}
  },240)
 }
 function draw(){
  if(frame)return
  frame=requestAnimationFrame(()=>{
   frame=0
   if(!windowView?.active)motion()
   const distant=camera.zoom<.245
   const polar=controls.getPolarAngle(),depth=controls.target.distanceTo(camera.position)
   const sky=skyline(camera.zoom,polar,depth)
   // Make room for the sky at grazing angles without moving the orbit target.
   const lift=preview?0:1.3*T.MathUtils.smoothstep(polar,1.26,1.445)
   const shift=lift/camera.zoom
   // From high above, the foreground of the model lies behind the camera.
   const near=camera.zoom<.3?-190:.1
   if(!preview&&(camera.far!==sky.far||camera.top!==4+shift||camera.near!==near)){
    camera.near=near;camera.top=4+shift;camera.bottom=-4+shift;camera.far=sky.far;camera.updateProjectionMatrix()
   }
   camera.updateMatrixWorld()
   climate?.view(camera,sky.horizon-lift/8)
   const base=mistStrength(camera.zoom,polar)
   const strength=preview?0:climate?.fog(base)??base
   mist.color.copy(scene.background)
   {
    mist.near=depth-5/camera.zoom
    mist.far=mist.near+27/(camera.zoom*Math.sqrt(Math.max(.001,strength)))
    if(!preview&&sky.horizon<1){
     mist.far=Math.min(camera.far,mist.far)
     mist.near=Math.max(mist.near,camera.far-(3+13*Math.min(1,strength))/camera.zoom)
    }
    scene.fog=strength>0||(!preview&&sky.horizon<1)?mist:null
   }
   if(windowView?.active){
    windowView.resize()
    mist.near=5;mist.far=42;scene.fog=mist
   }
   if(surroundings){
    const reach=Math.max(camera.right,4/Math.max(.13,Math.cos(polar)))/camera.zoom
    surroundings.update(reach+Math.max(Math.abs(controls.target.x),Math.abs(controls.target.z))>53)
   }
   forestWindow(distant)
   const level=distant?2:camera.zoom>(light?1.25:.8)?0:camera.zoom>.34?1:2,high=level===2&&!windowView?.active
   if(far!==distant||fine!==(camera.zoom>1.12)||sparse!==high){far=distant;fine=camera.zoom>1.12;sparse=high;renderer.shadowMap.needsUpdate=true}
   // Homes: the full model in the street, lighter ones from higher up.
   {
    const walk=windowView?.active,eye=walk?windowView.camera?.position??controls.target:controls.target
    const away=depth*Math.sin(polar)||1
    if(homes.look({x:eye.x,z:eye.z,y:eye.y,level,walk,cx:(camera.position.x-controls.target.x)/away,cz:(camera.position.z-controls.target.z)/away,...framing(camera.zoom,polar,camera.right,shift,depth),...(preview?{deep:camera.far-depth}:{})}))renderer.shadowMap.needsUpdate=true
   }
   if(renderer.shadowMap.needsUpdate)objects.traverse(mesh=>{
    const d=mesh.userData.detail
    if(d==='fabric')mesh.visible=!far
    else if(d==='far')mesh.visible=far
    else if(d==='near')mesh.visible=!far
    else if(d==='fine')mesh.visible=fine&&!light
    else if(d){
     const costly=mesh.geometry.getAttribute('position').count>=50
     // Pieces of a few pixels go first, larger ones in the far view.
     if(mesh.isInstancedMesh&&mesh.userData.bulk!=null)mesh.count=sparse?mesh.userData.bulk:mesh.geometry.getAttribute('lotIndex').count
     mesh.visible=!far&&mesh.count!==0&&(!light||!costly||mesh.parent===streets||mesh.parent===carriageway)
    }
   })
   sun.castShadow=!far
   if(!far)lightWindow()
   names?.layout(camera,sample,!far&&camera.zoom>.9&&!windowView?.active)
   // Read layout once before moving either layer. Most frames have
   // no handles and need no DOM measurement or tool settings lookup.
   if(!preview&&(nodes.length||spots.length||courtMenu)){
    const show=camera.zoom>.22&&!windowView?.active&&!strokeState&&tool().id!=='remove'
    const w=show?root.clientWidth:0,h=show?root.clientHeight:0
    layoutCourts(show,w,h)
    layoutCrossings(show,w,h)
    if(courtMenu){if(show)layoutStrip(w,h);else courtMenu.hidden=true}
   }
   advice?.layout()
   if(activity)activity.show(true,light)
   else renderer.render(scene,camera)
  })
 }
 let districtIndex=0
 function focus(all=false,hub=0){
  cancelAnimationFrame(orbitFrame)
  districtIndex=hub
  const i=grid.hubs[hub],l=grid.lots[i]
  controls.target.set(l.x,height[i],l.z)
  let span=all?122:hub?14:8.5
  if(preview&&Object.keys(cells).length){
   const list=Object.keys(cells).map(k=>grid.lots[k]),xs=list.map(l=>l.x),zs=list.map(l=>l.z)
   const width=Math.max(...xs)-Math.min(...xs)+1,depth=Math.max(...zs)-Math.min(...zs)+1
   const h=Math.max(...Object.values(cells).map(c=>c.h))
   controls.target.set((Math.min(...xs)+Math.max(...xs))/2,.28*h+.13,(Math.min(...zs)+Math.max(...zs))/2)
   span=(1.3+.85*(width+depth)+.48*h)*Math.max(1,.95*root.clientHeight/root.clientWidth)
   const projects=Object.values(camp.zones??{})
   const zone=projects[0]
   if(zone?.id==='monument'){
    const rise=monumentSize(zone.width,zone.depth).height
    controls.target.y=rise*(zone.kind==='plaza'?.13:zone.kind==='cathedral'?.56:.4)
    span=Math.max(span,rise*2.04)
   }
   if(camp.demo)span=10.8*Math.max(1,1.25*root.clientHeight/root.clientWidth)
   if(projects.length>1){
    span=Math.max(15,24*root.clientHeight/root.clientWidth)
    controls.target.y=zone.id==='monument'?3.1:.6
   }
  }
  camera.zoom=8/span
  camera.position.copy(controls.target).add((all?new T.Vector3(0,1,.13):new T.Vector3(.58,.98,.86)).setLength(140))
  camera.updateProjectionMatrix();controls.update();draw()
 }
 const guideMat=new T.MeshBasicMaterial({color:0xffbd40,depthTest:false,transparent:true,opacity:.94})
 const guide=new T.Mesh(shapes[0],guideMat),dot=new T.Mesh(shapes[2],guideMat)
 guide.visible=dot.visible=false;guide.renderOrder=dot.renderOrder=10
 scene.add(guide,dot)
 const ray=new T.Raycaster(),pointer=new T.Vector2()
 const windowView=activity&&!preview?lookout({root,canvas,controls,camera,activity,draw,view,setView,scene,grid,cells:camp.cells,sample}):null
 function pick(e,terrainOnly=false,inspect=false){
  const r=canvas.getBoundingClientRect()
  pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
  camera.updateMatrixWorld();ray.setFromCamera(pointer,camera)
  ray.far=camera.far
  const tiles=ground.filter(t=>ray.ray.intersectsBox(t.geometry.boundingBox))
  const erase=erasing||e.button===2||tool().id==='remove'
  if(!terrainOnly&&(erase||!routed(tool().id)))for(const m of [...roofs,...walls])if(ray.ray.intersectsBox(m.geometry.boundingBox))tiles.push(m)
  const hit=ray.intersectObjects(tiles,false)[0]
  // A spire can obscure a street several lots behind it. Only test the
  // visible, world-space pieces of a plot when using the eraser.
  if(erase||inspect){
   let nearest=hit?.distance??Infinity,plotHit
   for(const [zone,{group}] of plots){
    for(const mesh of group.children){
     if(!mesh.visible||mesh.boundingSphere&&!ray.ray.intersectsSphere(mesh.boundingSphere))continue
     for(const part of ray.intersectObject(mesh,false)){
      if(part.distance>=nearest)break
      if(mesh.isInstancedMesh&&mesh.geometry.attributes.lotIndex.getX(part.instanceId)>=0)continue
      const {x,z}=part.point
      plotHit={i:zone.lots[0],edge:null,x,z,y:part.point.y,surface:part.face.normal}
      nearest=part.distance
      break
     }
    }
   }
   if(plotHit)return plotHit
  }
  if(!hit)return null
  const {x,z}=hit.point
  const kind=hit.object.userData.owner
  const free=kind!=='wall'&&grid.space?.at(hit.point)
  const i=free?free.l.i:kind==='wall'?owners[hit.object.userData.faces[hit.faceIndex]]:kind==='roof'?grid.nearest(x,z):hit.object.userData.faces[hit.faceIndex]
  const edges=grid.lots[i].edges
  const edge=grid.lots[i].free?null:edges.reduce((a,b)=>edgeDistance(a,x,z)<edgeDistance(b,x,z)?a:b)
  const level=Math.max(0,Math.floor((hit.point.y-floorBase(i))*2))
  const surveyLot=free&&terrainOnly?hit.object.userData.faces[hit.faceIndex]:i
  return {i,ground:surveyLot,edge,x,z,level,y:hit.point.y}
 }
 const tip=new T.Mesh(shapes[2],guideMat)
 tip.visible=false;tip.renderOrder=10;scene.add(tip)
 const status=document.createElement('div')
 status.className='estimate';status.setAttribute('role','status');root.append(status)
 let excluded
 let touchRoad=null
 let start,last,painting=false,origin,destination,plan,right,erasing=false
 const erased=new Map()
 const routed=id=>marineTool(id,tool().free)||tool().elevated||isLine(id)||waterfront(id)||isStreet(id)&&tool().linear
 const pointAt=(hit,id)=>{
  const lot=grid.lots[hit.i]
  if(id==='marina')return pierPoint(cells[hit.i],tool().free?hit:lot)
  if(marineTool(id,tool().free))return hit
  if(id==='quay')return snapQuay(camp,grid,lot)??lot
  if(id==='wall'){
   if(tool().fortified){
    for(const j of lot.corners.flatMap(p=>p.faces))for(const span of cells[j]?.spans??[]){
     if(!span[0].fortified)continue
     for(const p of span)if(p.end&&Math.hypot(p.x-hit.x,p.z-hit.z)<.22)return {x:p.x,z:p.z,i:j}
    }
   }
   return hit
  }
  if(tool().elevated||!isLine(id))return lot
  const distance=v=>(v.x-hit.x)**2+(v.z-hit.z)**2
  return lot.corners.reduce((a,b)=>distance(a)<distance(b)?a:b)
 }
 function marker(mesh,v){
  mesh.visible=!!v
  if(v){
   mesh.position.set(v.x,sample(v.x,v.z)+.11,v.z)
   mesh.scale.setScalar(Math.min(.7,.17/Math.min(1,camera.zoom)))
  }
 }
 const hintMaterial={color:0xffcf75,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}
 const volumePreview=new T.MeshBasicMaterial({...hintMaterial,opacity:.155})
 const padPreview=new T.MeshBasicMaterial({...hintMaterial,opacity:.32,depthTest:false})
 const outlinePreview=new T.LineBasicMaterial({color:0xffe6a4,transparent:true,opacity:.86,depthWrite:false})
 let sketch=null
 function buildingTool(t){
  return !preview&&play?.game.catalog[t.id]&&!isStreet(t.id)&&!isLine(t.id)&&!isZone(t.id)&&!['gold','port','marina','quarry'].includes(t.id)
 }
 function showBuilding(path,t,fill=t.fill){
  resetPlan()
  paint.hover.set(-1,-1,-1,-1)
  // Project the local construction grid onto the terrain under the footprint.
  if(!t.free&&path.size===1){
   const lot=grid.lots[path.keys().next().value]
   paint.cursor.set(lot.x,lot.z,1)
  }else paint.cursor.z=0
  tip.visible=false
  const proposal=t.porch?porchDraft(play.game,camp,grid,t.id,path,fill,bases,height,sample,t.fortPart):buildingDraft(play.game,camp,grid,t.id,path,t.finish,t.fortPart)
  if(proposal.error){
   paint.tint.set(0xe7653f)
   if(path.size===1){
    const i=path.keys().next().value
    paint.hover.x=i
    if(proposal.error==='Emprise non constructible'&&canArch({id:t.id})){
     const lot=grid.lots[i]
     paint.cursor.set(lot.x,lot.z,2)
    }
   }else paint.mark([...path.keys()])
   status.textContent=play?.resourceHint?.(proposal.error)??proposal.error;status.classList.add('invalid');draw();return
  }
  const {next,grid:shape}=proposal
  const faces=[],edges=[],pads=[]
  const flat=terrace(t.id)||t.id==='pasture'
  let floor=-Infinity,basement=false
  if(!flat)for(const i of path.keys()){
   const ground=groundProfile(i,height,shape,sample)
   if(!cells[i]&&(shape.lots[i].basement||ground.high-ground.low>.22))basement=true
   floor=Math.max(floor,ground.centre+.065,ground.high+.018)
   for(const j of shape.lots[i].neighbors)if(cells[j]?.id===t.id&&bases.has(j))floor=Math.max(floor,bases.get(j))
  }
  for(const i of path.keys()){
   if(proposal.levels&&!proposal.levels.has(i))continue
   const lot=shape.lots[i],ring=outlineLot(lot,cells).map(([a,b])=>{const [x,z]=shape.at(i,a,b);return {x,z}})
   const level=proposal.levels?.get(i)??cells[i]?.h??0
   const base=level<0?height[i]+.015:(cells[i]?floorBase(i):floor)+.01+level*.5
   const low=ring.map(p=>[p.x,flat?sample(p.x,p.z)+.03:base,p.z])
   const high=low.map(([x,y,z])=>[x,y+(flat?.035:.5),z])
   for(let n=1;n<ring.length-1;n++)for(const j of [0,n,n+1]){
    pads.push(...low[j]);faces.push(...high[j])
   }
   for(let j=0;j<ring.length;j++){
    if(ring.length===4&&path.has(lot.neighbors[(j+3)%4]))continue
    const k=(j+1)%ring.length
    faces.push(...low[j],...low[k],...high[j],...high[j],...low[k],...high[k])
    if(!flat&&level===0){
     const foot=p=>[p.x,sample(p.x,p.z),p.z]
     const a=foot(ring[j]),b=foot(ring[k])
     pads.push(...a,...b,...low[j],...low[j],...b,...low[k])
    }
    edges.push(...high[j],...high[k],...low[j],...low[k],...low[j],...high[j])
   }
  }
  function layer(data,material,order,Type=T.Mesh){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
   const m=new Type(geo,material);m.renderOrder=order;ghosts.add(m)
  }
  layer(pads,padPreview,5)
  layer(faces,volumePreview,6)
  layer(edges,outlinePreview,7,T.LineSegments)
  const {h,id}=next.cells[[...path.keys()].at(-1)]
  const cost=play.game.catalog[id].cost
  const price=n=>t.price({cost:cost.map(v=>v*n)})
  const lots=path.size+' parcelle'+(path.size>1?'s':'')
  if(t.id==='pasture')status.textContent=lots+' · '+price(path.size)
  else if(terrace(t.id))status.textContent=play.game.catalog[t.id].name+' · '+price(path.size)
  else if(t.porch)status.textContent=proposal.label+(proposal.count?' · '+price(proposal.count):'')
  else status.textContent=(path.size>1?lots+' · ':'')+(basement?'Soubassement · ':'')+'Niveau '+h+' · '+price(path.size)
  draw()
  return proposal
 }
 function extendSketch(e){
  if(unmoved(start,e)&&sketch.path.size===1)return true
  if(tool().fill)return true
  const {path,upper}=sketch,prev=[...path.keys()].at(-1)
  let hit=pick(e,!upper)
  if(sketch.span){
   const first=path.values().next().value
   const c=cells[first.i]
   const floor=c?Math.min(c.h-1,first.level):1
   const plane=floorBase(first.i)+floor*.5
   const point=ray.ray.at((plane-ray.ray.origin.y)/ray.ray.direction.y,new T.Vector3())
   const i=grid.space?.at(point)?.l.i??grid.nearest(point.x,point.z)
   const l=grid.lots[i]
   if(!l||Math.hypot(l.x-point.x,l.z-point.z)>1)return false
   hit={i,x:point.x,z:point.z}
  }
  if(!hit)return false
  const allowed=j=>sketch.span&&sketch.base&&cells[j]?canArch(cells[j]):(grid.lots[j]?.open||grid.lots[j]?.gentle||grid.lots[j]?.basement&&canArch({id:tool().id}))&&(upper?cells[j]?.id===sketch.base&&cells[j].h===sketch.level:!cells[j])
  if(!allowed(hit.i)&&!path.has(hit.i))return false
  if(prev===hit.i){
   if(!upper&&!sketch.span)path.set(prev,hit)
   return true
  }
  if(path.has(hit.i)){
   for(const j of [...path.keys()].reverse()){
    if(j===hit.i)break
    path.delete(j)
   }
   return true
  }
  const available=j=>allowed(j)&&!path.has(j)
  const steps=walk(grid,prev,hit.i,available)
  const a=grid.lots[prev],b=grid.lots[hit.i]
  if(!steps.length||steps.length>Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*1.6)+1)return false
  for(const i of steps)path.set(i,i===hit.i?hit:grid.lots[i])
  return true
 }
 function traceBuilding(e){
  if(!extendSketch(e)){
   status.textContent='Reviens sur le tracé pour continuer';status.classList.add('invalid')
   return
  }
  return showBuilding(sketch.path,tool())
 }
 function resetPlan(){
  releaseGroup(ghosts);paint.clear()
  status.textContent='';status.classList.remove('invalid')
  destination=plan=null
 }
 function estimate(end,t){
  resetPlan()
  destination=end
  const {id}=t,posts=new Set()
  let text='',error=''
  target=ghost
  if(routed(id)){
   plan=marineTool(id,t.free)?pierPlan(camp,grid,origin,end,id,sample):t.elevated?overpass(camp,grid,origin,end,id,play.game.rules.span,sample,{...play.game.rules,greenway:id==='boulevard'&&t.profile===2}):id==='wall'?freeWall(grid,cells,origin,end,t.fortified):waterfront(id)?crossing(camp,grid,origin,end,id,play.game.rules.span,excluded??=neighbours(camp,play.game.camps).blocked,t.kind):isLine(id)?traceLine(grid,cells,origin,end,id):composeStreet(grid,cells,origin,end,id,t.routeMode,true,id==='pedestrian'&&t.profile===3)
   if(id==='boulevard'&&!t.elevated&&plan.error)
    plan=boulevardCrossing(camp,grid,origin,end,sample,{...play.game.rules,greenway:t.profile===2},plan)
   if(!t.elevated&&!t.routeMode&&isStreet(id)&&!isLine(id)&&!waterfront(id)&&!(id==='pedestrian'&&t.profile===3))
    plan=automaticCrossing(camp,grid,origin,end,id,sample,play.game.rules,plan)
   if(plan.deck&&id==='pedestrian'&&t.profile===2)plan.deck.covered=true
   if(id==='quay'&&!t.free&&plan.count)for(const {point} of Object.values(plan.patch))point.deck=sample(point.x,point.z)+.085
   if(t.profile&&plan.patch)for(const [j,cell] of Object.entries(plan.patch))
    if(cell.id===id&&(!cells[j]||id==='boulevard'&&t.profile===2))cell.profile=t.profile
   const quote=t.quote(plan)
   error=quote.error
   if(plan.deck){
    active=-1;bridgeSurface(plan.deck,ghosts)
    if(plan.approaches)paint.repaint(plan.patch)
    text=(plan.deck.tunnel?'Tunnel':'Pont')+' · '+(plan.kind==='stone'?'Pierre':'Bois')+' · '+Math.round(Math.hypot(end.x-origin.x,end.z-origin.z)*12.5)+' m · '+t.price(quote)
   }else if(plan.count||!plan.error&&plan.patch&&Object.keys(plan.patch).length){
    text=!plan.count?'Raccorder les voies existantes':plan.count+' tronçon'+(plan.count>1?'s':'')+' · '+t.price(quote)
    const draft=Object.assign(Object.create(cells),plan.patch)
    if(id==='wall'&&t.fortified){
     active=-1
     const routes=patrols({...cells,...plan.patch})
     for(const route of routes)watchtower(put,place(route,0,sample),0xb8aa96,0x3c465b)
     text+=' · '+routes.length+' tourelles au total'
    }
    if(isStreet(id))paint.repaint(plan.patch)
    else paint.mark(Object.keys(plan.patch))
    if(id==='bridge'){active=-1;riverSpans(plan.patch,sample,deck=>bridgeSurface(deck,ghosts))}
    for(const [key,cell] of Object.entries(plan.patch)){
     active=+key
     const delta={...cell,edges:cell.edges&~(cells[key]?.edges||0)}
     if(id==='bridge')continue
     if(cell.piers){
    active=-1;drawPier(cell,sample,put)
    if(cell.beacon)lighthouse(cell.beacon,2,waterfrontStyle(camp,'port'),put,lightModel(camp))
    continue
   }
     if(id==='quay'){active=-1;drawDeck(cell,draft,sample,put,camp.center[1])}
     else if(id==='wall')wallSegments(grid.lots[key],delta,posts)
     else landscaping(+key,delta,draft)
    }
   }
  }else{
   plan=zonePlan(grid,cells,origin,end,id,t.kind,t.unit)
   error=plan.error
   const [cols,rows]=divisions(plan),n=cols*rows
   const extra=n===1?'':' · '+n+(plan.kind==='plaza'?' places':' édifices')
   text=zoneName(plan)+' · '+plan.width+' × '+plan.depth+extra+' · '+plan.days+' j · '+t.price(plan)
   paint.mark(plan.lots)
   if(!error&&plan.lots.length<=196){
    landscapes({...camp,zones:[{...plan,done:plan.days}]},grid,height,put,i=>active=i,{sample,scape,code:camp.code,add:geo=>ghosts.add(new T.Mesh(geo,futureLawn))})
   }
  }
  ghost.flush(ghosts,true);target=real;active=-1
  const color=error?0xf26347:0xffcf6c
  guideMat.color.set(color);paint.tint.set(color)
  ghostMat.depthTest=id!=='wall'
  ghostMat.color.set(error?0xff603b:0xffffff)
  status.classList.toggle('invalid',!!error)
  status.textContent=[text,(play?.resourceHint?.(error)??error)||(touchRoad!==null?label('Lift to build.'):'Cliquer pour confirmer')].filter(Boolean).join('  ·  ')
 }
 function highlight(hit){
  last=hit
  const t=tool(),{id}=t,i=hit?.i,e=hit?.edge
  if(hit)paint.cursor.set(hit.x,hit.z,1);else paint.cursor.z=0
  marker(dot,origin)
  if(id==='nav'||t.free)paint.cursor.z=0
  const end=hit&&pointAt(hit,id)
  marker(tip,(marineTool(id,t.free)||isLine(id)||id==='quay')&&end)
  guide.visible=false
  paint.hover.set(-1,-1,-1,-1)
  if(origin&&end&&!(isLine(id)&&end===origin)){
   if(destination!==end)estimate(end,t)
   draw();return
  }
  if(id!=='port'||t.free)resetPlan()
  else{status.textContent='';status.classList.remove('invalid')}
  if(hit&&buildingTool(t)&&!erasing){
   const point=hit
   showBuilding(new Map([[point.i,point]]),t)
   if(activity?.metric)status.textContent=activity.info(i)
   return
  }
  const dock=id==='port'&&harbourMain==null&&berth(camp,grid.lots[i])
  const wing=id==='port'&&harbourMain!=null&&wingAt(camp,grid,grid.lots[i],harbourMain)
  const extraction=id==='quarry'||id==='gold'
  const streetOverlap=(isZone(id)||extraction)&&hit&&crossesStreet(grid.lots[i],cells)
  const free=!streetOverlap&&(marineTool(id,t.free)?!!end:id==='quay'?!!snapQuay(camp,grid,end):id==='port'?(dock&&!cells[i]||!!wing||cells[i]?.id==='port'&&cells[i].h<portMax):id==='remove'?!!cells[i]:(grid.lots[i]?.open||grid.lots[i]?.basement&&['monument','quarry','gold'].includes(id)||id==='pedestrian'&&t.profile===3&&grid.lots[i]?.stair||id==='cycleway'&&grid.lots[i]?.gentle)&&(!(isStreet(id)||isZone(id))||!cells[i]))
  const color=free||isLine(id)?0xffcc60:0xe7653f
  paint.tint.set(color);guideMat.color.set(color)
  if(e&&id==='remove'&&['wall','boulevard'].some(k=>hasEdge(cells,e,k))){
   guide.visible=true
   const {p,q}=e,dx=q.x-p.x,dz=q.z-p.z
   guide.position.set((p.x+q.x)/2,(sample(p.x,p.z)+sample(q.x,q.z))/2+.09,(p.z+q.z)/2)
   guide.rotation.y=Math.atan2(-dz,dx);guide.scale.set(Math.hypot(dx,dz),.048,.092)
  }
  if(origin)status.textContent='Choisis le second point · Échap pour annuler'
  else if(marineTool(id,t.free)&&end)status.textContent='Clique pour fixer le départ du quai'
  else if(id==='quay'&&end)status.textContent=free?'Cliquer pour commencer la promenade':'Rapproche le départ de la rive'
  else if(isLine(id)&&end)status.textContent='Cliquer pour fixer le départ'
  else if(i!=null){
   if(id!=='nav')paint.hover.x=i
   const zone=camp.zones?.[cells[i]?.zone]
   if(id==='port'){
    status.textContent=cells[i]?.id==='port'?(cells[i].wing!=null?'Aile du port':'Port')+' niveau '+cells[i].h+' · capacité totale '+capacityLevel+(cells[i].h<portMax?' · Cliquer pour agrandir':' · Maximum'):wing?'Étendre le port dans cette direction':free?'Construire le port · Relie le quai à une rue':harbourMain!=null?'Choisis une case libre à côté du port':'Choisis une rive libre sur la mer ou un fleuve'
    status.classList.toggle('invalid',!free&&cells[i]?.id!=='port')
   }else if(extraction&&!cells[i]){
    const missing=t.unit.findIndex((v,j)=>v>camp.stock[j])
    const name=play.game.catalog[id].name
    status.textContent=name+' · '+(!free?'Terrain non constructible':missing>=0?(play?.resourceHint?.('Réserves insuffisantes')??'Réserves insuffisantes'):(grid.lots[i].basement?'Soubassement · ':'')+t.price({cost:t.unit}))
    status.classList.toggle('invalid',!free||missing>=0)
    if(free){
     target=ghost;active=i;mine(i,id,1)
     ghost.flush(ghosts,true);target=real;active=-1
     ghostMat.depthTest=true;ghostMat.color.set(missing>=0?0xff603b:0xffffff)
    }
   }else if(zone){
    status.textContent=zoneName(zone)+' · '+zone.done+' / '+zone.days+' j'+(id==='remove'?' · Retirer toute la zone':'')
    if(id==='remove')paint.mark(zone.lots)
   }else if(isZone(id)&&!free){
    status.textContent=streetOverlap?'La rue traverse ce terrain. Décale la zone d’une case.':'Départ indisponible · Choisis une case libre'
    status.classList.add('invalid')
   }else if(cells[i]&&id!=='nav'&&!routed(id)&&!isZone(id)){
    const c=cells[i]
    const remove=passage(grid,cells,i)?'Percer un porche':isStreet(c.id)||isLine(c.id)?'Retirer la voie':'Retirer un niveau'
    if(id==='remove')status.textContent=remove
    else{
     const shop=isShop(c.id)
     const title=shop?shopTitle(c)+(c.h>1?' · '+(c.homes?'Logement':shopLevel(c.id,c.h-1)):'')+'   /   ':''
     let next=''
     if(!isStreet(c.id)&&!isLine(c.id)&&!isStreet(id)){
      if(c.h>=(play?.game.rules.floors??7))next='Maximum atteint'
      else if(shop&&id==='home')next='Ajouter un logement'
      else if(id&&id!==c.id)next='Bâtiment incompatible'
      else if(shop&&c.homes)next='Logement au sommet'
      else next=shop?shopLevel(c.id,c.h):'Surélever'
     }
     status.textContent=title+(next?'Gauche · '+next+'   /   ':'')+'Droit · '+remove
    }
   }else if(activity&&id!=='remove')status.textContent=activity.info(i)
  }
  if(hit&&id==='path'&&t.routeMode==='trail'&&!t.elevated){
   const trail=improveTrail(camp,grid,i)
   if(trail.patch)paint.mark(trail.path)
   status.textContent=trail.error||'Aménager le chemin · '+trail.count+' cases · '+t.price(t.quote(trail))
  }
  if(hit&&!origin&&profiles[id]&&id!=='boulevard'&&cells[i]?.id===id&&!t.elevated&&(cells[i].profile??0)!==t.profile)status.textContent='Cliquer pour modifier cette rue'
  if(activity?.metric&&hit&&!origin&&id!=='remove')status.textContent=activity.info(i)
  if(id!=='nav'||!hit)draw()
 }
 const inkView=hints(scene,sample,camp)
 let streetChoice,recording,harbourActions
 let strokeState=null,pins=[],placing=false,panKey=false,inkFrame=0,autoFrame=0,keyboard=null
 const cancelInk=()=>{
  streetChoice?.remove();streetChoice=null
  harbourActions?.remove();harbourActions=null
  status.style.cssText=''
  cancelAnimationFrame(inkFrame);cancelAnimationFrame(autoFrame)
  inkFrame=autoFrame=0;strokeState=null;pins=[];placing=false;inkView.hide()
 }
 const harbourTool=()=>['port','quay','marina'].includes(tool().id)
 function undoHarbourDraft(){
  if(!harbourTool()||!(pins.length||origin||strokeState))return false
  if(strokeState||pins.length<2)refresh()
  else{pins.pop();showPins()}
  return true
 }
 function showPins(t=tool()){
  tracePreview(pins,t)
  showHarbourActions()
 }
 function showHarbourActions(){
  if(!harbourTool())return
  harbourActions?.remove()
  const bar=harbourActions=document.createElement('div')
  bar.className='tunnel-choice harbour-actions'
  function option(title,action){
   const button=document.createElement('button')
   button.type='button';button.textContent=label(title);button.onclick=action
   bar.append(button)
  }
  if(pins.length>1){
   option('Finish',()=>{
    const plan=tracePreview(pins,tool())
    if(!plan.error)confirmInk(plan)
   })
   option('Undo point',undoHarbourDraft)
  }
  option('Cancel',refresh)
  root.append(bar)
 }
 function inkPoint(e){
  const h=pick(e,true)
  if(!h)return
  // A bridge can begin or finish on a previously drawn approach.
  return {x:h.x,z:h.z,i:h.i,ground:h.ground}
 }
 function tracePreview(raw,t,anchor){
  if(ghosts.children.length)resetPlan()
  paint.hover.set(-1,-1,-1,-1);paint.cursor.z=0
  if(isStreet(t.id))t={...t,blocked:excluded??=neighbours(camp,play.game.camps).blocked}
  const d=isWaterway(t.id)?canalDraft(camp,grid,raw,t,{ground:terra,shore:river.shore,top:river.top,wild:river.wild,runs:canals?.runs}):draft(play.game,camp,grid,raw,t,sample,anchor)
  if(d.canal){
   d.quote=t.quote({count:d.count,error:d.error})
   d.error=d.quote.error
  }
  const error=d.error
  if(error)play?.resourceHint?.(error)
  const message=d.offshore?'Build within 50 m of the shore':d.hint||'canal' in d&&!error?.startsWith('Il manque')?error:error?(error.startsWith('Il manque')?'Need more supplies':['Too steep','Too narrow','Bridges too close','On water'].includes(error)?error:error.startsWith('Gardes requis')?'Guards needed':d.obstacle??'No room here'):d.work?.kind?({stone:'Stone bridge',wood:'Wooden bridge',double:'Double bridge'})[d.work.kind]:d.under?'Tunnel?':d.reason
  const idle=raw.length===1&&!strokeState&&!pins.length
  status.textContent=idle&&error&&!d.hint&&!d.offshore?'':(message?label(message)+'  ':'')+(d.quote?t.price(d.quote):'')+(d.canal&&!error?' · '+label(d.run.still?'Level with the sea':d.feed==='spring'?'Fed by a spring':d.feed==='canal'?'Fed by the canal':d.feed==='river'?'Fed by the river':'Fed by the lake')+(d.locks?' · '+d.locks+' '+label(d.locks>1?'locks':'lock'):''):'')
  if(d.profile&&!error){
   // Upstream stands on the side where the player sees it.
   const a=d.run.points[0],b=d.run.points.at(-1),e=camera.matrixWorld.elements
   status.append(sideView(d.profile,asMetres,(b.x-a.x)*e[0]+(b.z-a.z)*e[2]<0))
  }
  status.classList.toggle('invalid',!!error&&!d.hint)
  if(d.work?.patch&&!error){
   active=-1;target=ghost
   riverSpans(d.work.patch,sample,deck=>bridgeSurface(deck,ghosts))
   for(const cell of Object.values(d.work.patch))if(cell.piers){
    drawPier(cell,sample,put)
    if(cell.beacon)lighthouse(cell.beacon,2,waterfrontStyle(camp,'port'),put,lightModel(camp))
   }
   ghost.flush(ghosts,true);target=real
  }
  inkView.show(d,t.id,grid);draw()
  return d
 }
 const inQuad=(q,p)=>{
  let sign=0
  for(let k=0;k<4;k++){
   const a=q[k],b=q[(k+1)%4],c=(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)
   if(Math.abs(c)<1e-9)continue
   if(sign&&Math.sign(c)!==sign)return false
   sign=Math.sign(c)
  }
  return true
 }
 function addSample(s,p,e,epsilon){
  if(isStreet(s.id)&&!['quay','bridge'].includes(s.id)&&!e.altKey)appendRoad(s,p,epsilon,e.timeStamp)
  else append(s.raw,p,epsilon)
 }
 function sketchMove(e,finish=false){
  const s=strokeState
  if(!s)return
  const p=inkPoint(e)
  if(!p){s.outside=true;return}
  s.outside=false
  const t={...tool(),alt:e.altKey}
  const box=canvas.getBoundingClientRect(),y=e.clientY-box.top
  status.style.left=Math.max(106,Math.min(box.width-106,e.clientX-box.left))+'px'
  // Canals show their side view above the pointer: leave it some room.
  const tall=isWaterway(t.id)?58:0
  status.style.top=(y<130+tall?y+46:y-tall-(s.touch?82:58))+'px'
  status.style.bottom='auto'
  if(s.touch)t.magnet=Math.min(1.9,28*8/(canvas.clientHeight*camera.zoom))
  if(t.id!==s.id){refresh();return}
  if(t.points)s.raw=pins.concat([p])
  else if(Math.hypot(e.clientX-s.x,e.clientY-s.y)>(s.touch?8:4)||s.raw.length>1)addSample(s,p,e,Math.max(.04,12/canvas.clientHeight/camera.zoom))
  // A stroke that begins just beside a row and then follows its roofs means
  // the row itself. One that merely ends against a house still joins it.
  if(s.existing==null&&!t.points&&canArch({id:t.id})&&!t.isolated&&buildingTool(t)&&s.raw.length>1){
   const hit=pick(e),on=hit&&canArch(cells[hit.i])
   s.steps=(s.steps??0)+1
   if(on){s.over??=new Map();s.above=(s.above??0)+1;if(!s.over.has(hit.i))s.over.set(hit.i,hit)}
   if(s.over?.size>2&&s.above>.7*s.steps){
    s.existing=s.over.keys().next().value;s.raise=s.over;s.shown=false;s.plan=null;resetPlan()
   }
  }
  if(s.existing!=null&&!t.points&&buildingTool(t)){
   // Starting on a house raises every house the stroke crosses. Only a
   // clear step away from a single house draws a new wing instead. Once two
   // houses are chosen, slipping off a roof never turns the row into a
   // second one beside it.
   const hit=s.raw.length>1?pick(e):null
   const house=hit&&canArch(cells[hit.i])
   const lot=grid.lots[s.existing],side=lot.corners.reduce((d,a,k)=>Math.min(d,distance(p,project(p,a,lot.corners[(k+1)%lot.corners.length]))),Infinity)
   const away=s.raw.length>1&&s.raise.size<2&&!house&&side>.42&&!inQuad(lot.corners,p)&&!grid.space?.near(p,o=>canArch(o.cell)&&inQuad(o.q,p))
   if(away){s.existing=null;s.raise.clear();s.plan=null;resetPlan()}
   else{
    inkView.hide()
    const grow=house&&!s.raise.has(hit.i)
    if(grow)s.raise.set(hit.i,hit)
    // Rebuild the preview only when the set of houses changes.
    if(grow||!s.shown){s.shown=true;s.upper=showBuilding(s.raise,t)}
    return
   }
  }
  if(s.raw.length===1&&['bridge','quay','port','marina'].includes(t.id)){highlight(p);return}
  if(!s.plan||s.last!==s.raw.at(-1)||t.alt!==s.alt){
   s.alt=t.alt;s.last=s.raw.at(-1)
   const plan=tracePreview(s.raw,t,s.snap)
   if(!t.points&&isStreet(t.id)&&!t.alt&&!t.bore&&plan.error&&s.valid&&s.raw.length>1&&
      ['Too narrow','Too steep','No room here','Slide to draw'].includes(plan.error)&&distance(p,s.valid.end)<.48){
    // The last safe preview remains the exact plan applied on release.
    // Never extend this tolerance cumulatively into a blocked area.
    s.plan=s.valid.plan
    status.textContent=s.valid.caption;status.classList.remove('invalid')
    inkView.show(s.plan,t.id,grid);draw()
   }else{
    s.plan=plan
    if(!plan.error&&plan.free&&!plan.square&&isStreet(t.id)&&!t.alt)
     s.valid={end:p,plan,caption:status.textContent}
    else if(!plan.error||s.valid&&distance(p,s.valid.end)>=.48)s.valid=null
   }
   if(s.plan.snap&&!s.snapped&&s.raw.length>1&&!finish){
    s.snapped=true
    activity?.plop?.('path')
    if(s.touch&&!matchMedia('(prefers-reduced-motion: reduce)').matches)navigator.vibrate?.(8)
   }
   s.snap={...s.plan.snap,intent:s.plan.intent}
  }
 }
 // A tunnel is optional. Keep its unbuilt path visible until the
 // player accepts it, cancels, navigates or starts a different stroke.
 function offerStreet(title,accept,surface,name='route'){
  streetChoice?.remove()
  const choice=streetChoice=document.createElement('div')
  choice.className='tunnel-choice'
  const option=(title,fn,name)=>{
   const b=document.createElement('button')
   b.type='button';b.innerHTML=icon(name,20)+'<span></span>';b.lastChild.textContent=label(title);b.onclick=fn;choice.append(b)
  }
  option(title,accept,name)
  if(surface)option('Over the hill',surface,'route')
  option('Cancel',refresh,'close')
  root.append(choice)
 }
 function offerTunnel(d){
  offerStreet('Tunnel?',()=>{
   const t=tool()
   if(t.id!==d.tunnel.id){refresh();return}
   // Recheck cost and clearance after any intervening changes.
   const next=tracePreview(d.tunnel.raw,{...t,bore:d.tunnel.bore})
   if(next.tunnel&&!next.error)confirmInk(next,true)
   else refresh()
  },d.tunnel.surface?()=>{
   const next=tracePreview(d.tunnel.raw,{...tool(),bore:false,surface:true})
   if(!next.error&&!next.tunnel)confirmInk(next,true)
   else refresh()
  }:null)
 }
 // The preview stays in place: what is kept, reshaped and taken down.
 function offerRework(d){
  offerStreet(d.reason==='Replaces the street'?'Build here':d.remove.size?'Open the block':'Reshape the facades',()=>{
   const next=tracePreview(d.choice.raw,tool())
   if(next.rework&&!next.error)confirmInk(next,true)
   else refresh()
  },null,d.reason==='Replaces the street'?'home':'route')
 }
 function offerAccess(i){
  const plan=()=>farmAccess(play.game,camp,grid,i,sample,excluded??=neighbours(camp,play.game.camps).blocked)
  const d=plan()
  if(!d)return
  status.textContent=tool().price(d.quote)
  inkView.show(d,'path',grid);draw()
  offerStreet('Add path?',()=>{
   const next=plan()
   refresh()
   if(next)onBuild(Object.keys(next.patch).map(Number),grid,null,next)
  })
 }
 function restoreTunnel({id,raw,bore,rework}){
  if(tool().id!==id)return
  const d=tracePreview(raw,{...tool(),bore})
  if(!d.error&&d.tunnel)offerTunnel(d)
  else if(rework&&d.rework&&!d.error)offerRework(d)
  else refresh()
 }
 function confirmInk(d,accepted=false){
  // A street that only trims a few facades simply gets built: undo brings
  // the former plots back. Opening a whole block is still a question.
  if(d?.rework&&!d.error&&isStreet(d.choice?.id)&&d.remove.size<=2)accepted=true
  if(!accepted&&d?.tunnel&&!d.error){offerTunnel(d);return}
  if(!accepted&&d?.rework&&!d.error){offerRework(d);return}
  const message=status.textContent
  const t=tool()
  refresh()
  if(!d||d.error){
   status.textContent=message
   if(!d?.hint){status.classList.add('invalid');play?.blocked?.()}
   return
  }
  if(!d.refit&&!d.tunnel&&!accepted&&d.rough&&!d.remove.size&&!d.projectPlan){
   const raw=draft(play.game,camp,grid,d.rough,{...t,rough:true},sample)
   if(raw.free&&!raw.tunnel&&!raw.error&&!raw.bad.length&&!raw.remove.size&&!raw.square&&
      (d.good.length!==raw.good.length||d.good.some((q,k)=>q.some((p,i)=>distance(p,raw.good[k][i])>.055))))d.intermediate=raw
  }
  if(d.canal){onBuild([],grid,null,d);return}
  const ids=Object.keys(d.patch??{}).map(Number)
  if(onBuild(ids,grid,null,d.work??d)&&t.id==='home'&&t.isolated&&ids.length===1)offerAccess(ids[0])
 }
 function scrollInk(){
  autoFrame=0
  const e=strokeState?.event
  if(!e||tool().points)return
  const r=canvas.getBoundingClientRect()
  const speed=v=>Math.min(1,Math.max(0,1-v/32))
  const dx=speed(r.right-e.clientX)-speed(e.clientX-r.left),dy=speed(r.bottom-e.clientY)-speed(e.clientY-r.top)
  if(!dx&&!dy)return
  const v=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0)
  const delta=new T.Vector3(dx*v.x-dy*v.z,0,dx*v.z+dy*v.x).multiplyScalar(.062/camera.zoom)
  controls.target.add(delta);camera.position.add(delta);controls.update()
  sketchMove(e);autoFrame=requestAnimationFrame(scrollInk)
 }
 function startInk(e,t){
  keyboard=null
  const p=inkPoint(e)
  if(!p)return
  const touch=e.pointerType==='touch'
  if(touch)controls.touches.ONE=null
  else e.stopImmediatePropagation()
  canvas.setPointerCapture(e.pointerId)
  cancelAnimationFrame(hoverFrame);hoverFrame=0;hoverEvent=null
  resetPlan();start=null
  const hit=canArch({id:t.id})&&buildingTool(t)?pick(e):null
  const i=hit?.i
  if(canArch(cells[i]))Object.assign(p,{x:hit.x,z:hit.z,i})
  const existing=i!=null&&canArch(cells[i])?i:null
  strokeState={id:t.id,pointer:e.pointerId,x:e.clientX,y:e.clientY,raw:[p],touch,existing,snap:touch?undefined:hoverSnap,raise:new Map(existing!=null?[[existing,hit]]:[])}
  sketchMove(e)
 }
 function finishInk(e){
  const s=strokeState,t=tool()
  if(inkFrame&&s.event)sketchMove(s.event)
  sketchMove(e,true)
  if(!strokeState||s.outside){refresh();return}
  if(recording&&!t.points&&s.raw.length>1&&recording.traces.length<120){
   recording.traces.push({id:t.id,isolated:t.isolated,points:s.raw.map(p=>[p.x,p.z])})
  }
  strokeState=null
  if(t.points){
   const p=s.raw.at(-1)
   if(pins.length&&distance(p,pins.at(-1))<.22){
    confirmInk(tracePreview(pins,t));return
   }
   pins.push(p);placing=true;showPins(t)
  }else if(s.existing!=null&&buildingTool(t)){
   const lots=[...s.raise.keys()]
   refresh()
   if(s.upper)onBuild(lots,grid,null,{building:true,...s.upper})
   else play.blocked?.()
  }else if(!t.place&&s.raw.length===1&&profiles[t.id]&&cells[s.raw[0].i]?.id===t.id&&(cells[s.raw[0].i].profile??0)!==t.profile){
   refresh();onBuild(s.raw[0].i,grid,null,{restyle:true})
  }else if(s.raw.length===1&&['bridge','quay','port','marina'].includes(t.id)){
   const p=s.raw[0];refresh();click(p)
  }else confirmInk(s.plan)
 }
 function refresh(){closeCourt();cancelInk();touchRoad=null;advice?.clear();if(sketch)cancelAnimationFrame(sketch.frame);sketch=null;origin=null;resetPlan();highlight(null)}
 function stroke(hit,first){
  if(erasing){
   if(!hit)return
   const {i,edge}=hit,canal=!cells[i]&&canals?.at(hit.x,hit.z)
   if(canal){
    if(!erased.has('canal'+canal)){erased.set('canal'+canal,{canal});draw()}
    return
   }
   const segment=edge&&['wall','boulevard'].some(id=>hasEdge(cells,edge,id))
   const key=segment?'edge'+edge.id:'lot'+i
   if(erased.has(key)||!segment&&!cells[i])return
   if(!segment&&!grid.lots[i].free&&isLine(cells[i]?.id)&&!first)return
   erased.set(key,{i,edge})
   paint.mark([...erased.values()].filter(h=>!h.canal).map(h=>h.i));draw()
   return
  }
  if(!hit||!first&&last?.i===hit.i)return
  const lots=first||!last?[hit.i]:walk(grid,last.i,hit.i,j=>grid.lots[j].open&&!cells[j])
  if(lots.length)onBuild(lots,grid)
 }
 function click(hit,chain=false){
  const {id}=tool()
  if(id==='nav')return
  if(!routed(id)&&!isZone(id)){
   if(onBuild(hit?.i??-1,grid,hit?.edge))highlight(hit)
   return
  }
  if(!hit)return
  if(id==='path'&&tool().routeMode==='trail'&&!tool().elevated){
   const trail=improveTrail(camp,grid,hit.i)
   if(trail.error)play?.blocked?.()
   else if(onBuild(hit.i,grid,hit.edge,trail))refresh()
   return
  }
  const end=pointAt(hit,id)
  if(!origin){
   if(touchRoad===null&&!tool().elevated&&!tool().routeMode&&profiles[id]&&id!=='boulevard'&&cells[hit.i]?.id===id&&(cells[hit.i].profile??0)!==tool().profile){
    onBuild(hit.i,grid,hit.edge,{restyle:true});refresh();return
   }
   if(id==='quay'&&!tool().free&&!snapQuay(camp,grid,end)){play?.blocked?.();status.textContent='Rapproche le départ de la rive';return}
   if(isZone(id)&&crossesStreet(end,cells)){
    play?.blocked?.();status.textContent='La rue traverse ce terrain. Décale la zone d’une case.';return
   }
   const blocked=tool().elevated?!end.open:id==='wall'?!grid.lots[end.i].open:id==='boulevard'?!end.faces.some(j=>grid.lots[j].open):
    !(end.open||id==='monument'&&end.basement||id==='pedestrian'&&tool().profile===3&&end.stair||id==='cycleway'&&end.gentle)||cells[end.i]&&!(isStreet(id)&&isStreet(cells[end.i].id))
   if(!marineTool(id,tool().free)&&id!=='quay'&&blocked){
    play?.blocked?.();status.textContent='Départ indisponible';return
   }
   origin=end
   if(routed(id)){highlight(null);showHarbourActions();return}
   highlight(hit);return
  }
  highlight(hit)
  if(!plan)play?.blocked?.()
  else if(onBuild(hit.i,grid,hit.edge,plan)){
   refresh()
   if(chain&&routed(id)){origin=end;highlight(null);showHarbourActions()}
  }
 }
 // OrbitControls handles two-finger pan and zoom. Apply only the
 // change in angle here, with a small dead band for a pinching finger.
 let twist
 canvas.addEventListener('touchmove',e=>{
  if(e.touches.length!==2){twist=null;return}
  const [a,b]=e.touches
  const angle=Math.atan2(b.clientY-a.clientY,b.clientX-a.clientX)
  if(twist==null)twist=angle
  const delta=Math.atan2(Math.sin(angle-twist),Math.cos(angle-twist))
  if(Math.abs(delta)>.028){controls.rotateLeft(delta);twist=angle}
 },{passive:true})
 for(const event of ['touchstart','touchend','touchcancel'])canvas.addEventListener(event,()=>{twist=null},{passive:true})
 canvas.addEventListener('pointerdown',e=>{
  closeCourt()
  const cancelling=!!(strokeState||streetChoice||placing||origin||sketch||painting)
  if(streetChoice)refresh()
  if(e.pointerType==='touch'&&!e.isPrimary){
   // A second finger must never finish a building on another plot.
   start=null
   if(sketch||touchRoad!==null||strokeState||placing||origin)refresh()
   if(painting){painting=erasing=false;play?.end()}
   return
  }
  if(!preview&&e.button===1){
   start=null;refresh();return
  }
  if(!preview&&e.button===2){
   if(painting)play?.end()
   painting=erasing=false;refresh();start=null;right=cancelling?null:[e.clientX,e.clientY];return
  }
  if(panKey||e.shiftKey&&!preview){controls.mouseButtons.LEFT=T.MOUSE.PAN;controls.touches.ONE=T.TOUCH.PAN;start=null;return}
  if(e.pointerType==='touch')controls.touches.TWO=T.TOUCH.DOLLY_PAN
  if(!preview&&e.button===0&&tool().sketch&&advice?.removal==null&&!origin){
   startInk(e,tool());return
  }
  if(e.pointerType==='touch'){
   controls.touches.ONE=T.TOUCH.PAN
   const {id,routeMode}=tool()
   if(isStreet(id)&&!waterfront(id)&&routed(id)&&!routeMode&&!e.shiftKey){
    // Let OrbitControls track both fingers, but reserve a single drag for the road.
    controls.touches.ONE=null
    cancelAnimationFrame(hoverFrame);hoverFrame=0;hoverEvent=null
    refresh()
    start=null
    const hit=pick(e)
    if(hit){
     touchRoad=e.pointerId
     click(hit)
     if(!origin)touchRoad=null
    }
    return
   }
  }
  if(e.button===2)right=[e.clientX,e.clientY]
  if(e.button!==0)return
  // A demolition suggestion targets one plot only. Never drag the
  // eraser across nearby buildings when carrying out that suggestion.
  if(advice?.removal!=null&&!e.shiftKey){
   e.stopImmediatePropagation()
   start=null
   const i=advice.removal
   if(pick(e)?.i===i){
    onBuild(i,grid,null,null,true)
    play.suggest('nav')
   }
   return
  }
  controls.mouseButtons.LEFT=T.MOUSE.PAN
  start=[e.clientX,e.clientY]
  if((tool().id==='pasture'||tool().free||tool().porch||terrace(tool().id))&&buildingTool(tool())&&!e.shiftKey&&!e.altKey){
   const hit=pick(e)
   if(!hit)return
   const first=hit,c=cells[first.i]
   e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
   cancelAnimationFrame(hoverFrame);hoverFrame=0;hoverEvent=null
   sketch={anchor:first.i,path:new Map([[first.i,first]]),span:tool().porch,upper:!!c&&!tool().porch,base:c?.id,level:c?.h}
   showBuilding(sketch.path,tool());return
  }
  erasing=!preview&&tool().id==='remove'&&!e.shiftKey
  const freehand=isStreet(tool().id)&&!routed(tool().id)&&!e.shiftKey
  painting=erasing||freehand
  if(erasing){refresh();erased.clear()}
  if(painting){
   play?.begin();e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
   const hit=pick(e)
   if(erasing){stroke(hit,true);return}
   if(!cells[hit?.i])stroke(hit,true)
   else if(profiles[tool().id]&&cells[hit.i].id===tool().id)onBuild(hit.i,grid,hit.edge,{restyle:true})
   highlight(hit)
  }
 },true)
 const unmoved=(p,e)=>p&&Math.hypot(e.clientX-p[0],e.clientY-p[1])<(e.pointerType==='touch'?9:5)
 canvas.onpointerup=e=>{
  if(strokeState?.pointer===e.pointerId){finishInk(e);return}
  if(touchRoad===e.pointerId){
   const hit=pick(e)
   if(hit&&pointAt(hit,tool().id)!==origin)click(hit)
   refresh()
   return
  }
  if(sketch){
   if(e.button!==0)return
   cancelAnimationFrame(sketch.frame)
   const proposal=traceBuilding(e),ids=[...sketch.path.keys()]
   sketch=start=null
   if(proposal){refresh();onBuild(ids,grid,null,{building:true,...proposal})}
   else{play?.blocked?.();const message=status.textContent;refresh();status.textContent=message;status.classList.add('invalid')}
   return
  }
  if(e.button===2&&unmoved(right,e)){
   const id=tool().id
   if(origin)refresh()
   else{
    const hit=pick(e)
    if(hit&&tool().porch){
     const plan=showBuilding(new Map([[hit.i,hit]]),tool(),true)
     if(plan){refresh();onBuild([hit.i],grid,null,{building:true,...plan})}
     return
    }
    const canal=hit&&!cells[hit.i]&&canals?.at(hit.x,hit.z)
    if(canal)onBuild(null,grid,null,{erase:[{canal}]},true)
    else if(hit&&cells[hit.i]&&onBuild(hit.i,grid,hit.edge,null,true)){
     highlight(hit)
     if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const dust=document.createElement('span')
      dust.className='dust-cloud'
      dust.style.left=e.clientX+'px';dust.style.top=e.clientY+'px'
      dust.onanimationend=dust.onanimationcancel=()=>dust.remove()
      root.append(dust)
     }
    }
   }
  }
  if(!painting&&e.button===0&&unmoved(start,e)){
   const id=tool().id
   if(id==='nav'&&windowView&&!document.querySelector('dialog[open]')){
    const hit=pick(e,false,true)
    windowView.offer(hit&&isStreet(camp.cells[hit.i]?.id)?{...grid.lots[hit.i],street:true,dx:0,dz:1}:hit&&opening(hit,grid,buildings,warp.glazing,ray.ray,floorBase(hit.i),cells[hit.i],camp),e)
   }else if(!e.shiftKey||origin&&routed(id))click(pick(e),e.shiftKey)
  }
  if(erasing&&erased.size){
   onBuild(null,grid,null,{erase:erased.values()},true)
   erased.clear();refresh()
  }
  if(painting)play?.end()
  painting=erasing=false;start=right=null
 }
 canvas.onpointercancel=()=>{if(painting)play?.end();painting=erasing=false;start=right=null;refresh()}
 // Some browsers report several moves per frame. Hovering casts at most
 // one ray per frame: the first move at once, the latest one at the next
 // frame. Strokes stay exact.
 let hoverEvent=null,hoverFrame=0,hoverSnap
 function hover(e){
  if(streetChoice)return
  const t=tool()
  if(t.sketch&&!preview&&!origin&&!panKey&&e.pointerType!=='touch'){
   const p=inkPoint(e)
   if(!p){inkView.hide();draw();return}
   if(pins.length){tracePreview([...pins,p],t);return}
   if(!t.place&&profiles[t.id]&&cells[p.i]?.id===t.id&&(cells[p.i].profile??0)!==t.profile){
    inkView.hide();highlight(p);return
   }
   if(!['quay','port','marina','bridge'].includes(t.id)){
    const hit=canArch({id:t.id})&&buildingTool(t)&&pick(e)
    if(hit&&canArch(cells[hit.i])){
     inkView.hide();showBuilding(new Map([[hit.i,hit]]),t);return
    }
    // The next click lays exactly what the pointer was showing.
    const d=tracePreview([p],{...t,alt:e.altKey},hoverSnap)
    hoverSnap={...d.snap,intent:d.intent};return
   }
  }
  const hit=pick(e),id=tool().id
  if(hit?.i===last?.i){
   if(!hit||id==='nav')return
   if(isLine(id)?pointAt(hit,id)===pointAt(last,id):id!=='remove'||hit.edge===last.edge)return
  }
  highlight(hit)
 }
 canvas.onpointerleave=()=>{if(strokeState||streetChoice)return;inkView.hide();cancelAnimationFrame(hoverFrame);hoverFrame=0;hoverEvent=null;highlight(null)}
 canvas.onpointermove=e=>{
  if(strokeState?.pointer===e.pointerId){
   if(inkFrame&&strokeState.event){
    const p=inkPoint(strokeState.event)
    if(p&&!tool().points)addSample(strokeState,p,strokeState.event,.04)
   }
   strokeState.event=e
   if(!inkFrame)inkFrame=requestAnimationFrame(()=>{
    inkFrame=0
    if(strokeState?.event)sketchMove(strokeState.event)
   })
   if(!autoFrame)autoFrame=requestAnimationFrame(scrollInk)
   return
  }
  if(sketch){
   if(extendSketch(e)){
    if(!sketch.frame)sketch.frame=requestAnimationFrame(()=>{
     if(sketch){sketch.frame=0;showBuilding(sketch.path,tool())}
    })
   }else{
    cancelAnimationFrame(sketch.frame);sketch.frame=0
    status.textContent='Reviens sur le tracé pour continuer';status.classList.add('invalid')
   }
   return
  }
  if(touchRoad===e.pointerId){
   hoverEvent=e
   if(!hoverFrame)hoverFrame=requestAnimationFrame(()=>{
    hoverFrame=0
    const next=hoverEvent
    hoverEvent=null
    if(next&&touchRoad===next.pointerId){
     const hit=pick(next)
     if(!hit||pointAt(hit,tool().id)===origin)highlight(null)
     else if(destination!==pointAt(hit,tool().id))highlight(hit)
    }
   })
   return
  }
  if(e.buttons&&!painting)return
  if(painting){
   const hit=pick(e)
   if(e.buttons===1)stroke(hit,false)
   if(!erasing)highlight(hit)
   return
  }
  if(hoverFrame){hoverEvent=e;return}
  hover(e)
  hoverFrame=requestAnimationFrame(()=>{
   hoverFrame=0
   const next=hoverEvent;hoverEvent=null
   if(next)hover(next)
  })
 }
 const arrows=new Set()
 let panFrame=0,panTime=0
 function pan(t){
  panFrame=0
  if(!arrows.size||document.querySelector(preview?'dialog[open]:not(.management)':'dialog[open]')||!!document.querySelector('.studio')!==preview){arrows.clear();return}
  const dx=Number(arrows.has('ArrowRight'))-Number(arrows.has('ArrowLeft'))
  const dy=Number(arrows.has('ArrowDown'))-Number(arrows.has('ArrowUp'))
  const speed=Math.min(.045,(t-panTime)/1000)*6/camera.zoom
  const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0)
  right.y=0;right.normalize()
  const delta=new T.Vector3(dx*right.x-dy*right.z,0,dx*right.z+dy*right.x).normalize().multiplyScalar(speed)
  camera.position.add(delta);controls.target.add(delta);controls.update()
  panTime=t;panFrame=requestAnimationFrame(pan)
 }
 function key(e){
  if(e.code==='Space'&&e.type==='keyup')panKey=false
  if(!preview&&e.type==='keydown'&&!e.target.matches('input,select,textarea,button,[contenteditable]')&&!document.querySelector('dialog[open]')){
   if(e.code==='Space'){if(painting)play?.end();painting=erasing=false;panKey=true;refresh();e.preventDefault();return}
   if(tool().sketch&&(e.key==='Enter'||e.key==='Insert'||e.key==='Backspace'||e.key.startsWith('Arrow'))){
    const t={...tool(),alt:e.altKey},b=canvas.getBoundingClientRect()
    if(e.key==='Enter'&&pins.length){
     const p=keyboard&&inkPoint(keyboard)
     confirmInk(tracePreview(p&&distance(p,pins.at(-1))>.14?[...pins,p]:pins,t));return
    }
    if(e.key==='Backspace'&&pins.length){pins.pop();if(!pins.length)refresh();else showPins(t);return}
    if(e.key.startsWith('Arrow')&&!t.points&&!e.shiftKey){keyboard=null}
    else{
    keyboard??={clientX:b.left+b.width/2,clientY:b.top+b.height/2}
    const step=(e.altKey?2:14)
    keyboard.clientX=Math.max(b.left,Math.min(b.right,keyboard.clientX+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))))
    keyboard.clientY=Math.max(b.top,Math.min(b.bottom,keyboard.clientY+step*((e.key==='ArrowDown')-(e.key==='ArrowUp'))))
    const p=inkPoint(keyboard)
    if(!p)return
    e.preventDefault()
    if((e.key==='Enter'||e.key==='Insert')&&t.points){pins.push(p);placing=true;showPins(t)}
    else if(e.key==='Enter'){
     const hit=pick(keyboard)
     if(canArch({id:t.id})&&buildingTool(t)&&cells[hit?.i]&&!isStreet(cells[hit.i].id)){refresh();onBuild(hit.i,grid)}
     else if(['port','marina','quay','bridge'].includes(t.id))click(p)
     else confirmInk(tracePreview([p],t))
    }
    else tracePreview([...pins,p],t)
    return
    }
   }
  }
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
  if(e.type==='keyup'){
   if(arrows.has(e.key)&&panFrame&&performance.now()-panTime<32){
    cancelAnimationFrame(panFrame);pan(panTime+35)
   }
   arrows.delete(e.key);return
  }
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,select,textarea,[contenteditable]')||document.querySelector(preview?'dialog[open]:not(.management)':'dialog[open]')||!!document.querySelector('.studio')!==preview)return
  e.preventDefault();arrows.add(e.key)
  if(!panFrame){panTime=performance.now()-16;panFrame=requestAnimationFrame(pan)}
 }
 const clearKeys=()=>{arrows.clear();panKey=false;if(sketch||strokeState||placing){start=null;refresh()}}
 // Test hook for scripted browser checks (?essai only): world point to screen pixel.
 if(location.search.includes('essai'))window.mapzeroTest={grid,draw,renderer,scene,camera,
  // Explicit, in-memory trial capture. No timestamps, town names, map
  // coordinates or input events outside a completed drawing gesture.
  recordStrokes(device){
   if(!['mouse','trackpad','touch','automated'].includes(device))return
   recording={device,traces:[]}
  },
  takeStrokes(){
   const batch=recording
   recording=null
   if(batch?.traces.length){
    const [a,b]=batch.traces[0].points[0]
    for(const t of batch.traces)t.points=t.points.map(([x,z])=>[+(x-a).toFixed(4),+(z-b).toFixed(4)])
   }
   return batch
  },
  yards:()=>yards,camp,sample,screen(x,z){
  camera.updateMatrixWorld()
  const r=canvas.getBoundingClientRect(),v=new T.Vector3(x,sample(x,z),z).project(camera)
  return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]
 },look(x,z,zoom,view=[.58,.98,.86]){controls.target.set(x,sample(x,z),z);camera.position.copy(controls.target).add(new T.Vector3(...view).setLength(140));if(zoom)camera.zoom=zoom;camera.updateProjectionMatrix();controls.update();draw()}}
 window.addEventListener('blur',clearKeys)
 window.addEventListener('keydown',key)
 window.addEventListener('keyup',key)
 function resize(){
  const w=root.clientWidth,h=root.clientHeight
  if(!w||!h)return
  renderer.setSize(w,h)
  if(!preview)controls.minZoom=contextMinZoom(w,h)
  camera.left=-4*w/h;camera.right=4*w/h
  camera.updateProjectionMatrix();draw()
 }
 const ro=new ResizeObserver(resize)
 ro.observe(root)
 // Two fingers on a trackpad move the map, as in map and design tools.
 // A pinch (reported with ctrlKey) and a mouse wheel still zoom.
 canvas.addEventListener('wheel',e=>{
  if(strokeState||placing||streetChoice)refresh()
  if(e.ctrlKey||preview)return
  const pad=e.deltaMode===0&&(e.deltaX!==0||e.wheelDeltaY&&e.wheelDeltaY%120!==0)
  if(!pad)return
  e.preventDefault();e.stopImmediatePropagation()
  const k=(camera.top-camera.bottom)/camera.zoom/Math.max(1,canvas.clientHeight)
  const across=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0).setY(0).normalize()
  const up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1).setY(0).normalize()
  const delta=across.multiplyScalar(e.deltaX*k).add(up.multiplyScalar(-e.deltaY*k))
  controls.target.add(delta);camera.position.add(delta);controls.update()
 },{capture:true,passive:false})
 controls.addEventListener('change',draw)
 resize();redraw();focus()
 const endDemo=!preview&&tool().sketch&&demonstrate(root,canvas)
 function shoreFocus(){
  const nearby=grid.lots.filter(l=>l.open&&l.neighbors.some(j=>field.water[grid.lots[j]?.r]))
  const score=l=>(l.x-controls.target.x)**2+(l.z-controls.target.z)**2
  if(!nearby.length)return 'Pas de rive disponible ici.'
  const l=nearby.reduce((a,b)=>score(a)<score(b)?a:b)
  if(score(l)>12){
   camera.position.sub(controls.target)
   controls.target.set(l.x,height[l.i],l.z)
   camera.position.add(controls.target);controls.update();draw()
  }
  return label('Trace the shore')
 }
 function coast(){
  const i=portOf(camp)
  const sites=i!=null?[grid.lots[i]]:grid.lots.filter(l=>!cells[l.i]&&berth(camp,l))
  if(!sites.length)return 'Aucune rive navigable libre dans la cité.'
  const dist=l=>(l.x-controls.target.x)**2+(l.z-controls.target.z)**2
  const l=sites.reduce((a,b)=>dist(a)<dist(b)?a:b)
  focus()
  camera.position.sub(controls.target)
  controls.target.set(l.x,height[l.i],l.z)
  camera.position.add(controls.target);controls.update()
  const wings=i==null?[]:grid.lots.filter(l=>wingAt(camp,grid,l,i))
  paint.mark([...sites,...wings].map(l=>l.i));draw()
  return i!=null?'Étends le port sur une case voisine ou clique dessus pour le surélever':'Rive navigable · Clique sur une case de la berge.'
 }
 // Camera state, kept across reloads so play resumes where it stopped.
 function view(){
  const t=controls.target,c=camera.position
  return {t:[t.x,t.y,t.z],c:[c.x,c.y,c.z],zoom:camera.zoom}
 }
 function setView(v){
  if(!v?.t||!v?.c)return
  controls.target.set(...v.t);camera.position.set(...v.c)
  camera.zoom=T.MathUtils.clamp(v.zoom||1,controls.minZoom,controls.maxZoom)
  camera.updateProjectionMatrix();controls.update();draw()
 }
 // Step into the nearest street, carried by the bearers.
 function stroll(){
  const t=controls.target
  let best=Infinity,lot
  for(const key in camp.cells){
   const l=grid.lots[key],c=camp.cells[key]
   if(!l||!isStreet(c.id)||c.tunnel||c.trestle)continue
   const d=(l.x-t.x)**2+(l.z-t.z)**2
   if(d<best){best=d;lot=l}
  }
  if(!lot||!windowView)return false
  windowView.start({...lot,street:true,dx:0,dz:1})
  return true
 }
 // The canvas keeps its pixels only until the end of the current task.
 function photo(){
  if(!activity)return null
  activity.restore();activity.show()
  return renderer.domElement
 }
 // The town as seen by the tool that outlines a district.
 const lens=new T.Vector3()
 const perimeterView={
  pick(x,y){const p=pick({clientX:x,clientY:y,button:0},true);return p&&{x:p.x,z:p.z}},
  project(p){lens.set(p.x,sample(p.x,p.z)+.05,p.z).project(camera);return [(1+lens.x)*root.clientWidth/2,(1-lens.y)*root.clientHeight/2]},
  stamp(){camera.updateMatrixWorld();const e=camera.matrixWorldInverse.elements;return camera.zoom+'/'+e[0]+'/'+e[5]+'/'+e[12]+'/'+e[13]+'/'+e[14]},
  wheel(e){canvas.dispatchEvent(new WheelEvent('wheel',{deltaX:e.deltaX,deltaY:e.deltaY,deltaMode:e.deltaMode,clientX:e.clientX,clientY:e.clientY,ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:e.shiftKey,cancelable:true}))}
 }
 return {perimeterView,activity,stroll,photo,redraw,refreshYards,mergeHomes,names(){names?.rebuild(camp,grid);draw()},focus,grid,coast,shoreFocus,cameraStep,view:()=>windowView?.view()||view(),setView,syncSun:()=>climate?.sync(),restoreTunnel,undoHarbourDraft,choicePending:()=>!!streetChoice,planning:()=>!!streetChoice||!!courtMenu||!!origin||!!sketch||!!strokeState||placing,district(){
  focus(false,(districtIndex+1)%grid.hubs.length)
  return (districtIndex+1)+' / '+grid.hubs.length
 },refresh,dispose(){
  root.removeEventListener('pointermove',reveal,true)
  if(endDemo)endDemo()
  cancelAnimationFrame(growthFrame);rising.clear()
  cancelInk();inkView.dispose();windowView?.dispose()
  clearTimeout(mergeTimer);cancelAnimationFrame(joinFrame)
  root.classList.remove('travelling')
  cancelAnimationFrame(orbitFrame);cancelAnimationFrame(frame);cancelAnimationFrame(panFrame);cancelAnimationFrame(hoverFrame);clearTimeout(settle);advice?.dispose();activity?.dispose();canals?.dispose()
  window.removeEventListener('blur',clearKeys)
  window.removeEventListener('keydown',key)
  window.removeEventListener('keyup',key)
  homes.dispose();volumePreview.dispose();padPreview.dispose();outlinePreview.dispose();ro.disconnect();controls.dispose();guideMat.dispose();warp.dispose();depth.dispose();pickMaterial.dispose();for(const m of [...walls,...roofs])m.geometry.dispose();paint.dispose()
  objects.children.forEach(releaseGroup);releaseGroup(ghosts);forest.children.forEach(releaseGroup)
  if(surroundings)surroundings.dispose()
  seams?.dispose()
  ground.forEach(m=>m.geometry.dispose())
  for(const obj of [mat,lawn,futureLawn,ghostMat,roofMat,...shapes,geometry,...(edging?[edging]:[]),terrain,border.geometry,border.material])obj.dispose()
  cloth?.geometry.dispose();clothMat.dispose()
  yard?.geometry.dispose();yardMat.dispose();deckMat.dispose();deckGhost.dispose()
  sun.shadow.dispose();status.remove();names?.dispose();forms?.dispose();clearTimeout(yardTimer);cancelAnimationFrame(pocketFrame);trial=null;closeCourt();for(const m of pocketMeshes.values())m.geometry.dispose();squareRing?.geometry.dispose();squareRing?.material.dispose();courtLayer.remove();crossLayer.remove();yardMesh?.geometry.dispose()
  canvas.removeEventListener('webglcontextrestored',restored)
  renderer.dispose();renderer.forceContextLoss();canvas.remove()
 }}
}
