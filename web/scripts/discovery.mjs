// Check public files after Vite builds, without launching a browser or loading maps.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {stories} from './stories.mjs'

const dir=process.argv[2]??'dist'
const read=path=>readFileSync(join(dir,path),'utf8')
const report=JSON.parse(read('measurements.json'))
assert.equal(report.runs.length,5)
for(const k of ['ms','retained']){
 const mean=report.runs.reduce((n,row)=>n+row[k],0)/report.runs.length
 assert.ok(mean>0&&Math.abs(mean-report[k])<=.5,k)
}
assert.ok(report.raw>report.compressed&&report.compressed>report.js&&report.js>0)
const sitemap=read('robots.txt').match(/^Sitemap: (https:\/\/\S+)$/m)?.[1]
assert.ok(sitemap)
const origin=new URL(sitemap).origin
const xml=read(new URL(sitemap).pathname)
const game=['/','/fr/jouer/']
const articles=stories.flatMap(s=>s.paths)
const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1])
assert.deepEqual(urls.sort(),[...game,...articles,'/technical/','/fr/technical/','/about/','/fr/','/fr/about/','/fr/roadmap/','/fr/updates/','/guide/','/roadmap/','/updates/'].map(path=>origin+path).sort())
const titles=new Set(), descriptions=new Set()
for(const url of urls){
 const path=new URL(url).pathname
 const html=read(path+'index.html')
 const locale=path.startsWith('/fr/')?'fr':'en'
 const gallery=path==='/gallery/'||path==='/fr/galerie/'
 assert.ok(html.includes('<html lang="'+locale+'">'))
 const alternates=source=>Object.fromEntries([...source.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(m=>[m[1],m[2]]))
 const pair=alternates(html)
 assert.equal(pair[locale],url)
 for(const language of ['en','fr']){
  assert.ok(urls.includes(pair[language]),url)
  assert.deepEqual(alternates(read(new URL(pair[language]).pathname+'index.html')),pair,url)
 }
 const title=html.match(/<title>([^<]+)<\/title>/)?.[1]
 const meta=key=>html.match(new RegExp('<meta (?:property|name)="'+key+'" content="([^"]+)"'))?.[1]
 assert.ok(title?.includes('Plop Town')&&meta('description'),url)
 titles.add(title)
 descriptions.add(meta('description'))
 assert.equal(html.match(/<link rel="canonical" href="([^"]+)"/)?.[1],url)
 assert.equal(meta('og:url'),url)
 assert.equal(meta('og:title'),title)
 assert.equal(new URL(meta('og:image')).origin,origin)
 assert.ok(readFileSync(join(dir,new URL(meta('og:image')).pathname)).length>0)
 if(!articles.includes(path))assert.equal(meta('og:image'),origin+'/plop-town-harbour.jpg')
 assert.equal(meta('twitter:image'),meta('og:image'))
 assert.ok(!html.includes('noindex')&&html.includes('<h1>'))
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
 assert.equal(data.url,url)
 assert.equal(data['@type'],game.includes(path)?'VideoGame':gallery?'ImageGallery':url.endsWith('/about/')?'AboutPage':'WebPage')
 assert.equal(origin,'https://plop.town')
 assert.ok(!html.includes('\u2014'))
 if(!game.includes(path))assert.equal(data.inLanguage,locale)
 if(articles.includes(path)){
  assert.ok(!html.includes('<script type="module"'))
  assert.ok(!html.includes('/assets/'))
  assert.ok(read(locale==='fr'?'fr/about/index.html':'about/index.html').includes('href="'+path+'"'))
 }
 if(gallery){
  const video=data.mainEntity
  assert.equal(video['@type'],'VideoObject')
  assert.ok(html.includes('preload="none"')&&!html.includes('autoplay'))
  assert.ok(html.includes('src="'+new URL(video.contentUrl).pathname+'"'))
  assert.ok(xml.includes('<video:content_loc>'+video.contentUrl+'</video:content_loc>'))
  for(const item of data.image)assert.ok(xml.includes('<image:loc>'+item.contentUrl+'</image:loc>'))
 }
 if(game.includes(path)){
  assert.ok(!html.includes('/scenes/')&&!html.includes('/guide.css'))
  assert.equal(pair.fr,origin+game[1])
  assert.equal(pair.en,origin+'/')
  assert.equal(data.sameAs,'https://github.com/etienne0101/plop.town')
  assert.equal(data.license,'https://www.gnu.org/licenses/gpl-3.0.html')
 }
 for(const [,href] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  const target=new URL(href,url)
  if(target.origin!==origin)continue
  const path=target.pathname
  assert.ok(existsSync(join(dir,path,path.endsWith('/')?'index.html':'')),href)
 }
 if(!game.includes(path)&&!articles.includes(path)){
  const tabs=html.match(/<nav class="tabs">([\s\S]*?)<\/nav>/)?.[1]
  assert.ok(tabs,'Missing navigation on '+url)
  const links=[...tabs.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)]
  const expected=locale==='fr'?['/fr/about/','/fr/','/fr/roadmap/','/fr/updates/','/fr/technical/']:['/about/','/guide/','/roadmap/','/updates/','/technical/']
  assert.deepEqual(links.map(m=>m[1]),expected,url)
  assert.deepEqual(links.filter(m=>m[2].includes('aria-current="page"')).map(m=>m[1]),[new URL(url).pathname],url)
  const paths=url.endsWith('/technical/')?['/technical/','/fr/technical/']:url.endsWith('/updates/')?['/updates/','/fr/updates/']:url.endsWith('/roadmap/')?['/roadmap/','/fr/roadmap/']:url.endsWith('/about/')?['/about/','/fr/about/']:['/guide/','/fr/']
  for(const [lang,path] of [['en',paths[0]],['fr',paths[1]]]){
   assert.ok(html.includes('hreflang="'+lang+'" href="'+origin+path+'"'))
  }
 }
 console.log('Verified',url)
}
assert.equal(titles.size,urls.length)
assert.equal(descriptions.size,urls.length)
