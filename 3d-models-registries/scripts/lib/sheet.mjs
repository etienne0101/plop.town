// A tiny vector sheet: polygons, lines and text, written as SVG or as PDF.
// No dependency, so a plate costs a few milliseconds to regenerate.
import {deflateSync} from 'node:zlib'
export const mix=(a,b,t)=>{let v=0;for(const s of [16,8,0])v|=Math.round((a>>s&255)*(1-t)+(b>>s&255)*t)<<s;return v}
export const hex=c=>'#'+c.toString(16).padStart(6,'0')
export const paper=0xfbf7ec,ink=0x2d2b33
export class Sheet{
 constructor(w,h){this.w=w;this.h=h;this.ops=[]}
 poly(points,{fill,stroke=ink,w=1.6,merge=false}={}){if(points.length>1)this.ops.push({p:points,close:true,fill,stroke:stroke===null?undefined:stroke,w,merge})}
 line(points,{stroke=ink,w=1.6}={}){if(points.length>1)this.ops.push({p:points,close:false,stroke,w,merge:true})}
 text(x,y,text,{size=26,font='serif',anchor='start',color=ink}={}){this.ops.push({text:String(text),x,y,size,font,anchor,color})}
 bounds(){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const o of this.ops)for(const [x,y] of o.p??[]){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return [a,b,c,d]}
 // Place another sheet inside this one.
 add(sheet,x,y,k=1){
  for(const o of sheet.ops)this.ops.push(o.text!==undefined?{...o,x:x+o.x*k,y:y+o.y*k,size:o.size*k}:{...o,p:o.p.map(([a,b])=>[x+a*k,y+b*k]),w:o.w*k})
 }
 groups(){
  const out=[]
  for(const o of this.ops){
   const last=out.at(-1),key=o.text!==undefined?null:[o.fill,o.stroke,o.w,o.close].join()
   if(key&&last?.key===key&&(!o.close||o.stroke===undefined||o.merge))last.paths.push(o.p)
   else out.push(o.text!==undefined?o:{...o,key,paths:[o.p]})
  }
  return out
 }
 svg(title,{width=this.w,background=paper}={}){
  if(width!==this.w){const s=new Sheet(width,this.h*width/this.w);s.add(this,0,0,width/this.w);return s.svg(title,{background})}
  const classes=new Map(),name=s=>{if(!classes.has(s))classes.set(s,'abcdefghijklmnopqrstuvwxyz'[classes.size%26]+(classes.size>25?Math.floor(classes.size/26):''));return classes.get(s)}
  const n=v=>Math.round(v)
  const path=(p,close)=>{
   let [x,y]=[n(p[0][0]),n(p[0][1])],d=`M${x} ${y}`,rel=''
   for(let i=1;i<p.length;i++){
    const a=n(p[i][0]),b=n(p[i][1]),dx=a-x,dy=b-y
    if(!dx&&!dy)continue
    rel+=!dy?'h'+dx:!dx?'v'+dy:`l${dx}${dy<0?'':' '}${dy}`
    x=a;y=b
   }
   return rel?d+rel+(close?'z':''):''
  }
  const body=this.groups().map(o=>{
   if(o.text!==undefined){
    const c=name(`font:${o.font==='italic'?'italic ':o.font==='bold'?'700 ':''}${n(o.size)}px ${o.font==='sans'||o.font==='bold'?'Helvetica,Arial,sans-serif':'Georgia,Times,serif'};fill:${hex(o.color)}`)
    return `<text class="${c}" x="${n(o.x)}" y="${n(o.y)}"${o.anchor==='start'?'':` text-anchor="${o.anchor}"`}>${o.text.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</text>`
   }
   const d=o.paths.map(p=>path(p,o.close)).join('')
   return d&&`<path class="${name(`fill:${o.fill===undefined?'none':hex(o.fill)}`+(o.stroke===undefined?'':`;stroke:${hex(o.stroke)};stroke-width:${+o.w.toFixed(1)}`))}" d="${d}"/>`
  }).join('')
  const style=[...classes].map(([s,c])=>`.${c}{${s}}`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(this.w)} ${n(this.h)}" role="img"><title>${title.replace(/&/g,'&amp;')}</title><style>path{stroke-linejoin:round;stroke-linecap:round}${style}</style><rect width="100%" height="100%" fill="${hex(background)}"/>${body}</svg>\n`
 }
}
// Helvetica and Times cover Western European letters. Others lose their accent.
const special={'’':0x92,'‘':0x91,'“':0x93,'”':0x94,'œ':0x9c,'Œ':0x8c,'…':0x85,'•':0x95,'–':0x96,'€':0x80,'Š':0x8a,'š':0x9a,'Ž':0x8e,'ž':0x9e}
const latin=s=>[...s].map(c=>{let v=special[c]??c.codePointAt(0);if(v>255){v=c.normalize('NFD').codePointAt(0);if(v>255)v=({'ł':108,'Ł':76,'đ':100,'ı':105})[c]??63}return v})
const widths={bold:.58,sans:.52,serif:.46,italic:.44}
export function pdf(pages,{title,author='Plop Town contributors'}){
 const objects=[],push=b=>objects.push(Buffer.isBuffer(b)?b:Buffer.from(b,'latin1')),W=595.28,H=841.89
 const literal=s=>'('+latin(s).map(v=>v===40||v===41||v===92?'\\'+String.fromCharCode(v):v<32||v>126?'\\'+v.toString(8).padStart(3,'0'):String.fromCharCode(v)).join('')+')'
 const first=7,kids=pages.map((_,k)=>`${first+2*k} 0 R`).join(' ')
 push('<</Type/Catalog/Pages 2 0 R>>');push(`<</Type/Pages/Kids[${kids}]/Count ${pages.length}>>`)
 for(const f of ['Times-Roman','Times-Italic','Helvetica','Helvetica-Bold'])push(`<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`)
 const f1=v=>+v.toFixed(1),colour=c=>[c>>16&255,c>>8&255,c&255].map(v=>+(v/255).toFixed(3)).join(' ')
 for(const sheet of pages){
  const k=W/sheet.w,X=x=>f1(x*k),Y=y=>f1(H-y*k)
  let s=`1 j 1 J ${colour(paper)} rg 0 0 ${W} ${H} re f\n`
  for(const o of sheet.groups()){
   if(o.text!==undefined){
    const wide=latin(o.text).length*widths[o.font]*o.size*k,dx=o.anchor==='middle'?wide/2:o.anchor==='end'?wide:0
    s+=`BT ${colour(o.color)} rg /F${{serif:1,italic:2,sans:3,bold:4}[o.font]} ${f1(o.size*k)} Tf ${f1(o.x*k-dx)} ${Y(o.y)} Td ${literal(o.text)} Tj ET\n`;continue
   }
   if(o.fill!==undefined)s+=colour(o.fill)+' rg '
   if(o.stroke!==undefined)s+=colour(o.stroke)+' RG '+Math.max(.12,o.w*k).toFixed(2)+' w '
   for(const p of o.paths)s+=p.map(([x,y],i)=>`${X(x)} ${Y(y)} ${i?'l':'m'}`).join(' ')+(o.close?' h ':' ')
   s+=(o.fill!==undefined?o.stroke!==undefined?'B':'f':'S')+'\n'
  }
  const data=deflateSync(Buffer.from(s,'latin1'),{level:9}),id=objects.length+1
  push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</F1 3 0 R/F2 4 0 R/F3 5 0 R/F4 6 0 R>>>>/Contents ${id+1} 0 R>>`)
  push(Buffer.concat([Buffer.from(`<</Length ${data.length}/Filter/FlateDecode>>stream\n`),data,Buffer.from('\nendstream')]))
 }
 push(`<</Title${literal(title)}/Author${literal(author)}>>`)
 const parts=[Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n','latin1')],at=[];let size=parts[0].length
 objects.forEach((o,i)=>{at.push(size);const b=Buffer.concat([Buffer.from(`${i+1} 0 obj\n`),o,Buffer.from('\nendobj\n')]);parts.push(b);size+=b.length})
 parts.push(Buffer.from(`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${at.map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size ${objects.length+1}/Root 1 0 R/Info ${objects.length} 0 R>>\nstartxref\n${size}\n%%EOF\n`))
 return Buffer.concat(parts)
}
