import {readdirSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync} from 'node:zlib'

export const limits={raw:6000000,compressed:2000000,js:910000,retained:75000000}
export function buildSize(dir){
 let raw=0,compressed=0,js=0,audio=0,maxClip=0
 for(const file of readdirSync(dir,{recursive:true,withFileTypes:true})){
  if(!file.isFile())continue
  const data=readFileSync(join(file.parentPath,file.name))
  if(resolve(file.parentPath)===resolve(dir,'ambience')&&/^[a-f0-9]{16}-[0-9]+\.mp3$/.test(file.name)){
   audio+=data.length;maxClip=Math.max(maxClip,data.length)
   continue
  }
  const bytes=gzipSync(data,{level:6}).length
  raw+=data.length
  compressed+=bytes
  if(/\.m?js$/i.test(file.name))js+=bytes
 }
 return {raw,compressed,js,audio,maxClip}
}
