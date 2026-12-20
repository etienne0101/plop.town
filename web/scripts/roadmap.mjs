// Builds ROADMAP.md and the roadmap and update pages from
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
 en:join(web,'public','roadmap','index.html'),
 fr:join(web,'public','fr','roadmap','index.html'),
 newsEn:join(web,'public','updates','index.html'),
 newsFr:join(web,'public','fr','updates','index.html')
}
const start='<!-- roadmap:start -->',end='<!-- roadmap:end -->'

const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
const short=d=>{const [,m,dd]=d.split('-').map(Number);return months[m-1]+' '+dd}
export const statuses=['doing','todo','waitlist','later','done']
const rank={doing:0,todo:1,waitlist:2,later:3}
// Open items: in progress first, then next by priority, then later ideas.
const open=items=>items.filter(i=>i.status!=='done').sort((a,b)=>rank[a.status]-rank[b.status]||(a.priority??9)-(b.priority??9))
const finished=items=>items.filter(i=>i.status==='done').sort((a,b)=>b.done.localeCompare(a.done))
const asked='Requested by a player'
const tag={doing:'In progress',waitlist:'[Join the waitlist](https://plop.town/?lang=en&cloud=waitlist)',later:'Later'}
const inArea=(items,c)=>open(items).filter(i=>i.category===c.id)

export function markdown({categories,items}){
 const title=Object.fromEntries(categories.map(c=>[c.id,c.title]))
 const notes=i=>[i.by==='player'&&i.status!=='waitlist'?asked:'',tag[i.status]||''].filter(Boolean).map(t=>' *'+t+'.*').join('')
 return ['# Plop Town roadmap','',
  'Generated from `web/roadmap.json`: edit it, then run `npm run roadmap` in `web/`. See [how to add an item](AGENTS.md#roadmap).','',
  ...categories.flatMap(c=>{
   const rows=inArea(items,c)
   return ['## '+c.title,'','_'+c.scope+'_','',...(rows.length?rows.map(i=>'- '+i.text+notes(i)):['Nothing planned yet.']),'']
  }),
  '## Done','','| Date | Area | Change | Commit |','|---|---|---|---|',
  ...finished(items).map(i=>'| '+i.done+' | '+title[i.category]+' | '+i.text+notes(i)+' | '+i.commit+' |'),''].join('\n')
}

export function section({categories,items},fr=false,news=false){
 const li=(i,extra='')=>{
  const text=escape(fr&&i.fr||i.text)
  const idea=i.by==='player'?' <em>'+(fr?'Idée de joueur':asked)+'</em>':''
  if(i.status==='waitlist'){
   const url='/?lang='+(fr?'fr':'en')+'&amp;cloud=waitlist'
   const invite=fr?'Sur liste d’attente · S’inscrire':'Join the waitlist'
   return '<li class="waitlisted"><a href="'+url+'">'+text+' <span>'+invite+' →</span></a></li>'
  }
  const status=(fr?{doing:'En cours',later:'Plus tard'}:tag)[i.status]
  return '<li>'+text+idea+(status?' <em>'+status+'</em>':'')+extra+'</li>'
 }
 const list=(title,rows)=>rows.length?['<h2>'+escape(title)+'</h2>','<ul class="roadmap">',...rows,'</ul>']:[]
 if(news)return [start,'<ul class="roadmap">',...finished(items).map(i=>li(i,' <time datetime="'+i.done+'">'+(fr?i.done:short(i.done))+'</time>')),'</ul>',end].join('\n')
 return [start,
  ...categories.flatMap(c=>list(fr&&c.fr||c.title,inArea(items,c).map(i=>li(i)))),
  '<p><a href="https://github.com/etienne0101/plop.town/issues/new">'+(fr?'Proposer une idée':'Share an idea')+'</a></p>',end].join('\n')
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
  [paths.newsEn]:place(read(paths.newsEn),section(data,false,true)),
  [paths.newsFr]:place(read(paths.newsFr),section(data,true,true)),
  [paths.en]:place(read(paths.en),section(data)),
  [paths.fr]:place(read(paths.fr),section(data,true))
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
