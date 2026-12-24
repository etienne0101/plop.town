// A canal in hand, seen from the side: the ground, the water that runs down
// through it, and the altitude of both ends in metres.
const svg='http://www.w3.org/2000/svg',W=168,H=40,TOP=5,FOOT=5
const node=(name,attributes)=>{
 const e=document.createElementNS(svg,name)
 for(const [k,v] of Object.entries(attributes))e.setAttribute(k,v)
 return e
}
export function sidePaths(profile,altitude){
 const all=profile.flatMap(p=>[altitude(p.ground),altitude(p.water)]),low=Math.min(...all),high=Math.max(...all)
 // Flat land stays flat: never stretch less than eight metres to the frame.
 const range=Math.max(8,high-low),x=s=>(s*W).toFixed(1),y=v=>(H-FOOT-(altitude(v)-low)/range*(H-TOP-FOOT)).toFixed(1)
 const ground='M0 '+H+profile.map(p=>'L'+x(p.s)+' '+y(p.ground)).join('')+'L'+W+' '+H+'Z'
 let water='M0 '+y(profile[0].water)
 for(let i=1;i<profile.length;i++){
  // Locks are steps, not slopes.
  if(profile[i].lock)water+='H'+x(profile[i].s)
  water+='L'+x(profile[i].s)+' '+y(profile[i].water)
 }
 return {ground,water}
}
export function sideView(profile,altitude,mirror=false){
 const box=document.createElement('div'),{ground,water}=sidePaths(profile,altitude)
 box.className='side-view'+(mirror?' mirror':'')
 const metres=v=>{const s=document.createElement('span');s.textContent=(Math.round(altitude(v))||0)+' m';return s}
 const view=node('svg',{viewBox:'0 0 '+W+' '+H,width:W,height:H,'aria-hidden':'true'})
 view.append(node('path',{d:ground,class:'ground'}),node('path',{d:water,class:'water'}))
 box.append(metres(profile[0].water),view,metres(profile.at(-1).water))
 return box
}
