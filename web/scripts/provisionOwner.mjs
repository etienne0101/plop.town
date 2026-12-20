// Run once from web/ after linking and applying the private cloud migration.
// No magic link is sent. Ownership requires verification by the mailbox.
import {execFileSync} from 'node:child_process'
import {createClient} from '@supabase/supabase-js'
import {readFileSync} from 'node:fs'
const ref=readFileSync('supabase/.temp/project-ref','utf8').trim()
const email=process.argv[2]?.toLowerCase()
if(!/^[a-z0-9._+-]+@[a-z0-9.-]+$/.test(email)||ref!=='qovrafseejhdrwmomyuf')throw Error('Check project and owner')
const cli=(...args)=>execFileSync('node_modules/.bin/supabase',args,{encoding:'utf8',stdio:['ignore','pipe','inherit']})
const response=JSON.parse(cli('projects','api-keys','--reveal','-o','json'))
const keys=Array.isArray(response)?response:response.keys||response.api_keys
const key=keys?.find(k=>k.type==='secret')||keys?.find(k=>k.name==='service_role')
if(!key?.api_key)throw Error('Server key unavailable')
const client=createClient('https://'+ref+'.supabase.co',key.api_key,{auth:{persistSession:false,autoRefreshToken:false}})
const {error}=await client.auth.admin.createUser({email,email_confirm:false})
if(error&&error.code!=='email_exists')throw Error(error.code)
cli('db','query','--remote','--yes',`insert into plop_private.owner(email) select email from auth.users where lower(email)='${email}' on conflict do nothing`)
console.log('Owner provisioning finished. Email verification required.')
