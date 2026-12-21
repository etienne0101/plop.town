import {publicStories} from './scripts/pages.mjs'
import {soundBank} from './scripts/bank.mjs'
import {defineConfig} from 'vite'

// Serve public directory indexes before the development server falls
// back to the game. Keep the same URLs as the static deployment.
function publicPages(server){
 server.middlewares.use((req,res,next)=>{
  if(server.moduleGraph&&req.url==='/measurements.json'){
   req.url='/dist/measurements.json'
  }
  if(/^\/(technical|fr\/technical|guide|about|roadmap|fr|fr\/about|fr\/roadmap|updates|fr\/updates)\/(?=\?|$)/.test(req.url)){
   req.url=req.url.replace(/\/(?=\?|$)/,'/index.html')
  }
  next()
 })
}

// Cluster related labels for transfer compression. These are lookup tables.
// The HUD separately orders translation matches by descending phrase length.
const compactLabels={
 name:'compact-labels',enforce:'pre',apply:'build',
 transform(source,id){
  if(!/\/src\/(en|fr)\.json$/.test(id))return
  const labels=JSON.parse(source)
  return {code:JSON.stringify(labels,Object.keys(labels).sort()),map:null}
 }
}

export default defineConfig({
 build:{copyPublicDir:false},
 plugins:[compactLabels,soundBank(),publicStories(),{name:'public-pages',configureServer:publicPages,configurePreviewServer:publicPages}]
})
