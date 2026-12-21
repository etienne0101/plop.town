import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {join, dirname} from 'node:path'
import {stories, scenes} from './stories.mjs'

const site = 'https://plop.town'
const game = ['/', '/fr/jouer/']
const guide = ['/guide/', '/fr/']
const film = '/scenes/brittany-cassis.mp4'
const uploaded = '2026-12-21T16:12:00Z'
const image = key => key === 'snow' ? '/snowy-harbour.webp' : '/scenes/' + key + '.webp'
const dims = key => key === 'snow' ? [1440,848] : [960,540]
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const alternates = paths => ['en','fr','x-default'].map((lang,i) =>
  `<link rel="alternate" hreflang="${lang}" href="${site}${paths[i%2]}">`).join('\n')

function page(story, i) {
  const {paths,cover} = story
  const lang = i ? 'fr' : 'en'
  const {title,heading,intro,sections} = story[lang]
  const url = site + paths[i]
  const poster = site + image(cover)
  const [width,height] = dims(cover)
  const data = {
    '@context':'https://schema.org', '@type':sections ? 'WebPage' : 'ImageGallery',
    url, name:title, description:intro, inLanguage:lang,
    about:{'@id':site+'/#game','@type':'VideoGame',name:'Plop Town'},
    image:sections ? poster : Object.keys(scenes).map(key => ({
      '@type':'ImageObject',contentUrl:site+image(key),caption:scenes[key][i]
    }))
  }
  if (!sections) data.mainEntity = {
    '@type':'VideoObject', name:heading, description:intro, thumbnailUrl:poster,
    contentUrl:site+film, uploadDate:uploaded, duration:'PT10S'
  }
  function figure(key,lazy) {
    const [w,h] = dims(key)
    const caption = escape(scenes[key][i])
    return `<figure><img src="${image(key)}" width="${w}" height="${h}" alt="${caption}" ${lazy?'loading="lazy"':'fetchpriority="high"'}><figcaption>${caption}</figcaption></figure>`
  }
  const body = sections
    ? figure(cover,false) + sections.map(([h,p])=>`<section><h2>${escape(h)}</h2><p>${escape(p)}</p></section>`).join('\n')
    : `<video controls playsinline preload="none" width="640" height="360" poster="${image(cover)}" src="${film}" aria-label="${escape(heading)}"><a href="${film}">MP4</a></video>
<h2>${i?'Du granit breton aux tuiles de Provence':'From Breton granite to Provençal tiles'}</h2>
<div class="views">${['snow','square','cassis','sunset'].map(key=>figure(key,true)).join('\n')}</div>`
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(intro)}">
<meta name="robots" content="max-image-preview:large,max-video-preview:-1">
<link rel="canonical" href="${url}">
${alternates(paths)}
<link rel="icon" href="/house.svg" type="image/svg+xml">
<link rel="stylesheet" href="/guide.css">
<meta property="og:type" content="${sections?'article':'video.other'}">
<meta property="og:site_name" content="Plop Town">
<meta property="og:locale" content="${lang}_CA">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(intro)}">
<meta property="og:image" content="${poster}">
<meta property="og:image:width" content="${width}">
<meta property="og:image:height" content="${height}">
<meta property="og:image:alt" content="${escape(scenes[cover][i])}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${poster}">
<script type="application/ld+json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>
</head>
<body>
<header><a href="${game[i]}"><img src="/house.svg" width="52" height="52" alt=""><img class="wordmark" src="/plop-town.svg" width="180" height="41" alt="Plop Town"></a><a lang="${i?'en':'fr'}" href="${paths[1-i]}">${i?'English':'Français'}</a></header>
<main class="story">
<h1>${escape(heading)}</h1>
<p class="lead">${escape(intro)}</p>
<nav><a class="play" href="${i?game[1]:'/?lang=en'}">${i?'Jouer à Plop Town':'Play Plop Town'}</a><a href="${guide[i]}">${i?'Guide de jeu':'How to play'}</a></nav>
${body}
<footer><h2>${i?'À découvrir':'Explore Plop Town'}</h2>
<ul>${stories.filter(other=>other!==story).map(other=>`<li><a href="${other.paths[i]}">${escape(other[lang].link)}</a></li>`).join('\n')}</ul></footer>
</main>
</body></html>\n`
}

// Reuse the compiled game shell, including its current hashed entry point.
function frenchHome(html) {
  const title = 'Plop Town | Jeu de construction de ville gratuit en ligne'
  const description = 'Construis ta ville sur une carte réelle ou un terrain imaginaire. Un jeu de construction gratuit et open source dans ton navigateur, sans inscription.'
  return html.replace('<html lang="en">','<html lang="fr">')
    .replaceAll(html.match(/<title>(.*?)<\/title>/)[1],title)
    .replaceAll(html.match(/name="description" content="([^"]+)"/)[1],description)
    .replaceAll('en_CA','fr_CA')
    .replaceAll('A waterfront town with a castle and sailboats in Plop Town','Château et voiliers au bord de l’eau dans Plop Town')
    .replace('rel="canonical" href="'+site+'/"','rel="canonical" href="'+site+game[1]+'"')
    .replace('property="og:url" content="'+site+'/"','property="og:url" content="'+site+game[1]+'"')
    .replace('"url": "'+site+'/"','"url": "'+site+game[1]+'"')
    .replace(/<aside>[\s\S]*?<\/aside>/,`<aside><h1>Plop Town</h1>
