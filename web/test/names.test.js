import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {parse} from 'acorn'

// The town view only runs in a browser, so a name left behind after a removal
// would otherwise go unnoticed until a player opens the right kind of terrain.
const browser=new Set(('AbortController AbortSignal Audio AudioContext AudioData AudioEncoder Blob CSS CustomEvent DOMException Event EventTarget File FileReader FormData Headers HTMLElement Image ImageData '+
 'IntersectionObserver KeyboardEvent MediaMetadata MouseEvent MutationObserver OffscreenCanvas OfflineAudioContext Option Path2D PointerEvent Request ResizeObserver Response TextDecoder TextEncoder URL URLSearchParams '+
 'WebGL2RenderingContext WheelEvent Worker addEventListener alert atob btoa caches cancelAnimationFrame cancelIdleCallback clearInterval clearTimeout confirm console createImageBitmap crypto devicePixelRatio dispatchEvent document fetch '+
 'getComputedStyle history indexedDB innerHeight innerWidth localStorage location matchMedia navigator open performance postMessage process queueMicrotask removeEventListener reportError requestAnimationFrame requestIdleCallback '+
 'screen self sessionStorage setInterval setTimeout structuredClone window onmessage arguments').split(' '))
function missing(source){
 const known=new Set([...browser,...Object.getOwnPropertyNames(globalThis)]),used=new Map()
 const declare=p=>{
  if(!p)return
  if(p.type==='Identifier')known.add(p.name)
  else if(p.type==='ObjectPattern')p.properties.forEach(q=>declare(q.value??q.argument))
  else if(p.type==='ArrayPattern')p.elements.forEach(declare)
  else declare(p.left??p.argument)
 }
 const visit=(n,parent,key)=>{
  if(Array.isArray(n))return n.forEach(m=>visit(m,parent,key))
  if(!n?.type)return
  if(n.type==='VariableDeclarator')declare(n.id)
  if(/^(Function|Class)/.test(n.type)||n.type==='ArrowFunctionExpression'){declare(n.id);n.params?.forEach(declare)}
  if(n.type==='CatchClause')declare(n.param)
  if(/^Import.*Specifier$/.test(n.type))return known.add(n.local.name)
  if(n.type==='ExportSpecifier')return
  if(n.type==='Identifier'){
   const label=(parent.type==='MemberExpression'&&key==='property'||/^(Property|MethodDefinition|PropertyDefinition)$/.test(parent.type)&&key==='key')&&!parent.computed
   if(!label&&parent.type!=='ImportAttribute'&&!/^(Labeled|Break|Continue)Statement$/.test(parent.type)&&parent.type!=='MetaProperty')used.set(n.name,n.start)
   return
  }
  for(const k in n)if(k!=='type'&&typeof n[k]==='object')visit(n[k],n,k)
 }
 visit(parse(source,{ecmaVersion:'latest',sourceType:'module'}),{},'')
 return [...used.keys()].filter(k=>!known.has(k))
}
test('Every name used by the game is declared somewhere in its file or by the browser',()=>{
 assert.deepEqual(missing('const a=1;for(const [b,{c:d}] of a)if(!gone.has(b))d({e:b})'),['gone'])
 const folder=new URL('../src/',import.meta.url)
 for(const f of readdirSync(folder))if(f.endsWith('.js'))assert.deepEqual(missing(readFileSync(new URL(f,folder),'utf8')),[],f)
})
