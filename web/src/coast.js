import * as T from 'three'
import {N,M,X,Y,dirs,S} from './land.js'
import {raster} from './mesh.js'
import {W,FINE,REACH} from './shores.js'
import {rock,talus,cliffFace,stones} from './stones.js'

// Smooth a survey without erasing narrow rivers or isolated dry islands.
// The second channel distinguishes breakers from river banks.
export function wetness(water){
 const out=new Float32Array(N*N),weights=[1,4,6,4,1]
 for(let i=0;i<water.length;i++){
  let sum=0
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
   const j=raster(X(i)+a,Y(i)+b),weight=weights[a+2]*weights[b+2]
   if(water[j])sum+=weight
  }
  const wet=sum/256
  out[i]=water[i]?Math.max(.61,wet):Math.min(.39,wet)
 }
 return out
}
// The same map with the true outline, four texels to a cell. R holds the
// distance to the bank, one half on the bank itself, and G the open sea.
export function shoreMap(river,water,coast,field){
 const rough=shoreline(water,coast,field),g=rough.image.data,data=new Uint8Array(W*W*2)
 rough.dispose()
 // The foreshore belongs to the sea as well: beaches there, not on a brook.
 for(let i=0;i<N*N;i++)if(coast?.[i]>0&&coast[i]<4&&!water[i])g[2*i+1]=127
 // A river turns into the sea over a few boat lengths, not on a line.
 if(coast?.includes(0))for(let pass=0;pass<3;pass++){
  const old=g.slice()
  for(let i=0;i<N*N;i++){
   const x=i%N,y=(i/N)|0
   if(!old[2*i+1]&&!water[i])continue
   let sum=0,n=0
   for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)if(x+a>=0&&x+a<N&&y+b>=0&&y+b<N){sum+=old[2*(i+a+b*N)+1];n++}
   g[2*i+1]=sum/n
  }
 }
 for(let y=0,k=0;y<W;y++)for(let x=0;x<W;x++,k++){
  data[2*k]=Math.round(127.5-127.5*Math.max(-1,Math.min(1,river.distance[k]/REACH)))
  const u=Math.max(0,Math.min(N-1.001,(x+.5)/FINE-.5)),v=Math.max(0,Math.min(N-1.001,(y+.5)/FINE-.5)),i=(v|0)*N+(u|0),a=u-(u|0),b=v-(v|0)
  data[2*k+1]=(g[2*i+1]*(1-a)+g[2*i+3]*a)*(1-b)+(g[2*(i+N)+1]*(1-a)+g[2*(i+N)+3]*a)*b
 }
 const map=new T.DataTexture(data,W,W,T.RGFormat)
 map.magFilter=map.minFilter=T.LinearFilter;map.unpackAlignment=1;map.needsUpdate=true
 return map
}
export function shoreline(water,coast,field={}){
 const data=new Uint8Array(N*N*2),wet=wetness(water)
 for(let i=0;i<water.length;i++){
  data[i*2]=Math.round(255*wet[i])
  // Reuse G as scratch space for two Manhattan distance sweeps.
  const k=2*i+1
  if(coast?.[i]===0)data[k]=Math.min(16,i%N?data[k-2]+1:16,i>=N?data[k-2*N]+1:16)
 }
 for(let i=water.length-1;i>=0;i--){
  if(coast?.[i]!==0)continue
  const k=2*i+1
  data[k]=Math.min(data[k],i%N<N-1?data[k+2]+1:16,i<water.length-N?data[k+N*2]+1:16)
 }
 for(let i=0;i<water.length;i++)if(coast?.[i]===0){
  const k=2*i+1
  const measured=field.depth?.[i]
  const depth=Number.isFinite(measured)&&measured>=0?measured:
   field.bay?Math.max(0,(X(i)-field.bay[Y(i)+M])*1.55):data[k]*1.4
  data[k]=128+Math.round(127*Math.min(1,depth/18))
 }
 const map=new T.DataTexture(data,N,N,T.RGFormat)
 map.magFilter=map.minFilter=T.LinearFilter;map.unpackAlignment=1;map.needsUpdate=true
 return map
}

// Use the fall towards the water over both the last and the penultimate
// survey interval. A gentle foreshore may sit below a much steeper scarp.
export function shoreRock(scape,camp,r,rand){
 if(scape.coast[r]!==1||Math.max(Math.abs(X(r)),Math.abs(Y(r)))>=M)return
 const {h}=camp.field
 const d=dirs.find(d=>scape.coast[r+d]===0)
 if(!d)return
 const rise=Math.max(0,h[r]-h[r+d])/S
 const back=Math.max(0,h[r-d]-h[r])/S
 const grade=Math.max(rise,back)
 const breton=/^FR-(22|29|35|56)$/.test(camp.code)
 const chance=grade<.105?(breton?.19:.018):Math.min(1,.09+grade*1.58)
 if(rand(r+11)>chance)return
 const dx=X(r+d)-X(r),dz=Y(r+d)-Y(r)
 const offset=back>rise&&back>.36?-.32:.38
 return {rock:true,x:X(r)+dx*offset,z:Y(r)+dz*offset,angle:Math.atan2(dx,dz),
  seed:r,grade,cliff:grade>=.52?grade:0,breton,chalk:scape.id==='mediterranean'}
}

