import * as T from 'three'

// rock, ground accent, beach, shallows, offshore, slope threshold,
// patch frequency, underwater vegetation, aeolian ripples, frost line (m).
const palettes={
 limestone:[0xd7d2c6,0x709653,0xedd29d,0x58dfcb,0x12469c,.095,.87,.43,0,2600],
 atlantic:[0x808687,0x72924d,0xe0c599,0x50b1a5,0x174263,.14,.74,.22,0,1800],
 ice:[0xa2afbc,0x819375,0xbdbbb3,0x63949a,0x163554,.20,.82,.08,0,760],
 dunes:[0xc28456,0xe4ac66,0xffda94,0x63bdb8,0x22577c,.14,.54,0,1,4000],
 coral:[0xe2d3ae,0x55883b,0xffedbf,0x7bead2,0x116497,.24,1.15,.48,0,3300],
 inland:[0xa5a7a2,0x719b5b,0xeac78c,0x67aba0,0x315e77,.27,.66,.12,0,2400]
}
const families={
 mediterranean:'limestone',tundra:'ice',alpine:'ice',boreal:'ice',montane:'ice',
 desert:'dunes',coldDesert:'dunes',americanDesert:'dunes',semiarid:'dunes',
 island:'coral',subtropical:'coral',rainforest:'coral',monsoon:'coral',cloudforest:'coral'
}
export function surfaceUniforms(camp,scape){
 const key=/^FR-(22|29|35|56)$/.test(camp.code)?'atlantic':families[scape.id]||'inland'
 const [rock,accent,beach,lagoon,deep,slope,scale,grass,ripple,line]=palettes[key]
 const color=n=>({value:new T.Color(n)})
 return {bedrock:color(rock),scrub:color(accent),sandTone:color(beach),lagoon:color(lagoon),offshore:color(deep),
  geology:{value:new T.Vector4(slope,scale,grass,ripple)},
  heights:{value:new T.Vector2(camp.field.h[camp.site.anchor],key==='ice'?scape.line+770:Math.min(line,scape.line+250))}}
}

