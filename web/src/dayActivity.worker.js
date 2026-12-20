import {measureDay} from './dayActivity.js'
self.onmessage=({data})=>self.postMessage(measureDay(data))
