// Disposable Postgres only. Never connects to a hosted database.
// Pass PGLITE_MODULE to use a separate installation of @electric-sql/pglite.
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite')
import {readdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {townFixture} from './townFixture.mjs'
const migration=name=>readFileSync(new URL('../supabase/migrations/'+name+'.sql',import.meta.url),'utf8')
// Keep a single migration matching the applied version. A stale copy would be pending.
const saves='20261227165703_private_game_saves'
const files=readdirSync(new URL('../supabase/migrations/',import.meta.url))
assert.deepEqual(files.filter(f=>f.endsWith('_private_game_saves.sql')),[saves+'.sql'])
// Use the actual owner and visit functions, with isolated auth fixtures.
const old=migration('20261220035654_private_cloud')
const pg=new PGlite()
const owner=crypto.randomUUID(),other=crypto.randomUUID(),session=crypto.randomUUID()
async function sql(q,p=[]){return (await pg.query(q,p)).rows}
await pg.exec(`
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
create table auth.sessions(id uuid primary key,user_id uuid);
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('session_id',current_setting('test.sid'))$$;
grant usage on schema auth to anon,authenticated;
${old.slice(0,old.indexOf('create table public.plop_sounds'))}
${old.slice(old.indexOf('create table plop_private.visits'),old.indexOf('grant execute on function public.plop_refresh(uuid,text) to authenticated;'))}
grant execute on function public.plop_refresh(uuid,text) to authenticated;
${migration(saves)}
insert into plop_private.owner(email) values ('test@example.invalid');
insert into auth.users values ('${owner}','test@example.invalid',now(),null,null), ('${other}','other@example.invalid',now(),null,null);
insert into auth.sessions values ('${session}','${owner}');
set test.sid='${session}';
`)
async function as(id){
 await pg.exec(`reset role;set role ${id?'authenticated':'anon'};set test.uid='${id||other}'`)
}
const write=(id,rev,parent,text)=>sql('insert into public.plop_game_saves(owner_id,revision,parent,payload) values($1,$2,$3,$4)',[id,rev,parent,text])
const rows=()=>sql('select revision,saved_at,used_bytes,version_count from public.plop_game_saves order by position desc limit 256')
const read=async rev=>(await sql('select payload from public.plop_game_saves where revision=$1',[rev]))[0]?.payload
const visit=async link=>(await sql('select public.plop_visit($1,null) as data',[link]))[0].data
const share=async (town,payload=null,stop=false)=>(await sql('select public.plop_share($1,$2,$3) as link',[town,payload,stop]))[0].link
async function activeVisits(){return sql('select * from public.plop_active_visits()')}


const uuid=()=>crypto.randomUUID(),id=uuid(),city=uuid(),id2=uuid()
await as(owner)
assert.equal((await sql('select public.plop_admin() as enabled'))[0].enabled,true)
// Measure logical UTF-8 bytes separately from local PostgreSQL allocation
// (including TOAST and indexes). Compression varies with each town.
const size=async()=>Number((await sql("select pg_total_relation_size('public.plop_game_saves') as bytes"))[0].bytes)
const {game,c,cells}=townFixture(18,24)
c.name='Harbour'
await pg.exec('begin')
const before=await size()
let parent=null,bytes=0,lastPayload
for(let day=1;day<=10;day++){
 game.day=day
 const text=JSON.stringify(game,(_,v)=>ArrayBuffer.isView(v)?Array.from(v,x=>Math.round(x*10)/10):v)
 const revision=uuid()
 await write(owner,revision,parent,text)
 bytes+=Buffer.byteLength(text)
 parent=revision
 lastPayload=text
}
assert.equal((await rows())[0].used_bytes,bytes)
assert.deepEqual(await activeVisits(),[])
// Switch to another owner session in this disposable transaction.
// The full save should be readable without creating any public visit.
const secondSession=uuid()
await pg.exec(`reset role;insert into auth.sessions values ('${secondSession}','${owner}');
 set test.sid='${secondSession}';set role authenticated`)
const history=await rows()
assert.equal(history[0].revision,parent)
assert.equal(await read(parent),lastPayload)
assert.deepEqual(await activeVisits(),[])
console.log({cells,versions:10,bytes,allocated:await size()-before})
await pg.exec('rollback')
await write(owner,id,null,'first')
assert.equal(await read(id),'first')
await assert.rejects(write(owner,uuid(),null,'stale'),{code:'23505'})
await assert.rejects(write(other,uuid(),null,'wrong'),{code:'42501'})
await write(owner,id2,id,'second')
assert.equal((await rows())[0].revision,id2)
await assert.rejects(write(owner,uuid(),id,'old'),{code:'23505'})
await assert.rejects(write(owner,uuid(),id2,'x'.repeat(16777217)),{code:'23514'})
const link=await share(city,'public view')
assert.deepEqual(await activeVisits(),[{city,link}])
for(const who of [owner,other,null]){
 await as(who)
 const view=await visit(link)
 assert.deepEqual(Object.keys(view).sort(),['revision','snapshot'])
 assert.equal(view.snapshot,'public view')
 assert.equal(await visit(uuid()),null)
 for(const stmt of ["update public.plop_game_saves set payload='bad'","delete from public.plop_game_saves"])
  await assert.rejects(sql(stmt),{code:'42501'})
 if(who===owner)continue
 if(who)assert.deepEqual(await activeVisits(),[])
 else await assert.rejects(activeVisits(),{code:'42501'})
 if(who)assert.equal(await read(id),undefined)
 else await assert.rejects(read(id),{code:'42501'})
 await assert.rejects(write(owner,uuid(),id2,'bad'),{code:'42501'})
 await assert.rejects(share(city,'bad'),{code:'42501'})
 await assert.rejects(share(city,null,true),{code:'42501'})
}
await as(owner)
assert.equal(await share(city,null,true),null)
assert.equal(await visit(link),null)
assert.deepEqual(await activeVisits(),[])
assert.equal(await read(id2),'second')
assert.equal(await read(id),'first')
// Only the database may account for storage. A stale parent cannot
// fork the history, and exhaustion must never remove a working copy.
assert.deepEqual((await rows()).map(r=>r.used_bytes),[11,5])
await assert.rejects(sql('insert into public.plop_game_saves(owner_id,revision,parent,payload,used_bytes) values($1,$2,$3,$4,0)',[owner,uuid(),id2,'fake']),{code:'42501'})
const append=async(parent,text)=>{
 const next=uuid()
 await write(owner,next,parent,text)
 return next
}
let head=await append(id2,'é')
assert.equal((await rows())[0].used_bytes,13)
await pg.exec('begin')
for(let n=4;n<=256;n++)head=await append(head,'{}')
await pg.exec('savepoint full_history')
await assert.rejects(append(head,'{}'),{code:'PT413'})
await pg.exec('rollback to full_history')
assert.equal((await rows()).length,256)
assert.equal(await read(head),'{}')
assert.equal(await read(id),'first')
await pg.exec('rollback')
head=(await rows())[0].revision
// Allocate in SQL rather than send four large inputs through the test driver.
for(let i=0;i<4;i++){
 const next=uuid()
 await sql("insert into public.plop_game_saves(owner_id,revision,parent,payload) values($1,$2,$3,repeat('x',$4))",[owner,next,head,16777216-(i===0?13:0)])
 head=next
}
assert.equal((await rows())[0].used_bytes,64*1024*1024)
await assert.rejects(append(head,'x'),{code:'PT413'})
assert.equal((await rows()).length,7)
assert.equal(await read(id),'first')
assert.equal((await read(head)).length,16777216)
await pg.exec('reset role;delete from auth.sessions;set role authenticated')
assert.equal((await rows()).length,0)
await assert.rejects(write(owner,uuid(),id2,'revoked'),{code:'42501'})
console.log('OK: two owner sessions, byte and version budgets, private versions, stale head, size, RLS, owner, other, anonymous, visit, revoke, expired session')
await pg.close()
