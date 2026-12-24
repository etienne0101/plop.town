// Give a style to the buildings inside a glowing outline drawn on the town.
// The outline lives in town coordinates, so it follows the camera. Nothing
// changes until the player applies it, and one undo takes it back.
import {icon} from './hud.js'
import {label} from './labels.js'
import {buildingsIn,styleOf} from './localStyles.js'

// Drop points closer than `gap` and close the shape.
export function outline(points,gap=.12){
 const list=[]
 for(const p of points)if(!list.length||Math.hypot(p.x-list.at(-1).x,p.z-list.at(-1).z)>=gap)list.push({x:p.x,z:p.z})
 while(list.length>2&&Math.hypot(list[0].x-list.at(-1).x,list[0].z-list.at(-1).z)<gap)list.pop()
 let area=0
 for(let k=0;k<list.length;k++){const a=list[k],b=list[(k+1)%list.length];area+=a.x*b.z-b.x*a.z}
 return list.length>2&&Math.abs(area/2)>.05?list:null
}

export function stylePerimeter({root,camp,grid,view,choices,start,apply,closed}){
 const el=document.createElement('div')
 el.className='style-perimeter'
 el.setAttribute('role','dialog');el.setAttribute('aria-label',label('Style by area'))
 el.innerHTML='<canvas tabindex="0" aria-label="'+label('Outline drawing area')+'" aria-describedby="perimeter-help"></canvas><i hidden></i>'+
  '<section><header><b>'+icon('brush',18)+label('Style by area')+'</b><output role="status"></output>'+
  '<button type="button" data-undo>'+icon('undo',17)+'<span>'+label('Undo outline')+'</span></button>'+
  '<button type="button" data-all>'+label('Whole town')+'</button>'+
  '<button type="button" data-ok class="gold">'+label('Apply style')+'</button>'+
  '<button type="button" data-close aria-label="'+label('Close')+'">'+icon('close',17)+'</button></header>'+
  '<p id="perimeter-help">'+label('Circle some buildings, then pick their style. Keyboard: arrows move the view, Space adds a corner, Enter closes the outline.')+'</p>'+
  '<div role="radiogroup" aria-label="'+label('Architecture')+'">'+choices.map(c=>
   '<button type="button" role="radio" data-style="'+c.id+'">'+c.image+'<span>'+c.name+'</span></button>').join('')+'</div></section>'
 root.append(el)
 const $=s=>el.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),aim=$('i'),status=$('output')
 const rings=[],reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let chosen=start,line=null,keyed=false,found=[],last='',frame=0,dirty=true,pointer=null,done=false,born=performance.now()
 const mark=()=>{
  for(const b of el.querySelectorAll('[data-style]')){const on=b.dataset.style===chosen;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1}
 }
 const count=()=>{
  found=rings.length?buildingsIn(camp,grid,rings):[]
  const n=found.length,change=found.filter(i=>styleOf(camp,camp.cells[i])!==chosen).length
  status.textContent=rings.length?n+' '+label(n===1?'building':'buildings'):label('No area yet')
  $('[data-ok]').disabled=!change;$('[data-undo]').disabled=!rings.length&&!line
  dirty=true
 }
 const close=()=>{
  if(done)return
  done=true;cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('keydown',key,true)
  document.body.classList.remove('styling');el.remove();closed()
 }
 const finish=()=>{
  const ring=line&&outline(line)
  line=null;keyed=false;pointer=null
  if(ring)rings.push(ring)
  count()
 }
 // The town keeps the pointer; wheel and keys still move the camera.
 canvas.onpointerdown=e=>{
  if(pointer!=null&&e.pointerId!==pointer){line=null;pointer=null;dirty=true;return}
  if(e.button)return
  e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId)
  const p=view.pick(e.clientX,e.clientY)
  pointer=e.pointerId;line=p?[p]:[];keyed=false;aim.hidden=true;dirty=true
 }
 canvas.onpointermove=e=>{
  if(e.pointerId!==pointer||!line)return
  const p=view.pick(e.clientX,e.clientY),q=line.at(-1)
  if(p&&(!q||Math.hypot(p.x-q.x,p.z-q.z)>.06)&&line.length<1500){line.push(p);dirty=true}
 }
 canvas.onpointerup=e=>{if(e.pointerId===pointer)finish()}
 canvas.onpointercancel=()=>{line=null;pointer=null;dirty=true}
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onwheel=e=>{e.preventDefault();view.wheel(e)}
 el.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.style){chosen=b.dataset.style;mark();count()}
  else if('undo' in b.dataset){if(line)line=null;else rings.pop();count()}
  else if('all' in b.dataset){
   let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9
   for(const k in camp.cells){const l=grid.lots[k];if(l){x0=Math.min(x0,l.x);x1=Math.max(x1,l.x);z0=Math.min(z0,l.z);z1=Math.max(z1,l.z)}}
   if(x1<x0)return
   rings.length=0;rings.push([{x:x0-1,z:z0-1},{x:x1+1,z:z0-1},{x:x1+1,z:z1+1},{x:x0-1,z:z1+1}]);count()
  }else if('ok' in b.dataset){
   if(apply(found,chosen)){rings.length=0;born=performance.now();count()}
  }else if('close' in b.dataset)close()
 }
 function key(e){
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(line){line=null;count()}else close();return}
  const radio=document.activeElement?.closest?.('.style-perimeter [data-style]')
  if(radio&&/^Arrow/.test(e.key)){
   e.preventDefault();e.stopImmediatePropagation()
   const list=[...el.querySelectorAll('[data-style]')],n=list.length
   const b=list[(list.indexOf(radio)+(/Right|Down/.test(e.key)?1:n-1))%n]
   b.click();b.focus();return
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey&&(rings.length||line)){e.preventDefault();e.stopImmediatePropagation();$('[data-undo]').click();return}
  if(document.activeElement!==canvas)return
  if(e.key===' '||e.key==='Enter'){
   e.preventDefault();e.stopImmediatePropagation()
   if(e.key==='Enter'){if(line)finish();return}
   const r=canvas.getBoundingClientRect(),p=view.pick(r.left+r.width/2,r.top+r.height/2)
   if(p){line??=[];line.push(p);keyed=true;aim.hidden=false;count()}
  }
 }
 document.addEventListener('keydown',key,true)
 canvas.onkeydown=e=>{if(/^Arrow/.test(e.key))aim.hidden=false}
 const observer=new ResizeObserver(()=>{dirty=true})
 observer.observe(root)
 const trace=(ring,close=true)=>{
  ring.forEach((p,k)=>{const [x,y]=view.project(p);k?ctx.lineTo(x,y):ctx.moveTo(x,y)})
  if(close)ctx.closePath()
 }
 function paint(now){
  frame=requestAnimationFrame(paint)
  const stamp=view.stamp(),glow=rings.length&&!reduce.matches
  if(!dirty&&stamp===last&&!glow)return
  if(!dirty&&stamp===last&&now-born<50)return
  last=stamp;dirty=false;born=now
  const w=root.clientWidth,h=root.clientHeight,ratio=Math.min(devicePixelRatio,1.5)
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h)
  // Dusk falls outside the outline.
  ctx.fillStyle=rings.length||line?.length>2?'rgba(12,24,52,.5)':'rgba(12,24,52,.2)'
  ctx.fillRect(0,0,w,h)
  ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fillStyle='#000'
  for(const r of rings){ctx.beginPath();trace(r);ctx.fill()}
  if(line?.length>2){ctx.globalAlpha=.7;ctx.beginPath();trace(line);ctx.fill()}
  ctx.restore()
  // Buildings that will change.
  ctx.lineJoin='round'
  ctx.fillStyle='rgba(255,214,110,.2)';ctx.strokeStyle='rgba(255,236,180,.85)';ctx.lineWidth=1.2
  ctx.beginPath()
  for(const i of found)if(styleOf(camp,camp.cells[i])!==chosen)trace(grid.lots[i].corners)
  ctx.fill();ctx.stroke()
  const pulse=glow?.75+.25*Math.sin(now/420):1
  for(const [r,shut] of [...rings.map(r=>[r,true]),...line?.length?[[line,false]]:[]]){
   for(const [width,color] of [[16,'rgba(255,178,46,'+.16*pulse+')'],[8,'rgba(255,206,96,'+.4*pulse+')'],[2.6,'#fff6d8']]){
    ctx.beginPath();trace(r,shut);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
   }
   if(keyed&&!shut)for(const p of r){const [x,y]=view.project(p);ctx.beginPath();ctx.arc(x,y,4,0,7);ctx.fillStyle='#fff6d8';ctx.fill()}
  }
 }
 document.body.classList.add('styling')
 mark();count();frame=requestAnimationFrame(paint)
 canvas.focus({preventScroll:true})
 return {close}
}
