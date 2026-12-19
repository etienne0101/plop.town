// Builds ROADMAP.md and the roadmap section of both About pages from
// web/roadmap.json, so one edit updates every copy.
//   node scripts/roadmap.mjs          write the files
//   node scripts/roadmap.mjs --check  fail if a copy is out of date
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'

const web=join(dirname(fileURLToPath(import.meta.url)),'..')
export const paths={
 data:join(web,'roadmap.json'),
 markdown:join(web,'..','ROADMAP.md'),
 en:join(web,'public','about','index.html'),
 fr:join(web,'public','fr','about','index.html')
}
const start='<!-- roadmap:start -->',end='<!-- roadmap:end -->'
// The roadmap is public and stays in English on every page.
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
const short=d=>{const [,m,dd]=d.split('-').map(Number);return months[m-1]+' '+dd}
export const statuses=['doing','todo','later','done']
const rank={doing:0,todo:1,later:2}
// Open items: in progress first, then next by priority, then later ideas.
const open=items=>items.filter(i=>i.status!=='done').sort((a,b)=>rank[a.status]-rank[b.status]||(a.priority??9)-(b.priority??9))
const finished=items=>items.filter(i=>i.status==='done').sort((a,b)=>b.done.localeCompare(a.done))
const asked='Requested by a player'
const tag={doing:'In progress',later:'Later'}
const inArea=(items,c)=>open(items).filter(i=>i.category===c.id)

export function markdown({categories,items}){
 const title=Object.fromEntries(categories.map(c=>[c.id,c.title]))
 const notes=i=>[i.by==='player'?asked:'',tag[i.status]||''].filter(Boolean).map(t=>' *'+t+'.*').join('')
 return ['# Plop Town roadmap','',
  'Generated from `web/roadmap.json`: edit it, then run `npm run roadmap` in `web/`. See [how to add an item](AGENTS.md#roadmap).','',
  ...categories.flatMap(c=>{
   const rows=inArea(items,c)
   return ['## '+c.title,'','_'+c.scope+'_','',...(rows.length?rows.map(i=>'- '+i.text+notes(i)):['Nothing planned yet.']),'']
  }),
  '## Done','','| Date | Area | Change | Commit |','|---|---|---|---|',
  ...finished(items).map(i=>'| '+i.done+' | '+title[i.category]+' | '+i.text+notes(i)+' | '+i.commit+' |'),''].join('\n')
}

export function section({categories,items}){
 const notes=i=>[i.by==='player'?asked:'',tag[i.status]||''].filter(Boolean).map(t=>' <em>'+t+'</em>').join('')
 const li=(i,extra='')=>'<li>'+escape(i.text)+notes(i)+extra+'</li>'
 const list=(title,rows)=>rows.length?['<h3>'+escape(title)+'</h3>','<ul class="roadmap">',...rows,'</ul>']:[]
 return [start,'<h2 id="roadmap">Roadmap</h2>',
  ...categories.flatMap(c=>list(c.title,inArea(items,c).map(i=>li(i)))),
  ...list('Recently added',finished(items).slice(0,6).map(i=>li(i,' <time datetime="'+i.done+'">'+short(i.done)+'</time>'))),
  '<p>Have an idea? <a href="https://github.com/etienne0101/plop.town/issues/new">Share it</a>.</p>',end].join('\n')
}
export function place(html,block){
 const a=html.indexOf(start),b=html.indexOf(end)
 if(a<0||b<a)throw new Error('roadmap markers missing')
 return html.slice(0,a)+block+html.slice(b+end.length)
}
export function build(read=p=>readFileSync(p,'utf8')){
 const data=JSON.parse(read(paths.data))
 return {
  [paths.markdown]:markdown(data),
  [paths.en]:place(read(paths.en),section(data)),
  [paths.fr]:place(read(paths.fr),section(data))
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const files=build(),check=process.argv.includes('--check')
 let stale=0
 for(const [path,text] of Object.entries(files)){
  let old='';try{old=readFileSync(path,'utf8')}catch{}
  if(old===text)continue
  stale++
  if(check)console.error('Out of date: '+path)
  else writeFileSync(path,text)
 }
 if(check&&stale){console.error('Run npm run roadmap in web/.');process.exit(1)}
 console.log(check?'Roadmap copies are up to date.':'Roadmap written ('+stale+' file(s) changed).')
}
