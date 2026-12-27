// Disposable Postgres only. Never connects to a hosted database.
// Pass PGLITE_MODULE to use a separate installation of @electric-sql/pglite.
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite')
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const migration=name=>readFileSync(new URL('../supabase/migrations/'+name+'.sql',import.meta.url),'utf8')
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
${migration('20261227151000_private_game_saves')}
insert into plop_private.owner(email) values ('test@example.invalid');
insert into auth.users values ('${owner}','test@example.invalid',now(),null,null), ('${other}','other@example.invalid',now(),null,null);
insert into auth.sessions values ('${session}','${owner}');
set test.sid='${session}';
`)
async function as(id){
 await pg.exec(`reset role;set role ${id?'authenticated':'anon'};set test.uid='${id||other}'`)
}
const write=(id,rev,parent,text)=>sql('insert into public.plop_game_saves(owner_id,revision,parent,payload) values($1,$2,$3,$4)',[id,rev,parent,text])
const rows=()=>sql('select revision,saved_at from public.plop_game_saves order by position desc limit 10')
const read=async rev=>(await sql('select payload from public.plop_game_saves where revision=$1',[rev]))[0]?.payload
const visit=async link=>(await sql('select public.plop_visit($1,null) as data',[link]))[0].data
const share=async (town,payload=null,stop=false)=>(await sql('select public.plop_share($1,$2,$3) as link',[town,payload,stop]))[0].link


const uuid=()=>crypto.randomUUID(),id=uuid(),city=uuid(),id2=uuid()
await as(owner)
assert.equal((await sql('select public.plop_admin() as enabled'))[0].enabled,true)
await write(owner,id,null,'first')
assert.equal(await read(id),'first')
await assert.rejects(write(owner,uuid(),null,'stale'),{code:'23505'})
await assert.rejects(write(other,uuid(),null,'wrong'),{code:'42501'})
await write(owner,id2,id,'second')
assert.equal((await rows())[0].revision,id2)
await assert.rejects(write(owner,uuid(),id,'old'),{code:'23505'})
await assert.rejects(write(owner,uuid(),id2,'x'.repeat(16777217)),{code:'23514'})
const link=await share(city,'public view')
const active=()=>sql('select * from public.plop_active_visits()')
assert.deepEqual(await active(),[{city,link}])
for(const who of [owner,other,null]){
 await as(who)
 assert.equal((await visit(link)).snapshot,'public view')
 assert.equal(await visit(uuid()),null)
 for(const stmt of ["update public.plop_game_saves set payload='bad'","delete from public.plop_game_saves"])
  await assert.rejects(sql(stmt),{code:'42501'})
 if(who===owner)continue
 if(who)assert.deepEqual(await active(),[])
 else await assert.rejects(active(),{code:'42501'})
 if(who)assert.equal(await read(id),undefined)
 else await assert.rejects(read(id),{code:'42501'})
 await assert.rejects(write(owner,uuid(),id2,'bad'),{code:'42501'})
 await assert.rejects(share(city,'bad'),{code:'42501'})
 await assert.rejects(share(city,null,true),{code:'42501'})
}
await as(owner)
assert.equal(await share(city,null,true),null)
assert.equal(await visit(link),null)
assert.deepEqual(await active(),[])
assert.equal(await read(id2),'second')
assert.equal(await read(id),'first')
await pg.exec('reset role;delete from auth.sessions;set role authenticated')
assert.equal((await rows()).length,0)
await assert.rejects(write(owner,uuid(),id2,'revoked'),{code:'42501'})
console.log('OK: private versions, stale head, size, RLS, owner, other, anonymous, visit, revoke, expired session')
await pg.close()
