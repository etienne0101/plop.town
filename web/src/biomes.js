// Biomes, soils and tree species of the natural landscape.
// The biome follows the latitude, the longitude and the altitude of the
// camp. Soils and plants then follow the surveyed cover of each cell:
// water, sea, sand, rock, wetland, scrub, grass, farmland and ice.
// The geography is a coarse, hand-made climate map. It is an artistic
// interpretation, not a botanical inventory.
import {N,X,Y,ids} from './land.js'
import {stones,outcrop,cliffFace} from './stones.js'
import {CROWN,BOUGH,FROND,CLUMP,forms,LEAVES,LIGHT,WOOD as TIMBER,FAR,deciduous} from './foliage.js'
import {farming,undergrowth} from './fields.js'

const hash=n=>{let h=Math.imul(n|0,0x9e3779b1)^0x5bd1e995;h^=h>>>15;h=Math.imul(h,0x85ebca6b);h^=h>>>13;return (h>>>0)/4294967296}
export const noise=(x,z,k=1)=>{
 // Smooth value noise on a coarse lattice, used for patches of soil.
 const fx=Math.floor(x/k),fz=Math.floor(z/k),u=x/k-fx,v=z/k-fz
 const r=(a,b)=>hash(a*7919+b*104729+13)
 const s=t=>t*t*(3-2*t)
 return (r(fx,fz)*(1-s(u))+r(fx+1,fz)*s(u))*(1-s(v))+(r(fx,fz+1)*(1-s(u))+r(fx+1,fz+1)*s(u))*s(v)
}

// ── Soils and relief ────────────────────────────────────────────────
// color: base tint, spread: patch contrast, relief: decorations drawn
// on free lots (dunes, boulders, scree, mounds, tussocks...).
export const soils={
 meadow:{color:0x80a35f,spread:.1,relief:'tufts'},
 alpine:{color:0x88a85e,spread:.13,relief:'stones'},
 forestFloor:{color:0x60784c,spread:.12},
 needles:{color:0x627351,spread:.1},
 humus:{color:0x4f6a33,spread:.12},
 laterite:{color:0xa86e45,spread:.14,relief:'mounds'},
 savanna:{color:0xc0a45e,spread:.12,relief:'mounds'},
 dune:{color:0xdcb277,spread:.08,relief:'dunes'},
 wash:{color:0xd3b284,spread:.055,relief:'stones'},
 sandstone:{color:0xc2895a,spread:.078,relief:'ledges'},
 reg:{color:0xb59a78,spread:.1,relief:'pebbles'},
 hamada:{color:0x9e7a5c,spread:.14,relief:'outcrops'},
 beach:{color:0xeee0bb,spread:.05},
 mud:{color:0x6b6448,spread:.1},
 tundra:{color:0x8c8a5e,spread:.16,relief:'tussocks'},
 snow:{color:0xf2f4f6,spread:.04,relief:'drifts'},
 scree:{color:0x9b9790,spread:.1,relief:'scree'},
 rossa:{color:0x859457,spread:.14,relief:'stones'},
 steppe:{color:0xb7b07a,spread:.1,relief:'tufts'},
 bog:{color:0x6a6a3f,spread:.12,relief:'tussocks'},
 basalt:{color:0x4b4643,spread:.1,relief:'outcrops'},
 oasis:{color:0x7b9a3f,spread:.08},
 fields:{color:0x9fa65a,spread:.12},
 salt:{color:0xe6ded0,spread:.05}
}

// ── Tree species ────────────────────────────────────────────────────
// form: silhouette, trunk/leaf colours, h: height range (1 = 12.5 m).
const S=(form,trunk,leaf,h,extra={})=>({form,trunk,leaf,h,...extra})
export const species={
 // Temperate broadleaf
 oak:S('round',0x5b4632,[0x4d6a2c,0x5a7832],[.9,1.35],{w:1.05}),
 beech:S('round',0x8a8678,[0x55752f,0x638236],[1,1.45],{w:.95}),
 maple:S('round',0x6a5440,[0x5c7c30,0x6b8a37],[.85,1.25]),
 lime:S('oval',0x5e4a39,[0x62853a,0x6f913f],[.9,1.3]),
 chestnut:S('round',0x5a4130,[0x4f6d28,0x587628],[.8,1.2],{w:1.1}),
 ash:S('round',0x7a705f,[0x6c8c3f,0x7b9846],[.95,1.35],{w:.85,sparse:true}),
 walnut:S('round',0x5d5040,[0x5f7b35,0x6a8638],[.75,1.05],{w:1.2}),
 hornbeam:S('oval',0x7d786b,[0x56772f,0x618233],[.7,1.05]),
 birch:S('birch',0xe8e4da,[0x7d9a44,0x8aa64c],[.8,1.2]),
 poplar:S('column',0x6e6655,[0x5f8136,0x6a8c3c],[1.2,1.7]),
 willow:S('weeping',0x5f5240,[0x8aa651,0x96b05a],[.75,1.05]),
 // Conifers, boreal and mountain
 spruce:S('conifer',0x4b3a2c,[0x2f4a2e,0x36532f],[1.1,1.7],{w:.55}),
 fir:S('conifer',0x5a4a3a,[0x2d4630,0x33502f],[1.1,1.6],{w:.62}),
 pine:S('pine',0x9a5a34,[0x3f5a30,0x4a6535],[1,1.45]),
 larch:S('conifer',0x6a4a34,[0x7f9a48,0x8ca452],[1,1.5],{w:.5}),
 arolla:S('conifer',0x5a4636,[0x35502f,0x3f5a35],[.8,1.2],{w:.7}),
 mugo:S('krummholz',0x4b3d2f,[0x34502f,0x3c5733],[.25,.45]),
 downy:S('birch',0xddd8cc,[0x7a9348,0x87a052],[.6,.95]),
 aspen:S('oval',0xc9c6b5,[0x8aa04a,0x97ab50],[.8,1.15],{w:.7}),
 dwarfBirch:S('krummholz',0x6a5040,[0x8a8f45,0x9c8e48],[.15,.3]),
 arcticWillow:S('krummholz',0x5d4c3a,[0x7d8f55,0x8d9a5e],[.12,.25]),
 douglas:S('conifer',0x6b4330,[0x2f4b33,0x36553a],[1.5,2.2],{w:.6}),
 sequoia:S('conifer',0x8a3f24,[0x35532f,0x3d5c35],[2,2.8],{w:.7}),
 // Mediterranean
 olive:S('olive',0x6f6655,[0x7f8f62,0x8c9a6c],[.45,.7]),
 holmOak:S('olive',0x4d4033,[0x44582f,0x4d6233],[.6,.9]),
 cork:S('olive',0xa45b32,[0x56692f,0x5f7335],[.6,.85]),
 stonePine:S('umbrella',0x885837,[0x325638,0x536626],[.89,1.62],{w:1.25}),
 aleppo:S('pine',0x8a7060,[0x5d7a3e,0x6a8644],[.8,1.15]),
 cypress:S('column',0x5a4a3a,[0x2d452c,0x33502f],[1.1,1.6],{w:.32}),
 cedar:S('cedar',0x5b4a3b,[0x3c5637,0x46603e],[1.1,1.5]),
 argan:S('olive',0x6a5a48,[0x6a7f3d,0x76894a],[.4,.6],{w:1.15}),
 juniper:S('column',0x6b5444,[0x4a5d3c,0x52663f],[.35,.6],{w:.55}),
 // Deserts and drylands
 date:S('palm',0x8a6a48,[0x6e8a4e,0x7d9658],[1,1.45],{fronds:9,droop:-.25,dates:true}),
 acacia:S('umbrella',0x5a4434,[0x7a8a45,0x86964d],[.55,.85],{w:1.35,flat:true}),
 ghaf:S('umbrella',0x6a5a4a,[0x8d9a6a,0x97a272],[.5,.8],{w:1.1}),
 saguaro:S('cactus',0x5f7f47,[0x5f7f47,0x6a8a4f],[.6,1]),
 joshua:S('joshua',0x6c5f4a,[0x76874f,0x84925a],[.45,.75]),
 creosote:S('shrub',0x5a4a3a,[0x6e7a40,0x7a8545],[.12,.22]),
 tamarisk:S('feathery',0x7a6050,[0x9aa080,0xa89f8c],[.5,.8]),
 dragon:S('dragon',0x8f8a7a,[0x55703a,0x5f7a3f],[.55,.85]),
 sagebrush:S('shrub',0x6a6050,[0x9aa384,0xa6ad8e],[.1,.2]),
 // Savanna and tropics
 baobab:S('baobab',0x9a8a78,[0x6a8a3a,0x789843],[.9,1.3]),
 thorn:S('umbrella',0x4a3a2e,[0x6f8a3c,0x7c9644],[.5,.8],{w:1.2,flat:true}),
 flame:S('umbrella',0x6a5a4a,[0xd4472a,0xe0582e],[.6,.85],{w:1.3}),
 jacaranda:S('round',0x5f5040,[0x8a72c2,0x9a80cf],[.7,1],{w:1.1}),
 eucalyptus:S('eucalyptus',0xd8d0c0,[0x7f9277,0x8c9c82],[1.2,1.8]),
 kapok:S('emergent',0x9a9080,[0x3f6a2c,0x4a7531],[2,2.8]),
 mahogany:S('emergent',0x6a4a34,[0x355f2a,0x3e692e],[1.7,2.4]),
 fig:S('canopy',0x7a6a55,[0x2f5a26,0x386628],[1.3,1.8]),
 cecropia:S('candelabra',0xb0aa98,[0x7f9e5a,0x8aa862],[1,1.4]),
 rubber:S('canopy',0x6a5a48,[0x3a6a2a,0x44752f],[1.1,1.5]),
 dipterocarp:S('emergent',0xa09684,[0x3d6830,0x467334],[2.2,3]),
 treeFern:S('fern',0x4a3a2e,[0x4f7a32,0x5a8638],[.4,.7]),
 bamboo:S('bamboo',0x9aa64a,[0x7d9d3e,0x8aa848],[.8,1.2]),
 banana:S('banana',0x7a8a4a,[0x6a9a3a,0x78a842],[.35,.55]),
 teak:S('round',0x7a6a55,[0x6a7f3a,0x758a40],[1.1,1.5],{w:1.05,sparse:true}),
 // Coasts and islands
 coconut:S('palm',0x9a8468,[0x5f8a3a,0x6a9440],[1.1,1.6],{fronds:8,droop:-.55,lean:.22,coconuts:true}),
 mangrove:S('mangrove',0x5a4a3a,[0x3a5f2e,0x436a33],[.55,.8]),
 casuarina:S('pine',0x6a5a4a,[0x5a6f4a,0x667a52],[1,1.4]),
 pandanus:S('joshua',0x7a6a50,[0x6a8a3f,0x769448],[.4,.6],{stilts:true}),
 royalPalm:S('palm',0xc8c2b0,[0x5a8a3a,0x649440],[1.4,1.9],{fronds:7,droop:-.4,shaft:true}),
 almond:S('tiered',0x5a4a3a,[0x4f7a30,0x5a8636],[.7,1]),
 // Humid subtropics
 liveOak:S('round',0x4a3e32,[0x3f5a2e,0x48632f],[.7,1],{w:1.45,moss:true}),
 magnolia:S('oval',0x5a4c3e,[0x355a2a,0x3e642e],[.8,1.15]),
 camphor:S('round',0x5d4d3c,[0x4f7a32,0x5a8436],[.9,1.25],{w:1.15}),
 sabal:S('palm',0x7a6a55,[0x5a7a3a,0x648440],[.7,1],{fronds:10,droop:-.1,fan:true})
}

