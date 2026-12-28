// Only for optional tab settings, never for the game save. A browser may
// allow reads but reject writes, or deny access to sessionStorage itself.
export function tabPreferences(browser){
 const local=new Map()
 return {
  getItem(key){
   if(local.has(key))return local.get(key)
   try{return browser.sessionStorage.getItem(key)}catch{return null}
  },
  setItem(key,value){
   try{browser.sessionStorage.setItem(key,value);local.delete(key)}
   catch{local.set(key,String(value))}
  },
  removeItem(key){
   try{browser.sessionStorage.removeItem(key);local.delete(key)}
   catch{local.set(key,null)}
  }
 }
}
export const preferences=tabPreferences(globalThis)

export const viewKey='mapzero.view.1'
function record(storage,key){
 try{
  const value=JSON.parse(storage.getItem(key))
  if(value&&typeof value==='object'&&!Array.isArray(value))return value
 }catch{}
 return null
}

const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
export function readView(storage){
 const {camp,camera,globe}=record(storage,viewKey)??{}
 const view={}
 if(Number.isSafeInteger(camp)&&camp>=0){
  view.camp=camp
  if(vector(camera?.t,3)&&vector(camera.c,3)&&(camera.zoom==null||Number.isFinite(camera.zoom)&&camera.zoom>0))view.camera=camera
 }
 if(vector(globe?.center,2)&&Math.abs(globe.center[1])<=90&&Number.isFinite(globe.zoom))view.globe={center:globe.center,zoom:globe.zoom}
 return view
}

export function takeResume(storage,categories,catalog,places){
 const key='plop.resume',context=record(storage,key)
 storage.removeItem(key)
 if(!context)return null
 const {tab,selected,globeMode,placeIndex,center}=context
 if(typeof tab!=='string'||!Object.hasOwn(categories,tab))return null
 if(typeof selected!=='string'||!(selected==='nav'||selected==='remove'||Object.hasOwn(catalog,selected)))return null
 if(globeMode==='places'&&!(Number.isInteger(placeIndex)&&placeIndex>=0&&placeIndex<places.length))return null
 if(center!=null&&(!vector(center,2)||Math.abs(center[1])>90))return null
 return context
}

// A local-only navigation hint for a committed replacement. A new game
// must never inherit the index of a previously restored cloud checkpoint.
export function resumeTownUrl(href,camp=null){
 const url=new URL(href)
 if(Number.isSafeInteger(camp)&&camp>=0)url.searchParams.set('resumeTown',String(camp))
 else url.searchParams.delete('resumeTown')
 return url.href
}
