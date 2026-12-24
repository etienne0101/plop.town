import french from './fr.json' with {type:'json'}

// A guide or Settings can request a language. Keep the URL hint for
// reloads if the browser can read the town but cannot store a preference.
const languageKey='mapzero.language'
export function chooseLanguage(next,browser=globalThis){
 const entry=new URL(browser.location.href)
 if(next==='en'&&entry.pathname==='/fr/jouer/')entry.pathname='/'
 try{
  browser.localStorage.setItem(languageKey,next)
  if(entry.searchParams.has('lang'))entry.searchParams.delete('lang')
 }catch{
  if(entry.searchParams.get('lang')!==next)entry.searchParams.set('lang',next)
 }
 if(entry.href!==browser.location.href)browser.history.replaceState(browser.history.state,'',entry)
 return next
}
export function initialLanguage(browser){
 const entry=new URL(browser.location?.href??'https://plop.town/')
 const requested=entry.searchParams.get('lang')??(entry.pathname==='/fr/jouer/'?'fr':null)
 if(requested==='fr'||requested==='en')return chooseLanguage(requested,browser)
 try{return browser.localStorage?.getItem(languageKey)==='fr'?'fr':'en'}catch{return 'en'}
}
export const language=initialLanguage(globalThis)

// New controls use English source labels. Keep values independent of display text.
export const label=(key,locale=language)=>locale==='fr'&&Object.hasOwn(french,key)?french[key]:key

// Only translate generated numbered names on display. Keep the save intact.
export function cityName(city,locale=language){
 const match=/^(?:Camp|Territoire|Territory|Cité|City|Town) ([1-9]\d*)$/.exec(city.name)
 return match?label('Town',locale)+' '+match[1]:city.name
}
