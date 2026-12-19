import {channelRoute} from './channel.js'

self.onmessage=({data})=>{
 try{self.postMessage({path:channelRoute(data)})}
 catch(error){self.postMessage({error:error.message})}
}
