import {createClient} from 'npm:@supabase/supabase-js@2.120.1'
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'}
const reply=(status:number)=>Response.json({}, {headers,status})
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method!=='POST'||Number(req.headers.get('content-length'))>1024)return reply(400)
 const body=await req.json().catch(()=>null)
 const address=typeof body?.email==='string'?body.email.trim().toLowerCase():''
 if(address.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(address)||address.split('@').length!==2)return reply(400)
 const url=Deno.env.get('SUPABASE_URL')!
 const auth={persistSession:false,autoRefreshToken:false}
 const service=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth})
 const {data,error}=await service.rpc('plop_register',{address})
 if(error)return reply(503)
 if(data==='busy')return reply(429)
 if(data==='code'){
  const relay=Deno.env.get('PLOP_RELAY')
  if(!relay)return reply(503)
  const link=await service.auth.admin.generateLink({type:'magiclink',email:address})
  const code=link.data.properties?.email_otp
  if(!code||!/^[0-9]{8}$/.test(code))return reply(503)
  const delivery=await fetch('https://plop.town/_code',{method:'POST',redirect:'error',
   headers:{Authorization:'Bearer '+relay},body:code})
  if(delivery.status!==204)return reply(503)
 }
 // The same response covers new signups, duplicates and sign-in requests.
 return reply(200)
})
