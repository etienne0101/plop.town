import {createClient} from 'npm:@supabase/supabase-js@2.120.1'
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'}
const reply=(data:unknown,status=200)=>Response.json(data,{headers,status})
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method!=='POST')return reply({},405)
 const url=Deno.env.get('SUPABASE_URL')!
 const Authorization=req.headers.get('Authorization')||''
 const client=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization}}})
 const {data:{user}}=await client.auth.getUser(Authorization.replace(/^Bearer /,''))
 if(!user||!(await client.rpc('plop_admin')).data)return reply({},403)
 const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!).auth.admin
 try{
  const {action,id,email,name,page}=await req.json()
  if(action==='list'){
   const {data,error}=await admin.listUsers({page:Math.max(1,Number(page)||1),perPage:50})
   if(error)throw error
   return reply(data.users.map(u=>({id:u.id,email:u.email,name:u.user_metadata?.name||'',owner:u.id===user.id})))
  }
  if(action==='add'){
   const {error}=await admin.createUser({email,email_confirm:false,user_metadata:{name}})
   return reply({},error?400:200)
  }
  if(!id||id===user.id||!['edit','delete'].includes(action))return reply({},400)
  const {error}=action==='delete'?await admin.deleteUser(id):await admin.updateUserById(id,{user_metadata:{name}})
  return reply({},error?400:200)
 }catch{return reply({},400)}
})
