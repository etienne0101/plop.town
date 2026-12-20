import {createClient} from '@supabase/supabase-js'
import assert from 'node:assert/strict'
const client=createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_PUBLISHABLE_KEY)
const catalog=await client.from('plop_sounds').select('id,published')
assert.ifError(catalog.error)
assert.ok(catalog.data.every(s=>s.published))
const link=await client.rpc('plop_visit',{link:crypto.randomUUID()})
assert.ifError(link.error)
assert.equal(link.data,null)
for(const [call,args] of [['plop_waitlist',{}],['plop_register',{address:'invalid'}],['plop_admin',{}],['plop_share',{town:crypto.randomUUID()}]]){
 const response=await client.rpc(call,args)
 assert.ok([401,403].includes(response.status),call+' '+response.status)
}
const users=await client.functions.invoke('plop-users',{body:{action:'list'}})
assert.ok([401,403].includes(users.error?.context?.status))
console.log('Public catalog, invalid visit and anonymous access checks passed.')
const history=await client.from('plop_town_days').select('day').limit(1)
assert.ok([401,403].includes(history.status),'Private town history '+history.status)
const styles=await client.from('plop_styles').select('state,official')
assert.ifError(styles.error)
assert.ok(styles.data.every(row=>row.state==='option'||row.state==='default'&&row.official))
