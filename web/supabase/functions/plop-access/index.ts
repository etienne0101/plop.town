import {createClient} from 'npm:@supabase/supabase-js@2.120.1'
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'}
const reply=(status:number,data:unknown={})=>Response.json(data,{headers,status})
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method!=='POST'||Number(req.headers.get('content-length'))>1024)return reply(400)
 const body=await req.json().catch(()=>null)
 const address=typeof body?.email==='string'?body.email.trim().toLowerCase():''
 if(address.length>254||!/^[-a-z0-9._+]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(address))return reply(400)
 const url=Deno.env.get('SUPABASE_URL')!,relay=Deno.env.get('PLOP_RELAY')
 if(!relay)return reply(503)
 const auth={persistSession:false,autoRefreshToken:false}
 const service=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth})
 const checking=body.token!==undefined
 let code=checking?body.token:String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0')
 if(typeof code!=='string'||!/^\d{8}$/.test(code))return reply(400)
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode([relay,address,code].join(':')))
 const digest=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
 const {data,error}=await service.rpc('plop_challenge',{address,digest,checking})
 if(error)return reply(503)
 if(data==='busy')return reply(429)
 if(checking){
  if(data==='confirmed')return reply(200,{confirmed:true})
  if(data!=='owner')return reply(400)
  const client=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{auth})
  const {data:login}=await client.auth.verifyOtp({type:'email',email:address,token:code})
  if(!login.session)return reply(400)
  const {access_token,refresh_token}=login.session
  return reply(200,{access_token,refresh_token})
 }
 if(data==='recent')return reply(200)
 if(data==='owner'){
  const link=await service.auth.admin.generateLink({type:'magiclink',email:address})
  code=link.data.properties?.email_otp
  if(!code||!/^\d{8}$/.test(code))return reply(503)
 }else if(data!=='send')return reply(400)
 const delivery=await fetch('https://plop.town/_code',{method:'POST',redirect:'error',
  headers:{Authorization:'Bearer '+relay},body:data==='owner'?code:JSON.stringify({address,code})})
 return reply(delivery.status===204?200:503)
})
