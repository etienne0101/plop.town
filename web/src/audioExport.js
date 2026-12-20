import {maxBytes} from './soundRules.js'

// Render before upload. The public recording must not contain deleted audio.
function wav(input){
 const channels=input.numberOfChannels,rate=input.sampleRate
 const bytes=44+input.length*channels*2
 if(bytes>maxBytes)throw new RangeError()
 const data=new Uint8Array(bytes),v=new DataView(data.buffer)
 const text=(i,s)=>data.set(new TextEncoder().encode(s),i)
 text(0,'RIFF');v.setUint32(4,bytes-8,true);text(8,'WAVEfmt ')
 v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true)
 v.setUint32(24,rate,true);v.setUint32(28,rate*channels*2,true)
 v.setUint16(32,channels*2,true);v.setUint16(34,16,true)
 text(36,'data');v.setUint32(40,bytes-44,true)
 for(let c=0;c<channels;c++){
  const samples=input.getChannelData(c)
  for(let i=0;i<input.length;i++)v.setInt16(44+2*(i*channels+c),Math.round(32767*Math.max(-1,Math.min(1,samples[i]))),true)
 }
 return new File([data],'clip.wav',{type:'audio/wav'})
}

// Ogg encapsulation (RFC 3533). Flush short groups of complete Opus packets.
function page(packets,seq,granule,flags){
 const laces=[]
 let bytes=0
 for(const p of packets){
  bytes+=p.length
  for(let i=p.length;i>=255;i-=255)laces.push(255)
  laces.push(p.length%255)
 }
 const raw=new Uint8Array(27+laces.length+bytes),v=new DataView(raw.buffer)
 raw.set([79,103,103,83,0,flags])
 v.setBigUint64(6,BigInt(granule),true)
 v.setUint32(14,1,true);v.setUint32(18,seq,true)
 raw[26]=laces.length;raw.set(laces,27)
 let offset=27+laces.length
 for(const p of packets){raw.set(p,offset);offset+=p.length}
 let crc=0
 for(const byte of raw){
  crc^=byte<<24
  for(let bit=0;bit<8;bit++)crc=(crc<<1)^(crc<0?0x04c11db7:0)
 }
 v.setUint32(22,crc,true)
 return raw
}

async function opus(buffer){
 const rate=48000,channels=buffer.numberOfChannels
 const config={codec:'opus',sampleRate:rate,numberOfChannels:channels,
  bitrate:Math.min(channels*72000,Math.floor(7*maxBytes/buffer.duration)),opus:{frameDuration:20000}}
 if(channels>2||config.bitrate<12000||!(await AudioEncoder.isConfigSupported(config)).supported)throw Error()
 let input=buffer
 if(input.sampleRate!==rate){
  const offline=new OfflineAudioContext(channels,Math.round(input.duration*rate),rate)
  const source=offline.createBufferSource()
  source.buffer=buffer;source.connect(offline.destination);source.start()
  input=await offline.startRendering()
 }
 const packets=[]
 let head,failed
 const encoder=new AudioEncoder({
  output(chunk,metadata){
   const desc=metadata?.decoderConfig?.description
   if(desc)head=new Uint8Array(desc)
   const packet=new Uint8Array(chunk.byteLength)
   chunk.copyTo(packet);packets.push(packet)
  },
  error(err){failed=err}
 })
 try{
  encoder.configure(config)
  const data=new Float32Array(960*channels)
  for(let i=0;i<input.length+960;i+=960){
   data.fill(0)
   for(let c=0;c<channels;c++)data.set(input.getChannelData(c).subarray(i,i+960),960*c)
   const audio=new AudioData({format:'f32-planar',sampleRate:rate,numberOfChannels:channels,
    numberOfFrames:960,timestamp:i/960*20000,data})
   encoder.encode(audio);audio.close()
   if(encoder.encodeQueueSize>50)await new Promise(resolve=>setTimeout(resolve,4))
   if(failed)throw failed
  }
  await encoder.flush()
 }finally{if(encoder.state!=='closed')encoder.close()}
 if(head?.length!==19||new TextDecoder().decode(head.subarray(0,8))!=='OpusHead')throw Error()
 const samples=input.length+new DataView(head.buffer).getUint16(10,true)
 const count=Math.ceil(samples/960)
 if(packets.length<count)throw Error()
 const tags=new Uint8Array(16)
 tags.set(new TextEncoder().encode('OpusTags'))
 const pages=[page([head],0,0,2),page([tags],1,0,0)]
 for(let i=0;i<count;i+=25){
  const end=Math.min(i+25,count)
  pages.push(page(packets.slice(i,end),pages.length,Math.min(end*960,samples),end===count?4:0))
 }
 const file=new File(pages,'clip.ogg',{type:'audio/ogg'})
 if(file.size>maxBytes)throw new RangeError()
 return file
}

export async function exportClip(input){
 if(globalThis.AudioEncoder&&input.length*input.numberOfChannels>240000){
  try{return await opus(input)}catch{/* PCM is also available on older browsers. */}
 }
 return wav(input)
}
