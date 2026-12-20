import {N,ids,X,Y} from './land.js'
import regions from './localRegions.json' with {type:'json'}
import {published,loadStyles,regionalChoices} from './regionStyles.js'
import {climate} from './biomes.js'
import {options,styles} from './styles.js'

export function generateLand(code,relief,coast,seed){
 const h=new Float32Array(N*N),water=new Uint8Array(N*N),cover=water.slice(),ground=water.slice()
 const desert=['desert','americanDesert','coldDesert'].includes(climate(...regions[code]))
 const phase=seed*6.283,bay=[]
 for(const i of ids){
  const x=X(i),y=Y(i)
  const bend=Math.sin(.11*y+phase)*3+Math.sin(.27*y+phase)*1.2
  const shore=coast===0?100:coast===1?12+bend-x:17+bend-x-10*Math.cos(y*.095)
  if(x===0&&coast)bay.push(shore)
  const ridge=Math.sin(.044*x+phase)*Math.sin(.058*y)+.45*Math.cos(.09*x-.05*y+phase)
  const height=[1.4,9,21][relief]*(1.55+ridge)
  h[i]=coast===0?height+30:shore<=0?0:1+height*(1-Math.exp(-shore/32))
  if(shore<=0){water[i]=1;ground[i]=9;continue}
  const wood=Math.cos(.23*x+.07*y+phase)+Math.cos(.14*y-.15*x)+.35*Math.sin(x*.6-y*.38)
  ground[i]=shore<2.5?3:desert?(ridge>1.23&&relief===2?2:wood>-.25?3:0):wood>1.25?1:ridge>1.23&&relief===2?2:6
  cover[i]=ground[i]===6?0:ground[i]
 }
 return {field:{h,water,cover,ground,bay:coast?bay:undefined},center:regions[code],code,generated:true}
}

// Keep one climate reference per local style. Choosing a foreign style
// changes the buildings without moving the camp to another country.
export function localStyles(country){
 const choices=new Map()
 if(country==='FR')choices.set('breton','FR-29')
 for(const [code,[,lat]] of Object.entries(regions)){
  if(code.split('-')[0]!==country)continue
  const style=options(code,lat)[0]
  if(!choices.has(style))choices.set(style,code)
 }
 return choices
}

export function terrainPicker(root,language,onCreate,designs=[]){
 const en=language==='en',names=new Intl.DisplayNames([language],{type:'region'})
 const countries=Array.from(new Set(Object.keys(regions).map(id=>id.split('-')[0])))
 countries.sort((a,b)=>names.of(a).localeCompare(names.of(b),language))
 const picker=document.createElement('div')
 picker.className='terrain-picker'
 root.querySelector('.choices h1').after(picker)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=N*4
 canvas.setAttribute('aria-label',en?'Terrain preview':'Aperçu du terrain')
 root.querySelector('.land-preview').prepend(canvas)
 function select(label){
  const wrap=document.createElement('label'),input=document.createElement('select')
  wrap.textContent=label;wrap.append(input);picker.append(wrap)
  return input
 }
 const country=select(en?'Country':'Pays'),style=select('Architecture')
 const relief=select(en?'Terrain':'Relief'),coast=select(en?'Sea':'Mer')
 for(const id of countries)country.add(new Option(names.of(id),id))
 country.value='FR'
 for(const [i,name] of (en?['Plain','Hills','Highlands']:['Plaine','Collines','Plateaux']).entries())relief.add(new Option(name,i))
 for(const [i,name] of (en?['Inland','Coast','Bay']:['Sans mer','Côte','Baie']).entries())coast.add(new Option(name,i))
 coast.value='2';relief.value='1'
 const seed=Math.random()
 const ctx=canvas.getContext('2d')
 ctx.scale(4,4)
 const base=document.createElement('canvas')
 base.width=base.height=N
 const surface=base.getContext('2d')
 const pixels=surface.createImageData(N,N)
 let land,choices
 function preview(){
  const code=choices.get(style.value)??choices.values().next().value
  land=generateLand(code,+relief.value,+coast.value,seed)
  const {ground,h}=land.field
  for(const i of ids){
   const shade=Math.min(42,h[i]*.4+((h[i+1]??h[i])-(h[i-1]??h[i]))*15)
   const g=ground[i]
   const [red,green,blue]=g===9?[106,181,185]:g===3?[244,221,167]:g===0?[208,158,104]:g===1?[136,163,85]:g===2?[164,152,127]:[170,189,105]
   pixels.data.set([red+shade,green+shade,blue+shade,255],i*4)
  }
  surface.putImageData(pixels,0,0)
  ctx.drawImage(base,0,0)
  // Fixed samples keep trees and ripples still when comparing reliefs.
  for(let y=2;y<N;y+=3)for(let x=2;x<N;x+=3){
   const i=y*N+x,offset=Math.sin(i*31)
   if(ground[i]===9&&offset>.94){
    ctx.fillStyle='#ecffef66'
    ctx.fillRect(x-1,y,2+Math.cos(i),.38)
   }
   if(ground[i]!==1)continue
   const u=x+offset,v=y+Math.cos(i),r=1.6+.5*offset
   ctx.fillStyle='#47542755'
   ctx.beginPath();ctx.ellipse(u+.8,v+.8,r*1.35,r*.8,.4,0,Math.PI*2);ctx.fill()
   ctx.fillStyle=offset>0?'#63874a':'#527646'
   ctx.beginPath();ctx.arc(u,v-.5,r,0,Math.PI*2);ctx.fill()
   ctx.fillStyle='#a9c86a88'
   ctx.beginPath();ctx.arc(u-.38,v-1,r*.64,0,Math.PI*2);ctx.fill()
  }
 }
 function setCountry(){
  choices=localStyles(country.value)
  style.replaceChildren()
  const ids=[...choices.keys()],center=regions[choices.get(ids[0])]
  const local=regionalChoices(published,center,designs,ids.map(id=>styles[id]))
  for(const d of local)style.add(new Option(d.name,d.id))
  const others=document.createElement('optgroup')
  others.label=en?'Other styles':'Autres styles'
  for(const [id,item] of Object.entries(styles))if(!local.some(d=>d.id===id))others.append(new Option(item.name,id))
  style.append(others)
  preview()
 }
 country.onchange=setCountry
 let picked=false
 style.onchange=()=>{picked=true;preview()}
 coast.onchange=relief.onchange=preview
 loadStyles().then(()=>{if(country.isConnected&&!picked&&published.length)setCountry()})
 setCountry()
 root.querySelector('[data-create]').onclick=()=>onCreate({...land,style:style.value})
}
