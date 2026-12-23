// Facade ornaments drawn by the glazing shader. One rectangle carries a whole
// railing, cornice or flower box, so rich buildings cost no extra geometry.
// The unused depth of the instance selects the pattern. Measures below are in
// town units (one unit is 12.5 m) and never stretch with the rectangle.
export const RAILING=6,CORNICE=7,LOUVRE=8,FLOWERS=9,LACE=10,TILES=11,LATTICE=12,CLIMBER=13,DOOR=14,LINTEL=15,LAUNDRY=16,SIGN=17
export const trimsGLSL=`
 float trimHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float trimNoise(vec2 p){
  vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
  return mix(mix(trimHash(i),trimHash(i+vec2(1,0)),a.x),mix(trimHash(i+vec2(0,1)),trimHash(i+1.),a.x),a.y);
 }
 // Coverage of a line of half width w around distance d, for a pixel px.
 float stroke(float d,float w,float px){return clamp((w-d)/max(px,1e-5)+.5,0.,1.)*min(1.,w/max(px*.35,1e-5));}
 vec3 trim(vec3 c,vec2 uv,vec2 size,int code,float seed,out float cover){
  vec2 m=uv*size,px=fwidth(m);
  float p=max(px.x,px.y);
  cover=1.;
  float top=size.y-m.y;
  if(code==6||code==10){
   // Wrought iron: rails, bars and one row of rings, or full scrollwork.
   float pitch=code==6?.03:.056,n=max(1.,floor(size.x/pitch+.5)),cell=size.x/n;
   float x=(fract(uv.x*n)-.5)*cell;
   float a=max(stroke(abs(top-.006),.006,px.y),stroke(abs(m.y-.01),.0045,px.y));
   if(code==6){
    a=max(a,stroke(abs(x),.0034,px.x));
    a=max(a,stroke(abs(top-.034),.003,px.y));
    a=max(a,stroke(abs(length(vec2((fract(uv.x*n*.5)-.5)*cell*2.,top-.021))-.0095),.0028,p));
   }else{
    float y=mod(m.y,cell)-.5*cell;
    a=max(a,stroke(abs(length(vec2(abs(x)-cell*.24,y-cell*.2))-cell*.2),.0036,p));
    a=max(a,stroke(abs(length(vec2(abs(x)-cell*.22,y+cell*.24))-cell*.15),.0034,p));
    a=max(a,stroke(cell*.5-abs(x),.0042,px.x));
   }
   cover=a;
   return c*(.86+.3*uv.y);
  }
  if(code==7){
   // Fascia, dentils and the shadow they cast on the frieze.
   float t=uv.y,n=max(1.,floor(size.x/.034+.5)),tooth=abs(fract(uv.x*n)-.5);
   float fade=1.-smoothstep(.006,.02,px.x);
   vec3 k=c*mix(.9,1.07,smoothstep(.72,.98,t));
   k*=1.-.3*smoothstep(.03,.0,abs(t-.7))-.18*smoothstep(.025,.0,abs(t-.92));
   if(t>.4&&t<.68)k*=mix(.8,tooth<.29?1.04:.54,fade);
   if(t<.4)k*=.74+.3*smoothstep(.36,.02,t);
   if(t<.09)k*=1.18;
   return k;
  }
  if(code==8){
   float n=max(3.,floor(size.y/.0165)),f=fract(uv.y*n);
   vec2 rim=min(m,size-m);
   float frame=1.-smoothstep(.007,.011,min(min(rim.x,rim.y),abs(uv.y-.47)*size.y));
   float slat=mix(.82,mix(.6,1.1,f),1.-smoothstep(.006,.016,px.y));
   return c*mix(slat,1.02,frame);
  }
  if(code==9||code==13){
   // Leaves with blossoms, over a planter or climbing freely on a wall.
   float g=trimNoise(m*78.+seed*31.),l=trimNoise(m*34.+seed*17.);
   vec3 leaf=mix(vec3(.05,.105,.025),vec3(.17,.27,.055),g);
   float flower=smoothstep(.6,.68,trimNoise(m*62.+seed*53.+9.));
   if(code==9){
    float box=.026,height=size.y-.02*l-.018*g;
    if(m.y<box)return vec3(.3,.13,.075)*(.8+.4*uv.y)*(1.-.35*smoothstep(.003,.0,abs(m.y-box+.003)));
    cover=step(m.y,height);
    return mix(leaf*(.6+.9*uv.y),c*(.75+.5*g),flower);
   }
   float reach=trimNoise(vec2(uv.x*4.+seed*9.,seed*7.))*.55+.42;
   float side=smoothstep(.0,.3,min(uv.x,1.-uv.x));
   cover=step(.5,l*.55+g*.32+.62*smoothstep(reach+.25,reach-.45,uv.y)*side-.12);
   return mix(leaf*(.65+.7*g),c*(.8+.4*g),flower*step(c.g,max(c.r,c.b)*.96));
  }
  if(code==11){
   // Glazed tiles: a star in a diamond, two glazes on a pale body.
   vec2 q=fract(m/.052)-.5,e=abs(q);
   float star=step(max(e.x,e.y),.27)+step(e.x+e.y,.36),line=step(.47,max(e.x,e.y));
   vec3 pale=vec3(.78,.74,.62),deep=c*.8;
   vec3 k=mix(mix(pale,c,step(.5,star)),deep,step(1.5,star));
   k=mix(k,vec3(.8,.55,.2),step(length(q),.09));
   k=mix(k,pale*.7,line);
   return mix(k,mix(pale,c,.5),smoothstep(.01,.034,p));
  }
  if(code==12){
   vec2 q=vec2(m.x+m.y,m.x-m.y)/.026,e=abs(fract(q)-.5);
   vec2 rim=min(m,size-m);
   float bar=max(step(.31,max(e.x,e.y)),step(min(rim.x,rim.y),.011));
   return c*mix(.62,mix(.24,1.05,bar),1.-smoothstep(.006,.016,p));
  }
  if(code==14){
   // A panelled door below a glazed transom.
   float glass=step(.82,uv.y);
   vec2 q=vec2(abs(uv.x-.5)*2.,uv.y/.82);
   float panel=0.;
   for(int k=0;k<3;k++){
    vec3 r=k==0?vec3(.07,.32,0.):k==1?vec3(.38,.62,0.):vec3(.68,.94,0.);
    vec2 d=vec2(min(q.x-.14,.86-q.x)*size.x*.5,min(q.y-r.x,r.y-q.y)*size.y*.82);
    float s=min(d.x,d.y);
    panel+=step(0.,s)*(.86+.3*step(d.y,d.x)*step(q.y,(r.x+r.y)*.5)-.24*smoothstep(.006,.0,s));
   }
   vec3 k=c*(panel>0.?panel:1.)*(1.-.45*smoothstep(.05,.0,q.x));
   k=mix(k,vec3(.8,.55,.16),step(length(m-vec2(size.x*.6,size.y*.38)),.0085));
   vec2 bars=abs(vec2(fract(uv.x*3.)-.5,uv.y-.91));
   vec3 pane=mix(vec3(.035,.06,.075),vec3(.13,.22,.27),smoothstep(.82,1.,uv.y));
   return mix(k,mix(pane,c,max(step(.45,bars.x),step(.075,bars.y))),glass);
  }
  if(code==15){
   // Soldier bricks fan out around a pale keystone.
   float a=(uv.x-.5)*(1.+.22*uv.y),n=max(3.,floor(size.x/.021)),f=abs(fract(a*n)-.5);
   vec3 k=c*(.92+.16*trimHash(vec2(floor(a*n),seed)))*(1.-.42*smoothstep(.36,.5,f)*(1.-smoothstep(.004,.012,px.x)));
   return mix(k,vec3(.68,.62,.5),step(abs(a)*size.x,.017));
  }
  if(code==16){
   // Washing on a line. Every garment hangs with its own width and drop.
   float line=stroke(abs(top-.004),.0016,px.y),n=max(2.,floor(size.x/.062)),id=floor(uv.x*n),f=fract(uv.x*n);
   float h1=trimHash(vec2(id,seed*91.)),h2=trimHash(vec2(id+7.,seed*37.));
   float drop=size.y*(.45+.5*h1),wide=.32+.14*h2;
   float body=step(abs(f-.5),wide*(h2>.6&&top>.02?.62:1.))*step(top,drop)*step(.12,h1);
   cover=max(line,body);
   vec3 cloth=h1<.4?vec3(.82,.8,.74):h1<.6?vec3(.62,.16,.12):h1<.8?vec3(.14,.3,.5):vec3(.76,.52,.16);
   return mix(vec3(.25),cloth*(.82+.25*trimNoise(vec2(m.x*60.,seed))),body);
  }
  // A painted board with a pale border and a suggestion of letters.
  vec2 rim=min(m,size-m);
  float edge=step(min(rim.x,rim.y),.006);
  float glyph=step(.32,abs(fract(m.x/.024)-.5)*2.)*step(abs(uv.y-.5),.2)*step(.04,rim.x)*step(.24,trimHash(vec2(floor(m.x/.012),seed)));
  return mix(c,vec3(.86,.74,.48),max(edge,glyph*(1.-smoothstep(.004,.01,px.x))));
 }
`