// ── Biomes ──────────────────────────────────────────────────────────
// soil: default ground; trees: weighted species; density: share of lots
// with vegetation when the survey shows no forest; forest: density in
// mapped woods. sky / bounce tint the scene, water tints rivers and sea.
const B=(name,o)=>({name,...o})
export const biomes={
 temperate:B('Forêt tempérée',{soil:'meadow',trees:{oak:5,beech:4,maple:3,lime:2,chestnut:2,ash:2,hornbeam:2,birch:1,walnut:1},riparian:{willow:3,poplar:3,ash:1},density:.2,forest:.8,sky:0xbad2d4,bounce:0x9eaea8,water:0x438b98}),
 // Temperate rainforest from Cape Mendocino to the Alaska Panhandle.
 pacific:B('Forêt pluviale du Pacifique',{soil:'meadow',trees:{douglas:6,spruce:3,fir:4,sequoia:1,maple:1,birch:.6},riparian:{willow:1,maple:2,spruce:2},density:.27,forest:.95,sky:0xbfd2d6,bounce:0x94a69c,water:0x3f7f88}),
 montane:B('Forêt de montagne',{soil:'needles',trees:{spruce:6,fir:4,larch:3,pine:2,beech:1,arolla:1},riparian:{downy:2,aspen:1},density:.3,forest:.85,sky:0xc4d8e2,bounce:0xa2aea8,water:0x4f8fa0}),
 alpine:B('Haute montagne',{soil:'alpine',trees:{mugo:4,arolla:2,larch:1,juniper:1},density:.05,forest:.25,sky:0xcfe0ec,bounce:0xb8bec0,water:0x5d9cb0}),
 boreal:B('Taïga boréale',{soil:'needles',trees:{spruce:6,pine:4,larch:3,downy:3,aspen:2,fir:1},riparian:{downy:3,arcticWillow:1},density:.3,forest:.85,sky:0xc8d6dc,bounce:0x9aa6a2,water:0x3f6f80}),
 tundra:B('Toundra',{soil:'tundra',trees:{dwarfBirch:4,arcticWillow:4,downy:1},density:.12,forest:.3,sky:0xd6e0e6,bounce:0xb0b4ae,water:0x4a7686}),
 mediterranean:B('Garrigue méditerranéenne',{soil:'rossa',trees:{olive:5,holmOak:4,aleppo:3,stonePine:5,cypress:2,cork:1,juniper:1},riparian:{poplar:2,tamarisk:1},density:.16,forest:.6,sky:0xc3dbe6,bounce:0xb8aa8c,water:0x3f8ea6}),
 steppe:B('Steppe',{soil:'steppe',trees:{sagebrush:6,juniper:1,aspen:1,poplar:1},riparian:{poplar:2,willow:1,tamarisk:1},density:.08,forest:.4,sky:0xc9d8de,bounce:0xb4ae90,water:0x4f8a98}),
 coldDesert:B('Désert froid',{soil:'reg',trees:{sagebrush:5,tamarisk:1},riparian:{poplar:2,tamarisk:3},density:.03,forest:.3,sky:0xd4dce0,bounce:0xbcae94,water:0x4f8a98}),
 desert:B('Désert chaud',{soil:'reg',trees:{acacia:3,ghaf:2,creosote:4,tamarisk:1},riparian:{date:6,tamarisk:2},density:.025,forest:.55,sky:0xe4dccb,bounce:0xd2b892,water:0x3c8f9a}),
 americanDesert:B('Désert du Sonora',{soil:'reg',trees:{creosote:5,saguaro:4,joshua:2,sagebrush:1},riparian:{tamarisk:2,date:1},density:.05,forest:.4,sky:0xe2d8c6,bounce:0xcfb38c,water:0x3c8f9a}),
 semiarid:B('Brousse semi-aride',{soil:'savanna',trees:{thorn:5,acacia:3,baobab:1,creosote:2},riparian:{tamarisk:1,date:1,fig:1},density:.08,forest:.5,sky:0xdcd8c8,bounce:0xc6ae84,water:0x4a8c8a}),
 savanna:B('Savane arborée',{soil:'savanna',trees:{thorn:6,baobab:2,acacia:3,flame:.4,jacaranda:.3,fig:1},riparian:{fig:2,mangrove:0,banana:1},density:.1,forest:.65,sky:0xd2dcd6,bounce:0xbea67a,water:0x4a8c80}),
 monsoon:B('Forêt tropicale sèche',{soil:'laterite',trees:{teak:5,fig:2,bamboo:2,flame:1,banana:1,jacaranda:1},riparian:{bamboo:3,banana:2},density:.22,forest:.8,sky:0xc8dad2,bounce:0xa8a074,water:0x4f8a7a}),
 rainforest:B('Forêt tropicale humide',{soil:'humus',trees:{kapok:2,mahogany:3,fig:4,rubber:3,cecropia:3,dipterocarp:2,treeFern:2,banana:1,bamboo:1},riparian:{cecropia:3,banana:2,treeFern:1},density:.55,forest:1.25,sky:0xbcd6cc,bounce:0x7e9a6c,water:0x5a7a52}),
 cloudforest:B('Forêt de nuages',{soil:'humus',trees:{treeFern:5,fig:2,cecropia:2,bamboo:2,mahogany:1},density:.45,forest:1.1,sky:0xd2dedc,bounce:0x8ea486,water:0x5a8a78}),
 subtropical:B('Forêt subtropicale humide',{soil:'meadow',trees:{liveOak:4,magnolia:3,camphor:3,sabal:2,pine:2,bamboo:1},riparian:{sabal:2,willow:1},density:.22,forest:.85,sky:0xc4d8d8,bounce:0x9caa90,water:0x4f8a8a}),
 island:B('Île tropicale',{soil:'humus',trees:{coconut:6,almond:2,pandanus:2,banana:1,fig:1,casuarina:1},riparian:{coconut:2,mangrove:3},density:.28,forest:.9,sky:0xbfe0e6,bounce:0xa6b892,water:0x2fb2b8}),
 australian:B('Bush australien',{soil:'laterite',trees:{eucalyptus:6,acacia:2,casuarina:2,creosote:1},riparian:{eucalyptus:3,casuarina:1},density:.1,forest:.6,sky:0xd6dcd4,bounce:0xc0a07a,water:0x4a8a8a})
}

