import {Matrix4,Vector3} from 'three'
import {label} from './labels.js'

// Project only when the camera or network changes. Reuse a bounded set of
// badges, including at overview zoom where several spans can overlap.
export function bridgeLabels(root){
 const layer=document.createElement('div')
 layer.className='bridge-labels'
 layer.translate=false
 root.append(layer)
 const spans=[],badges=[],view=new Matrix4(),last=new Matrix4(),v=new Vector3()
 let dirty=true
 function add(deck){
  const p=deck.points[Math.floor(deck.points.length/2)]
  spans.push({x:p.x,y:p.deck+.25,z:p.z,tunnel:deck.tunnel})
 }
 function layout(camera,enabled){
  if(layer.hidden===enabled){layer.hidden=!enabled;dirty=true}
  if(!enabled)return
  if(!dirty&&!spans.length)return
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(!dirty&&view.equals(last))return
  dirty=false;last.copy(view)
  const w=root.clientWidth,h=root.clientHeight
  let count=0
  outer:for(let i=0;i<spans.length&&count<24;i++){
   const p=spans[i]
   v.set(p.x,p.y,p.z).applyMatrix4(view)
   if(Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1)continue
   const x=Math.round((1+v.x)*w/2),y=Math.round((1-v.y)*h/2)-10
   for(let j=0;j<count;j++)if(Math.abs(badges[j].x-x)<38&&Math.abs(badges[j].y-y)<26)continue outer
   let badge=badges[count++]
   if(!badge){
    const node=document.createElement('span')
    layer.append(node)
    badges.push(badge={node})
   }
   const {node}=badge
   if(badge.index!==i||badge.tunnel!==p.tunnel){
    node.textContent=(p.tunnel?'T':'')+(i+1)
    node.setAttribute('aria-label',(p.tunnel?'Tunnel':label('Bridge'))+' '+(i+1))
    badge.index=i;badge.tunnel=p.tunnel
   }
   badge.x=x;badge.y=y
   node.hidden=false
   node.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)'
  }
  for(let i=count;i<badges.length;i++)badges[i].node.hidden=true
 }
 return {add,layout,invalidate(){dirty=true},reset(){spans.length=0;dirty=true},dispose(){layer.remove()}}
}
