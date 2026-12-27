import {gzipSync,gunzipSync,strToU8,strFromU8} from 'fflate'

// Keep the old, plain JSON slot readable by older builds. Only a device
// that cannot fit a new plain save needs this separate, same-origin copy.
// The exact legacy baseline is retained, not just a fingerprint.
export const compactKey='mapzero.solo.compact.1'
const maxBytes=32*1024*1024
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let bit=0;bit<8;bit++)i=(i>>>1)^((i&1)?0xedb88320:0)
 return i>>>0
})
function crc(bytes){
 let value=0xffffffff
 for(let i=0;i<bytes.length;i++)value=(value>>>8)^crcTable[(value^bytes[i])&255]
 return (value^0xffffffff)>>>0
}
function pack(text){
 const bytes=strToU8(text)
 if(bytes.length>maxBytes)throw Error('Local save too large')
 return btoa(strFromU8(gzipSync(bytes,{level:1,mtime:0}),true))
}
function unpack(text){
 if(typeof text!=='string'||text.length>maxBytes*2)throw Error('Invalid compact save')
 const bytes=strToU8(atob(text),true)
 if(bytes.length<18)throw Error('Invalid compact save')
 const trailer=new DataView(bytes.buffer,bytes.byteOffset+bytes.length-8,8)
 const size=trailer.getUint32(4,true)
 if(size>maxBytes)throw Error('Local save too large')
 const raw=gunzipSync(bytes)
 if(raw.length!==size||crc(raw)!==trailer.getUint32(0,true))throw Error('Damaged compact save')
 return strFromU8(raw)
}
export function readCompact(value){
 if(value==null)return null
 const record=JSON.parse(value)
 if(record?.version!==1||typeof record.active!=='boolean'||!(record.base===null||typeof record.base==='string')||typeof record.text!=='string')throw Error('Invalid compact save')
 return {active:record.active,base:record.base,legacy:record.base===null?null:unpack(record.base),text:unpack(record.text)}
}
export const compactBase=legacy=>legacy===null?null:pack(legacy)
export const compactCopy=(base,text)=>JSON.stringify({version:1,active:true,base,text:pack(text)})