// Coarse climate map, first match wins: [biome, west, east, south, north].
const zones=[
 ['pacific',-137,-121,40.6,60],['montane',-121,-113.6,45,56],
 ['tundra',-95,-55,58,90],['tundra',-170,-95,67,90],['tundra',-170,-155,59,90],['tundra',60,180,69,90],['tundra',30,60,67.5,90],['tundra',-30,30,70.5,90],['tundra',-25,-13,63,67],['tundra',-75,-10,59,84],
 ['boreal',-170,-52,50,70],['boreal',10,180,58.5,70],['boreal',30,180,55,70],['boreal',85,145,50.5,55],
 ['americanDesert',-118,-108,27,36.5],['americanDesert',-108,-103,27,33],['americanDesert',-116,-109,22.5,30],
 ['coldDesert',-120,-111,37,44],['desert',-81.5,-75,-18,-4],['desert',-71.5,-68,-27,-18],
 ['desert',-17,33,17,30.5],['desert',34,60,13,31],['desert',38,48,29,34],['desert',52,62,27,35],['desert',62,71,25,31],['desert',69,75.5,24,30],['desert',12,16,-28,-17],['desert',118,140,-30,-20],
 ['semiarid',16,26,-28,-19],['semiarid',41,51.5,1,12],['semiarid',-18,40,12.5,17.5],['semiarid',-44,-35,-11,-3],
 ['australian',113,155,-39,-17],
 ['coldDesert',75,106,36.5,44],['coldDesert',100,115,40,46],['coldDesert',53,66,38,45],
 ['steppe',46,90,42,52],['steppe',90,120,44,51],['steppe',-72,-64,-52,-38],['steppe',-114,-100,31,50],['steppe',28,46,44,50],['steppe',32,44,37,40],
 ['mediterranean',-10,3.5,35.5,42.5],['mediterranean',3,7.7,42.9,44],['mediterranean',7.5,19,36.5,44],['mediterranean',19,28,34.8,41],['mediterranean',26,36.5,35.8,40],['mediterranean',34,37,31,37],['mediterranean',-10,11.5,30.5,37.5],['mediterranean',11.5,33,30.5,33],
 ['mediterranean',-124.5,-116.5,32,40.5],['mediterranean',-73.8,-70,-38,-30],['mediterranean',114,120,-35.2,-30],['mediterranean',17.5,22,-35,-32],
 ['rainforest',-79,-47,-12,6],['rainforest',-49,-34.5,-28,-11],['rainforest',8.5,30,-5,5],['rainforest',-14,9,4,8.5],['rainforest',95,160,-11,8],['rainforest',-84,-76,6,10],['rainforest',-92,-82,8,18],['rainforest',47,50.5,-25,-12],
 ['monsoon',74,92,8,29],['monsoon',72,110,8,26],['monsoon',-106,-86,14,23],
 ['savanna',-18,45,-25,17],['savanna',-63,-41,-23,-3],['savanna',-75,-60,2,11],['savanna',120,150,-19,-10],['savanna',43,47.5,-25,-12],
 ['subtropical',-98,-75,25,36.5],['subtropical',105,123,21,33],['subtropical',-60,-47,-35,-22],['subtropical',147,154,-38,-23],['subtropical',129,141,30,36]
]
const dry=new Set(['desert','americanDesert','coldDesert','semiarid','steppe'])
const tropical=new Set(['rainforest','savanna','monsoon','semiarid','island'])

// Altitude above which trees stop, by latitude (m).
export function treeline(lat){
 const a=Math.abs(lat)
 return a<=20?3900:a<=30?3900-60*(a-20):a<=45?3300-87*(a-30):a<=60?2000-87*(a-45):Math.max(0,700-70*(a-60))
}
export function climate(lon,lat){
 for(const [id,w,e,s,n] of zones)if(lon>=w&&lon<=e&&lat>=s&&lat<=n)return id
 const a=Math.abs(lat)
 return a<10?'rainforest':a<23.5?'savanna':a<30?'subtropical':a<55?'temperate':a<66?'boreal':'tundra'
}

// Broad planting envelope for new vineyards. Existing estates keep
// their land and harvest when regional coverage changes.
export function canGrowVines(c){
 const [lon,lat]=c.center
 const height=c.field?.h?.[c.site?.anchor]??0
 const belt=climate(lon,lat)
 return c.code?.split('-')[0]!=='NO'&&Math.abs(lat)<58&&height<treeline(lat)
  &&!['tundra','boreal','desert','coldDesert','rainforest'].includes(belt)
}

// Land cover classes of field.ground (see tiles.js).
export const WOOD=1,ROCK=2,SAND=3,WET=4,SCRUB=5,GRASS=6,FARM=7,ICE=8,SEA=9

