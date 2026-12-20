import {weatherTile,conditions} from './weatherArt.js'
import {icon} from './hud.js'
import {solarDate,solarPosition,daylight,clockText} from './solar.js'
import {label,language} from './labels.js'
import {cloudAmount} from './mist.js'
import {skyModes,strikeTarget} from './sky.js'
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
 <select hidden><option value="clear">${label('Clear')}</option><option value="rain">${label('Rain')}</option><option value="snow">${label('Snow')}</option><option value="clouds">${label('Cloud shadows')}</option><option value="storm">${label('Thunderstorm')}</option><option value="frost">${label('Frost')}</option><option value="aurora">${label('Northern lights')}</option></select>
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
 const select=menu.querySelector('select'),[fog,hour,enabled,altitude,coverage,effects,sound]=menu.querySelectorAll('input')
 const melt=menu.querySelector('.melt'),level=menu.querySelector('output')
 for(const button of menu.querySelectorAll('[data-weather]'))button.onclick=()=>{
  select.value=button.dataset.weather
  for(const type of ['input','change'])select.dispatchEvent(new Event(type,{bubbles:true}))
 }
 const frost={value:0},snow={value:0},dark={value:0}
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
  if(shownMode===mode+phase+slot)return
  shownMode=mode+phase+slot
  const glyph=({clear:phase==='night'?'moon':'day',aurora:'moon',frost:'snow'})[mode]??mode
  for(const b of menu.querySelectorAll('[data-weather]'))b.setAttribute('aria-pressed',String(b.dataset.weather===mode))
  forecast.dataset.mode=mode;forecast.dataset.phase=phase
  for(const b of menu.querySelectorAll('[data-hour]'))b.setAttribute('aria-pressed',String(+b.dataset.hour===slot))
  forecast.querySelector('b').innerHTML=icon(glyph,28)+select.selectedOptions[0].textContent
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
   line<1&&mode!=='aurora'&&mode!=='storm'?T.MathUtils.smoothstep(height,-.06,-.01):0)
 }
 function view(cam,line){
  camera=cam
  const mode=select.value,zoom=cam.zoom
  fx.horizon.value=line
  fx.eye.value.setFromMatrixColumn(cam.matrixWorld,2)
  projectSun(line,mode)
  fx.heading.value=Math.atan2(fx.eye.value.x,fx.eye.value.z)*.31
  fx.cloudCover.value=cloudAmount(zoom,mode)
  fx.skyMode.value=fx.cloudCover.value===0&&(mode==='rain'||mode==='snow')?0:skyModes[mode]||0
  if(fx.skyMode.value||enabled.checked)fx.vapour.value??=noiseMap()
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
 const geo=new T.BufferGeometry(),seeds=new Float32Array(1200*3)
 for(let i=0;i<seeds.length;i++)seeds[i]=(Math.sin(i*73.71)*21345.133)%1+1
 geo.setAttribute('position',new T.BufferAttribute(seeds,3))
 const time={value:0},rain={value:0}
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,uniforms:{time,rain},
  vertexShader:`uniform float time,rain;
   void main(){
    float t=time*(.72+.26*position.z);
    float y=fract(position.y-t*mix(.103,.87,rain));
    float x=fract(position.x+t*.047+.022*sin(t*1.2+position.y*54.)*(1.-rain));
    gl_Position=vec4(2.*vec2(x,y)-1.,0.,1.);
    gl_PointSize=mix(1.6+position.z*1.25,17.,rain);
   }`,
  fragmentShader:`uniform float rain;
   void main(){
    vec2 q=gl_PointCoord-.5;
    q.x=(q.x-.16*q.y*rain)*mix(1.,7.,rain);
    gl_FragColor=vec4(.86,.93,1.,(1.-smoothstep(.13,.5,length(q)))*mix(.81,.79,rain));
   }`
 })
 const particles=new T.Points(geo,material)
 particles.frustumCulled=false;particles.renderOrder=99;particles.visible=false;overlay.add(particles)
 let restoreHour,previous,banks,cover=0,melting=false
 function refresh(){
  const mode=select.value
  if(mode!==previous){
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
  rain.value=Number(select.value==='rain')
  particles.visible=!!rain.value||select.value==='snow'
  altitude.parentElement.hidden=coverage.parentElement.hidden=!enabled.checked
  coverage.nextElementSibling.textContent=coverage.value+' %'
  fx.bankDensity.value=+coverage.value/100
  if(enabled.checked&&!banks){
   banks=groundFog(grid,camp,sample,coast)
   fx.fogMap.value=banks.map
  }
  if(enabled.checked&&dirty){banks.update();dirty=false}
  fx.bankHeight.value=enabled.checked?+altitude.value/S:0
  altitude.nextElementSibling.textContent=altitude.value+' m'
  scene.background.copy(sky).lerp(tint,warm*.72).lerp(new T.Color(0x192642),dark.value)
  scene.background.lerp(new T.Color(0xea8660),fx.sunset.value*.58)
  if(mode==='aurora')scene.background.set(0x2e4f60)
  if(mode==='storm')scene.background.set(0x707f98)
  for(const [lamp,color,power,actor] of lights){
   lamp.color.copy(color).lerp(tint,warm*(lamp.isHemisphereLight?.38:.9)).lerp(new T.Color(lamp.isHemisphereLight?0x8aa9ef:0x819eff),dark.value)
   if(lamp.isDirectionalLight)aim(lamp)
   lamp.intensity=power*T.MathUtils.lerp((particles.visible?.78:1)*(1-warm*.31),actor?.47:.32,dark.value)
   if(lamp.isDirectionalLight)lamp.intensity*=T.MathUtils.smoothstep(sun.altitude,-1,12)*(mode==='storm'?.35:1)
  }
  melt.hidden=level.parentElement.hidden=!cover&&mode!=='snow'
  melt.disabled=!cover||melting
  draw()
 }
 for(const b of menu.querySelectorAll('[data-hour]'))b.onclick=()=>setHour([0,span.rise,12,span.set][b.dataset.hour])
 menu.oninput=e=>{
  if(e.target===sound||e.target===effects)return
  if(e.target===hour)return setHour(+hour.value)
  if(select.value==='snow')melting=false
  refresh()
 }
 melt.onclick=()=>{
  if(select.value==='snow')select.value='clear'
  melting=true;refresh()
 }
 melt.disabled=true
 return {
  snow,dark,frost,rain,view,sound,sync,setHour,linked,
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
  fog(base){return (.32+.68*base)*Math.min(1,fog.value/25)+Math.max(0,(fog.value-25)/38)},
  rebuild(){
   peaksInTown=null
   if(banks&&enabled.checked)banks.update()
   else if(banks)dirty=true
  },
  slow:()=>!!(fx.skyMode.value||enabled.checked)&&!melting,
  active:()=>!!fx.skyMode.value||particles.visible||melting||!!enabled.checked,
  step(dt){
   time.value+=dt
   if(!still){
    fx.skyTime.value+=dt
    if(camera&&fx.skyMode.value===skyModes.storm&&(retarget||lastTurn!==Math.floor((fx.skyTime.value+8)/9)))strike()
   }
   cover=Math.max(0,Math.min(1,cover+dt*(melting?-.13:rain.value?-.046:select.value==='snow'?.044:0)))
   if(!cover)melting=false
   // Quantize changes to avoid invalidating the depth cache every frame.
   const next=Math.round(cover*20)/20
   if(next!==snow.value){
    snow.value=next;level.value=Math.round(next*100)+' %'
    melt.hidden=level.parentElement.hidden=!next&&select.value!=='snow'
    melt.disabled=!next||melting
    draw()
   }
  },
  dispose(){fx.vapour.value?.dispose();banks?.dispose();geo.dispose();material.dispose()}
 }
}
