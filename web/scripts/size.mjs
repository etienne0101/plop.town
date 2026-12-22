import {readdirSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync} from 'node:zlib'

// Wide safety nets against accidents, such as a raw photo or a second copy of
// a library in the build. They are not targets: how the game feels while
// building and turning the view decides, see CONTRIBUTING.md.
export const limits={raw:30000000,compressed:10000000,js:3000000,retained:250000000,parts:200000,vertices:60000,clip:524288}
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
