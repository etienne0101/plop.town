// Three.js ships shaders for every material. The game draws with a few of
// them, so the build empties the chunks that none of these can include.
export const materials=['MeshBasicMaterial','LineBasicMaterial','MeshLambertMaterial','MeshDepthMaterial','ShaderMaterial']
const programs=['meshbasic','meshlambert','depth','distance','background','shadow']

export function unusedChunks(three,sources=''){
 const table=three.match(/const ShaderChunk = \{([^}]*)\}/)?.[1]
 if(!table)return []
 const variable=new Map([...table.matchAll(/(\w+): ([\w$]+)/g)].map(m=>[m[1],m[2]]))
 const text=new Map([...three.matchAll(/^(?:const|var) ([\w$]+) = "((?:[^"\\]|\\.)*)";$/gm)].map(m=>[m[1],m[2]]))
 const includes=s=>[...s.matchAll(/#include *<(\w+)>/g)].map(m=>m[1])
 // The renderer also reads a few chunks by name, such as tone mapping.
 const named=[...three.matchAll(/ShaderChunk\[ *'(\w+)' *\]/g)].map(m=>m[1])
 // Shaders written outside the table, such as the shadow blur, stay whole.
 const listed=new Set(variable.values())
 const queue=[...named,...programs.flatMap(p=>[p+'_vert',p+'_frag']),...includes(sources),...[...sources.matchAll(/ShaderChunk\.(\w+)/g)].map(m=>m[1]),
  ...[...text].filter(([name])=>!listed.has(name)).flatMap(([,s])=>includes(s))]
 const used=new Set()
 while(queue.length){
  const name=queue.pop()
  if(used.has(name)||!variable.has(name))continue
  used.add(name);queue.push(...includes(text.get(variable.get(name))??''))
 }
 return [...variable].filter(([name])=>!used.has(name)).map(([,v])=>v).filter(v=>text.has(v))
}
export function withoutUnused(three,sources){
 const drop=new Set(unusedChunks(three,sources))
 return three.replace(/^(const|var) ([\w$]+) = "(?:[^"\\]|\\.)*";$/gm,(line,kind,name)=>drop.has(name)?`${kind} ${name} = "";`:line)
}
