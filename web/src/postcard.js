// Turn the current view into a picture postcard, drawn on this device only.
import {language} from './labels.js'

const W=1680,H=1180,edge=54
const words={en:{hello:'Greetings from',day:'Day'},fr:{hello:'Bons baisers de',day:'Jour'}}
export function postcard(source,{name,day,weather='',locale=language}){
 const card=document.createElement('canvas'),g=card.getContext('2d'),text=words[locale]??words.en
 card.width=W;card.height=H
 g.fillStyle='#fbf5e6';g.fillRect(0,0,W,H)
 const w=W-edge*2,h=H-edge*2,scale=Math.max(w/source.width,h/source.height)
 g.save()
 g.beginPath();g.roundRect(edge,edge,w,h,10);g.clip()
 const sw=w/scale,sh=h/scale
 g.imageSmoothingQuality='high'
 g.filter='saturate(1.12) contrast(1.05)'
 g.drawImage(source,(source.width-sw)/2,(source.height-sh)/2,sw,sh,edge,edge,w,h)
 g.filter='none'
 // Warm inks and a soft fall of light towards the corners.
 g.globalCompositeOperation='soft-light';g.fillStyle='rgba(255,196,118,.34)';g.fillRect(edge,edge,w,h)
 g.globalCompositeOperation='multiply'
 const fall=g.createRadialGradient(W/2,H/2,H*.42,W/2,H/2,W*.62)
 fall.addColorStop(0,'rgba(255,255,255,1)');fall.addColorStop(1,'rgba(196,170,138,1)')
 g.fillStyle=fall;g.fillRect(edge,edge,w,h)
 g.globalCompositeOperation='source-over'
 g.restore()
 // The greeting, in the hand of an old travel poster.
 g.save()
 g.translate(edge+58,H-edge-64);g.rotate(-.035)
 g.lineJoin='round';g.textBaseline='alphabetic'
 let size=150
 do g.font=`700 ${size-=4}px Georgia,"Times New Roman",serif`;while(g.measureText(name).width>w*.74&&size>48)
 const draw=(value,x,y,fill,line)=>{
  g.strokeStyle='#5a2a1e';g.lineWidth=line+9;g.strokeText(value,x+4,y+6)
  g.strokeStyle='#fdf6e3';g.lineWidth=line;g.strokeText(value,x,y)
  g.fillStyle=fill;g.fillText(value,x,y)
 }
 const ink=g.createLinearGradient(0,-size*.8,0,10)
 ink.addColorStop(0,'#e8552f');ink.addColorStop(.55,'#d2352c');ink.addColorStop(1,'#8f1f2c')
 draw(name,0,0,ink,16)
 g.font='italic 600 54px Georgia,"Times New Roman",serif'
 draw(text.hello,6,-size*.92,'#1f4b86',10)
 g.restore()
 // A perforated stamp and its postmark.
 g.save()
 g.translate(W-edge-232,edge+34);g.rotate(.04)
 g.shadowColor='rgba(60,30,10,.35)';g.shadowBlur=12;g.shadowOffsetY=4
 g.fillStyle='#fffaf0';g.beginPath();g.rect(0,0,190,226);g.fill()
 g.shadowColor='transparent';g.globalCompositeOperation='destination-out'
 g.globalCompositeOperation='source-over'
 g.fillStyle='#d9c9a8'
 for(let k=0;k<=12;k++)for(const y of [0,226]){g.beginPath();g.arc(k*190/12,y,4.4,0,7);g.fill()}
 for(let k=1;k<14;k++)for(const x of [0,190]){g.beginPath();g.arc(x,k*226/14,4.4,0,7);g.fill()}
 const side=Math.min(source.width,source.height)*.42
 g.drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,16,16,158,158)
 g.fillStyle='rgba(31,75,134,.22)';g.fillRect(16,16,158,158)
 g.fillStyle='#1f4b86';g.textAlign='center';g.font='700 21px Georgia,serif';g.fillText('PLOP TOWN',95,204)
 g.restore()
 g.save()
 g.translate(W-edge-268,edge+206);g.rotate(-.22)
 g.strokeStyle=g.fillStyle='rgba(38,36,48,.74)';g.lineWidth=4
 for(const r of [70,50]){g.beginPath();g.arc(0,0,r,0,7);g.stroke()}
 for(let k=0;k<4;k++){g.beginPath();for(let x=0;x<=150;x+=6)g.lineTo(74+x,-30+k*20+5*Math.sin(x*.11));g.stroke()}
 g.textAlign='center';g.font='700 20px Georgia,serif'
 g.fillText(text.day.toUpperCase(),0,-6);g.font='700 27px Georgia,serif';g.fillText(String(day),0,23)
 g.restore()
 return card
}
export const cardFile=name=>'Plop-Town-'+(name.normalize('NFD').replace(/[^\w-]+/g,'-').replace(/^-+|-+$/g,'')||'postcard')+'.jpg'