export const surfaceGLSL=`
 uniform vec3 bedrock,scrub,sandTone,lagoon,offshore;
 uniform vec4 geology;
 uniform vec2 heights;
 float lakeMask=0.;
 float fieldNoise(vec2 p){
  vec2 i=floor(p),a=fract(p);
  a=a*a*(3.-2.*a);
  return mix(mix(hashLot(i),hashLot(i+vec2(1,0)),a.x),
             mix(hashLot(i+vec2(0,1)),hashLot(i+1.),a.x),a.y);
 }
 #ifdef ROCK_FACES
 float rockDepth=0.;
 #endif
 vec3 landscapeColor(vec3 base,vec3 point,vec2 shoreRG,float grain,float lod,float grade){
  vec2 q=point.xz;
  float meters=point.y*12.5+heights.x;
  float patchiness=fieldNoise(q*geology.y*.54);
  float grit=lod>0.?mix(.5,fieldNoise(q*3.7+patchiness),lod):.5;
  float fleck=patchiness-.5+.35*(grit-.5);
  float footprint=length(fwidth(q));
  float blades=(1.-smoothstep(.003,.014,footprint))*lod;
  float greenCover=0.;
  if(plot>=0.){
   // Vary the soil edge within the survey cell, never the navigable mask.
   vec2 jitter=vec2(fleck,fieldNoise(q*.85+11.)-.5);
   vec4 cover=texture2D(earth,(q+.52*jitter)/145.+.5);
   base=cover.rgb;
   greenCover=cover.a;
  }
  float inland=1.-smoothstep(.12,.4,shoreRG.g);
  float tide=shoreRG.r+mix(.05,.012,inland)*fleck;
  float aa=min(.15,.55*fwidth(tide));
  float exposure=grade+.078*fleck+.06*smoothstep(heights.y-500.,heights.y,meters);
  float cliff=smoothstep(geology.x*.82,geology.x*2.05,exposure);
  float layer=meters*.13+q.x*.18+fleck*2.1;
  float fade=1.-smoothstep(.12,.55,fwidth(layer));
  float seam=1.-smoothstep(.018,.10,abs(fract(layer)-.5));
  float cracks=(1.-smoothstep(.005,.036,abs(grit-.42)))*smoothstep(.32,.72,patchiness);
  vec3 stone=bedrock*(.94+.18*fleck+.14*grain-.095*seam*fade-.14*cracks*lod);
  #ifdef ROCK_FACES
   float face=smoothstep(.34,.62,grade)*(1.-smoothstep(.22,.48,tide));
   if(face>0.){
    // Sheared faults run down the face. Broad mineral bands follow the
    // elevation and keep the same folds as the sculpted mesh.
    vec2 strata=vec2(q.x+.63*q.y+.24*point.y,point.y-.29*q.y);
    float fold=fieldNoise(strata*vec2(.47,.21)+.16*patchiness);
    float fault=abs(fieldNoise(strata*vec2(1.52,.41)+.55*fold+.14*fleck)-.48);
    float plate=fieldNoise(strata*vec2(.86,1.14)+.9*fold);
    float fissure=1.-smoothstep(.015,.115,fault);
    float strataShade=smoothstep(.28,.36,plate)-smoothstep(.57,.69,plate);
    stone*=mix(1.,.42+.64*fold+.41*fault+.21*strataShade-.22*fissure,face);
    rockDepth=face*(.24*fold+.092*fault+.064*plate-.018*fissure+.008*strataShade);
   }
  #endif
  vec3 soil=mix(base,scrub,.43*smoothstep(-.25,.33,fleck));
  soil*=1.+.21*fleck+lod*(.055*grain+.105*(grit-.5));
  // Broad meadows: mown and lush tones, then drifts of small flowers.
  float sweep=fieldNoise(q*.31+vec2(7.,19.));
  if(greenCover>.05){
   // Real meadows are duller than paint. Dry rises turn to straw, hollows
   // stay lush, over a few hundred metres at a time.
   float broad=.62*fieldNoise(q*.052+vec2(3.,41.))+.38*fieldNoise(q*.16+vec2(23.,5.));
   soil=mix(vec3(dot(soil,vec3(.3,.59,.11))),soil,1.-.24*greenCover);
   soil*=mix(vec3(1.),mix(vec3(.74,.86,.80),vec3(1.20,1.04,.76),smoothstep(.3,.7,broad)),greenCover*.9);
   soil*=mix(vec3(1.),mix(vec3(.9,.97,.86),vec3(1.1,1.06,.9),smoothstep(.25,.75,sweep)),greenCover*.8);
   float drift=smoothstep(.56,.74,fieldNoise(q*.62+sweep*3.))*blades*greenCover;
   if(drift>0.){
    vec2 cell=q*8.5,id=floor(cell);
    float pick=hashLot(id);
    vec2 v=fract(cell)-.5-.6*(fract(pick*vec2(31.,57.))-.5);
    float petal=1.-smoothstep(.07,.13+footprint*9.,length(v));
    float tone=fract(pick*91.);
    vec3 flower=tone<.4?vec3(.93,.9,.78):tone<.7?vec3(.9,.72,.2):tone<.87?vec3(.55,.42,.75):vec3(.8,.25,.2);
    soil=mix(soil,flower,petal*drift*step(.62,pick)*.85);
   }
  }else if(tide<.3&&geology.w==0.)soil*=.93+.14*sweep;
  if(blades>0.&&greenCover>.05){
   // Soft, irregular pairs of grass blades. Their roots stay in world space.
   vec2 uv=mat2(18.,9.,-7.,15.)*q+vec2(grit,patchiness)*2.;
   float n=hashLot(floor(uv));
   vec2 p=fract(uv)-.5-.43*(fract(n*vec2(17.,43.))-.5);
   vec2 away=q-cursor.xy;
   float brush=cursor.z==1.?1.-smoothstep(.08,.68,dot(away,away)):0.;
   p.x+=p.y*(.74*(n-.5)-.72*brush*away.x);
   p.y*=1.+.54*brush;
   float blade=abs(abs(p.x)-(.058+.22*p.y));
   float cut=1.-smoothstep(.012,.073+footprint*6.,blade);
   cut*=1.-smoothstep(.11,.32,abs(p.y));
   soil*=1.+greenCover*blades*((.09+.13*n)*cut*(2.*smoothstep(-.13,.02,p.y)-1.)-.012*brush);
  }
  // Wind ripples bend, fork and fade from one patch to the next.
  if(geology.w>0. && lod>0.)soil*=1.+(.02+.062*sweep)*sin(dot(q,mix(vec2(13.,26.),vec2(21.,18.),smoothstep(.3,.7,sweep)))+patchiness*9.+sweep*5.)*lod;
  vec3 sand=sandTone*(.92+.2*fleck+.13*grain);
  // Flat banks carry a long apron of sand. On a headland it shrinks
  // to a narrow wet line, exposing stratified stone above the water.
  float beach=smoothstep(.04,.34,tide)*(1.-smoothstep(.085,.33,exposure))*(1.-inland);
  sand*=1.-.18*smoothstep(.31,.49,tide);
  soil=mix(soil,sand,beach);
  soil=mix(soil,stone,cliff*(1.-beach)*.94);
  // A river keeps its grass down to a lip of damp earth. Gravel gathers on
  // the inside of a few bends.
  if(inland>0.&&tide>.3){
   float bar=smoothstep(.56,.74,fieldNoise(q*.33+9.))*smoothstep(.36,.46,tide+.05*(grit-.5));
   soil=mix(soil,sandTone*(.68+.3*grit),bar*inland*.8*(1.-cliff));
   soil=mix(soil,mix(soil*.52,bedrock*.42,.3),inland*smoothstep(.44,.492,tide)*.85);
  }
  // Slivers of gravel set into the slope. Vary the centre and axes in
  // each patch, shading the lower edge without adding geometry.
  if(lod>0.&&tide<.52){
   vec2 st=q*vec2(11.,14.)+vec2(grit,patchiness);
   float r=hashLot(floor(st));
   vec2 v=fract(st)-.28-.44*fract(vec2(37.2,71.3)*r);
   v.x+=v.y*(r-.5);
   float gritZone=smoothstep(.34,.70,grit+.17*cliff+.13*beach);
   float pebble=1.-smoothstep(.08,.245,length(v*vec2(.88,1.27)));
   float pick=smoothstep(.94,1.,r+.095*gritZone);
   vec3 chip=mix(soil,bedrock,.36+.45*cliff)*(.71+.11*r-2.2*v.y);
   soil=mix(soil,chip,lod*pebble*pick*.77*smoothstep(.14,.76,gritZone+cliff));
  }
  float snowpack=smoothstep(heights.y-130.,heights.y+120.,meters+fleck*120.);
  soil=mix(soil,vec3(.8,.88,.94),.87*snowpack*(1.-smoothstep(.46,.79,grade+.15*fleck)));
  #ifdef ICE_FIELDS
   float stream=q.x+.48*sin(q.y*.47)+.12*grit;
   float rift=abs(fieldNoise(vec2(.79*stream,2.1*q.y)+.67*patchiness)-.5);
   float blueIce=(1.-smoothstep(.0,.086,rift))*lod*smoothstep(.29,.7,patchiness)*.68+.48*grade;
   vec3 glacier=mix(vec3(.76,.91,.98),vec3(.14,.47,.66),min(1.,blueIce))*(.94+.12*fleck);
   float cover=smoothstep(.08,.85,iceFraction+.35*fleck);
   soil=mix(soil,glacier,cover);
   #ifdef ROCK_FACES
    rockDepth=mix(rockDepth,-.018*blueIce,cover);
   #endif
  #endif
  if(tide>.27){
   float sea=smoothstep(.12,.48,shoreRG.g);
   float depth=clamp((shoreRG.g*255.-128.)/127.,0.,1.);
   float d=clamp(depth+.082*fleck,0.,1.);
   float meadow=smoothstep(.1,.3,d)*(1.-smoothstep(.45,.75,d))*smoothstep(.01,.29,fleck);
   vec3 blue=mix(lagoon,offshore,smoothstep(.015,.86,d));
   blue=mix(blue,vec3(.018,.14,.086),geology.z*meadow);
   // Simulate light transmitted from sand without a second transparent surface.
   blue=mix(blue,sand,.30*(1.-smoothstep(.0,.23,d)));
   // Sandbanks drawn out by the current, never in a regular row.
   float bank=fieldNoise(q*vec2(.21,.34)+1.7*fieldNoise(q*.13+5.));
   bank=smoothstep(.55,.78,bank+.12*fleck)*(1.-smoothstep(.12,.46,d))*smoothstep(.5,.62,tide);
   blue=mix(blue,mix(lagoon,sand,.72),bank*.7);
   vec3 channel=mix(vec3(.168,.459,.405),seaColor,smoothstep(.45,.94,tide));
  channel=mix(mix(channel,mix(sandTone,bedrock,.5)*.62,.62),channel,smoothstep(.498,.58,tide));
   channel*=1.-.2*smoothstep(.62,1.,tide);
  // Water never climbs a rock face: steep banks stay stone.
   vec3 water=mix(channel,blue,sea);
   water=mix(water,stone*vec3(.8,.72,.63),smoothstep(.4,.62,grade));
   float covered=mix(smoothstep(.45-aa,.53+aa,tide),smoothstep(.492-aa,.504+aa,tide),inland);
   soil=mix(soil,water,covered);
   // Steep banks and frozen reaches do not mirror anything.
   lakeMask=covered*(1.-smoothstep(.3,.5,grade));
  }
  return soil;
 }
`
