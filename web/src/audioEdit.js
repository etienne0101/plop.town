// All boundaries are sample indices into the decoded recording. Keep only
// ranges in the undo stack, so a split costs no additional PCM storage.
export function pieces(ranges,from,to,action){
 const next=[]
 for(const [a,b] of ranges){
  if(action==='keep'){
   if(a<to&&b>from)next.push([Math.max(a,from),Math.min(b,to)])
  }else if(b<=from||a>=to)next.push([a,b])
  else{
   if(a<from)next.push([a,from])
   if(b>to)next.push([to,b])
  }
 }
 return next
}

export function assemble(ctx,input,ranges){
 const spans=[]
 for(const [a,b] of ranges){
  if(spans.at(-1)?.[1]===a)spans.at(-1)[1]=b
  else spans.push([a,b])
 }
 const length=spans.reduce((n,[a,b])=>n+b-a,0)
 if(length===input.length)return input
 const out=ctx.createBuffer(input.numberOfChannels,length,input.sampleRate)
 for(let c=0;c<input.numberOfChannels;c++){
  const src=input.getChannelData(c),dst=out.getChannelData(c)
  let offset=0
  for(const [a,b] of spans){
   dst.set(src.subarray(a,b),offset)
   // Soften the new edges to avoid a click without shifting the timing.
   const fade=Math.min(Math.floor((b-a)/2),Math.round(input.sampleRate*.004))
   for(let i=0;i<fade;i++){
    if(a)dst[offset+i]*=i/fade
    if(b<input.length)dst[offset+b-a-1-i]*=i/fade
   }
   offset+=b-a
  }
 }
 return out
}

