import test from 'node:test'
import assert from 'node:assert/strict'
import {ambience} from '../src/ambience.js'

test('Touch release retries blocked audio and restores interrupted sound',t=>{
 const win=new EventTarget(),doc=new EventTarget()
 doc.querySelector=()=>true // Keep the mixer out of the simulated device.
 for(const [name,value] of Object.entries({window:win,document:doc,location:{search:''},localStorage:{getItem:()=>null}})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,name)
  Object.defineProperty(globalThis,name,{value,configurable:true})
  t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else delete globalThis[name]})
 }
 let device,allowed=false,plays=0
 const param={cancelScheduledValues(){},setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}
 const node={connect:to=>to,gain:param,frequency:param,start(){plays++},stop(){}}
 win.AudioContext=class extends EventTarget{
  constructor(){super();device=this;this.currentTime=0}
  createGain(){return node}
  createBiquadFilter(){return node}
  createOscillator(){return node}
  async suspend(){this.state='suspended'}
  async resume(){if(allowed)this.state='running'}
  close(){this.state='closed'}
 }
 const effects={value:60}
 const input={value:50,closest:()=>({querySelector:()=>effects})}
 const sound=ambience(input)
 t.after(()=>{if(device.state!=='closed')sound.dispose()})
 win.dispatchEvent(new Event('pointerdown'))
 assert.equal(device.state,'suspended')
 allowed=true
 win.dispatchEvent(new Event('touchend'))
 assert.equal(device.state,'running')
 sound.plop('home')
 assert.equal(plays,1)
 device.state='interrupted'
 win.dispatchEvent(new Event('pointerup'))
 assert.equal(device.state,'running')
 input.value=0
 input.oninput()
 device.state='suspended'
 win.dispatchEvent(new Event('touchend'))
 assert.equal(device.state,'running')
 sound.dispose()
 win.dispatchEvent(new Event('touchend'))
 assert.equal(device.state,'closed')
})