<p>Construis une ville à ton rythme dans ce jeu gratuit et open source. Choisis un lieu sur le globe ou imagine un paysage. Trace tes rues, bâtis un port et regarde la neige se poser sur les toits. Tes villes restent dans ce navigateur, sans inscription.</p>
<a class="guide" href="/fr/">Guide de jeu</a> · <a class="guide" lang="en" href="/?lang=en">English</a> · <a class="guide" href="/fr/about/">À propos</a> · <a class="guide" href="/fr/galerie/">Galerie</a>
<noscript><p>Active JavaScript pour jouer. Les guides restent disponibles sans JavaScript.</p></noscript></aside>`)
}

function sitemap() {
  const pairs = [game,guide,...['about','roadmap','updates','technical'].map(slug=>['/'+slug+'/','/fr/'+slug+'/']),...stories.map(s=>s.paths)]
  const entries = pairs.flat().map(path=>{
    const story = stories.find(s=>s.paths.includes(path))
    const loc = '<loc>'+site+path+'</loc>'
    const keys = !story ? (guide.includes(path)?['snow']:[]) : story.en.sections ? [story.cover] : Object.keys(scenes)
    const tags = keys.map(key=>`<image:image><image:loc>${site}${image(key)}</image:loc></image:image>`)
    if (story && !story.en.sections) {
      const copy = path.startsWith('/fr/') ? story.fr : story.en
      tags.push(`<video:video>
    <video:thumbnail_loc>${site}${image(story.cover)}</video:thumbnail_loc>
    <video:title>${escape(copy.heading)}</video:title>
    <video:description>${escape(copy.intro)}</video:description>
    <video:content_loc>${site}${film}</video:content_loc>
    <video:duration>10</video:duration>
  </video:video>`)
    }
    return '  <url>'+loc+tags.join('')+'</url>'
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${entries.join('\n')}
</urlset>\n`
}

export function publicStories() {
  const pages = new Map([['/sitemap.xml',sitemap()]])
  for (const story of stories) story.paths.forEach((path,i)=>pages.set(path,page(story,i)))
  return {
    name:'public-stories',
    configureServer(server) {
      server.middlewares.use(async (req,res,next)=>{
        const path = req.url.split('?')[0]
        if (!pages.has(path) && path!==game[1]) return next()
        try {
          res.setHeader('Content-Type',path.endsWith('.xml')?'application/xml':'text/html; charset=utf-8')
          res.end(pages.get(path) ?? await server.transformIndexHtml('/',frenchHome(readFileSync('index.html','utf8'))))
        } catch (error) { next(error) }
      })
    },
    writeBundle:{order:'post',handler({dir}) {
      const output = new Map(pages)
      output.set(game[1], frenchHome(readFileSync(join(dir,'index.html'),'utf8')))
      for (const [path,html] of output) {
        const file = join(dir,path,path.endsWith('/')?'index.html':'')
        mkdirSync(dirname(file),{recursive:true})
        writeFileSync(file,html)
      }
    }}
  }
}