export function timeline(host,input,t,change,preview){
 const rate=input.sampleRate,end=input.length,history=[]
 let ranges=[[0,end]],a=0,b=end,cursor=Math.floor(end/2)
 const sec=n=>(n/rate).toFixed(3)
 host.innerHTML=`<div class="tape-title"><strong></strong><span></span></div>
 <div class="tape"><canvas width="1280" height="184"></canvas><b hidden></b><i></i><i></i><i></i></div>
 <div class="tape-ends"><label>${t('Début','Start')} <input type="number" step=".001" min="0" max="${sec(end)}"></label>
 <label>${t('Fin','End')} <input type="number" step=".001" min="0" max="${sec(end)}"></label></div>
 <div class="segments"></div>
 <div class="cloud-row">${[['split',t('✂ Scinder','✂ Split')],['keep',t('Rogner','Trim')],['cut',t('Supprimer','Remove')],['listen',t('Écouter la sélection','Play selection')],['undo',t('Annuler','Undo')],['reset',t('Rétablir l’original','Restore original')]].map(([act,name])=>'<button type="button" data-edit="'+act+'">'+name+'</button>').join('')}</div>
 <small>${t('Déplacez les poignées pour rogner le son. Pour retirer un passage, faites glisser le doigt dessus puis touchez Supprimer.','Drag the handles to trim the recording. To remove a passage, drag across it and tap Remove.')}</small>`
 const $=q=>host.querySelector(q),tape=$('.tape'),canvas=$('canvas'),ctx=canvas.getContext('2d')
 const fields=[...host.querySelectorAll('input')],handles=[...host.querySelectorAll('i')]
 const width=canvas.width,height=canvas.height,peaks=new Float32Array(width)
 for(let c=0;c<input.numberOfChannels;c++){
  const data=input.getChannelData(c)
  for(let i=0;i<end;i++){
   const x=Math.floor(width*i/end)
   peaks[x]=Math.max(peaks[x],Math.abs(data[i]))
  }
 }
 const amp=height*.45/Math.max(.00001,...peaks)
 function render(){
  ctx.fillStyle='#e2e9f5';ctx.fillRect(0,0,width,height)
  for(const [l,h] of ranges){
   ctx.fillStyle='#c5e6ff';ctx.fillRect(l/end*width,0,(h-l)/end*width,height)
   ctx.fillStyle='#2255b6';ctx.fillRect(l/end*width,0,3,height)
   if(h>a&&l<b){
    ctx.fillStyle='#69c9ef'
    ctx.fillRect(Math.max(l,a)/end*width,0,(Math.min(h,b)-Math.max(l,a))/end*width,height)
   }
  }
  ctx.fillStyle='#123675'
  for(let i=0;i<width;i++){
   const y=1+amp*peaks[i];ctx.fillRect(i,height/2-y,1,2*y)
  }
  let edge=0
  ctx.fillStyle='#eef3f8bc'
  for(const [l,h] of ranges){
   ctx.fillRect(edge/end*width,0,(l-edge)/end*width,height)
   edge=h
  }
  ctx.fillRect(edge/end*width,0,(end-edge)/end*width,height)
  ;[a,b,cursor].forEach((value,i)=>{
   handles[i].style.left=100*value/end+'%'
   if(i<2)fields[i].value=sec(value)
   else $('.tape-title strong').textContent=sec(value)+' s'
  })
  const n=ranges.reduce((v,[l,h])=>v+h-l,0)
  $('.tape-title span').textContent=sec(n)+' s / '+sec(end)+' s'
  const selected=pieces(ranges,a,b,'keep').reduce((v,[l,h])=>v+h-l,0)
  $('[data-edit=split]').disabled=!ranges.some(([l,h])=>l<cursor&&cursor<h)
  $('[data-edit=cut]').disabled=!selected||selected===n
  $('[data-edit=keep]').disabled=!selected||selected===n&&(ranges.length!==1||a===ranges[0][0]&&b===ranges[0][1])
  $('[data-edit=listen]').disabled=!selected
  $('[data-edit=undo]').disabled=!history.length
  $('[data-edit=reset]').disabled=ranges.length===1&&n===end
 }
 function segments(){
  const list=$('.segments')
  list.replaceChildren()
  if(ranges.length===1)return
  for(const [l,h] of ranges){
   const chip=document.createElement('button')
   chip.type='button';chip.textContent=sec(l)+' → '+sec(h)+' s'
   chip.onclick=()=>{a=l;b=h;cursor=Math.floor((l+h)/2);render()}
   list.append(chip)
  }
 }
 const sample=e=>{
  const rect=tape.getBoundingClientRect()
  return Math.round(Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))*end)
 }
 let drag
 tape.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  tape.setPointerCapture(e.pointerId)
  const start=sample(e),limit=12/tape.clientWidth*end
  const handle=Math.abs(start-a)<limit?0:Math.abs(start-b)<limit?1:2
  drag={start,handle}
  if(handle===2){cursor=start;render()}
 }
 tape.onpointermove=e=>{
  if(!drag||!tape.hasPointerCapture(e.pointerId))return
  const x=sample(e),{start,handle}=drag
  if(handle===0)a=Math.min(x,b-1)
  if(handle===1)b=Math.max(x,a+1)
  if(handle===2&&x!==start){
   a=Math.min(start,x);b=Math.max(start,x);cursor=x
  }
  render()
 }
 function trim(){
  if(!$('[data-edit=keep]').disabled)$('[data-edit=keep]').click()
 }
 tape.onlostpointercapture=()=>{
  if(drag?.handle<2)trim()
  drag=null
 }
 fields.forEach((el,i)=>el.onchange=()=>{
  const x=Math.max(0,Math.min(end,Math.round(+el.value*rate)))
  if(i===0)a=Math.min(x,b-1)
  if(i===1)b=Math.max(x,a+1)
  if(i===2)cursor=x
  render();trim()
 })
 for(const btn of host.querySelectorAll('[data-edit]'))btn.onclick=()=>{
  const action=btn.dataset.edit
  if(action==='listen')return preview(pieces(ranges,a,b,'keep'))
  if(action==='undo')({ranges,a,b,cursor}=history.pop())
  else{
   history.push({ranges,a,b,cursor})
   if(history.length>60)history.shift()
   if(action==='keep'&&ranges.length===1)ranges=[[a,b]]
   else if(action==='reset')ranges=[[0,end]]
   else if(action==='split')ranges=pieces(ranges,cursor,cursor,'cut')
   else ranges=pieces(ranges,a,b,action)
   a=ranges[0][0];b=ranges.at(-1)[1]
   if(action!=='split')cursor=Math.floor((a+b)/2)
  }
  segments();render();if(action!=='split')change(ranges)
 }
 render()
 return (duration,selection=ranges)=>{
  const marker=$('.tape b')
  if(!marker)return
  let offset=0
  const frames=[]
  for(const [l,h] of selection){
   frames.push({left:l/end*100+'%',offset:offset/(duration*rate)})
   offset+=h-l
   frames.push({left:h/end*100+'%',offset:Math.min(1,offset/(duration*rate))})
  }
  marker.hidden=false
  const move=marker.animate(frames,duration*1000)
  return ()=>{move.cancel();marker.hidden=true}
 }
}
