import {activeTrips,along} from './fleet.js'

// Keep moving symbols out of the tile renderer. The map can stay idle
// while the compositor moves a bounded pool of small, shared SVG sprites.
export function sailboats(map){
 const host=map.getContainer(),layer=document.createElement('div')
 layer.className='sailboats'
 layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden'
 map.getCanvas().after(layer)
 const pool=[],reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let game,frame=0,last=0,trips=[],previous,day,dirty=true
 const nearby=()=>game&&!host.hidden&&!document.hidden&&map.getZoom()>10.5
 function draw(now){
  frame=0
  if(!nearby()){layer.hidden=true;return}
  if(!reduced.matches&&trips.length)frame=requestAnimationFrame(draw)
  if(now-last<32)return
  last=now
  const zoom=map.getZoom(),size=Math.min(59,31+(zoom-10.5)*6)
  const w=host.clientWidth,h=host.clientHeight
  layer.style.opacity=Math.min(1,(zoom-10.5)*1.5)
  let used=0
  for(const trip of trips){
   const t=(trip.offset+(reduced.matches?0:now/trip.duration))%1
   const {at,bearing}=along(trip.path,t,trip.reverse)
   const {x,y}=map.project(at)
   if(x<-size||y<-size||x>w+size||y>h+size)continue
   let alpha=Math.min(1,t*24,(1-t)*24)
   for(let i=0;i<used;i++){
    const prev=pool[i]
    alpha=Math.min(alpha,(Math.hypot(prev.x-x,prev.y-y)/size-.44)*4)
   }
   if(alpha<=0)continue
   if(!pool[used]){
    const el=document.createElement('img')
    el.alt='';el.src='/sloop.svg'
    el.style.cssText='position:absolute;left:0;top:0;width:80px;height:124px;transform-origin:40px 40px'
    layer.append(el);pool.push({el})
   }
   const sprite=pool[used++],style=sprite.el.style
   sprite.x=x;sprite.y=y
   style.display='block';style.opacity=alpha
   style.transform='translate3d('+(x-40)+'px,'+(y-40)+'px,0) rotate('+bearing+'deg) scale('+size/80+')'
   if(used===48)break
  }
  for(let i=used;i<pool.length;i++)pool[i].el.style.display='none'
 }
 function refresh(){
  cancelAnimationFrame(frame)
  layer.hidden=!nearby()
  if(layer.hidden)return
  const g=game()
  if(dirty||g!==previous||day!==g?.day){
   // Give each channel a turn before a busy one fills the sprite pool.
   trips=g?activeTrips(g).sort((a,b)=>a.rank-b.rank):[]
   previous=g;day=g?.day;dirty=false
  }
  last=-100
  draw(performance.now())
 }
 const observer=new MutationObserver(refresh)
 observer.observe(host,{attributes:true,attributeFilter:['hidden']})
 map.on('move',refresh);map.on('resize',refresh)
 document.addEventListener('visibilitychange',refresh)
 reduced.addEventListener('change',refresh)
 return {
  fleet(source){game=source;dirty=true;refresh()},
  changed(){dirty=true;refresh()},
  dispose(){
   cancelAnimationFrame(frame);observer.disconnect()
   document.removeEventListener('visibilitychange',refresh)
   reduced.removeEventListener('change',refresh)
   map.off('move',refresh);map.off('resize',refresh);layer.remove()
  }
 }
}