const memo=new WeakMap()
export function landscape(camp){
 const {field,center,site}=camp
 const [lon,lat]=center,{h,water}=field
 const seed=Math.imul(Math.round(lon*10000),18253)^Math.round(lat*10000)
 if(memo.get(field)?.seed===seed)return memo.get(field)
 const ox=hash(seed)*2048,oz=hash(seed+1)*2048,wind=hash(seed+3)*Math.PI
 const ca=Math.cos(wind),sa=Math.sin(wind)
 // Older surveys only kept wood, rock and sand-or-wetland.
 let ground=field.ground
 const base0=climate(lon,lat)
 if(!ground){
  ground=new Uint8Array(h.length)
  for(const i of ids)ground[i]=water[i]?0:[0,WOOD,ROCK,dry.has(base0)?SAND:WET][field.cover?.[i]??0]
 }
 const line=treeline(lat)
 const anchor=site?.anchor??(N*N>>1)
 const elevation=h[anchor]
 // Water nearby: distance in cells (up to 6), separately for the sea.
 const near=new Uint8Array(h.length).fill(9),coast=new Uint8Array(h.length).fill(9)
 let wet=0,sea=0,edges=0
 for(const i of ids){
  if(water[i]){near[i]=0;wet++;if(ground[i]===SEA){coast[i]=0;sea++}}
 }
 for(const [dist,src] of [[near,null],[coast,null]])for(let k=0;k<6;k++)for(const i of ids)if(dist[i]===k)for(const d of [1,-1,N,-N]){
  const j=i+d
  if(j>=0&&j<dist.length&&Math.abs(X(j)-X(i))<=1&&dist[j]>k+1)dist[j]=k+1
 }
 for(let k=0;k<N;k++)for(const i of [k,N*(N-1)+k,k*N,k*N+N-1])edges+=water[i]
 const open=wet/h.length
 // A survey mostly made of sea, with water along the edges, is an island
 // or a peninsula. Tropical ones get lagoons, beaches and coconut palms.
 const insular=open>.38&&edges>N*1.4||sea>h.length*.3
 // Older surveys do not separate the sea from lakes and rivers.
 if(!sea&&insular)coast.set(near)
 let id=base0
 if(insular&&Math.abs(lat)<26&&!dry.has(base0))id='island'
 if(elevation>line+250)id='alpine'
 else if(elevation>line-1100&&line>0){
  if(tropical.has(base0)&&!dry.has(base0))id=Math.abs(lat)<20?'cloudforest':'montane'
  else if(!dry.has(base0)&&!['boreal','tundra'].includes(base0))id='montane'
 }
 const biome=biomes[id]
 const sandBelt=['desert','coldDesert','americanDesert'].includes(id)
 const slope=i=>{
  const a=h[i+1]??h[i],b=h[i-1]??h[i],c=h[i+N]??h[i],d=h[i-N]??h[i]
  return Math.hypot(a-b,c-d)/25
 }
 const soil=new Array(h.length)
 const arid=dry.has(base0),warm=Math.abs(lat)<35,cold=['tundra','boreal','alpine'].includes(id)
 const lush=['island','rainforest','cloudforest','monsoon'].includes(id),red=id==='desert'&&lon>110&&lat<-10
 for(const i of ids){
  if(water[i]){soil[i]=null;continue}
  const g=ground[i],x=X(i),z=Y(i),alt=h[i],s=slope(i),n=noise(x+ox,z+oz,7)
  let k=biome.soil
  if(id==='alpine'||alt>line+250)k=alt>line+1000?'snow':s>.55||n>.72?'scree':arid?'steppe':'alpine'
  else if(alt>line-150&&s>.6)k='scree'
  if(g===ICE)k='snow'
  else if(g===ROCK)k=arid?(n>.5?'hamada':'reg'):id==='island'?'basalt':'scree'
  else if(g===SAND)k=coast[i]<=3||id==='island'?'beach':arid||warm?'dune':'beach'
  else if(g===WET)k=tropical.has(base0)&&coast[i]<=4?'mud':arid?'salt':'bog'
  else if(g===FARM)k=arid?'oasis':'fields'
  else if(g===WOOD)k=arid?'oasis':{temperate:'forestFloor',pacific:'forestFloor',subtropical:'forestFloor',mediterranean:'forestFloor',savanna:'laterite',semiarid:'savanna'}[id]??biome.soil
  else if(g===GRASS&&!arid&&id!=='alpine')k=id==='mediterranean'&&n>.42?'rossa':id==='tundra'?'tundra':id==='savanna'||id==='semiarid'?'savanna':lush?'humus':'meadow'
  else if(g===SCRUB)k=arid?'reg':id==='mediterranean'?'rossa':biome.soil
  // Coastal strips, oases along rivers and dry dunes on mapped sand.
  if(k!=='snow'&&coast[i]<=1&&(warm||id==='island')&&g!==ROCK&&g!==WET)k='beach'
  if(arid&&near[i]<=2&&g!==SAND&&coast[i]>2)k='oasis'
  if(sandBelt&&(k==='reg'||k==='hamada'||k==='dune')){
   // Crests follow one local wind field. A winding band of finer
   // sediment can cross patches of gravel but never replaces water.
   const a=x*ca+z*sa+ox,b=z*ca-x*sa+oz
   const u=a+7*noise(a,b,12),v=b+9*noise(a+19,b,16)+2*n
   const ridge=noise(u*.42,v,6)*.73+noise(u,v,3)*.27
   const wash=Math.abs(noise(u+62,v,22)-.48)
   if(g===SAND)k='dune'
   else if(g===ROCK||s>.29)k=ridge>.54?'sandstone':n>.42?'hamada':'reg'
   else if(wash<.037&&s<.13)k='wash'
   else if(ridge<(id==='desert'?.48:.32))k='dune'
   else if(ridge>.645)k=n>.47?'sandstone':'hamada'
   else k='reg'
  }
  if(id==='tundra'&&k==='tundra'&&n>.75)k='bog'
  if(id==='savanna'&&k==='savanna'&&n>.78)k='laterite'
  if(red&&(k==='reg'||k==='hamada'))k='laterite'
  if(id==='steppe'&&k==='steppe'&&n>.8)k='salt'
  soil[i]=k
 }
 const result={seed,ox,oz,wind,farm:farming(id,lon,lat),latitude:lat,id,biome,soil,ground,near,coast,line,base:base0,name:biome.name}
 memo.set(field,result)
 return result
}

// Choose the vegetation of one lot. Returns a list of items to draw:
// {species,x,z,s} for trees and {relief,x,z,s} for decorations.
export function plantsFor(scape,lot,cell,rnd,h){
 const {biome,soil,ground,near,coast,line,id}=scape
 const k=soil[cell],g=ground[cell]
 if(!k)return []
 const items=[],alt=h[cell]
 const r=n=>hash(scape.seed+lot.i*131+n*977+7)
 const patch=noise(lot.x+scape.ox,lot.z+scape.oz,4.6)
 const desert=id==='desert' 
 let density=g===WOOD?biome.forest:biome.density
 if(k==='dune'||k==='salt'||k==='snow'||k==='beach'&&id!=='island'||k==='scree')density*=.08
 if(k==='hamada'||k==='reg')density*=.6
 if(k==='oasis')density=Math.max(density,.45)
 if(k==='fields')density*=.15
 if(g!==WOOD&&k!=='oasis')density*=.19+1.62*patch
 if(desert&&k==='wash')density=.06+.27*patch*patch
 if(desert&&k==='sandstone')density*=.18
 if(alt>line)density*=Math.max(0,1-(alt-line)/350)
 const riparian=biome.riparian&&near[cell]<=1
 const pool=k==='mud'?{mangrove:1}:k==='beach'&&id==='island'?{coconut:4,casuarina:1,pandanus:1}:k==='oasis'&&dry.has(scape.base)?{date:8,tamarisk:1,banana:1}:riparian&&r(1)<.6?biome.riparian:alt>line-200&&id!=='alpine'?{mugo:2,larch:1,arolla:1,dwarfBirch:1}:biome.trees
 let count=density>1?(r(2)<density-1?2:1):(r(7)<density?1:0)
 if(id==='rainforest'&&g===WOOD&&r(3)<.3)count++
 for(let n=0;n<count;n++){
  const sp=weighted(pool,r(10+n))
  if(!sp)continue
  const def=species[sp],s=def.h[0]+(def.h[1]-def.h[0])*r(20+n)
  const a=r(30+n)*6.283,d=.39*Math.sqrt(r(40+n))
  items.push({species:sp,x:lot.x+Math.cos(a)*d,z:lot.z+Math.sin(a)*d,s,seed:r(50+n)})
 }
 // Relief and ground details on lots without a tree.
 const littoral=k==='beach'&&coast[cell]>=2&&Math.abs(scape.latitude)<40
 const relief=littoral?'dunes':k==='rossa'&&r(82)>.36?'tufts':soils[k].relief
 if(relief&&!items.length){
  const chance=({dunes:littoral?.10:.12,ledges:.159,outcrops:.134,scree:.042,pebbles:.107,mounds:.063,tussocks:.25,tufts:.215,stones:.12,drifts:.2})[relief]
  if(r(60)<chance*(.12+2.55*patch*patch)){
   const big=relief==='ledges'||relief==='outcrops'
   const s=relief==='dunes'?(littoral?.42:.95)*(.7+.84*r(63)):big?.55+1.58*r(63)**2+.47*patch:.44+1.02*r(63)
   const angle=scape.wind+(patch-.5)*.95+(r(67)-.5)*.38
   items.push({relief,x:lot.x+(r(61)-.5)*.84,z:lot.z+(r(62)-.5)*.84,s,seed:r(64),angle})
  }
 }
 const turf=undergrowth(scape,cell,X(cell),Y(cell),noise(lot.x+scape.ox+31,lot.z+scape.oz,3.3))
 if(turf)items.push({turf})
 return items
}
function weighted(pool,t){
 let sum=0
 for(const w of Object.values(pool))sum+=w
 if(!sum)return null
 t*=sum
 for(const [k,w] of Object.entries(pool)){if(t<w)return k;t-=w}
 return null
}

