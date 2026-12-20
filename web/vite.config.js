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

export default defineConfig({
 build:{copyPublicDir:false},
 plugins:[soundBank(),{name:'public-pages',configureServer:publicPages,configurePreviewServer:publicPages}]
})
