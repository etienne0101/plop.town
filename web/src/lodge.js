// Timber homes of the North American west coast and mountains. This is an
// artistic interpretation of cedar and post-and-beam lodges: deep verges,
// glazed or trussed gables, fieldstone bases. Not a survey of real houses.
const pick=(k,n)=>(Math.imul(k+61,0x9e3779b1)>>>16)%n
export const lodgeKind=lead=>pick(lead,4)

// Draws one gable end. u,v points outwards, pitch is the ridge height.
// The four compositions never put a cross in the triangle.
export function lodgeGable(put,x,z,top,u,v,pitch,type,wall,trim,tiles){
 const turn=Math.atan2(u,v),slope=Math.atan2(pitch,.5),run=Math.hypot(.5,pitch)
 const at=(shape,a,b,w,h,d,c,out=.52,roll=0)=>put(shape,x+out*u+a*v,top+b,z+out*v-a*u,w,h,d,c,turn,roll)
 const beam=(a,b,len,c,out,roll)=>at(0,a,b-.019,len,.038,.05,c,out,roll)
 // Verge deep enough to throw a shadow on the wall, on exposed purlins.
 for(const s of [-1,1]){
  at(0,s*.26,pitch*.48-.004,run+.13,.034,.2,tiles,.575,-s*slope)
  beam(s*.25,pitch*.48-.022,run+.07,trim,.655,-s*slope)
  at(0,s*.40,pitch*.2-.075,.045,.05,.17,trim,.575)
 }
 at(0,0,pitch-.075,.05,.06,.17,trim,.575)
 if(pitch<.2)return
 if(type===0){
  // A glazed prow behind a king post and two struts.
  at(4,0,.035,.86,pitch*.84,.03,trim,.51)
  at(4,0,.052,.76,pitch*.73,.03,0x49707c,.52)
  at(4,0,.052,.36,pitch*.35,.03,0xf1c77c,.524)
  beam(0,pitch*.42,pitch*.74,trim,.55,Math.PI/2)
  for(const s of [-1,1])beam(s*.14,pitch*.27,.33,trim,.55,s*.82)
 }else if(type===1){
  // Shingled gable, one low picture window under a small canopy.
  for(let k=1;k<4;k++)at(0,0,pitch*k*.2,.88*(1-k*.2),.012,.02,trim,.507)
  at(0,0,.035,.42,pitch*.42,.03,trim,.512)
  for(const s of [-1,1])at(0,s*.097,.052,.17,pitch*.34,.02,0x49707c,.53)
  at(0,0,.045+pitch*.42,.5,.026,.12,tiles,.56)
 }else if(type===2){
  // Queen post truss carried in front of plain boards.
  beam(0,.05,.96,trim,.6,0)
  beam(0,pitch*.52,.5,trim,.6,0)
  for(const s of [-1,1])beam(s*.17,pitch*.29,pitch*.5,trim,.6,Math.PI/2)
  at(0,0,.075,.26,pitch*.36,.02,trim,.512)
  at(0,0,.09,.215,pitch*.36-.03,.02,0x49707c,.525)
 }else{
  // Fieldstone flue climbing the gable between two slim lights.
  const h=pitch+.21
  for(let k=0;k<7;k++)at(0,(k%2-.5)*.022,k*h/7,.215+k%3*.014,h/7+.006,.17,[0x918d84,0x7e7b75,0xa39c8d][k%3],.55)
  at(0,0,h,.27,.04,.23,0x6c6a66,.55)
  for(const s of [-1,1]){
   at(0,s*.215,.035,.105,pitch*.36,.03,trim,.512)
   at(0,s*.215,.05,.07,pitch*.36-.03,.02,0x49707c,.528)
  }
  return true
 }
}
// A small attic light for every other gabled family, one per property.
export function atticLight(put,x,z,top,u,v,pitch,seed,trim,pale){
 const turn=Math.atan2(u,v)
 const at=(shape,a,b,w,h,d,c,out,roll=0)=>put(shape,x+out*u+a*v,top+b,z+out*v-a*u,w,h,d,c,turn,roll)
 const type=pick(seed,4),t=Math.min(.24,pitch*.46)
 if(type===0){
  at(7,0,pitch*.2,t*.86,t*.86,.16,pale,.513)
  at(2,0,pitch*.2+t*.09,t*.68,t*.68,.03,0x2b414b,.512)
 }else if(type===1){
  at(18,0,.045,t*.86,t+.03,.02,pale,.513)
  at(18,0,.058,t*.64,t-.005,.02,0x2b414b,.52)
  at(0,0,.034,t+.03,.02,.05,pale,.52)
 }else if(type===2){
  at(15,0,.05,t*.82,t,.025,trim,.513)
  at(0,0,.036,t+.03,.02,.05,pale,.52)
 }else for(let k=0;k<4;k++)at(0,0,.06+k*t*.24,t*(1-k*.16),t*.13,.03,trim,.512)
}
