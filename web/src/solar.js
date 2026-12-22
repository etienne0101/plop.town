// True local solar time (no time zones or daylight saving). Declination
// and sunrise correction from NOAA Global Monitoring Laboratory:
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
import {language} from './labels.js'
const rad=Math.PI/180,dayMs=86400000
const clamp=x=>Math.max(0,Math.min(1,x))
export function calendar(g,language){
 const {date}=solarDate(g.day,g.southernStart??g.camps[0]?.center[1]<0,g.startDate)
 return date.toLocaleDateString(language,{timeZone:'UTC',month:'long',day:'numeric'})
}
export function solarDate(day,south,start=Date.UTC(2026,south?11:5,21)){
 const date=new Date(start+(day-1)*dayMs)
 const year=date.getUTCFullYear(),jan=Date.UTC(year,0,1)
 const gamma=2*Math.PI*(date-jan)/(Date.UTC(year+1,0,1)-jan)
 const declination=.006918-.399912*Math.cos(gamma)+.070257*Math.sin(gamma)
  -.006758*Math.cos(2*gamma)+.000907*Math.sin(2*gamma)
  -.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma)
 return {date,declination}
}
export function daylight(latitude,declination){
 const lat=latitude*rad
 const limit=(Math.sin(-.833*rad)-Math.sin(lat)*Math.sin(declination))/(Math.cos(lat)*Math.cos(declination))
 const span=Math.acos(Math.max(-1,Math.min(1,limit)))/(15*rad)
 return {rise:12-span,set:12+span,hours:span*2}
}
// East is +X, north is -Z. Keep both twilight and high latitudes continuous.
export function solarPosition(latitude,declination,hour,out={}){
 const lat=latitude*rad,ha=(hour-12)*15*rad
 const a=Math.cos(declination)*Math.cos(ha),b=Math.sin(declination)
 const x=-Math.cos(declination)*Math.sin(ha)
 const y=Math.cos(lat)*a+Math.sin(lat)*b
 const z=Math.sin(lat)*a-Math.cos(lat)*b
 const altitude=Math.asin(Math.min(1,Math.max(-1,y)))/rad
 const dark=clamp((3-altitude)/11)
 out.x=x;out.y=y;out.z=z;out.altitude=altitude;out.dark=dark
 out.warm=clamp(1-Math.abs(altitude-3)/18)*(1-dark)
 return out
}
export function clockText(hour,locale=language){
 const min=Math.round(hour*60)%1440
 return String(Math.floor(min/60)).padStart(2,'0')+(locale==='fr'?' h ':':')+String(min%60).padStart(2,'0')
}
