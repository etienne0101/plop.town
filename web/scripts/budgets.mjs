import {buildSize,limits} from './size.mjs'
import { architecture } from '../src/architecture.js'
import { defaults } from '../src/game.js'
import { ids, shape } from '../src/land.js'
import { townMesh } from '../src/mesh.js'
import { newDesign } from '../src/designs.js'
import { styles } from '../src/styles.js'

function check(label, value, limit) {
  console.log(`${label} : ${value} / ${limit}`)
  if (!(value > 0 && value <= limit)) {
    console.error(`Budget exceeded or empty measurement for ${label}`)
    process.exitCode = 1
  }
}

// Account for every local asset. Bound optional audio by the largest request.
const dir = process.argv[2] ?? 'dist'
const {raw,compressed,js,audio,maxClip}=buildSize(dir)
check('Largest optional sound clip (bytes)',maxClip,limits.clip)
console.log('Optional recordings (bytes)',audio,'Complete game including sound bank (bytes)',raw+audio)
check('Raw build (bytes)',raw,limits.raw)
check('Build gzip (bytes)',compressed,limits.compressed)
check('JavaScript gzip (bytes)',js,limits.js)

// Same flat 21 × 21 district for every palette. Count generated parts,
// not GPU draw calls (the renderer batches many parts together).
const field = { h: new Float32Array(ids.length), water: new Uint8Array(ids.length), cover: new Uint8Array(ids.length) }
const camp = { center: [2, 47], field, site: shape(field, defaults), cells: {}, gridVersion: 3 }
const grid = townMesh(camp)
const hub = grid.lots[grid.hubs[0]]
for (let z = -10; z <= 10; z++) {
  for (let x = -10; x <= 10; x++) {
    const lot = grid.lotAt(hub.col + x, hub.row + z)
    camp.cells[lot.i] = z % 3 === 0 ? { id: 'roman', h: 1 } :
      { id: x % 4 === 0 ? 'cafe' : 'home', h: 3 }
  }
}
const workshop = newDesign('Detailed facade')
Object.assign(workshop.parts.default, {kind:'frame', lintel:'pediment', shutters:true})
const mansard = structuredClone(workshop)
Object.assign(mansard.parts.default, {roofType:'mansard', dormers:true})
const samples = [...Object.keys(styles), 'workshop', 'mansard'].map(style => {
  let parts = 0
  const count = () => { parts++ }
  const geometry = architecture({ ...camp, style, draftDesign: style === 'workshop' ? workshop : style === 'mansard' ? mansard : undefined }, new Float32Array(grid.lots.length), count, count, grid)
  const vertices = geometry?.attributes.position.count ?? 0
  geometry?.dispose()
  if (!parts) throw new Error(`Empty district for ${style}`)
  return { style, parts, vertices }
})
for (const [metric, limit] of Object.entries({ parts: limits.parts, vertices: limits.vertices })) {
  const worst = samples.reduce((a, b) => a[metric] >= b[metric] ? a : b)
  check(`${metric} max (${worst.style})`, worst[metric], limit)
}
