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
// The circle of ground in the picture: its radius, and how far its middle lies
// from the target towards the camera. A low view sees farther in front of the
// target than behind it, where the haze closes in.
export function groundView(zoom,polar,right,shift=0){
 const tilt=Math.cos(polar),back=4/Math.max(.3,tilt)/zoom,front=Math.max(back,(4-shift)/tilt/zoom)
 return {reach:Math.hypot(right/zoom,(front+back)/2),ahead:(front-back)/2}
}
export function cloudAmount(zoom,mode){
 const bad=mode==='storm'||mode==='rain'||mode==='snow'
 const rising=smooth((.56-zoom)/.49)
 return mode==='clouds'?rising*.66:bad?rising*(mode==='storm'?.96:.84):0
}
