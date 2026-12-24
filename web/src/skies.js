// The weather as amounts rather than names. Every condition is a set of
// targets, and the natural cycle walks from one spell to the next in a
// plausible order: a shower comes out of tall cloud, drizzle out of a low
// deck, and the sun often returns while the air is still wet.
const base={cumulus:0,high:0,low:0,rain:0,snow:0,fog:0,gloom:0,wind:.3}
export const spells={
 clear:{},
 fair:{cumulus:.16,high:.08},
 clouds:{cumulus:.4,high:.1,wind:.45},
 high:{high:.7},
 low:{low:.9,gloom:.2},
 fog:{fog:1,low:.25,wind:.08},
 drizzle:{low:.82,rain:.28,gloom:.24},
 rain:{low:.62,cumulus:.4,rain:.72,gloom:.45,wind:.6},
 shower:{cumulus:.6,low:.3,rain:1,gloom:.55,wind:.85},
 clearing:{cumulus:.26,rain:.07,wind:.5},
 storm:{cumulus:1,low:.85,rain:1,gloom:.85,wind:1},
 snow:{low:.7,snow:.7,gloom:.1,wind:.45},
 frost:{high:.25,wind:.1},
 aurora:{}
}
export const amounts=Object.keys(base)
export const spell=key=>({...base,...spells[key]})

// Names of the spell shown to the player, as label keys.
export const spellNames={clear:'Clear',fair:'Sunny spells',clouds:'Cumulus',high:'High clouds',low:'Low clouds',fog:'Fog',
 drizzle:'Drizzle',rain:'Rain',shower:'Heavy shower',clearing:'Bright spell',storm:'Thunderstorm',snow:'Snow',frost:'Frost',aurora:'Northern lights'}

const next={
 clear:[['fair',5],['high',3],['fog',1]],
 fair:[['clouds',4],['clear',3],['high',1]],
 clouds:[['shower',4],['fair',3],['low',1]],
 high:[['low',4],['fair',2]],
 low:[['drizzle',4],['rain',2],['fair',2]],
 fog:[['clear',3],['low',2]],
 drizzle:[['low',2],['clearing',3],['rain',1]],
 rain:[['clearing',4],['drizzle',1]],
 shower:[['clearing',6],['rain',1]],
 clearing:[['fair',4],['clear',2],['clouds',1]],
 snow:[['low',2],['clear',3],['high',1]]
}
const lengths={clear:[60,110],fair:[50,95],clouds:[45,80],high:[45,80],low:[35,65],fog:[45,80],drizzle:[35,65],rain:[35,60],shower:[24,44],clearing:[42,70],snow:[50,95]}
const turnTime=11

// An endless, repeatable sequence of spells. `cold` turns rain into snow.
export function naturalSkies(seed=1,cold=()=>false){
 let state=(Math.imul(seed|0||1,48271)>>>0)%2147483646+1
 const random=()=>(state=state*16807%2147483647)/2147483647
 const wintry=key=>cold()&&['drizzle','rain','shower'].includes(key)?'snow':key
 let kind='fair',previous='fair',left=lengths.fair[0]*(.4+.6*random()),turning=1
 const from=spell('fair'),mixed=spell('fair')
 let goal=spell('fair')
 function follow(){
  const options=next[kind],total=options.reduce((n,[,w])=>n+w,0)
  let pick=random()*total,key=options[0][0]
  for(const [k,w] of options){pick-=w;key=k;if(pick<=0)break}
  previous=kind;kind=wintry(key)
  const [a,b]=lengths[kind];left=a+(b-a)*random()
  Object.assign(from,mixed);goal=spell(kind);turning=0
  // No two showers are alike.
  if(goal.rain>.2)goal.rain*=.75+.4*random()
  if(goal.cumulus)goal.cumulus=Math.min(1,goal.cumulus*(.85+.3*random()))
 }
 return {
  get kind(){return kind},get previous(){return previous},state:mixed,
  step(dt){
   left-=dt
   if(left<=0)follow()
   turning=Math.min(1,turning+dt/turnTime)
   const k=turning*turning*(3-2*turning)
   for(const key of amounts)mixed[key]=from[key]+(goal[key]-from[key])*k
   return mixed
  }
 }
}

// Sunlight on air that is still wet makes a rainbow. It needs recent rain,
// a sun that is up but not overhead, and gaps in the cloud.
export function rainbow(moisture,state,altitude){
 const sun=smooth(-1,5,altitude)*(1-.55*smooth(44,66,altitude))
 const open=(1-smooth(.35,.75,state.low))*(1-smooth(.35,.8,state.gloom))
 return Math.max(0,Math.min(1,moisture))*sun*open*(1-.75*smooth(.25,.8,state.rain))
}
const smooth=(a,b,x)=>{const v=Math.max(0,Math.min(1,(x-a)/(b-a)));return v*v*(3-2*v)}

// Whether showers fall as snow: midwinter reaches down to 44 degrees, an
// equinox only to the far north. `declination` is in radians.
export function wintryAt(latitude,declination){
 const winter=-Math.sign(latitude||1)*declination/.409
 return Math.abs(latitude)>64-19.8*winter
}

// Share of deciduous leaves that have turned: none in summer, most of them in
// late October in the north and late April in the south. Trees of the tropics
// keep their colour.
export function foliageTurn(latitude,date){
 const year=date.getUTCFullYear(),day=(date-Date.UTC(year,0,1))/864e5+(latitude<0?182:0)
 const peak=298,span=(((day%365)-peak+182)%365+365)%365-182
 const reach=Math.max(0,Math.min(1,(Math.abs(latitude)-28)/12))
 return reach*Math.max(0,1-Math.abs(span)/(span<0?38:44))
}
