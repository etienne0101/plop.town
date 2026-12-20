// Match the surveyed location, never a player-selected architectural style.
// A missing subdivision cannot establish a local accent.
export function matchesArea(area,{code='',center=[]}){
 if(!area)return true
 const [lon,lat]=center,[country,region]=code.split('-')
 const within=(west,south,east,north)=>lon>=west&&lon<=east&&lat>=south&&lat<=north
 const inCountries=list=>list.split(' ').includes(country)
 const scotland=country==='GB'&&(/^(ABE|ABD|ANS|AGB|CLK|DGY|DND|EAY|EDU|ELN|ERW|EDH|ELS|FAL|FIF|GLG|HLD|IVC|MLN|MRY|NAY|NLK|ORK|PKN|RFW|SCB|ZET|SAY|SLK|STG|WDU|WLN)$/.test(region)||lat>56)
 const angloNA=country==='US'||country==='CA'&&!!region&&!['QC','NB'].includes(region)
 switch(area){
  case 'provence':return code==='FR-13'||country==='FR'&&within(5.18,43.15,5.62,43.48)
  case 'southernFR':return /^FR-(04|05|06|11|13|30|34|66|83|84)$/.test(code)
  case 'angloNA':return angloNA
  case 'anglo':return angloNA||inCountries('GB IE AU NZ')
  case 'northAmerica':return inCountries('US CA MX')&&code!=='US-HI'
  case 'scotland':return scotland
  case 'celtic':return scotland||country==='IE'||/^FR-(22|29|35|56)$/.test(code)
  case 'eastAsia':return inCountries('JP KR CN TW')
  case 'southeastAsia':return inCountries('KH VN LA TH MY ID MM')
  case 'borneo':return inCountries('ID MY BN')&&within(108.8,-4.3,119.4,7.1)
  case 'westernBalkans':return inCountries('BA HR ME RS')
  case 'baltic':return inCountries('SE FI PL DE EE LT LV DK RU')&&within(11,53.4,30,66)
  case 'levant':return inCountries('JO LB SY PS')
  case 'latin':return inCountries('AR BO CO CL EC MX PE UY VE')
  case 'brazil':return country==='BR'
  case 'astana':return (!country||country==='KZ')&&within(71.1,50.8,71.8,51.4)
  case 'lagos':return (!country||country==='NG')&&within(2.7,6.3,4.1,6.8)
  case 'tropical':return Math.abs(lat)<24&&!inCountries('MA EG SA AE DZ')
  case 'warm':return Math.abs(lat)<43.9
  case 'temperate':return lat>38&&lat<65&&inCountries('US CA IT RO PL FI SE RU ES DE FR')&&!/^FR-(22|29|35|56)$/.test(code)
  default:return area===country||area===code
 }
}

// Apply EBU R128 integrated loudness correction up to the true-peak ceiling.
export const correction=({loudness,peak})=>10**(Math.min(-23-loudness,-2-peak)/20)

export function localBank(tracks,camp){
 const bank=new Map()
 for(const track of tracks)if(matchesArea(track.area,camp)){
  if(!bank.has(track.cue))bank.set(track.cue,[])
  bank.get(track.cue).push(track)
 }
 return bank
}

