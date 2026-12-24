import * as T from 'three'

// Fair-weather cumulus share one small height map: flat bases, and tops made
// of piled-up domes. A short march through that relief gives volume, self
// shadowing and a matching shadow on the ground, without any 3D texture.
export const cloudTile=64,cloudBase=11,cloudDepth=8.6
export function cloudRelief(n=256,random=seeded(9173)){
 const top=new Float32Array(n*n),birth=new Float32Array(n*n).fill(1)
 const dome=(cx,cy,r,lift,late)=>{
  const R=Math.ceil(r)
  for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){
   const d=(i*i+j*j)/(r*r)
   if(d>=1)continue
   const k=((Math.round(cy)+j)%n+n)%n*n+((Math.round(cx)+i)%n+n)%n
   const h=lift+r/n*6.4*Math.sqrt(1-d)
   if(h>top[k])top[k]=h
   birth[k]=Math.min(birth[k],late)
  }
 }
 const clouds=15
 for(let c=0;c<clouds;c++){
  // Sites follow a low-discrepancy pattern, so no two banks merge into a grid.
  const x=n*(c*.7548776662%1),y=n*(c*.5698402910%1),size=n*(.04+.062*random()**1.3)
  const late=(c+.5)/clouds,turn=random()*3.1416,long=1.25+random()*.8
  const parts=18+Math.floor(size*1.1)
  for(let k=0;k<parts;k++){
   const a=random()*6.2832,d=Math.sqrt(random()),u=Math.cos(a)*d*long,v=Math.sin(a)*d/long*1.25
   const px=x+size*(u*Math.cos(turn)-v*Math.sin(turn)),py=y+size*(u*Math.sin(turn)+v*Math.cos(turn))
   const core=1-d
   dome(px,py,size*(.2+.42*core*(.6+.6*random())),Math.min(1,core*1.35)*(.3+.34*random())*(size/(n*.1)),late)
  }
 }
 const data=new Uint8Array(n*n*4)
 let peak=0
 for(const h of top)peak=Math.max(peak,h)
 // Fine cauliflower grain: inverted distance to scattered points.
 const m=34,cell=n/m,pts=Array.from({length:m*m},()=>[random(),random()])
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=y*n+x,gx=Math.floor(x/cell),gy=Math.floor(y/cell)
  let near=9
  for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
   const p=pts[((gy+b)%m+m)%m*m+((gx+a)%m+m)%m],dx=gx+a+p[0]-x/cell,dy=gy+b+p[1]-y/cell
   near=Math.min(near,dx*dx+dy*dy)
  }
  data[4*k]=255*top[k]/peak
  data[4*k+1]=255*birth[k]
  data[4*k+2]=255*Math.sqrt(Math.max(0,1-near))
  data[4*k+3]=255
 }
 return {data,n}
}
export function seeded(seed){return ()=>(seed=Math.imul(seed,16807)>>>0)/4294967296}
export function cloudMap(){
 const {data,n}=cloudRelief()
 const map=new T.DataTexture(data,n,n,T.RGBAFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}

export const cumulusGLSL=`
 #define BASE ${cloudBase.toFixed(1)}
 #define DEPTH ${cloudDepth.toFixed(1)}
 uniform sampler2D billows;
 uniform float cumulus,skyTime,nightFall,sunset,gloom;
 uniform vec3 sunward;
 float cloudTop(vec2 p,float lod){
  p+=vec2(.21,-.09)*skyTime;
  vec4 b=textureLod(billows,p/${cloudTile.toFixed(1)},lod);
  // A slow second reading grows some banks and starves others, which hides
  // the repeat of the tile.
  float region=textureLod(billows,p.yx/${(cloudTile*5.3).toFixed(1)}+.31,3.).r;
  float grown=smoothstep(b.g-.1,b.g+.16,cumulus*1.16+.2*(region-.35));
  float grain=textureLod(billows,p/${(cloudTile*.31).toFixed(2)}+.17,lod).b;
  return b.r*grown*(.92+.24*grain)-.1-.07*(1.-grain);
 }
 // One reading of the same relief, slid along the sun's rays.
 float cloudShadow(vec3 at){
  if(cumulus<=0.||sunward.y<=.03)return 0.;
  vec2 p=at.xz+sunward.xz/max(.22,sunward.y)*(${(cloudBase+.8).toFixed(1)}-at.y);
  return smoothstep(.02,.3,cloudTop(p,2.));
 }
 vec4 cloudMarch(vec3 ro,vec3 rd,float shift,float haze,vec3 air){
  if(cumulus<=0.||abs(rd.y)<.004)return vec4(0.);
  float lo=(${cloudBase.toFixed(1)}-ro.y)/rd.y,hi=(${(cloudBase+cloudDepth).toFixed(1)}-ro.y)/rd.y;
  float near=max(0.,min(lo,hi)),far=max(lo,hi);
  if(far<=near)return vec4(0.);
  // Grazing rays cross a long stretch of the layer: spend finer steps on the
  // first bank they meet, and let the haze close what lies beyond.
  far=min(far,near+30.+near*.35);
  float span=(far-near)/float(CLOUD_STEPS),t=near+span*shift,alpha=0.;
  vec3 light=vec3(0.);
  float low=1.-smoothstep(0.,.34,sunward.y);
  vec3 lit=mix(vec3(1.22,1.19,1.13),vec3(1.24,.79,.52),max(sunset,low*.55));
  vec3 shade=mix(vec3(.5,.6,.74),vec3(.45,.36,.5),sunset);
  lit=mix(lit,vec3(.5,.54,.6),gloom);shade=mix(shade,vec3(.15,.18,.24),gloom);
  lit=mix(lit,vec3(.13,.17,.27),nightFall);shade=mix(shade,vec3(.03,.045,.09),nightFall);
  vec3 towards=normalize(vec3(sunward.x,max(.24,sunward.y),sunward.z));
  float edge=pow(max(0.,dot(rd,towards)),9.);
  // Coarse steps until the ray enters a bank, a short bisection to land on
  // its surface, then fine steps inside. No grain and no visible slices.
  bool inside=false;
  for(int i=0;i<CLOUD_STEPS;i++){
   if(t>far)break;
   vec3 p=ro+rd*t;
   float y=(p.y-BASE)/DEPTH;
   float lod=clamp(log2(max(1.,t*haze*.09)),0.,3.);
   float h=cloudTop(p.xz,lod),body=smoothstep(.0,.06,h-y)*smoothstep(-.01,.03,y-.1*(1.-smoothstep(0.,.42,h)));
   if(!inside&&body>.0){
    float u=max(near,t-span),v=t;
    for(int k=0;k<4;k++){
     float m=.5*(u+v);vec3 q=ro+rd*m;float z=(q.y-BASE)/DEPTH;
     if(cloudTop(q.xz,lod)>z&&z>-.01)v=m;else u=m;
    }
    t=v+.01;inside=true;span=min(span*.5,.62);
    continue;
   }
   if(body>.004){
    vec3 a=p+towards*.7,b=p+towards*2.;
    float block=max(0.,cloudTop(a.xz,lod)-(a.y-BASE)/DEPTH)+1.4*max(0.,cloudTop(b.xz,lod+1.)-(b.y-BASE)/DEPTH);
    float sun=exp(-6.*block);
    float sky=.4+.6*smoothstep(0.,.5,y);
    vec3 c=shade*sky+(lit-shade*.4)*sun*(.3+.7*smoothstep(-.04,.3,y));
    c+=lit*edge*.5*(1.-body)*(1.-nightFall);
    float a1=1.-exp(-body*span*4.6);
    // Distant banks sink into the haze of the horizon.
    c=mix(c,air,1.-exp(-t*t*haze*haze*.00028));
    light+=(1.-alpha)*a1*c;alpha+=(1.-alpha)*a1;
    if(alpha>.985)break;
   }else if(inside&&h<y-.12){inside=false;span=max(span,(far-t)/float(CLOUD_STEPS-i));}
   t+=span;
  }
  return vec4(light,alpha);
 }
`
