if(location.hash.startsWith('#visit='))import('./visit.js')
else import('./app.js')
addEventListener('hashchange',e=>{
 if([e.oldURL,e.newURL].some(url=>new URL(url).hash.startsWith('#visit=')))location.reload()
})
