import {prepareImport} from './prepareImport.js'

self.onmessage=async({data})=>{
 self.postMessage('ready')
 try{self.postMessage(await prepareImport(data.file,data.privateGame))}
 catch{self.postMessage(null)}
}
