// Each facade uses the same batched planes, boxes and lit panes as the
// regional presets. Heights are relative to the base of the storey.
export function customFacade(style,at,door,shop=false){
 const {trim,frames,thickness:t,lintel,lintelColor,windows,doorType,doorWidth}=style
 const finish={log:1,board:2,brick:3,stone:4}[style.kind]
 if(finish)at(15,0,.012,1,.476,finish,style.wall,.51)
 const bar=(a,b,w,h,c,z=.53,depth=.028,roll=0)=>at(0,a,b,w,h,depth,c,z,roll)
 bar(0,.466,1,.034,trim,.518,.066)
 if(style.kind==='frame'){
  for(const side of [-1,1]){
   bar(side*.469,0,.047,.47,trim)
   bar(side*.375,.29,.33,.03,trim,.52,.03,side*1.14)
  }
  bar(0,0,1,.031,trim)
 }
 function head(x,y,w){
  if(lintel==='plain')return
  const c=lintel==='timber'?trim:lintelColor
  if(lintel==='pediment')at(4,x,y,w+.06,t+.02,.095,c,.548)
  else bar(x,y,w+.064,t,c,.55,.089)
 }
 if(door){
  const w=doorWidth,arch=doorType==='arched',h=arch?.275:.37
  bar(0,0,w+t*1.4,h+t*.55,trim,.541,.065)
  if(arch){
   const height=Math.min(.205,w)
   at(7,0,h-height*.5,w+t*1.4,height,.071,trim,.543)
   at(2,0,h-height*.42,w,height*.84,.035,style.door,.572)
  }
  bar(0,0,w,h,style.door,.576)
  if(doorType==='glass')at(15,0,.125,w*.78,.205,.125,frames,.595)
  if(doorType==='double')bar(0,0,.014,h,trim,.597)
  if(doorType==='panel')for(const y of [.04,.2])bar(0,y,w*.74,.123,trim,.593,.013)
  bar(w*.33,.144,.019,.04,0xf4c474,.606)
  if(!arch)head(0,h+t*.55,w+t)
  bar(0,-.012,w+.085,.03,lintelColor,.593,.18)
  if(shop){
   const projecting=shop.terrace||shop.jobs===2&&!shop.prestige
   const color=shop.discreet?trim:shop.color
   bar(0,.434,.86,.035,color,projecting?.663:.6,projecting?.332:.16)
   if(projecting)for(let k=-2;k<=2;k++)bar(k*.168,.403,.168,.042,k%2?lintelColor:color,.823,.036)
   if(shop.prestige)for(const side of [-1,1])bar(side*.36,0,.052,.435,lintelColor,.55,.087)
  }
  return
 }
 const wide=windows==='wide',w=style.width*(wide?1.85:1)
 const h=Math.min(.335,style.height*(windows==='tall'?1.22:1)),sill=.25-h/2
 const pane=windows==='classic'?.025:windows==='sliding'||wide?.25:.125
 for(const x of wide?[0]:[-.223,.223]){
  at(15,x,sill,w,h,pane,frames,.54)
  bar(x,sill-.024,w+.045,.023,lintelColor,.54,.091)
  head(x,sill+h,w)
  if(style.shutters)for(const sign of [-1,1]){
   const shutter=Math.min(.094,(wide?.82:.41)-w)
   bar(x+sign*(w+shutter+.008)/2,sill,shutter,h,trim,.535)
  }
 }
}
