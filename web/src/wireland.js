import * as T from 'three'

// The modelled landscape follows the real relief for a short way around the
// town, then drops sheer like a thick slice of ground. Only the frame of the
// terrain carries on below it: a grid draped over the surveyed heights, in
// black on white by day and white on black at night, softer with distance.
const N=145
export const edge={full:9.6,cut:10.5,drop:5}

// Distance to the territory of the town, in town units, with rounded corners.
export function rimField(mask){
 const far=1e4,d=Float32Array.from({length:N*N},(_,i)=>mask[i]?0:far),r=Math.SQRT2
 const relax=(i,x,y,sx)=>{
  let v=d[i]
  if(x-sx>=0&&x-sx<N)v=Math.min(v,d[i-sx]+1)
  const up=sx*N
  if(y-sx>=0&&y-sx<N){
   v=Math.min(v,d[i-up]+1)
   if(x>0)v=Math.min(v,d[i-up-1]+r)
   if(x<N-1)v=Math.min(v,d[i-up+1]+r)
  }
  d[i]=v
 }
 for(let i=0;i<N*N;i++)relax(i,i%N,Math.floor(i/N),1)
 for(let i=N*N-1;i>=0;i--)relax(i,i%N,Math.floor(i/N),-1)
 for(let pass=0;pass<4;pass++){
  const old=d.slice()
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const i=y*N+x
   if(old[i]<4)continue
   const l=x?old[i-1]:old[i],e=x<N-1?old[i+1]:old[i],u=y?old[i-N]:old[i],b=y<N-1?old[i+N]:old[i]
   d[i]=(4*old[i]+l+e+u+b)/8
  }
 }
 return d
}
// The same bilinear reading as the shader, so the walls meet the ground.
export function rimAt(field,x,z){
 const u=Math.max(0,Math.min(N-1,x+72)),v=Math.max(0,Math.min(N-1,z+72))
 const i=Math.min(N-2,Math.floor(u)),j=Math.min(N-2,Math.floor(v)),a=u-i,b=v-j,k=j*N+i
 return (field[k]*(1-a)+field[k+1]*a)*(1-b)+(field[k+N]*(1-a)+field[k+N+1]*a)*b+Math.max(0,Math.max(Math.abs(x),Math.abs(z))-71)
}
export function rimTexture(field){
 const t=new T.DataTexture(Uint16Array.from(field,v=>T.DataUtils.toHalfFloat(Math.min(400,v))),N,N,T.RedFormat,T.HalfFloatType)
 t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
// Where the slice falls, as segments turned so that their walls face out.
export function rimSegments(field,step=1,limit=edge.cut){
 const out=[],n=Math.ceil(88/step)
 const at=(i,j)=>[i*step,j*step,rimAt(field,i*step,j*step)-limit]
 const cross=(a,b)=>{const t=a[2]/(a[2]-b[2]);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
 for(let j=-n;j<n;j++)for(let i=-n;i<n;i++){
  const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1),m=[(i+.5)*step,(j+.5)*step,(a[2]+b[2]+c[2]+d[2])/4]
  if(Math.min(a[2],b[2],c[2],d[2])>0||Math.max(a[2],b[2],c[2],d[2])<=0)continue
  for(const tri of [[a,b,m],[b,c,m],[c,d,m],[d,a,m]])for(let k=0;k<3;k++){
   const p=tri[k],q=tri[(k+1)%3],r=tri[(k+2)%3]
   if((p[2]>0)===(q[2]>0)||(p[2]>0)===(r[2]>0))continue
   const u=cross(p,q),v=cross(p,r),s=p[2]<=0?-1:1
   // The lone corner of the triangle tells which side the land is on.
   const facing=((v[1]-u[1])*(p[0]-u[0])-(v[0]-u[0])*(p[1]-u[1]))*s
   if(facing)out.push(facing>0?[v,u]:[u,v])
  }
 }
 return out
}
// The sheer side of the slice, painted by the material of the ground itself.
export function sliceGeometry(field,height,tint){
 const segments=rimSegments(field),n=segments.length
 const pos=new Float32Array(n*18),normal=new Float32Array(n*18),color=new Uint8Array(n*18),uv=new Float32Array(n*12)
 segments.forEach(([a,b],s)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1
  const ya=height(...a),yb=height(...b),top=.03,low=edge.drop+.4
  const quad=[[a,ya+top],[a,ya-low],[b,yb-low],[a,ya+top],[b,yb-low],[b,yb+top]]
  quad.forEach(([p,y],k)=>{
   const i=18*s+3*k,c=tint(p[0],p[1])
   pos[i]=p[0];pos[i+1]=y;pos[i+2]=p[1]
   normal[i]=-.62*dz/l;normal[i+1]=.78;normal[i+2]=.62*dx/l
   color[i]=Math.min(255,255*c.r);color[i+1]=Math.min(255,255*c.g);color[i+2]=Math.min(255,255*c.b)
   uv[12*s+2*k]=-9
  })
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 g.setAttribute('normal',new T.BufferAttribute(normal,3))
 g.setAttribute('color',new T.BufferAttribute(color,3,true))
 g.setAttribute('uv',new T.BufferAttribute(uv,2))
 g.setAttribute('lotIndex',new T.BufferAttribute(new Float32Array(n*6).fill(-2),1))
 return g
}
const distanceGLSL=`
 uniform sampler2D rim;
 float rimDistance(vec2 p){
  return texture2D(rim,p/145.+.5).r+max(0.,max(abs(p.x),abs(p.y))-71.);
 }
`
export const wirelandGLSL=distanceGLSL+`
 uniform bool framed;
 bool beyond(vec2 p){return rimDistance(p)>${(edge.cut+.03).toFixed(2)};}
`
// The frame of the terrain, one slice of ground lower.
export function wireMaterial(paint,rim,shore){
 return new T.ShaderMaterial({uniforms:{rim:{value:rim},shore:{value:shore},wideShore:paint.wideShore,night:paint.night},
 vertexShader:`varying vec3 spot,up;
  void main(){
   spot=position;up=normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position-vec3(0.,${edge.drop.toFixed(1)},0.),1.);
  }`,
 fragmentShader:`varying vec3 spot,up;
  uniform float night;
  uniform sampler2D shore,wideShore;
  ${distanceGLSL}
  float inkLine(vec2 q,float w,float soft){
   vec2 u=max(fwidth(q),1.e-5),g=abs(fract(q-.5)-.5)/u;
   float s=.5+2.4*soft;
   return (1.-.42*soft)*(1.-smoothstep(max(0.,w-s),w+s,min(g.x,g.y)))*(1.-smoothstep(.22,.55,max(u.x,u.y)));
  }
  void main(){
   vec2 p=spot.xz;
   float d=rimDistance(p);
   if(d<${(edge.cut-1).toFixed(1)})discard;
   vec3 n=normalize(up);
   float radius=max(abs(p.x),abs(p.y)),region=smoothstep(71.,98.,radius);
   float water=smoothstep(.45,.55,mix(texture2D(shore,p/145.+.5).r,texture2D(wideShore,p/870.+.5).r,region));
   // Crisp beside the slice, a little out of focus towards the far ends.
   float soft=smoothstep(16.,95.,d);
   float ink=max(.3*inkLine(p,.55,soft),max(.55*inkLine(p/5.,.7,soft),.8*inkLine(p/25.,.95,soft)));
   float shade=clamp(.9-.5*(1.-n.y)+.42*dot(n.xz,vec2(-.62,.5)),.34,1.);
   float w=max(fwidth(p.y*2.5),1.e-5);
   float wave=(1.-smoothstep(.0,1.,abs(fract(p.y*2.5)-.5)/w))*(1.-smoothstep(.22,.55,w));
   ink=mix(ink,.34*wave,water);shade=mix(shade,.8,water);
   shade*=1.-.42*exp(-max(0.,d-${edge.cut.toFixed(1)})/1.7);
   ink*=1.-smoothstep(260.,520.,d);
   shade=mix(shade,.86,smoothstep(260.,520.,d));
   gl_FragColor=vec4(mix(mix(vec3(shade),vec3(.045),ink),mix(vec3(.012,.013,.017)+.03*shade,vec3(.6),ink),night),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})
}
