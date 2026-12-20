// Map centres on the banks of a river, harbour or bay, in longitude/latitude order.
export const places=[
 ['Paris',2.3537,48.8541,'FR','Europe/Paris'],
 ['London',-.1209,51.5061,'GB','Europe/London'],
 ['Montréal',-73.555,45.505,'CA','America/Toronto'],
 ['New York',-74.009,40.7306,'US','America/New_York'],
 ['Buenos Aires',-58.366,-34.608,'AR','America/Argentina/Buenos_Aires'],
 ['Cairo',31.231,30.047,'EG','Africa/Cairo'],
 ['Amsterdam',4.9029,52.3774,'NL','Europe/Amsterdam'],
 ['Tokyo',139.7998,35.7083,'JP','Asia/Tokyo'],
 ['Sydney',151.205,-33.866,'AU','Australia/Sydney'],
 ['Lisbon',-9.14,38.708,'PT','Europe/Lisbon']
]

// Distances use the same local metric projection as the terrain survey.
// A nearby hamlet wins over a distant city. Avoid borrowing names across
// wide stretches of countryside when a tile has no local labels.
const radius={city:6500,town:4000,village:2200,suburb:1600,quarter:1050,neighbourhood:900,hamlet:1200,locality:800,isolated_dwelling:400}
export function nearbyName(layer,dx,dy,scale,locale,best){
 for(let i=0;i<(layer?.length??0);i++){
  const feature=layer.feature(i),p=feature.properties
  const name=p['name:'+locale]||p.name
  if(feature.type!==1||!Object.hasOwn(radius,p.class)||typeof name!=='string'||!name.trim())continue
  const point=feature.loadGeometry()[0]?.[0]
  if(!point)continue
  const d=Math.hypot(dx+point.x/feature.extent,dy+point.y/feature.extent)*scale
  if(d>radius[p.class])continue
  const text=name.trim().slice(0,27).replace(/[\uD800-\uDBFF]$/,'').trimEnd()
  if(text&&(!best||d<best.d||d===best.d&&text<best.text))best={d,text}
 }
 return best
}
