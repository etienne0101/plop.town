import {pageProperties} from './src/audience.js'

const site='https://plop.town'
const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})

// No request body, client identifier or arbitrary fields are accepted.
// The random IDs required by PostHog exist for a single page load only.
export async function countOpen(request,env,send=fetch){
 const h=request.headers
 if(request.method!=='POST'||h.get('Origin')!==site||(request.body!==null&&h.get('Content-Length')!=='0')||
    (h.has('Sec-Fetch-Site')&&h.get('Sec-Fetch-Site')!=='same-origin'))return reply(403)
 if(h.get('DNT')==='1'||h.get('Sec-GPC')==='1')return reply(204)
 const source=h.get('X-Plop-Source')
 const props=pageProperties(source)
 if(!source||source!==props.entry_source)return reply(400)
 const {POSTHOG_TOKEN:token,POSTHOG_REGION:region}=env
 if(!/^phc_[a-zA-Z0-9_-]+$/.test(token)||!['us','eu'].includes(region))return reply(503)
 const id=crypto.randomUUID()
 const session=Date.now().toString(16).padStart(12,'0')
 const event={event:'$pageview',uuid:crypto.randomUUID(),properties:{
  ...props,distinct_id:id,$session_id:session.slice(0,8)+'-'+session.slice(8)+'-7'+crypto.randomUUID().slice(15),
  $process_person_profile:false,$geoip_disable:true,$ip:'0.0.0.0',
  app:'plop.town',environment:'production',schema_version:2,measurement:'basic'
 }}
 try{
  // Build a fresh request. Do not reuse the visitor's headers or IP.
  const response=await send('https://'+region+'.i.posthog.com/batch/',{
   method:'POST',redirect:'manual',signal:AbortSignal.timeout(5000),
   headers:{'Content-Type':'application/json','CF-Connecting-IP':'0.0.0.0',
    'X-Real-IP':'0.0.0.0','X-Forwarded-For':'0.0.0.0'},
   body:JSON.stringify({api_key:token,batch:[event]})
  })
  return reply(response.ok?204:502)
 }catch{return reply(502)}
}
// Only the authenticated Edge Function can request a fixed transactional email.
async function sendCode(request,env){
 if(request.method!=='POST'||!env.PLOP_RELAY||!env.PLOP_RECIPIENT||
    request.headers.get('Authorization')!=='Bearer '+env.PLOP_RELAY)return reply(403)
 const body=await request.text()
 let code=body,to=env.PLOP_RECIPIENT,wait=false
 if(body.startsWith('{')){
  let data
  try{data=JSON.parse(body)}catch{return reply(400)}
  if(typeof data?.address!=='string'||data.address.length>254||!/^[-a-z0-9._+]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(data.address)||typeof data.code!=='string')return reply(400)
  code=data.code;to=data.address;wait=true
 }
 if(!/^[0-9]{8}$/.test(code))return reply(400)
 try{
  await env.CODES.send({
   from:'code@login.plop.town',to,
   subject:wait?'Plop Town · Confirmez votre inscription / Confirm your waitlist request':'Plop Town · Code de connexion / Sign-in code',
   text:`Plop Town · ${code} · Code à usage unique valable 10 minutes. Ne le partagez jamais. / One-time code valid for 10 minutes. Never share it.`,
   html:wait?`<h2>Plop Town</h2><p>Confirmez votre inscription à la liste d’attente dans les 10 minutes avec ce code.</p><strong style="font-size:30px">${code}</strong><p>Enter this code within 10 minutes to join the waitlist. Ignore this email if you didn’t request it.</p>`:`<div style="font:16px/1.6 system-ui,sans-serif;color:#143578;max-width:480px;margin:auto">
<h1>Plop Town</h1>
<p>Votre code de connexion à usage unique<br>Your one-time sign-in code</p>
<strong style="font-size:32px;letter-spacing:4px">${code}</strong>
<p>Saisissez-le dans Gestion → Cloud. Ne le partagez jamais.<br>Enter it in Management → Cloud. Never share this code.</p>
<p>Si vous n’avez rien demandé, ignorez cet e-mail.<br>If you did not request a code, ignore this email.</p>
</div>`
  })
  return reply(204)
 }catch{return reply(502)}
}
export default {
 fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname==='/_code')return url.origin===site&&!url.search?sendCode(request,env):reply(404)
  if(url.pathname!=='/_audience')return env.ASSETS.fetch(request)
  return url.origin===site&&!url.search?countOpen(request,env):reply(404)
 }
}
