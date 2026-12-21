import french from './fr.json' with {type:'json'}

// A guide can launch the game in its own language. Remove the hint so
// subsequent language changes in Settings still take effect after reload.
const entry=new URL(globalThis.location?.href??'https://plop.town/')
const requested=entry.searchParams.get('lang')??(entry.pathname==='/fr/jouer/'?'fr':null)
if(requested==='fr'||requested==='en'){
 localStorage.setItem('mapzero.language',requested)
 if(requested==='en'&&entry.pathname==='/fr/jouer/')entry.pathname='/'
 entry.searchParams.delete('lang')
 history.replaceState(history.state,'',entry)
}
export const language=globalThis.localStorage?.getItem('mapzero.language')==='fr'?'fr':'en'

// New controls use English source labels. Keep values independent of display text.
export const label=(key,locale=language)=>locale==='fr'&&Object.hasOwn(french,key)?french[key]:key

// Only translate generated numbered names on display. Keep the save intact.
export function cityName(city,locale=language){
 const match=/^(?:Camp|Territoire|Territory|Cité|City|Town) ([1-9]\d*)$/.exec(city.name)
 return match?label('Town',locale)+' '+match[1]:city.name
}
