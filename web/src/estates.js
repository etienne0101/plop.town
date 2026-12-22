// All pieces use the same instanced shapes and local basis as the house.
export function archway(put,x,z,base,axis,wall,stone,light,trim,open,levels=1,family=''){
 const extra=(levels-1)*.5
 const turn=axis?0:Math.PI/2
 function part(a,b,y,w,h,d,c,roll=0){
  put(0,x+(axis?a:b),base+y,z+(axis?b:-a),w,h,d,c,turn,roll)
 }
 for(const s of [-1,1]){
  part(.406*s,0,0,.188,.5+extra,1,wall)
  for(const end of open){
   part(.356*s,.515*end,0,.081,extra+.235,.056,light)
   part(.356*s,.523*end,extra+.205,.127,.058,.082,stone)
  }
  part(.41*s,0,extra+.226,.233,.052,1.03,light)
 }
 base+=extra
 // The inner edge of the stone ring follows the elliptical vault.
 const horseshoe=family==='maghreb',round=family==='med'
 const sweep=horseshoe?.52:0,count=horseshoe?15:11
 if(family)for(const end of open){
  part(0,end*.544,.453,1,.045,.097,trim)
  for(const s of [-1,1]){
   part(.411*s,end*.542,-extra,.074,extra+.193,.089,light)
   part(.411*s,end*.542,.185,.132,.062,.119,round?light:trim)
  }
 }
 const step=(Math.PI+2*sweep)/count,ry=horseshoe?.147:round?.229:.189
 for(let k=0;k<count;k++){
  const t=(k+.5)*step-sweep,a=.344*Math.cos(t),y=(horseshoe?.30:round?.22:.258)+ry*Math.sin(t)
  const roll=Math.atan2(-ry*Math.cos(t),.344*Math.sin(t))
  const w=step*1.075*Math.hypot(.344*Math.sin(t),ry*Math.cos(t))
  part(a,0,y-.048,w,.096,1,k%2?stone:wall,roll)
  const high=.5-y
  part(a,0,y,w*1.05,high,1,wall)
  for(const s of open)part(a,s*.514,y-.057,w*1.01,k===(count>>1)?.132:.109,.041,k===(count>>1)?trim:k%2?horseshoe?0xae5536:round?0xd19a67:stone:light,roll)
 }
}

export function turret(put,x,z,y,tiles,wall,trim,parapet,seed,form=0,pitch=.45,raised=false){
 const part=(shape,b,w,h,c)=>put(shape,x,y+b,z,w,h,w,c)
 const gold=0xe5ae4c
 part(0,0,1.064,.074,trim)
 part(6,.068,.946,.315,wall)
 for(let j=0;j<8;j++){
  const a=j*Math.PI/4
  put(0,x+.471*Math.sin(a),y+.124,z+.471*Math.cos(a),.094,.182,.021,0x263336,a)
 }
 part(6,.368,1.02,.056,trim)
 if(raised)part(3,.328,1.084,.052,tiles)
 if(parapet||form===4&&pitch<.36){
  part(6,.412,.97,.042,tiles)
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6
   put(0,x+.444*Math.sin(a),y+.424,z+.444*Math.cos(a),.135,.13,.118,wall,a)
  }
  part(6,.454,.028,.66,trim)
  put(0,x+.16,y+.897,z,.32,.193,.026,0x9c2938)
  part(5,1.096,.064,.064,gold)
 }else{
  const h=.17+pitch*(1.03+seed*.53)
  const bell=form===2||form===5
  if(bell){
   part(3,.42,1.24,h*.58,tiles)
   part(6,.407+h*.50,.48,h*.35,wall)
   part(6,.407+h*.78,.55,.04,trim)
   part(form===2?19:1,.407+h*.81,.68,h*.56,tiles)
  }else if(form===3){
   part(8,.42,1.62,h*.52,tiles)
   part(1,.42+h*.51,.72,h*.44,tiles)
  }else if(form===4){
   part(19,.42,1.24,h*.6,tiles)
   part(19,.42+h*.2,.72,h*.86,tiles)
  }else part(form===1?1:19,.42,form===1?1.1:1.24,h,tiles)
  const tip=.407+h*(bell?1.32:form===4?1.05:.93)
  part(6,tip,.032,.185,trim)
  part(5,tip+.155,.081,.096,gold)
  if(form===1||form===5)put(0,x+.11,y+tip+.06,z,.22,.075,.018,trim)
 }
}

export function bartizan(put,x,z,y,h,tiles,wall,trim,form=0,pitch=.45){
 const part=(shape,b,w,t,c)=>put(shape,x,y+b,z,w,t,w,c)
 part(6,0,.326,h+.2,wall)
 for(const level of [.018,h-.061,h+.156])part(6,level,.364,.059,trim)
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3
  put(0,x+.162*Math.sin(a),y+h+.015,z+.162*Math.cos(a),.047,.118,.02,0x2f3334,a)
 }
 const rise=.095+pitch*(.5+.1*(form%3))
 part([1,3,5].includes(form)?1:19,h+.214,.47,rise,tiles)
 part(5,h+.192+rise,.058,.086,0xe9b758)
}