// Ground colour of one survey cell.
export function soilColor(scape,i,water){
 if(water)return scape.biome.water
 const k=scape.soil[i],soil=soils[k]
 const n=noise(X(i)+scape.ox,Y(i)+scape.oz,3)*.78+hash(i+scape.seed)*.22,f=1+soil.spread*(n-.5)*2
 let c=soil.color
 if(scape.id==='desert'&&['hamada','reg','sandstone','dune','wash'].includes(k)){
  const warm=noise(scape.ox+X(i),scape.oz+Y(i),18)
  c=mix(c,0xefbc74,.14+.24*warm)
 }
 let r=(c>>16&255)*f,g=(c>>8&255)*f,b=(c&255)*f
 return (Math.min(255,r)<<16)|(Math.min(255,g)<<8)|Math.min(255,b)
}

// ── Drawing ─────────────────────────────────────────────────────────
// emit(shape,x,y,z,w,h,d,color,angle,roll,detail): y is the base of the
// unit shape, as in batches.add. Shapes come from village.js:
// 0 box, 1 pyramid, 2 round blob, 3 tapered column, 4 prism, 5 low blob,
// 10 cone, 11 hexagonal column.
const BOX=0,PYR=1,BLOB=2,TAPER=3,PRISM=4,LOW=5,CONE=10,HEX=11
const mix=(c,t,k)=>{
 const a=[c>>16&255,c>>8&255,c&255],b=[t>>16&255,t>>8&255,t&255]
 return a.map((v,j)=>Math.round(v+(b[j]-v)*k)).reduce((n,v)=>n*256+v,0)
}
// Species that take a whole grown tree: its form, then how far it spreads.
const habit={oak:['oak',1.12],beech:['maple',1.08],maple:['maple',1],lime:['lime',1.08],chestnut:['oak',1.1],ash:['maple',.92],walnut:['oak',1.2],hornbeam:['lime',1],
 birch:['birch',1],downy:['birch',1.1],aspen:['birch',1.05],poplar:['poplar',1.1],willow:['willow',.95],
 spruce:['spruce',1],douglas:['spruce',1],sequoia:['spruce',.9],larch:['spruce',.95],arolla:['spruce',1.2],fir:['fir',1],pine:['pine',1.05],aleppo:['pine',1.2],casuarina:['pine',.9],
 olive:['olive',1.02],holmOak:['olive',.95],cork:['olive',1],argan:['olive',1.15],stonePine:['umbrella',1.1],cypress:['cypress',1.05],juniper:['cypress',2.1],cedar:['cedar',1],
 acacia:['acacia',1],thorn:['acacia',.95],flame:['acacia',1.02],ghaf:['acacia',.9],jacaranda:['maple',1.15],eucalyptus:['pine',.8],teak:['lime',1.25],liveOak:['oak',1.45],magnolia:['lime',1.15],camphor:['oak',1.15],
 kapok:['umbrella',.75],mahogany:['umbrella',.7],dipterocarp:['umbrella',.6],fig:['oak',.95],rubber:['oak',.9],tamarisk:['olive',1],mangrove:['olive',1.05],
 creosote:['shrub',1.4],sagebrush:['shrub',1.5],mugo:['shrub',1.2],dwarfBirch:['shrub',1.5],arcticWillow:['shrub',1.5]}
export const formOf=id=>habit[id]?.[0]
// A limb grows from (x,y,z) along its local y axis, tilted by roll and
// turned by angle. Returns its tip.
function limb(emit,shape,x,y,z,len,w,d,color,angle,roll,detail='near'){
 const ca=Math.cos(angle),sa=Math.sin(angle),cr=Math.cos(roll),sr=Math.sin(roll)
 const ux=-ca*sr,uy=cr,uz=sa*sr
 emit(shape,x+ux*len/2,y+uy*len/2-len/2,z+uz*len/2,w,len,d,color,angle,roll,detail)
 return [x+ux*len,y+uy*len,z+uz*len]
}
// A leaf or frond lies along its local x axis from (x,y,z).
function frond(emit,x,y,z,len,w,color,angle,droop){
 const ca=Math.cos(angle),sa=Math.sin(angle),cr=Math.cos(droop),sr=Math.sin(droop)
 const h=len*.42
 emit(FROND,x+ca*cr*len/2,y+sr*len/2-h/2,z-sa*cr*len/2,len,h,w*2.3,color,angle,droop,'near')
}
const turning=new Set(['oak','beech','maple','lime','chestnut','ash','walnut','hornbeam','birch','poplar','willow','larch','downy','aspen','dwarfBirch','arcticWillow'])
// Every blob of leaves takes the shape and finish of real foliage, and the
// distant silhouette loses its facets.
function leafing(emit,id,trunk){
 const flag=turning.has(id)?deciduous:0
 return (shape,x,y,z,w,h,d,color,angle,roll,detail)=>{
  if(id==='saguaro')return emit(shape,x,y,z,w,h,d,color,angle,roll,detail)
  if(color!==trunk&&detail==='far'){if(shape===LOW)shape=CLUMP;else if(shape===CONE)shape=BOUGH}
  else if(color!==trunk){
   if(shape===LOW||shape===BLOB||shape===TAPER)shape=CROWN
   else if(shape===CONE)shape=BOUGH
  }
  emit(shape,x,y,z,w,h,d,shape>=CROWN&&shape<=CLUMP?color|flag:color,angle,roll,detail)
 }
}

