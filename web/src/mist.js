// Orthographic camera: scale the falloff with the visible ground depth.
// A high overhead view and the territory overview both stay clear.
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
export function mistStrength(zoom,polar){
 return smooth((zoom-.32)/.46)*smooth((polar-.87)/.43)
}

// The far end of an orthographic view can fill the entire frame. Shorten
// it only at grazing angles, with a continuous transition into the haze.
export function skyline(zoom,polar,depth){
 const low=smooth((polar-1.12)/.22)
 const reach=Math.min(440-depth,13.6/zoom)
 const far=440+(depth+reach-440)*low
 return {far,horizon:Math.min(1,.5+(far-depth)*zoom/(8*Math.max(.001,Math.tan(polar))))}
}
// The box of the town in the picture, measured from the target of the camera:
// half its width, its lower and upper edge and its depth up to the haze. The
// frustum is 8 units high before the zoom, and shifted up by `shift` after it.
export function framing(zoom,polar,right,shift,depth){
 return {right:right/zoom,bottom:shift-4/zoom,top:shift+4/zoom,deep:skyline(zoom,polar,depth).far-depth,sin:Math.sin(polar),cos:Math.cos(polar)}
}
export function cloudAmount(zoom,mode){
 const bad=mode==='storm'||mode==='rain'||mode==='snow'
 const rising=smooth((.56-zoom)/.49)
 return mode==='clouds'?rising*.66:bad?rising*(mode==='storm'?.96:.84):0
}
