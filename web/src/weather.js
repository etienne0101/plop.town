import {weatherTile,conditions,conditionName} from './weatherArt.js'
import {icon} from './hud.js'
import {solarDate,solarPosition,daylight,clockText} from './solar.js'
import {label,language} from './labels.js'
import {cloudAmount} from './mist.js'
import {skyModes,strikeTarget} from './sky.js'
import {cloudMap} from './cumulus.js'
import {amounts,foliageTurn,naturalSkies,rainbow,spell,spellNames,wintryAt} from './skies.js'
import {groundFog,noiseMap} from './groundFog.js'
import {S} from './land.js'
import * as T from 'three'

// Weather is local to the view. Static layers only change on a lighting
// transition or a new snow level. Precipitation uses one overlay draw.
export function weather(hud,scene,overlay,draw,grid,camp,sample,fx,coast,peaks,horizon,game){
 const still=matchMedia("(prefers-reduced-motion: reduce)").matches
 const menu=document.createElement('details')
 menu.className='weather'
 menu.translate=false
 menu.innerHTML=`<summary>${icon('clouds')} ${label('Weather')}</summary><section>
 <div class="forecast"><i></i><b></b><span class="sun-calendar"></span></div>
 <div role="group" aria-label="${label('Conditions')}" class="skies">${conditions.map(key=>weatherTile(key,'data-weather="'+key+'"',label)).join('')}</div>
 <select hidden>${conditions.map(key=>'<option value="'+key+'">'+label(conditionName(key))+'</option>').join('')}</select>
 <label class="amount" hidden><span></span><input class="strength" type="range" min="0" max="100" value="60"><output></output></label>
 <label>${label('Distance haze')} <input type="range" min="0" max="100" value="25"></label>
 <label class="solar"><span>☀ <strong>${label('Day')}</strong></span><input aria-label="${label('Solar time')}" type="range" min="0" max="24" step=".01" value="12"></label>
 <div class="hours" role="group" aria-label="${label('Solar time')}">${['Night','Morning','Midday','Evening'].map((key,i)=>'<button type="button" data-hour="'+i+'">'+label(key)+'</button>').join('')}</div>
 <label>${label('Fog')} <input class="fog" type="checkbox"></label>
 <label hidden class="bank"><span>${label('Fog height')}</span><input type="range" min="1" max="15" value="5"><span>5 m</span></label>
 <label hidden class="bank">${label('Fog density')}<input class="coverage" type="range" min="0" max="100" value="55"><span>55 %</span></label>
 <label>${label('Building sounds')} <input class="effects" type="range" min="0" max="100" value="40"></label>
 <label>${label('Ambient sound')} <input class="sound" type="range" min="0" max="100" value="36"></label>
 <label class="snow-level" hidden>${label('Snow cover')} <output>0 %</output></label>
 <button class="melt" type="button">${label('Melt')}</button></section>`
 hud.firstElementChild.append(menu)
 const select=menu.querySelector('select'),[strength,fog,hour,enabled,altitude,coverage,effects,sound]=menu.querySelectorAll('input')
 const amount=menu.querySelector('.amount')
 const melt=menu.querySelector('.melt'),level=menu.querySelector('.snow-level output')
 for(const button of menu.querySelectorAll('[data-weather]'))button.onclick=()=>{
  select.value=button.dataset.weather
  for(const type of ['input','change'])select.dispatchEvent(new Event(type,{bubbles:true}))
 }
 // Strength of the rain and depth of the snowfall, remembered apart.
 const wanted={rain:60,snow:60,clouds:60}
 const family=mode=>mode==='rain'?'rain':mode==='snow'?'snow':mode==='clouds'?'clouds':null
 const deepest=70
 // Every condition eases towards its amounts. The natural cycle supplies
 // its own, already blended from one spell to the next.
 const now=spell('clear'),natural=naturalSkies(1+Math.abs(Math.round(camp.center[0]*977+camp.center[1]*1319)),()=>wintry())
 let goal=spell('clear'),moisture=0,shownCast=0,shownKind,cold=false
 const wintry=()=>cold
 const kind=()=>select.value==='natural'?natural.kind:select.value
 function aimWeather(){
  const mode=select.value
  if(mode==='natural')return
  goal=spell(mode)
  const share=+strength.value/100
  if(mode==='rain'){goal.rain=.2+.95*share;goal.cumulus=.2+.3*share;goal.gloom=.18+.4*share;goal.wind=.3+.6*share}
  if(mode==='snow'){goal.snow=.25+.95*share;goal.wind=.2+.7*share;goal.gloom=.05+.2*share}
  if(mode==='clouds')goal.cumulus=.12+.6*share
 }
 // The snowfall chosen by the player sets how deep the cover can get.
 const depthGoal=()=>select.value==='snow'?.12+.88*wanted.snow/100:.7
 function amountRow(){
  const key=family(select.value)
  amount.hidden=!key
  if(!key)return
  strength.value=wanted[key]
  amount.firstElementChild.textContent=label({rain:'Rain strength',snow:'Snowfall',clouds:'Cloud cover'}[key])
  describeAmount()
 }
 function describeAmount(){
  const v=+strength.value,key=family(select.value)
  const text=key==='snow'?Math.round((.12+.88*v/100)*deepest)+' cm':key==='rain'?label(v<26?'Drizzle':v<72?'Rain':'Heavy shower'):v+' %'
  amount.lastElementChild.textContent=text;strength.setAttribute('aria-valuetext',text)
 }
 const frost={value:0},snow={value:0},dark={value:0},wet={value:0}
 const sky=scene.background.clone()
 fx.nightFall=dark
 let camera,peaksInTown,lastTurn=-1,target,retarget=false,dirty=false
 const spot=new T.Vector3()
 const forecast=menu.querySelector('.forecast'),summary=menu.querySelector('summary')
 let shownMode
 function updateForecast(){
  const mode=select.value
  const phase=fx.sunset.value>.1?(localHour<12?'dawn':'sunset'):dark.value>.5?'night':'day'
  const slot=phase==='night'?0:localHour<10?1:localHour<15?2:3
  const current=kind()
  if(shownMode===mode+current+phase+slot)return
  shownMode=mode+current+phase+slot
  const glyph=({clear:phase==='night'?'moon':'day',fair:phase==='night'?'moon':'day',clearing:phase==='night'?'moon':'day',aurora:'moon',frost:'snow',high:'clouds',low:'clouds',fog:'clouds',drizzle:'rain',shower:'rain'})[current]??current
  for(const b of menu.querySelectorAll('[data-weather]'))b.setAttribute('aria-pressed',String(b.dataset.weather===mode))
  forecast.dataset.mode={shower:'rain',drizzle:'rain'}[current]??current;forecast.dataset.phase=phase
  for(const b of menu.querySelectorAll('[data-hour]'))b.setAttribute('aria-pressed',String(+b.dataset.hour===slot))
  forecast.querySelector('b').innerHTML=icon(glyph,28)+label(spellNames[current])
  summary.innerHTML=icon(glyph)+' '+label('Weather')
 }
 const latitude=camp.center[1],direction=new T.Vector3()
 const movingSun={x:0,y:0,z:0}
 let shadowHour=0,shadowTime=0
 function aim(lamp){
  lamp.position.copy(direction)
  lamp.position.y=Math.max(.045,lamp.position.y)
  lamp.position.setLength(125).add(lamp.target.position)
 }
 const calendar=menu.querySelector('.sun-calendar')
 const format=new Intl.DateTimeFormat(language,{day:'numeric',month:'long',timeZone:'UTC'})
 let date,day,span,automatic,lastSlot=-1
 const clock=menu.querySelector('strong')
 function displayTime(){
  hour.value=localHour
  const title=label('Solar time')+' · '+clockText(localHour)
  clock.textContent=title
  hour.setAttribute('aria-valuetext',title)
 }
 menu.ontoggle=()=>{if(menu.open)displayTime()}
 let localHour=game?.solarHour??(game?7.5:12)
 const linked=()=>automatic&&select.value!=='aurora'
 function sync(){
  if(day===game?.day&&automatic!==undefined&&automatic===(!!game&&game.solarCycle!==false))return
  day=game?.day
  automatic=!!game&&game.solarCycle!==false
  if(game)game.southernStart??=(game.camps[0]??camp).center[1]<0
  date=solarDate(day??1,game?.southernStart??latitude<0,game?.startDate)
  span=daylight(latitude,date.declination)
  // Rain falls as snow where the season allows it.
  cold=wintryAt(latitude,date.declination)
  // Leaves turn in the two months after the autumn equinox.
  autumn.value=foliageTurn(latitude,date.date)
  calendar.innerHTML=format.format(date.date)+' · '+(span.hours===0?label('Polar night'):span.hours===24?label('Midnight sun'):icon('dawn',19)+' '+clockText(span.rise)+' '+icon('dusk',19)+' '+clockText(span.set))
  refresh()
 }
 function setHour(h){
  localHour=(h+24)%24
  refresh()
 }
 function projectSun(line,mode){
  // Orthographic sky panorama. Project the solar bearing relative to
  // the camera and fit its altitude into the visible sky above the ridge.
  const eye=fx.eye.value
  const bearing=Math.atan2(direction.x,direction.z)-Math.atan2(-eye.x,-eye.z)
  const angle=Math.atan2(Math.sin(bearing),Math.cos(bearing))
  const height=Math.asin(direction.y)
  fx.disc.value.set(.5-angle/1.9,line+(1-line)*(.09+.83*Math.sqrt(Math.max(0,height)/(Math.PI/2))),
   line<1&&mode!=='aurora'?T.MathUtils.smoothstep(height,-.06,-.01)*(1-now.gloom)*(1-.85*now.low):0)
  // Centre and radius of the bow, opposite the sun. It turns half as fast as
  // the camera, so it stays in the picture over a wide range of views.
  const back=Math.atan2(Math.sin(bearing+Math.PI),Math.cos(bearing+Math.PI))
  const top=line<1?line+(1-line)*(.88-.6*Math.min(1,Math.max(0,height)/.75)):.93
  fx.arc.value.set(.5-back*.3,top-.72,.72)
 }
 function view(cam,line){
  camera=cam
  const mode=select.value,zoom=cam.zoom
  const cloudy=now.cumulus>.01||now.high>.01||now.low>.01||now.gloom>.01
  fx.horizon.value=line
  fx.eye.value.setFromMatrixColumn(cam.matrixWorld,2)
  projectSun(line,mode)
  fx.heading.value=Math.atan2(fx.eye.value.x,fx.eye.value.z)*.31
  fx.cloudCover.value=cloudAmount(zoom,mode==='storm'?'storm':now.rain>.05||now.snow>.05?'rain':'clouds')
  fx.skyMode.value=mode==='aurora'||mode==='storm'?skyModes[mode]:cloudy?1:0
  if(fx.skyMode.value||foggy())fx.vapour.value??=noiseMap()
  if(fx.skyMode.value===1||fx.skyMode.value===2)fx.billows.value??=cloudMap()
  if(mode==='storm'){
   retarget=true
   strike()
  }
 }
 function strike(){
  const turn=Math.floor((fx.skyTime.value+8)/9)
  // Defer a fresh search during panning until just before discharge.
  if(lastTurn!==turn||!peaksInTown||retarget&&fx.skyTime.value+8-turn*9>8.66){
   retarget=false
   peaksInTown??=peaks()
   target=strikeTarget(peaksInTown,camera,turn)
   lastTurn=turn
  }
  if(target){
   spot.copy(target).project(camera)
   if(Math.abs(spot.x)<=1&&Math.abs(spot.y)<=1&&Math.abs(spot.z)<1){
    fx.impact.value.copy(spot).multiplyScalar(.5).addScalar(.5)
    return
   }
  }
  fx.impact.value.z=-1
 }
 const lights=[...scene.children,...overlay.children].filter(m=>m.isLight).map(m=>[m,m.color.clone(),m.intensity,m.parent===overlay])
 const maxDrops=3200
 const geo=new T.BufferGeometry(),seeds=new Float32Array(maxDrops*3)
 for(let i=0;i<seeds.length;i++)seeds[i]=(Math.sin(i*73.71)*21345.133)%1+1
 geo.setAttribute('position',new T.BufferAttribute(seeds,3))
 const time={value:0},rain={value:0},slant={value:.3},flakes={value:0},heft={value:1}
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,uniforms:{time,flakes,slant,heft,dark},
  // Three depths of drops: small and slow far away, long streaks up close.
  vertexShader:`uniform float time,flakes,slant,heft;
   varying float near;
   void main(){
    near=fract(position.z*7.31);
    float speed=mix(mix(1.05,1.75,near),mix(.05,.15,near),flakes);
    float y=fract(position.y-time*speed);
    float sway=.018*sin(time*(.8+position.z)+position.y*54.)+.009*sin(time*2.3+position.x*91.);
    float x=fract(position.x+time*slant*mix(.24,.13,flakes)*(.6+.5*near)+sway*flakes);
    gl_Position=vec4(2.*vec2(x,y)-1.,0.,1.);
    gl_PointSize=mix(mix(13.,34.,near*near)*mix(.62,1.15,heft),mix(1.7,6.8,near*near*near),flakes);
   }`,
  fragmentShader:`uniform float flakes,slant,heft,dark;
   varying float near;
   void main(){
    vec2 q=gl_PointCoord-.5;
    if(flakes>.5){
     float d=length(q);
     gl_FragColor=vec4(mix(vec3(1.),vec3(.62,.7,.88),dark),(1.-smoothstep(mix(.12,.02,near),.5,d))*mix(.75,.92,1.-near*.4));
    }else{
     q.x+=(q.y)*slant*.24;
     float line=1.-smoothstep(.0,mix(.055,.032,near),abs(q.x));
     float tail=smoothstep(-.5,.36,q.y)*(1.-smoothstep(.36,.5,q.y));
     gl_FragColor=vec4(mix(vec3(.82,.9,1.),vec3(.5,.6,.8),dark),line*tail*mix(.2,.46,near)*mix(.7,1.1,heft));
    }
   }`
 })
 const particles=new T.Points(geo,material)
 particles.frustumCulled=false;particles.renderOrder=99;particles.visible=false;overlay.add(particles)
 const autumn={value:0}
 let restoreHour,previous,banks,cover=0,melting=false,damp=0
 const unsettled=()=>select.value!=='natural'&&amounts.some(key=>now[key]!==goal[key])
 function refresh(){
  const mode=select.value
  aimWeather()
  if(mode!==previous){
   if(previous===undefined&&mode==='clear')Object.assign(now,goal)
   if(previous==='aurora')horizon(false)
   if(mode==='aurora')horizon(true)
   lastTurn=-1
   if(mode!=='storm')peaksInTown=null
   if(restoreHour!=null){localHour=restoreHour;restoreHour=null}
   if(mode==='aurora'){restoreHour=localHour;localHour=0}
   previous=mode;fx.skyTime.value=0
  }
  frost.value=Number(mode==='frost')
  shadowHour=localHour
  const sun=solarPosition(latitude,date.declination,localHour,movingSun)
  direction.set(sun.x,sun.y,sun.z)
  const warm=sun.warm
  fx.sunset.value=T.MathUtils.smoothstep(sun.altitude,-8,-1)*(1-T.MathUtils.smoothstep(sun.altitude,1,15))
  const tint=new T.Color(localHour<12?0xffb493:0xff8848)
  dark.value=mode==='aurora'?1:sun.dark
  updateForecast()
  lastSlot=Math.floor(localHour*12)
  if(game&&mode!=='aurora')game.solarHour=localHour
  displayTime()
  precipitation()
  altitude.parentElement.hidden=coverage.parentElement.hidden=!enabled.checked
  coverage.nextElementSibling.textContent=coverage.value+' %'
  if(foggy()&&!banks){
   banks=groundFog(grid,camp,sample,coast)
   fx.fogMap.value=banks.map
  }
  if(foggy()&&dirty){banks.update();dirty=false}
  mistBanks()
  altitude.nextElementSibling.textContent=altitude.value+' m'
  scene.background.copy(sky).lerp(tint,warm*.72).lerp(new T.Color(0x192642),dark.value)
  scene.background.lerp(new T.Color(0xea8660),fx.sunset.value*.58)
  if(mode==='aurora')scene.background.set(0x2e4f60)
  // Cloud greys the light by day and hides the stars at night.
  const cast=Math.min(1,now.gloom*.9+now.low*.42+now.fog*.3)
  shownCast=cast
  if(mode!=='aurora')scene.background.lerp(new T.Color(dark.value>.5?0x1a2130:0x8d9bab).lerp(new T.Color(0x5d6b80),now.gloom*(1-dark.value)),cast*.8)
  for(const [lamp,color,power,actor] of lights){
   lamp.color.copy(color).lerp(tint,warm*(lamp.isHemisphereLight?.38:.9)).lerp(new T.Color(lamp.isHemisphereLight?0x8aa9ef:0x819eff),dark.value)
   if(lamp.isDirectionalLight)aim(lamp)
   lamp.intensity=power*T.MathUtils.lerp(1-warm*.31,actor?.47:.32,dark.value)
   if(lamp.isDirectionalLight)lamp.intensity*=T.MathUtils.smoothstep(sun.altitude,-1,12)*(1-.74*cast)
   else{
    // A veiled sun sends its light from the whole sky. Snow returns it.
    lamp.intensity*=1+.2*cast+.16*snow.value*(1-dark.value)
    lamp.color.lerp(new T.Color(0xdfe9f5),cast*.5*(1-dark.value))
   }
  }
  fx.sunward.value.copy(direction)
  melt.hidden=level.parentElement.hidden=!cover&&mode!=='snow'
  melt.disabled=!cover||melting
  draw()
 }
 const foggy=()=>enabled.checked||now.fog>.02
 function mistBanks(){
  const auto=now.fog
  fx.bankDensity.value=enabled.checked?Math.max(+coverage.value/100,.5*auto):.12+.55*auto
  fx.bankHeight.value=foggy()?Math.max(enabled.checked?+altitude.value/S:0,auto*7.5/S):0
 }
 // Uniforms that change every frame without redrawing the town.
 function precipitation(){
  const fall=Math.max(now.rain,now.snow)
  flakes.value=Number(now.snow>now.rain)
  rain.value=now.rain>.08?now.rain:0
  fx.falling.value=now.rain>.03?Math.min(1,now.rain):0
  heft.value=Math.min(1,fall)
  slant.value=.12+now.wind*.9
  particles.visible=fall>.03
  geo.setDrawRange(0,Math.round(maxDrops*Math.min(1,flakes.value?.16+.84*Math.min(1,now.snow):.12+.88*Math.min(1,now.rain))))
  fx.cumulus.value=now.cumulus;fx.high.value=now.high;fx.low.value=now.low;fx.gloom.value=now.gloom;fx.gust.value=now.wind
 }
 for(const b of menu.querySelectorAll('[data-hour]'))b.onclick=()=>setHour([0,span.rise,12,span.set][b.dataset.hour])
 menu.oninput=e=>{
  if(e.target===sound||e.target===effects)return
  if(e.target===hour)return setHour(+hour.value)
  if(e.target===strength){wanted[family(select.value)]=+strength.value;describeAmount()}
  if(e.target===select){
   amountRow()
   try{localStorage.setItem('mapzero.sky',select.value==='natural'?'natural':'')}catch{/* Private browsing keeps the choice for this visit only. */}
  }
  if(select.value==='snow')melting=false
  refresh()
 }
 melt.onclick=()=>{
  if(select.value==='snow')select.value='clear'
  melting=true;refresh()
 }
 melt.disabled=true
 try{if(game&&localStorage.getItem('mapzero.sky')==='natural')select.value='natural'}catch{/* No stored preference. */}
 amountRow()
 return {
  snow,dark,frost,rain,wet,view,sound,sync,setHour,linked,wind:fx.gust,time:fx.skyTime,autumn,
  get kind(){return kind()},
  // Fine enough for a balloon flight.
  get pleasant(){return now.rain<.05&&now.snow<.05&&now.fog<.25&&now.gloom<.3&&now.wind<.65&&!['storm','aurora'].includes(select.value)},
  get hour(){return localHour},
  advance(hours,t,pace){
   const minute=Math.round(localHour*60)
   localHour=(localHour+hours)%24
   // Refresh colour, controls and forecast separately from shadow motion.
   if(lastSlot!==Math.floor(localHour*12))return refresh()
   if(menu.open&&minute!==Math.round(localHour*60))displayTime()
   const sun=solarPosition(latitude,date.declination,localHour,movingSun)
   direction.set(sun.x,sun.y,sun.z)
   if(fx.horizon.value<1)projectSun(fx.horizon.value,select.value)
   // Reuse the existing depth texture. Skip imperceptible changes at
   // real-time speed, distant views and night. No second animation loop.
   if(!camera||camera.zoom<.245||sun.altitude<=0||Math.abs(localHour-shadowHour)<.0015)return
   if(t-shadowTime<(pace>21?62:31))return
   shadowHour=localHour;shadowTime=t
   for(let i=0;i<lights.length;i++){
    const lamp=lights[i][0]
    if(lamp.isDirectionalLight)aim(lamp)
   }
   return true
  },
  fog(base){return (.32+.68*base)*Math.min(1,fog.value/25)+Math.max(0,(fog.value-25)/38)+.5*now.fog+.22*Math.min(1,now.rain)+.5*Math.max(0,now.snow-.4)},
  rebuild(){
   peaksInTown=null
   if(banks&&foggy())banks.update()
   else if(banks)dirty=true
  },
  slow:()=>!!(fx.skyMode.value||foggy())&&!melting&&!particles.visible,
  active:()=>!!fx.skyMode.value||particles.visible||melting||foggy()||select.value==='natural'||fx.bow.value>0||moisture>.01||wet.value>0||unsettled(),
  // Only the town itself needs redrawing: cover, wet ground and light.
  step(dt){
   time.value+=dt
   if(!still){
    fx.skyTime.value+=dt*(.5+now.wind)
    if(camera&&fx.skyMode.value===skyModes.storm&&(retarget||lastTurn!==Math.floor((fx.skyTime.value+8)/9)))strike()
   }
   const mode=select.value
   if(mode==='natural')Object.assign(now,natural.step(dt))
   else{
    const k=1-Math.exp(-dt/1.6)
    for(const key of amounts)now[key]=Math.abs(goal[key]-now[key])<.004?goal[key]:now[key]+(goal[key]-now[key])*k
   }
   precipitation();mistBanks()
   if(mode==='natural'&&shownKind!==natural.kind){shownKind=natural.kind;updateForecast()}
   // Air stays moist for a while after rain. Sun on it makes a rainbow.
   moisture=Math.max(0,Math.min(1,moisture+dt*(now.rain>.12?.09*now.rain:-.018)))
   const altitude=Math.asin(Math.max(-1,Math.min(1,direction.y)))*180/Math.PI
   const arch=mode==='aurora'?0:rainbow(moisture,now,altitude)
   fx.bow.value=Math.abs(arch-fx.bow.value)<.004?arch:fx.bow.value+(arch-fx.bow.value)*Math.min(1,dt*.5)
   const depth=depthGoal(),snowing=now.snow>.2
   cover=Math.max(0,Math.min(1,cover+dt*(melting?-.13:now.rain>.1?-.05*now.rain:snowing&&cover<depth?Math.min(.075*now.snow+.02,(depth-cover)/dt):snowing&&cover>depth+.02?-.05:mode==='natural'&&!cold?-.006:0)))
   if(!cover)melting=false
   damp=Math.max(0,Math.min(1,damp+dt*(now.rain>.05?.16*now.rain+.02:melting||now.fog>.5?0:-.014)))
   // Quantize changes to avoid invalidating the depth cache every frame.
   const next=Math.round(cover*24)/24,soaked=Math.round(damp*14)/14
   let stale=false
   if(next!==snow.value){
    snow.value=next;level.value=Math.round(next*deepest)+' cm'
    melt.hidden=level.parentElement.hidden=!next&&select.value!=='snow'
    melt.disabled=!next||melting
    stale=true
   }
   if(soaked!==wet.value){wet.value=soaked;stale=true}
   if(fx.skyMode.value!==(mode==='aurora'||mode==='storm'?skyModes[mode]:now.cumulus>.01||now.high>.01||now.low>.01||now.gloom>.01?1:0)||foggy()&&!banks)stale=true
   const cast=Math.min(1,now.gloom*.9+now.low*.42+now.fog*.3)
   if(Math.abs(cast-shownCast)>.045||cast!==shownCast&&!unsettled()&&mode!=='natural')refresh()
   else if(stale)draw()
  },
  dispose(){fx.vapour.value?.dispose();banks?.dispose();geo.dispose();material.dispose()}
 }
}
