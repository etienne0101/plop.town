// A common ridge, farmhouse and pine line under different skies.
const scenes={
 natural:['Natural weather','#3f8fe0','#ffe9c4','#6aa860','#2f6a48'],
 clear:['Clear','#4a9dea','#d6f2ff','#5ba05a','#286742'],
 clouds:['Cumulus','#3f8bd8','#dcefff','#76a868','#38684a'],
 high:['High clouds','#5b97d6','#f6ead9','#7da766','#3f6d49'],
 low:['Low clouds','#7f8d9e','#cfd6db','#7f9573','#445e50'],
 fog:['Fog','#a9b6c2','#e4e8ea','#a3b3a6','#708779'],
 rain:['Rain','#395676','#92b8ce','#487870','#204a51'],
 snow:['Snow','#728fc3','#dceeff','#f3faff','#6289a7'],
 storm:['Thunderstorm','#1a2453','#756f9d','#484e75','#222a54'],
 frost:['Frost','#68b5cf','#fffadb','#c0dfeb','#466c7d'],
 aurora:['Northern lights','#0c1346','#254078','#42629b','#0c2047'],
}
export const conditions=Object.keys(scenes)
export const conditionName=key=>scenes[key][0]
const behind=new Set(['natural','clouds','high','low'])
export function weatherTile(key,attribute,label){
 const [title,top,horizon,hill,wood]=scenes[key],name=label(title)
 const cloud='<path d="M6 15a4 4 0 0 1 4-4 7 7 0 0 1 13-2 6 6 0 0 1 9 5 4 4 0 0 1 0 8H8a4 4 0 0 1-2-7Z"/>'
 const heap='<path fill="#cfdcea" d="M3 21a5 5 0 0 1 3-9 7 7 0 0 1 9-6 8 8 0 0 1 14 3 6 6 0 0 1 7 12Z"/><path fill="white" d="M5 18a4 4 0 0 1 3-6 6 6 0 0 1 8-5 7 7 0 0 1 12 3 5 5 0 0 1 6 6q-9-3-14 1-7-3-15 1Z"/>'
 const extras={
  natural:'<path fill="none" stroke-width="1.7" opacity=".85" d="M3 31a17 17 0 0 1 34 0" stroke="#f0705a"/><path fill="none" stroke-width="1.7" opacity=".85" d="M4.7 31a15.3 15.3 0 0 1 30.6 0" stroke="#ffd45e"/><path fill="none" stroke-width="1.7" opacity=".85" d="M6.4 31a13.6 13.6 0 0 1 27.2 0" stroke="#69c7ee"/>',
  clouds:heap,
  high:'<path fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" opacity=".85" d="M2 9q9-5 17-2t19-3M5 15q9-4 16-1t14-3M1 21q7-3 12-1t11-2"/>',
  low:'<path fill="#e3e7ea" d="M-2-2h44v13q-5 5-10 1-6 5-11 0-6 5-11 0-6 4-12 0Z"/><path fill="#c3cbd2" d="M-2-2h44v7q-7 4-13 0-6 4-12 0-9 4-19 0Z"/>',
  fog:'<path stroke="white" stroke-width="3" stroke-linecap="round" opacity=".8" d="M3 17h20m5 0h8M6 23h9m5 0h16M2 29h22m5 0h7"/>',
  rain:'<path stroke="#bbf3ff" stroke-width="1.6" d="M9 25l-3 5m11-5-3 5m11-5-3 5m11-5-3 5M13 32l-3 4m11-4-3 4"/>',
  storm:'<path fill="#ffde5c" d="M21 16 12 29h7l-3 11 13-17h-7l4-7Z"/>',
  frost:'<path stroke="white" stroke-width="2" d="M20 4v24M10 10l20 12M10 22l20-12M16 6l4 4 4-4m-8 20 4-4 4 4"/>',
  aurora:'<path fill="none" stroke="#62f9b4" stroke-width="6" opacity=".8" d="M-4 10Q12 2 15 15T44 4"/><path fill="none" stroke="#70eaec" stroke-width="2" d="M-4 16Q12 8 15 21T44 10"/>',
 }
 const trees=[1,7,32,39].map((x,i)=>'<path fill="'+wood+'" transform="translate('+x+' '+(32+i%2*3)+')" d="M0-9-4 1h2l-3 5H5L2 1h2Z"/>').join('')
 const flakes=Array.from({length:13},(_,i)=>'<circle fill="white" cx="'+(2+i*17%37)+'" cy="'+(3+i*11%28)+'" r="1.2"/>').join('')
 return `<button type="button" ${attribute} aria-label="${name}" title="${name}">
 <svg aria-hidden="true" viewBox="0 0 40 40"><defs><linearGradient id="sky-${key}" x2="0" y2="1">
 <stop stop-color="${top}"/><stop offset="1" stop-color="${horizon}"/></linearGradient></defs>
 <path fill="url(#sky-${key})" d="M0 0h40v40H0z"/>
 ${['clear','high','natural'].includes(key)?'<circle fill="#ffdf76" cx="20" cy="13" r="8"/>':''}
 ${key==='aurora'?flakes:''}${behind.has(key)?extras[key]:''}
 <path fill="${wood}" opacity=".64" d="M0 30 12 16l11 12 8-8 9 10v10H0Z"/>
 <path fill="#f8faff" d="M7 22l5-6 6 7-5-2-2 2-1-2Z"/>
 <path fill="${hill}" d="M0 28Q12 26 40 34v6H0Z"/>
 <g fill="${key==='storm'?'#50587b':'white'}">${['rain','storm'].includes(key)?cloud:''}</g>
 ${behind.has(key)?'':extras[key]??''}${key==='snow'?flakes:''}${trees}
 <path fill="${wood}" d="M24 39v-6l4-4 4 4v6z"/><path fill="#ffdf82" d="M27 35h2v3h-2z"/>
 </svg></button>`
}
