import test from 'node:test'
import assert from 'node:assert/strict'
import {channel} from '../src/audience.js'
import worker,{countOpen} from '../worker.js'

const config={POSTHOG_REGION:'us',POSTHOG_TOKEN:'phc_example'}
const request=(headers={},opts={})=>new Request('https://plop.town/_audience',{
 method:'POST',headers:{Origin:'https://plop.town','X-Plop-Source':'reddit',...headers},...opts})

test('attribution only uses approved source names and domain boundaries',()=>{
 assert.equal(channel('?utm_source=TikTok&private=value',''),'tiktok')
 assert.equal(channel('','android-app://com.reddit.frontpage/private'),'reddit')
 assert.equal(channel('','https://www.reddit.com/r/private'),'reddit')
 assert.equal(channel('','https://notreddit.com'),'other')
 assert.equal(channel('?utm_source=__proto__',''),'direct')
 assert.equal(channel('','https://reddit.com.private.example'),'other')
})

test('the relay builds new outbound headers and independent single-use events',async()=>{
 const sent=[]
 const capture=async(url,init)=>{sent.push({url,...init});return {ok:true}}
 for(let i=0;i<2;i++){
  const req=request({'CF-Connecting-IP':'192.0.2.40','cookie':'private','user-agent':'private',
   referer:'https://private.example','X-Forwarded-For':'192.0.2.40'})
  assert.equal((await countOpen(req,config,capture)).status,204)
 }
 assert.doesNotMatch(JSON.stringify(sent),/192\.0\.2|private|cookie|language|layout|mapzero/)
 const [a,b]=sent.map(r=>{
  assert.equal(r.url,'https://us.i.posthog.com/batch/')
  assert.equal(r.redirect,'manual')
  const {batch}=JSON.parse(r.body)
  assert.deepEqual(batch.map(x=>x.event),['$pageview'])
  return batch[0].properties
 })
 assert.notEqual(a.distinct_id,b.distinct_id)
 assert.notEqual(a.$session_id,b.$session_id)
 assert.equal(a.$referring_domain,'reddit.com')
 assert.equal(a.$process_person_profile,false)
 assert.equal(a.$geoip_disable,true)
 assert.equal(a.measurement,'basic')
})

test('the relay rejects arbitrary fields, foreign origins, unconfigured projects and privacy signals',async()=>{
 let calls=0
 const send=async()=>{calls++;return {ok:true}}
 for(const req of [request({Origin:'https://example.org'}),request({'X-Plop-Source':'private'}),
  request({'Sec-GPC':'1'}),request({DNT:'1'}),request({},{body:'private'}),request({},{method:'GET'})]){
  await countOpen(req,config,send)
 }
 await countOpen(request(),{},send)
 assert.equal(calls,0)
 assert.equal((await countOpen(request(),config,async()=>{throw Error()})).status,502)
 const assets={fetch:()=>new Response('game')}
 assert.equal(await (await worker.fetch(new Request('https://plop.town/'),{ASSETS:assets})).text(),'game')
})

test('Code delivery accepts only a server request and always uses the configured destination',async()=>{
 const mail=[]
 const env={PLOP_RELAY:'fixture',PLOP_RECIPIENT:'owner@example.invalid',CODES:{send:async m=>mail.push(m)}}
 const post=(body,token)=>worker.fetch(new Request('https://plop.town/_code',{method:'POST',headers:{Authorization:'Bearer '+token},body}),env)
 assert.equal((await post('12345678','other')).status,403)
 assert.equal((await post('12345678\nCc: test','fixture')).status,400)
 assert.equal((await post('01234567','fixture')).status,204)
 assert.equal(mail.length,1)
 assert.equal(mail[0].to,env.PLOP_RECIPIENT)
 assert.ok(mail[0].html.includes('01234567')&&mail[0].text.includes('01234567'))
})

test('Waitlist codes use the fixed template and reject invalid recipient headers',async()=>{
 const messages=[]
 const env={PLOP_RELAY:'fixture',PLOP_RECIPIENT:'owner@example.invalid',CODES:{send:async m=>messages.push(m)}}
 const post=address=>worker.fetch(new Request('https://plop.town/_code',{method:'POST',headers:{Authorization:'Bearer fixture'},body:JSON.stringify({code:'12345678',address})}),env)
 assert.equal((await post('user@example.invalid\nBcc: other@example.invalid')).status,400)
 assert.equal((await post('new@example.invalid')).status,204)
 assert.equal(messages.length,1)
 assert.equal(messages[0].to,'new@example.invalid')
 assert.match(messages[0].html,/waitlist/)
})
