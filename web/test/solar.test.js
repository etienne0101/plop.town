import test from 'node:test'
import assert from 'node:assert/strict'
import {solarDate,daylight,solarPosition} from '../src/solar.js'

test('The first camp sets the summer solstice and a shared seasonal calendar',()=>{
 const north=solarDate(1,false),south=solarDate(1,true)
 assert.equal(north.date.toISOString().slice(5,10),'06-21')
 assert.equal(south.date.toISOString().slice(5,10),'12-21')
 const summer=daylight(48.69,north.declination),winter=daylight(48.69,south.declination)
 assert.ok(summer.hours>16&&summer.hours<16.3)
 assert.ok(winter.hours>8&&winter.hours<8.5)
 assert.ok(daylight(-42,south.declination).hours>15)
 assert.equal(solarDate(184,false).date.getTime(),south.date.getTime())
 assert.equal(solarDate(619,false).date.toISOString().slice(0,10),'2028-02-29')
})
test('Local solar noon is south of Brittany and north of Tasmania',()=>{
 const {declination}=solarDate(1,false)
 const sun=h=>solarPosition(48.69,declination,h)
 assert.ok(sun(6).x>0&&sun(18).x<0)
 assert.ok(sun(12).z>0&&solarPosition(-42,declination,12).z<0)
 assert.ok(Math.abs(sun(12).altitude-64.8)<.2)
 assert.equal(sun(0).dark,1)
 assert.equal(sun(12).dark,0)
 assert.ok(Math.abs(sun(daylight(48.69,declination).rise).altitude+.833)<.001)
})
test('Polar day and polar night stay finite throughout the year',()=>{
 const {declination}=solarDate(1,false)
 assert.equal(daylight(78,declination).hours,24)
 assert.equal(daylight(-78,declination).hours,0)
 for(const lat of [-90,-66,0,66,90])for(let day=1;day<=366;day+=7){
  const {declination}=solarDate(day,false)
  const {x,y,z,dark}=solarPosition(lat,declination,0)
  assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-6)
  assert.ok(dark>=0&&dark<=1)
 }
})