export function drawTree(emit,id,x,y,z,s,seed,detailed=true,close=false){
 const sp=species[id],[leafA,leafB]=sp.leaf,leaf=seed<.5?leafA:leafB,trunk=sp.trunk
 const w=sp.w??1,turn=seed*6.283
 const grows=habit[id]
 if(grows){
  // One piece of wood and one of leaves: cheaper than a pile of spheres.
  const shape=forms[grows[0]],flag=turning.has(id)?deciduous:0,wide=s*grows[1]*(.92+.2*hash(seed*91)),deep=wide*(.93+.14*hash(seed*57)),tall=s*(.96+.1*hash(seed*33))
  const tint=mix(mix(leafA,leafB,seed),hash(seed*17)<.5?0x2f4a22:0xb9b55e,.1*hash(seed*71))|flag,sunk=grows[0]==='shrub'?.02*s:.04*s
  if(sp.stilts||sp.form==='mangrove')for(let k=0;k<6;k++)limb(emit,BOX,x,y-.05,z,.32*s,.025*s,.025*s,trunk,turn+k*1.05,-.55)
  emit(shape+TIMBER,x,y-sunk,z,wide,tall,deep,trunk,turn,0,'near')
  emit(shape+(close||detailed==='full'?LEAVES:LIGHT),x,y-sunk,z,wide,tall,deep,tint,turn,0,'near')
  emit(shape+FAR,x,y-sunk,z,wide,tall,deep,tint,turn,0,'far')
  return
 }
 emit=leafing(emit,id,trunk)
 // Trunks taper towards the crown and flare at the root.
 const bole=(h,t)=>{
  emit(TAPER,x,y-.15,z,t*1.9*s,h*s+.15,t*1.8*s,trunk,turn,(seed-.5)*.08,'near')
  if(detailed)emit(TAPER,x,y-.06,z,t*3*s,.2*s+.06,t*2.8*s,trunk,turn+1,0,'near')
 }
 const far=(h,width,color=leaf)=>emit(LOW,x,y+.04,z,width,h,width,color,0,0,'far')
 // Keep the silhouette. Only the nearest tiles add forks and lateral
 // foliage, sharing the same trunk and crown batches as the base trees.
 if(close&&['round','oval','birch','column','conifer','weeping'].includes(sp.form)){
  const narrow=sp.form==='column'||sp.form==='birch',fir=sp.form==='conifer'
  const reach=(narrow?.15:sp.form==='oval'?.2:.26)*w
  // Conifers gain drooping boughs around each whorl, never bare limbs.
  if(fir)for(let k=0;k<7;k++){
   const a=turn+2.4*k,q=k/7,c=w*s*(.41-.27*q),d=s*w*(.4-.2*q)
   emit(CONE,x+c*Math.cos(a),y+(.13+.62*q)*s,z-c*Math.sin(a),d,.24*s,d*.8,mix(leaf,k%2?0x6f8f4a:0x1d3524,.2),a,-.2,'near')
  }
  else for(let k=0;k<4;k++){
   const a=turn+2.4*k,r=hash(91*k+seed*217)
   const start=y+s*(.12+k*.112+.065*r)
   const [u,v,b]=limb(emit,BOX,x,start,z,s*reach*(1.07+.25*r),.029*s,.03*s,trunk,a,1.07)
   const [tx,ty,tz]=limb(emit,BOX,u,v,b,.125*s,.017*s,.016*s,trunk,a+.46,.51)
   const d=(narrow?.19:.26)*s*(.91+.34*r)
   const shade=mix(leaf,k<2?0x243919:0xb2bc5c,.15+.21*r)
   emit(BLOB,tx,ty-.045*s,tz,d,.29*s,d,shade,a,0,'near')
   emit(BLOB,u,v+.04*s,b,d*1.16,.28*s,d*1.11,mix(leaf,shade,.55),a+.72,0,'near')
  }
 }
 switch(sp.form){
  case 'round':{
   bole(.62,.08)
   const c=.62*s*w
   emit(BLOB,x,y+.28*s,z,c,.78*s,c,leaf,turn,0,'near')
   if(!sp.sparse)emit(LOW,x+.12*s*Math.cos(turn),y+.5*s,z+.12*s*Math.sin(turn),c*.62,.42*s,c*.62,mix(leaf,0xffffff,.08),turn,0,'near')
   // Heavy lower limbs make a broad, uneven crown.
   if(detailed)for(let k=0;k<3;k++){
    const a=turn+2.1*k+hash(seed*77+k),q=.27+.1*hash(k+seed*31)
    emit(LOW,x+q*c*Math.cos(a),y+(.24+.1*hash(seed*19+k))*s,z+q*c*Math.sin(a),c*.66,.4*s,c*.62,mix(leaf,k%2?0x2c4319:0xb4bd62,.13),a,0,'near')
   }
   if(sp.moss)for(let k=0;k<3;k++)emit(BOX,x+.22*s*Math.cos(turn+k*2.1),y+.18*s,z+.22*s*Math.sin(turn+k*2.1),.03,.22*s,.03,0x9a9c80,0,0,'near')
   far(s,c);break
  }
  case 'oval':{
   bole(.6,.07)
   emit(BLOB,x,y+.25*s,z,.48*s*w,1*s,.48*s*w,leaf,turn,0,'near')
   if(detailed)emit(LOW,x+.09*s*Math.cos(turn),y+.22*s,z+.09*s*Math.sin(turn),.46*s*w,.5*s,.44*s*w,mix(leaf,0x1d3018,.16),turn+1,0,'near')
   far(1.1*s,.5*s*w);break
  }
  case 'birch':{
   emit(BOX,x,y-.1,z,.045*s,.95*s,.045*s,trunk,turn,0,'near')
   for(let k=0;k<3;k++)emit(BOX,x,y+(.15+k*.22)*s,z,.05*s,.025,.05*s,0x2a2a28,turn,0,'near')
   emit(BLOB,x,y+.42*s,z,.36*s,.62*s,.36*s,leaf,turn,0,'near')
   emit(LOW,x+.08*s,y+.32*s,z-.05*s,.26*s,.36*s,.26*s,mix(leaf,0x000000,.1),turn,0,'near')
   far(1.05*s,.4*s);break
  }
  case 'column':{
   const c=sp.w??.4
   emit(BOX,x,y-.1,z,.06*s,.25*s,.06*s,trunk,0,0,'near')
   emit(TAPER,x,y+.03*s,z,c*s,.72*s,c*s,leaf,turn,0,'near')
   emit(TAPER,x,y+.38*s,z,c*.72*s,.7*s,c*.72*s,mix(leaf,0x6d8a45,.13),turn+1,0,'near')
   far(s,c*s*.8);break
  }
  case 'conifer':{
   emit(BOX,x,y-.15,z,.07*s,.45*s,.07*s,trunk,0,0,'near')
   const c=w*s
   for(let k=0;k<5;k++)emit(CONE,x,y+(.09+k*.18)*s,z,c*(1.05-k*.195),(.42-k*.035)*s,c*(1.05-k*.195),k%2?leaf:mix(leaf,0x10231a,.16),turn+k,0,'near')
   emit(CONE,x,y+.08*s,z,c*.94,1.04*s,c*.94,leaf,turn,0,'far');break
  }
  case 'pine':{
   const lean=(seed-.5)*.18
   const [tx,ty,tz]=limb(emit,BOX,x,y-.1,z,.85*s,.07*s,.07*s,trunk,turn,lean)
   emit(LOW,tx,ty-.12*s,tz,.62*s,.3*s,.62*s,leaf,turn,0,'near')
   emit(LOW,tx+.18*s*Math.cos(turn),ty-.25*s,tz+.18*s*Math.sin(turn),.4*s,.22*s,.4*s,mix(leaf,0x000000,.12),turn,0,'near')
   emit(LOW,tx,ty-.2*s,tz,.6*s,.35*s,.6*s,leaf,0,0,'far');break
  }
  case 'umbrella':{
   if(id==='stonePine'){
    const span=s*(1.04+.45*hash(seed*321)),rise=s*(.53+.18*hash(seed*87))
    emit(LOW,x,y+rise-.05*s,z,span*1.12,.41*s,span,leaf,turn,0,'far')
    if(!detailed)break
    const [tx,ty,tz]=limb(emit,BOX,x,y-.09,z,rise+.09,.064*s,.058*s,trunk,turn,.19*hash(seed*449))
    const spread=turn+1.12
    for(let k=0;k<3;k++){
     const a=spread+2.094*k+.25*hash(seed*91+k)
     const [u,v,b]=limb(emit,BOX,tx,ty-.12*s,tz,.32*span,.032*s,.032*s,trunk,a,.91+.24*hash(seed*53+k))
     const width=span*(.55+.23*hash(seed*13+k))
     emit(LOW,u,v-.07*s,b,width,(.23+.11*hash(seed*44+k))*s,width*.88,mix(leaf,0x96a744,.17*k),a,0,'near')
    }
    emit(LOW,tx,ty+.09*s,tz,.78*span,.31*s,.68*span,mix(leaf,0xabc258,.21),turn,0,'near')
    break
   }
   const c=w*s,height=sp.flat?.55:.7
   const [tx,ty,tz]=limb(emit,BOX,x,y-.08,z,height*s,.07*s,.07*s,trunk,turn,.08)
   for(const side of [-1,1])limb(emit,BOX,tx,ty-.06*s,tz,.28*s,.035*s,.035*s,trunk,turn+side*1.2,side*.65)
   emit(LOW,tx,ty+.02*s,tz,c,(sp.flat?.12:.2)*s,c*.92,leaf,turn,0,'near')
   emit(LOW,tx+.1*s,ty+(sp.flat?.08:.14)*s,tz-.06*s,c*.7,(sp.flat?.08:.13)*s,c*.66,mix(leaf,0xffffff,.1),turn,0,'near')
   emit(LOW,tx,ty,tz,c,.18*s,c,leaf,0,0,'far');break
  }
  case 'weeping':{
   emit(BOX,x,y-.12,z,.09*s,.5*s,.09*s,trunk,turn,0,'near')
   emit(BLOB,x,y+.42*s,z,.8*s,.5*s,.8*s,leaf,turn,0,'near')
   // Curtains of thin branches almost reach the bank.
   for(let k=0;k<(detailed?11:6);k++){
    const a=turn+k*2.39996,r=(.2+.17*hash(k+seed*63))*s
    frond(emit,x+r*Math.cos(a),y+(.66+.14*hash(k*3+seed))*s,z-r*Math.sin(a),(.56+.16*hash(k+seed*11))*s,.13*s,mix(leaf,k%2?0xffffff:0x51682c,.1),a,-1.25)
   }
   far(.95*s,.85*s);break
  }
  case 'olive':{
   const [a,b,c]=limb(emit,BOX,x,y-.08,z,.3*s,.1*s,.1*s,trunk,turn,.35)
   limb(emit,BOX,a,b-.03,c,.25*s,.07*s,.07*s,trunk,turn+2.4,.5)
   const r=.55*s*w
   emit(LOW,a,b+.05*s,c,r,.38*s,r*.9,leaf,turn,0,'near')
   emit(LOW,a-.15*s*Math.cos(turn),b+.12*s,c+.15*s*Math.sin(turn),r*.7,.3*s,r*.7,mix(leaf,0xffffff,.1),turn,0,'near')
   far(.75*s,r);break
  }
  case 'cedar':{
   emit(BOX,x,y-.15,z,.09*s,.95*s,.09*s,trunk,turn,0,'near')
   for(let k=0;k<5;k++)emit(CONE,x+.07*s*Math.cos(turn+k*2),y+(.2+k*.155)*s,z+.07*s*Math.sin(turn+k*2),(1.06-k*.17)*s,.17*s,(.94-k*.15)*s,k%2?leaf:mix(leaf,0x16281c,.14),turn+k,0,'near')
   far(.9*s,.85*s);break
  }
  case 'palm':{
   const lean=sp.lean?(seed-.5)*2*sp.lean+sp.lean*.5:(seed-.5)*.06
   const seg=sp.shaft?2:3,len=.95*s/seg
   let [px,py,pz]=[x,y-.05,z]
   for(let k=0;k<seg;k++)[px,py,pz]=limb(emit,sp.shaft?HEX:BOX,px,py,pz,len+.01,(.085-.012*k)*s,(.085-.012*k)*s,k===seg-1&&sp.shaft?0x6a8a4a:trunk,turn,lean*(k+1)/seg)
   const n=(sp.fronds??8)+(detailed?4:0)
   for(let k=0;k<n;k++){
    const a=turn+k*6.283/n+.3*hash(k+seed*99),up=k%2?.12:0
    frond(emit,px,py,pz,(sp.fan?.3:.52)*s,(sp.fan?.16:.1)*s,k%3?leaf:mix(leaf,0xffffff,.12),a,(k%3===2?sp.droop*.2+.35:sp.droop)+up)
   }
   if(sp.fan)emit(LOW,px,py-.06*s,pz,.32*s,.2*s,.32*s,leaf,turn,0,'near')
   if(sp.coconuts||sp.dates)emit(LOW,px,py-.07*s,pz,.12*s,.08*s,.12*s,sp.dates?0xc27a2a:0x6a5030,turn,0,'near')
   emit(LOW,px,py-.1,pz,.7*s,.2*s,.7*s,leaf,0,0,'far')
   emit(BOX,x,y,z,.06*s,py-y,.06*s,trunk,0,0,'far');break
  }
  case 'baobab':{
   emit(HEX,x,y-.1,z,.42*s,.65*s,.42*s,trunk,turn,0,'near')
   emit(HEX,x,y+.5*s,z,.3*s,.1*s,.3*s,trunk,turn,0,'near')
   for(let k=0;k<5;k++){
    const [a,b,c]=limb(emit,BOX,x,y+.55*s,z,.3*s,.05*s,.05*s,trunk,turn+k*1.26,.9)
    emit(LOW,a,b-.03,c,.2*s,.1*s,.2*s,leaf,turn,0,'near')
   }
   emit(HEX,x,y,z,.45*s,.8*s,.45*s,trunk,0,0,'far');break
  }
  case 'emergent':{
   for(let k=0;k<4;k++)emit(PYR,x,y-.1,z,.3*s,.16*s,.06*s,trunk,turn+k*.79,0,'near')
   emit(BOX,x,y-.1,z,.09*s,.82*s,.09*s,trunk,turn,0,'near')
   for(let k=0;k<3;k++){
    const a=turn+k*2.1
    emit(LOW,x+.16*s*Math.cos(a),y+(.7+.04*k)*s,z+.16*s*Math.sin(a),.38*s,.2*s,.38*s,k%2?leaf:mix(leaf,0xffffff,.08),a,0,'near')
   }
   emit(LOW,x,y+.7*s,z,.7*s,.25*s,.7*s,leaf,0,0,'far')
   emit(BOX,x,y,z,.08*s,.75*s,.08*s,trunk,0,0,'far');break
  }
  case 'canopy':{
   emit(BOX,x,y-.1,z,.09*s,.55*s,.09*s,trunk,turn,0,'near')
   for(let k=0;k<3;k++)limb(emit,BOX,x,y-.1,z,.22*s,.025*s,.025*s,trunk,turn+k*2.1,-.3)
   emit(BLOB,x,y+.38*s,z,.72*s,.52*s,.72*s,leaf,turn,0,'near')
   emit(LOW,x+.2*s*Math.cos(turn),y+.55*s,z+.2*s*Math.sin(turn),.45*s,.3*s,.45*s,mix(leaf,0xffffff,.1),turn,0,'near')
   far(.95*s,.8*s);break
  }
  case 'candelabra':{
   const [tx,ty,tz]=limb(emit,BOX,x,y-.1,z,.75*s,.05*s,.05*s,trunk,turn,0)
   for(let k=0;k<3;k++){
    const [a,b,c]=limb(emit,BOX,tx,ty-.18*s,tz,.22*s,.03*s,.03*s,trunk,turn+k*2.1,.7)
    emit(LOW,a,b-.02,c,.26*s,.07*s,.26*s,k%2?leaf:mix(leaf,0xffffff,.15),turn+k,0,'near')
   }
   emit(LOW,tx,ty-.05,tz,.6*s,.18*s,.6*s,leaf,0,0,'far');break
  }
  case 'fern':{
   const [tx,ty,tz]=limb(emit,BOX,x,y-.05,z,.7*s,.06*s,.06*s,trunk,turn,(seed-.5)*.2)
   for(let k=0;k<7;k++)frond(emit,tx,ty,tz,.42*s,.13*s,k%2?leaf:mix(leaf,0xffffff,.1),turn+k*.9,-.18+.1*(k%3))
   emit(LOW,tx,ty-.08,tz,.7*s,.15*s,.7*s,leaf,0,0,'far');break
  }
  case 'bamboo':{
   for(let k=0;k<6;k++){
    const a=turn+k*1.05,r=.09+.05*hash(k+seed*31)
    const [tx,ty,tz]=limb(emit,BOX,x+r*Math.cos(a),y-.05,z+r*Math.sin(a),(.8+.3*hash(k*7+seed))*s,.022*s,.022*s,trunk,a,(hash(k)-.5)*.25)
    emit(PYR,tx,ty-.15*s,tz,.14*s,.22*s,.14*s,leaf,a,0,'near')
   }
   emit(TAPER,x,y,z,.45*s,s,.45*s,leaf,0,Math.PI,'far');break
  }
  case 'banana':{
   emit(HEX,x,y-.05,z,.08*s,.75*s,.08*s,trunk,turn,0,'near')
   for(let k=0;k<6;k++)frond(emit,x,y+.68*s,z,.48*s,.17*s,k%2?leaf:mix(leaf,0xffff80,.1),turn+k*1.05,.55-.25*(k%3))
   emit(LOW,x,y+.5*s,z,.6*s,.4*s,.6*s,leaf,0,0,'far');break
  }
  case 'cactus':{
   emit(HEX,x,y-.05,z,.1*s,s,.1*s,leaf,turn,0,'near')
   emit(BLOB,x,y-.1+s,z,.105*s,.12*s,.105*s,leaf,turn,0,'near')
   if(detailed)for(let k=0;k<3;k++)emit(BOX,x,y,z,.112*s,.93*s,.014*s,mix(leaf,0xe5dcae,.3),turn+k*1.047,0,'near')
   for(const side of [-1,1]){
    const h=(.3+.2*hash(side+seed*7))*s,a=turn+(side>0?0:Math.PI)
    const ox=Math.cos(a)*.11*s,oz=-Math.sin(a)*.11*s
    emit(BOX,x+ox/2,y+h,z+oz/2,.12*s,.05*s,.05*s,leaf,a,0,'near')
    const arm=(.25+.15*hash(side*3+seed))*s
    emit(HEX,x+ox,y+h,z+oz,.07*s,arm,.07*s,leaf,turn,0,'near')
    emit(BLOB,x+ox,y+h+arm-.035*s,z+oz,.074*s,.075*s,.074*s,leaf,turn,0,'near')
   }
   emit(BOX,x,y,z,.1*s,s,.1*s,leaf,0,0,'far');break
  }
  case 'joshua':{
   if(sp.stilts)for(let k=0;k<4;k++)limb(emit,BOX,x,y-.02,z,.3*s,.025*s,.025*s,trunk,turn+k*1.57,-.35)
   const [tx,ty,tz]=limb(emit,BOX,x,y+(sp.stilts?.18*s:-.05),z,.45*s,.07*s,.07*s,trunk,turn,0)
   for(let k=0;k<3;k++){
    const [a,b,c]=limb(emit,BOX,tx,ty-.03,tz,.32*s,.045*s,.045*s,trunk,turn+k*2.1,.55+.2*hash(k+seed))
    emit(CONE,a,b-.06*s,c,.22*s,.2*s,.22*s,leaf,turn,0,'near')
    emit(CONE,a,b+.05*s,c,.2*s,.16*s,.2*s,leaf,turn,Math.PI,'near')
   }
   emit(LOW,tx,ty,tz,.6*s,.4*s,.6*s,leaf,0,0,'far');break
  }
  case 'dragon':{
   const [tx,ty,tz]=limb(emit,HEX,x,y-.05,z,.5*s,.1*s,.1*s,trunk,turn,0)
   for(let k=0;k<6;k++){
    const [a,b,c]=limb(emit,BOX,tx,ty-.02,tz,.3*s,.04*s,.04*s,trunk,turn+k*1.05,.75)
    emit(CONE,a,b-.03,c,.18*s,.1*s,.18*s,leaf,turn,Math.PI,'near')
   }
   emit(LOW,tx,ty+.05,tz,.85*s,.2*s,.85*s,leaf,turn,0,'near')
   emit(LOW,tx,ty,tz,.9*s,.3*s,.9*s,leaf,0,0,'far');break
  }
  case 'eucalyptus':{
   const [tx,ty,tz]=limb(emit,BOX,x,y-.1,z,.8*s,.06*s,.06*s,trunk,turn,(seed-.5)*.25)
   for(let k=0;k<3;k++){
    const a=turn+k*2.2
    emit(LOW,tx+.15*s*Math.cos(a),ty-(.1+k*.15)*s,tz+.15*s*Math.sin(a),.32*s,.38*s,.26*s,k%2?leaf:mix(leaf,0xffffff,.1),a,0,'near')
   }
   emit(LOW,tx,ty-.35*s,tz,.5*s,.6*s,.5*s,leaf,0,0,'far');break
  }
  case 'feathery':{
   emit(BOX,x,y-.08,z,.06*s,.4*s,.06*s,trunk,turn,0,'near')
   for(let k=0;k<3;k++)emit(LOW,x+.12*s*Math.cos(turn+k*2.1),y+(.25+.08*k)*s,z+.12*s*Math.sin(turn+k*2.1),.45*s,.45*s,.45*s,k%2?leaf:mix(leaf,0xffffff,.12),turn+k,0,'near')
   far(.8*s,.7*s);break
  }
  case 'mangrove':{
   for(let k=0;k<6;k++)limb(emit,BOX,x,y-.05,z,.32*s,.025*s,.025*s,trunk,turn+k*1.05,-.55)
   emit(BOX,x,y+.12*s,z,.06*s,.35*s,.06*s,trunk,turn,0,'near')
   emit(BLOB,x,y+.38*s,z,.75*s,.45*s,.75*s,leaf,turn,0,'near')
   far(.8*s,.8*s);break
  }
  case 'tiered':{
   emit(BOX,x,y-.1,z,.07*s,.9*s,.07*s,trunk,turn,0,'near')
   for(let k=0;k<3;k++)emit(LOW,x,y+(.3+k*.22)*s,z,(.95-k*.25)*s,.1*s,(.95-k*.25)*s,k%2?leaf:mix(leaf,0x000000,.1),turn+k*.6,0,'near')
   far(.9*s,.85*s);break
  }
  case 'krummholz':{
   for(let k=0;k<3;k++){
    const a=turn+k*2.1,r=.12*hash(k+seed*13)
    emit(LOW,x+r*Math.cos(a),y-.05,z+r*Math.sin(a),.3+.15*hash(k),s,.26+.12*hash(k+5),k%2?leaf:mix(leaf,0x000000,.12),a,0,'near')
   }
   emit(LOW,x,y-.05,z,.5,s,.5,leaf,0,0,'far');break
  }
  case 'shrub':{
   for(let k=0;k<3;k++){
    const a=turn+k*2.1,r=.1+.08*hash(k+seed*5)
    emit(LOW,x+r*Math.cos(a),y-.04,z+r*Math.sin(a),.22+.1*hash(k),s,.2+.1*hash(k+3),k%2?leaf:mix(leaf,0x6a5a3a,.2),a,0,'near')
   }
   break
  }
 }
}

