import {createClient} from '@supabase/supabase-js'
export const db=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,{
 auth:{persistSession:true,autoRefreshToken:true,flowType:'pkce',detectSessionInUrl:false,storageKey:'plop.auth'}
})
export async function result(request){
 const {data,error}=await request
 if(error)throw error
 return data
}
export const sounds=()=>db.storage.from('plop-sounds')
export const listSounds=()=>result(db.from('plop_sounds').select('*').order('name'))
export async function signInCallback(){
 const url=new URL(location.href)
 const code=url.searchParams.get('code')
 url.searchParams.delete('code')
 history.replaceState(history.state,'',url)
 await result(db.auth.exchangeCodeForSession(code))
}