// A bed can renew while a passing sound must earn its next appearance.
// Each family shares dwell time and a refractory period across all its cues.
export function sceneMix({zoom,night,hour,weather,sea,lake,near,voices,hooves,paused,town},bank){
 const beds=[],events=[]
 const close=zoom>=.84,far=zoom<.38,limit=far?1:close?3:2
 const scale=Math.min(1,.1+.5*Math.log2(1+zoom))
 const bed=(volume,...cues)=>{
  if(beds.length>=limit)return
  const cue=cues.find(c=>bank.has(c)&&!beds.some(b=>b.cue===c))
  if(cue){
   // Rotate backgrounds only when the current excerpt naturally ends.
   const alternate={nightSea:'sea',village:'streetBed',bar:'tavern',nightWood:'insects',jungleRain:'rain',islandRain:'rain'}[cue]
   beds.push({cue,gain:scale*volume,alternate})
  }
 }
 const event=(family,weight,wait,rest,...list)=>{
  if(far||!weight)return
  const cues=list.filter(c=>bank.has(c))
  if(cues.length)events.push({family,cues,wait,rest,gain:scale*weight})
 }
 const storm=weather==='storm',rain=storm||weather==='rain',snow=weather==='snow'||weather==='frost'
 const urban=!paused&&(near.town||voices>.1)
 if(storm)bed(.85,'downpour')
 else if(rain)bed(.77,'islandRain','jungleRain','rain')
 else if(snow)bed(weather==='snow'?.54:.28,'snow')
 if(sea)bed(.34+.5*sea,night&&'nightSea','sea')
 else if(lake)bed(.3+.4*lake,'lake')
 if(far)bed(.52,town&&!paused&&'skyline','air')
 if(!paused){
  if(close&&near.cafe)bed(.33+.3*near.cafe,'crowd')
  if(close&&near.pub)bed(.38+.33*near.pub,'bar','tavern')
  if(!night&&close&&near.market)bed(.38+.4*near.market,'market','crowd')
  if(urban)bed(.24+.33*voices,night&&'nightTown',close&&'village',voices>.3&&'distant','streetBed')
  const church=near.church
  if(church&&!night)event('parish',.62*church,8,95,...(close?['bells','bells','choir','procession','funeral']:['farBell']))
  const strike=Math.floor(hour)%12
  if(near.clock&&hour%1<.12)event('clock',.65*near.clock,3,55,strike===5?'five':strike===7?'seven':'clock')
  if(close){
   if(!night){
    event('school',.62*near.school,4,36,'school')
    event('work',.56*near.wood,3,17,'wood')
    event('metal',.56*near.metal,3,19,'metal')
    event('quay',.58*near.port,5,25,'harbour')
    event('farm',.6*near.farm,3,22,hour<9&&'rooster','farm')
    event('street',.5*near.street,4,31,'street')
   }
   event('horses',.51*Math.min(1,hooves*2),.45,22,'hooves','cart','neigh','gallop',near.tall>=3&&near.street&&'denseCart')
   event('stage',.56*near.stage,7,60,'music','cheer')
   if(!rain&&!night)event('square',.5*near.square,8,70,'music','music','drums')
   if(night&&near.private>.8&&zoom>1.6)event('inside',.21,18,130,'private','club')
   if(near.home)event('dog',.33*near.home,9,82,'dog')
  }
 }
 if(!snow&&!rain){
  if(!urban)bed(.43,night?(lake?'nightWood':'insects'):'birds')
  if(sea)event('shore',.55*sea,3,14,'gulls','gulls','sea')
  if(lake&&night)event('pond',.47*lake,4,27,'frogs')
  if(!urban)event('wildlife',night?.29:.42,9,night?123:45,...(night?['wolf','coyote']:['cicadas']))
 }else if(storm)event('squall',.55,4,24,'thunder','gust')
 if(close&&rain&&near.home)event('insideRain',.55*near.home,4,22,'windowRain')
 if(storm||snow)bed(.36,'wind')
 if(beds.length<2)bed(.24,'air','wind')
 return {beds,events,limit:far?1:close?4:2}
}

export function eventClock(random=Math.random){
 const due=new Map(),cooldown=new Map()
 return {
  choose(now,events){
   for(const id of due.keys())if(!events.some(e=>e.family===id))due.delete(id)
   let ready
   for(const e of events){
    const id=e.family
    if(!due.has(id))due.set(id,now+e.wait*(1+random()*1.5))
    if(now<due.get(id)||now<(cooldown.get(id)??0))continue
    if(!ready||due.get(id)<due.get(ready.family))ready=e
   }
   return ready
  },
  played(now,e,duration){
   cooldown.set(e.family,now+duration+e.rest*(1+random()))
   due.delete(e.family)
  }
 }
}