// Inland rock faces follow the contours. At altitude less vegetation
// covers the rock. Avoid producing another wall on the edge of a lake.
export function slopeRock(scape,camp,r,rand){
 if(scape.near[r]<2||scape.ground[r]===8||Math.max(Math.abs(X(r)),Math.abs(Y(r)))>=M)return
 const {h}=camp.field
 const dx=(h[r-1]-h[r+1])/(2*S),dz=(h[r-N]-h[r+N])/(2*S)
 const grade2=dx*dx+dz*dz
 if(grade2<.065)return
 const grade=Math.sqrt(grade2),high=h[r]>scape.line-180
 if(rand(r+141)>Math.min(.78,(grade-.24)*(high?1.52:.94)))return
 return {rock:true,x:X(r),z:Y(r),angle:Math.atan2(dx,dz),seed:r,grade,
  cliff:grade>(high?.48:.64)?grade:0,chalk:scape.id==='mediterranean',high}
}

export function granite(emit,p,sample,rand){
 const {x,z,angle,seed,cliff,grade}=p
 const rose=p.breton&&rand(Math.floor(x/6)+23*Math.floor(z/7))<.34
 const colors=p.chalk?[0xc6bda9,0xdcd5c6,0xaaa698,0xefe4ce]:rose?[0xb77f71,0xcd9983,0x9e756a,0xe2b39a]:
  p.high?[0x818894,0x9099a3,0xb6bfc5,0x60697a]:[0x959794,0x767b7a,0xbdbeb2,0x686d70]
 const u=Math.sin(angle),v=Math.cos(angle)
 const color=k=>colors[Math.floor(rand(seed+k)*4)]
 const relief=Math.min(1,grade*1.75)
 const w=cliff?1.62+rand(seed+4)*.5:.22+.71*relief+.29*rand(seed+4)
 const foot=sample(x+.48*u,z+.48*v),lip=sample(x-.55*u,z-.55*v)
 const h=cliff?Math.max(.5,lip-foot+.18,cliff*.77)*(.83+.31*rand(seed+2)):w*(.21+.33*relief)
 const bottom=cliff?Math.min(foot-.19,sample(x,z)-.25):sample(x,z)-h*.47
 // Scanned faces for a scarp, scanned blocks elsewhere, then the stones
 // that fell from them. Every base follows the sloping ground.
 const random=k=>rand(seed+31*k+5)
 if(cliff){cliffFace(emit,x,z,angle,w*1.25,Math.max(h,.5),k=>color(k+6),sample,random);return}
 if(w>.55)rock(emit,w>.9?'tor':'block',x,bottom,z,w,h+.13,w*.8,color(6),angle,.12*(rand(seed)-.5))
 else emit(stones.block,x,bottom,z,w,h+.08,w*.8,color(6),angle,.12*(rand(seed)-.5),'near',true)
 talus(emit,x+.3*u,z+.3*v,w*.8+.12,w*.5,3+Math.floor(3*random(2)),k=>color(k+7),sample,random)
}

// Reuse just the terrain triangles under the surf. Depth testing against
// the cached town hides waves behind the pier, rocks and passing vessels.
export function breakers(overlay,grid,sample,paint){
 const {coast,shore}=paint,vertices=[]
 if(!coast?.includes(0)||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const sites=[]
 for(const l of grid.lots){
  if(coast[l.r]>1||Math.abs(l.x)>M||Math.abs(l.z)>M)continue
  const corners=[...l.corners,l]
  if(!corners.some(p=>paint.river.shore(p.x,p.z)>-2.4))continue
  sites.push(l)
  for(let k=0;k<4;k++)for(const p of [l,l.corners[(k+1)%4],l.corners[k]])
   vertices.push(p.x,sample(p.x,p.z)+.008,p.z)
 }
 if(!sites.length)return
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 const phase={value:0}
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{shore:{value:shore},phase,night:paint.night},
  vertexShader:`varying vec2 st;
   void main(){st=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D shore;
   uniform float phase,night;
   varying vec2 st;
   void main(){
    vec2 shoreData=texture2D(shore,st/145.+.5).rg;
    vec2 uv=st/145.+.5;
    vec2 stepUV=vec2(.74/145.,0.);
    float d=shoreData.r*.44+.14*(texture2D(shore,uv+stepUV).r+texture2D(shore,uv-stepUV).r+
      texture2D(shore,uv+stepUV.yx).r+texture2D(shore,uv-stepUV.yx).r);
    float swell=sin(st.x*1.3+st.y*.83+phase*.72)+sin(st.y*2.23-st.x*.51);
    float t=fract(phase*.173+swell*.043);
    float crest=.897-.39*t+.008*sin(dot(st,vec2(13.,9.))+phase);
    float wave=1.-smoothstep(.006,.031,abs(d-crest));
    float wake=1.-smoothstep(.0,.064,abs(d-crest-.046));
    float foam=(wave+.29*wake)*sin(t*3.14159)*smoothstep(-1.,1.5,swell);
    gl_FragColor=vec4(vec3(.89,.976,.932)*(1.-.78*night),foam*.70*smoothstep(.14,.35,shoreData.g));
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(geo,mat)
 overlay.add(mesh)
 const point=new T.Vector3()
 return {
  update(camera){
   mesh.visible=camera.zoom>.31&&sites.some(p=>{
    point.set(p.x,sample(p.x,p.z),p.z).project(camera)
    return Math.abs(point.x)<1.13&&Math.abs(point.y)<1.13
   })
   return mesh.visible
  },
  step(t){phase.value=t*.001},
  dispose(){geo.dispose();mat.dispose()}
 }
}
