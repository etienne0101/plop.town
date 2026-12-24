// Every release replaces the files of the one before, so a tab left open
// asks for a globe or a town that is gone. Compare the script this tab
// started from with the one the site serves now. No answer means no release:
// a player without a connection must never lose the page.
export async function replaced(entry=document.querySelector('script[type="module"][src]')?.getAttribute('src'),get=url=>fetch(url,{cache:'no-store',signal:AbortSignal.timeout(4000)})){
 if(!entry)return false
 try{
  const page=await get(location.pathname)
  if(!page.ok)return false
  const html=await page.text()
  return /<script[^>]+type="module"/.test(html)&&!html.includes(entry)
 }catch{return false}
}