// Relief features. They follow the surface and keep the lot free.
export function drawRelief(emit,kind,x,y,z,s,seed,soilColor,angle=seed*6.283,level){
 const t=seed*6.283
 const tone=k=>mix(soilColor,k<0?0x000000:0xffffff,Math.abs(k))
 switch(kind){
  case 'dunes':{
   // Long, smooth crescent ridges aligned on the prevailing wind.
   const w=(3.1+2.4*seed)*s,h=(.50+.52*seed)*s
   for(const detail of ['near','far'])emit(16,x,y-.16*s,z,w,h,(2.1+seed)*s,tone(.025+seed*.14),angle,0,detail)
   break
  }
  case 'ledges':case 'outcrops':{
   const shelf=kind==='ledges',rock=mix(soilColor,0x61351f,shelf?.21:.29)
   const random=n=>hash(seed*1e6+n*41)
   const height=(shelf?.55:.19)+random(1)*.49
   const width=.48+.46*random(2)
   const a=shelf?angle:t
   // Scanned tors, stacks and faces with their own fan of fallen blocks.
   const shade=k=>k?mix(rock,soilColor,.6*random(55+k)):rock,ground=(u,v)=>level?level(u,v):y
   if(shelf&&random(3)>.4)cliffFace(emit,x,z,a,width*1.7*s,(height+.1)*s,shade,ground,random)
   else outcrop(emit,x,z,width*1.25*s,shade,ground,random,a)
   break
  }
  case 'scree':case 'pebbles':case 'stones':{
   const n=1+Math.floor(hash(seed*91347)*(kind==='scree'?7:5)),size=kind==='pebbles'?.07:kind==='scree'?.14:.11
   const stone=kind==='scree'?0x8f8b84:mix(soilColor,0x7a7266,.5)
   for(let k=0;k<n;k++){
    const a=t+k*2.4+hash(seed*1e5+k),r=.47*hash(k*17+seed*1e3)
    emit(stones[k%3?k%2?'shard':'block':'boulder']+1,x+r*Math.cos(a),y-.04,z+r*Math.sin(a),size*s*(1+hash(k+seed*8413)),size*s*(.39+hash(k+seed*8134)),size*s,k%2?stone:mix(stone,0xffffff,.12),a,0,'near',true)
   }
   break
  }
  case 'mounds':{
   const earth=mix(soilColor,0xa0502a,.35)
   emit(CONE,x,y-.05,z,.16*s,.42*s,.16*s,earth,t,0,'near')
   emit(CONE,x+.08*s,y-.05,z+.05,.1*s,.26*s,.1*s,mix(earth,0x000000,.1),t,0,'near')
   for(let k=0;k<4;k++)emit(CONE,x+.3*Math.cos(t+k*1.6),y-.03,z+.3*Math.sin(t+k*1.6),.08,.12*s,.08,0xc8aa60,t,0,'near')
   break
  }
  case 'tussocks':case 'tufts':{
   const grass=kind==='tussocks'?mix(soilColor,0xa09050,.5):mix(soilColor,0x6a8a3a,.4)
   // Taper three blades in the vertex shader. They share a draw
   // with nearby trunks and save four triangles per clump.
   for(let k=0;k<3;k++){
    const a=t+k*2.4,r=.097*hash(k*13+seed*1e3)
    const height=(.085+.092*hash(seed*988+k))*s
    emit(BOX,x+r*Math.cos(a),y-.019,z+r*Math.sin(a),.063*s,height,.032*s,k%2?grass:mix(grass,0xcddd89,.48),a,(r-.05)*5,'near')
   }
   break
  }
  case 'drifts':{
   emit(LOW,x,y-.08,z,.9*s,.22*s,.6*s,0xf8fafc,t,0,'near')
   emit(LOW,x+.2,y-.06,z-.1,.5*s,.16*s,.4*s,0xe8eef4,t,0,'near');break
  }
 }
}
