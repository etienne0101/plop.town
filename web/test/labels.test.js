import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseLanguage,initialLanguage,label} from '../src/labels.js'

test('Workshop and weather controls use English keys and retain French labels',()=>{
 for (const [key,translation] of Object.entries({'Workshop':'Atelier','Cloud shadows':'Ombres de nuages','Return to game':'Retour au jeu','Solar time':'Heure solaire'})){
  assert.equal(label(key,'en'),key)
  assert.equal(label(key,'fr'),translation)
 }
 assert.equal(label('Unknown','fr'),'Unknown')
})

test('Regional architecture groups are localised in the picker and town settings',()=>{
 for(const [key,fr] of [['Recommended styles','Styles recommandés'],['Other styles','Autres styles']]){
  assert.equal(label(key,'en'),key)
  assert.equal(label(key,'fr'),fr)
 }
})

function page(path,localStorage){
 const location=new URL(path,'https://plop.town')
 const history={state:{},replaceState(state,_,url){
  assert.equal(state,this.state)
  location.href=url.href
 }}
 return {location,history,localStorage}
}

test('A full browser still opens a guide in its language and can switch on reload',()=>{
 const browser=page('/fr/jouer/?local=1#visit=town',{
  getItem:()=>'en',
  setItem(){throw new DOMException('Full','QuotaExceededError')}
 })
 assert.equal(initialLanguage(browser),'fr')
 chooseLanguage('en',browser)
 assert.equal(browser.location.pathname,'/')
 assert.equal(initialLanguage(browser),'en')
 chooseLanguage('fr',browser)
 assert.equal(initialLanguage(browser),'fr')
 assert.equal(browser.location.searchParams.get('local'),'1')
 assert.equal(browser.location.hash,'#visit=town')
})

test('Once language storage works the hint is removed without touching the saved town',()=>{
 const store=new Map([['mapzero.solo.1','saved town']])
 const browser=page('/?lang=fr&local=1',{setItem:store.set.bind(store),getItem:store.get.bind(store)})
 assert.equal(initialLanguage(browser),'fr')
 assert.equal(browser.location.search,'?local=1')
 assert.equal(initialLanguage(browser),'fr')
 chooseLanguage('en',browser)
 assert.equal(initialLanguage(browser),'en')
 assert.equal(store.get('mapzero.solo.1'),'saved town')
})

test('Changing a stored language leaves unrelated query parameters untouched',()=>{
 const browser=page('/?local&theme=ice%20cream#town',{setItem(){}})
 chooseLanguage('fr',browser)
 assert.equal(browser.location.href,'https://plop.town/?local&theme=ice%20cream#town')
})
