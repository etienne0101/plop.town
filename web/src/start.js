const ready=()=>document.body.classList.remove('booting')
const fallback=setTimeout(ready,12000)
const entry=location.hash.startsWith('#visit=')?import('./visit.js'):import('./app.js')
entry.then(module=>module.initialView).finally(()=>{clearTimeout(fallback);ready()})
addEventListener('hashchange',e=>{
 if([e.oldURL,e.newURL].some(url=>new URL(url).hash.startsWith('#visit=')))location.reload()
})
