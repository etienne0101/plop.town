import {heading,distance,mix,move} from './stroke.js'

// Cross section from the pavement inwards. Two earth banks flank a
// narrow shaded channel. The clipped hedge grows on the higher bank.
export function plotBorder({a,b,gate,i,level},sample,color,emit){
 const t=heading(a,b),len=distance(a,b),normal=t+Math.PI/2
 const at=(u,v)=>move(mix(a,b,u),normal,v)
 const vertex=(p,h)=>emit(p.x,(level??sample(p.x,p.z))+h,p.z)
 const face=(p,q,r,s,tint)=>{
  color.setHex(tint)
  for(const v of [p,r,q,p,s,r])vertex(...v)
 }
 const half=gate?Math.min(.28,.145/len):0
 function hedge(start,end){
  const n=Math.max(1,Math.ceil((end-start)*len/.28))
  let prev
  for(let k=0;k<=n;k++){
   const u=start+(end-start)*k/n,h=.148+.024*Math.sin(i+u*27)
   const row=[[.002,.049],[.024,.045],[.048,.045],[.067,.052],[.07,h-.023],[.104,h],[.156,h-.019],[.164,.03]].map(([v,y])=>[at(u,v),y])
   if(prev){
    const colors=[0x96734b,0x46655a,0xb59760,0x406334,0x71963f,k%2?0x91ad51:0x819f44,0x537637]
    for(let j=0;j<colors.length;j++)face(prev[j],row[j],row[j+1],prev[j+1],colors[j])
   }
   if(!k||k===n){
    color.setHex(0x486a35)
    for(let j=4;j<7;j++)for(const p of [row[3],row[k?j:j+1],row[k?j+1:j]])vertex(...p)
   }
   prev=row
  }
 }
 if(!half){hedge(0,1);return}
 const l=.5-half,r=.5+half
 hedge(0,l);hedge(r,1)
 // A short bridge over the channel and a partly open slatted gate.
 const slab=(x,y)=>[at(x,y),.059+y*.13]
 face(slab(l,0),slab(r,0),slab(r,.23),slab(l,.23),0xd2b988)
 function timber(p,q,w,lo,hi,tint){
  const normal=heading(p,q)+Math.PI/2
  const ring=[move(p,normal,-w),move(q,normal,-w),move(q,normal,w),move(p,normal,w)]
  for(let k=0;k<4;k++){
   const a=ring[k],b=ring[(k+1)%4]
   face([a,lo],[b,lo],[b,hi],[a,hi],tint)
  }
  face(...ring.map(v=>[v,hi]),0xe5bd81)
 }
 for(const u of [l,r])timber(at(u,.081),at(u,.123),.021,.01,.213,0x825033)
 const p=at(l,.105),q=move(p,t+.68,half*len*1.34)
 for(const h of [.102,.154])timber(p,q,.011,h,h+.014,0x985c34)
 for(let k=1;k<=5;k++){
  const v=mix(p,q,k/5)
  timber(move(v,t+.68,-.011),move(v,t+.68,.011),.009,.091,.19,0xbb804a)
 }
}
