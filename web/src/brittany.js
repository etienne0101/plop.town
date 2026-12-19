import {N,C} from './land.js'

// North Finistère. Keep only the landscape and the original parcel layout.
// The mask predates the export's rounding of elevations to decimetres.
export function brittany(buffer){
 const data=new DataView(buffer),size=N*N
 if(data.byteLength!==3*size)throw Error('Invalid starter terrain')
 const h=new Float32Array(size),water=new Uint8Array(size),cover=water.slice(),ground=water.slice(),mask=water.slice()
 for(let i=0;i<size;i++){
  h[i]=data.getInt16(i*3,true)/10
  const flags=data.getUint8(i*3+2)
  ground[i]=flags&15
  cover[i]=(flags>>4)&3
  water[i]=(flags>>6)&1
  mask[i]=flags>>7
 }
 return {
  field:{h,water,cover,ground},center:[-3.849635124206543,48.68962889692219],code:'FR-29',style:'breton',
  site:{mask,bridges:[],anchor:C,min:-.5220757722854614,max:49.150474548339844,region:'Rocailles',
   trees:.004059328649492584,slope:7.198273915976073,area:1.00078125},
  gridVersion:3,meshSeed:1078065117,hubs:[C,10977,14709,6905,15174],meshAngle:.594192547713007,gridBlend:.32
 }
}
