import {measureDays} from './dayActivity.js'

// Retain at most one mesh until idle termination.
const cache={}
self.onmessage=({data})=>self.postMessage(measureDays(data,cache))
