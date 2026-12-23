// Palettes are artistic interpretations of vernacular building families.
// wall finish, roof finish, trim, rise per half span, facade treatment, gable
import {climate} from './biomes.js'
const palette={
 paris:['Haussmannien',0xdecbb0,0x465469,0x344345,.42,'ashlar',false],
 loire:['Tuffeau et ardoise',0xe9d8b3,0x435365,0x52675d,.46,'stone',false],
 breton:['Granit breton',0xb7ad99,0x374452,0x305775,.48,'stone',true],
 normand:['Pans de bois normands',0xedddbb,0x535759,0x57382e,.51,'frame',false],
 alsace:['Colombages alsaciens',0xf2c68a,0xad5236,0x59352a,.56,'frame',true],
 basque:['Maison basque',0xffedcf,0xa34f31,0x842f29,.32,'frame',true],
 provence:['Enduit ocré et tuile canal',0xeac187,0xc66a42,0x51756b,.23,'lime',false],
 alpine:['Chalet alpin',0xad7045,0x6d5242,0x513126,.32,'log',true],
 brique:['Brique du Nord',0xb36245,0x554942,0xf6dfae,.45,'brick',true],
 flamand:['Pignon flamand',0x974c39,0xbb643b,0xeedbb1,.57,'brick',true],
 po:['Ferme de la plaine du Pô',0xc6855c,0xa44a30,0x405646,.3,'brick',true],
 tuscan:['Pierre de Toscane',0xd7b183,0xb96038,0x385346,.25,'stone',false],
 ligure:['Façade ligure',0xdc916b,0x55545b,0x244c42,.26,'lime',false],
 apulia:['Chaux des Pouilles',0xfff3d8,0xd6ba8a,0x416779,.16,'lime',false],
 catalan:['Mas catalan',0xd6ab7d,0xb55b32,0x635439,.33,'stone',true],
 castile:['Terre de Castille',0xc79a68,0x974625,0x513b31,.32,'lime',false],
 south:['Maison andalouse',0xfff5e3,0xbf6144,0x306153,.21,'lime',false],
 bavaria:['Ferme bavaroise',0xffe7c3,0x9b5039,0x66412c,.31,'balcony',true],
 fachwerk:['Fachwerk rhénan',0xf4e8cd,0x78483e,0x48332c,.54,'frame',true],
 baltic:['Brique hanséatique',0xa55036,0x793e2b,0x31524b,.55,'brick',true],
 red:['Bois rouge nordique',0x973e2f,0x453f3a,0xf9ecd2,.43,'board',true],
 east:['Madriers et bardeaux',0xac7342,0x59463b,0xffd192,.48,'log',false],
 danube:['Maison danubienne',0xf0d3a1,0xaa5134,0x526951,.44,'lime',true],
 greek:['Chaux et volets bleus',0xfff7ea,0xaa5736,0x315e87,.2,'lime',false],
 england:['Brique géorgienne',0xa4614b,0x484956,0xf6dfb1,.39,'brick',false],
 thatch:['Chaume et chaux',0xf6e8ce,0x98703f,0x355846,.57,'lime',false],
 quebec:['Maison québécoise en pierre',0xc9b9a0,0x64757b,0x7b3025,.49,'quebec',true],
 montreal:['Triplex montréalais en brique',0xa95a3a,0x5b5c60,0xf1ece0,.15,'brick',false],
 plateau:['Pierre grise et mansarde du Plateau',0xbab6ab,0x4b535d,0x2d6796,.42,'ashlar',false],
 cottage:['Maison à clin',0xe8d6a9,0x49535c,0x345d58,.43,'board',true],
 cabin:['Chalet de bois',0x9a613d,0x54463b,0x583727,.39,'log',true],
 westcoast:['Chalet de la côte Ouest',0xb5774a,0x39434a,0x4a3527,.42,'log',true],
 maritime:['Bardeaux des Maritimes',0x648396,0x444651,0xffedcb,.52,'board',true],
 prairie:['Ferme des Prairies',0xe6d7b7,0x87412f,0x664735,.42,'board',true],
 adobe:['Adobe et terre cuite',0xd5a277,0x9c4832,0x684034,.17,'lime',false],
 creole:['Galerie créole',0xf1c989,0x666660,0x306458,.31,'balcony',false],
 andes:['Pierre andine',0xc4a27b,0x98432f,0x795738,.36,'stone',true],
 jp:['Machiya japonais',0xece4d2,0x4b5158,0x3e2c22,.34,'frame',true],
 hokkaido:['Tôle colorée de Hokkaido',0xe2dccd,0x3d6d8a,0x4f5b63,.46,'board',true],
 okinawa:["Tuile rouge d'Okinawa",0xdccfb3,0xbc5a3d,0x5f4c3b,.21,'lime',false],
 fjord:['Pignon des fjords',0x783e2c,0x546340,0xf1d5a0,.64,'board',true],
 maghreb:['Chaux et arcs outrepassés',0xf7e2bb,0x307765,0x235767,.15,'lime',false],
 savanna:['Terre ocre et chaume',0xc47a4c,0xb38746,0x603322,.47,'lime',false],
 romanTile:['Tuiles romanes et crépi',0xe7bd8b,0xb94c29,0x4b6654,.31,'lime',true],
 local:['Pierre et bois',0xdbc29a,0x89503b,0x56402b,.34,'stone',false]
}
export const styles=Object.fromEntries(Object.entries(palette).map(([id,[name,wall,roof,trim,rise,kind,gable]])=>[id,{id,name,wall,roof,trim,rise,kind,gable}]))
// Plexes keep their garden stairs inside the plot. Behind their yards runs a
// back lane, wide enough for a cart.
for(const id of ['montreal','plateau'])styles[id].garden={front:0,back:.72,alley:.36}
const families={
 FR:{paris:'75 92 93 94',flamand:'59',breton:'22 29 35 56',normand:'14 27 50 61 76',alsace:'67 68',alpine:'05 38 73 74 39 25',brique:'62 80 02',basque:'64',provence:'06 04 13 83 84 30 34 11 26 07 2A 2B 66',po:'31 81 82',loire:''},
 IT:{alpine:'AO BZ TN SO BL VB',ligure:'GE SV SP IM',po:'MI BO PD CR LO MN MO VR TV RO FE PR PC RE RA BS BG VA PV TO VI MB VE NO',apulia:'LE BR FG BA BT TA',provence:'PA ME CT AG TP SR NA SA',tuscan:''},
 DE:{bavaria:'BY',baltic:'HH HB SH NI MV',brique:'BB BE',danube:'SN ST',fachwerk:''},
 ES:{basque:'SS VI BI NA',breton:'PO C LU OR O',catalan:'GI L T B',south:'GR SE CO AL CA H MA J CE ML',provence:'V CS A PM MU',castile:''},
 CA:{quebec:'QC',maritime:'NS NL NB PE',prairie:'SK AB MB',cottage:'ON',westcoast:'BC',cabin:''},
 US:{maritime:'ME MA RI',adobe:'AZ NM CA NV',creole:'LA FL MS AL SC GA',westcoast:'WA OR AK',cabin:'ID MT CO WY VT NH MN WI MI',prairie:'ND SD NE IA KS OK',cottage:''}
}
const countries={
 maghreb:'MA DZ TN LY EG SA AE OM JO',alpine:'CH LI AD',bavaria:'AT',brique:'BE',flamand:'NL',fachwerk:'LU',red:'NO SE FI IS FO DK',east:'LT LV EE RU BY UA PL',danube:'CZ SK HU SI HR RO MD RS BG BA ME AL MK XK',greek:'GR CY MT TR',england:'GB',thatch:'IE',tuscan:'SM VA MC',south:'PT',andes:'PE BO EC CL',adobe:'MX AR UY PY',creole:'BR CO VE GY SR BZ CR CU DO SV GT HT HN NI PA BS JM TT BB GD LC VC DM AG KN PR',cabin:'GL'
}
const variants={red:'fjord cabin',maghreb:'south savanna',savanna:'thatch local',paris:'loire flamand',flamand:'brique paris',brique:'flamand paris',quebec:'montreal plateau cottage',montreal:'plateau quebec cottage',plateau:'montreal quebec cottage',cottage:'cabin maritime',cabin:'cottage westcoast prairie',westcoast:'cabin cottage',maritime:'cottage cabin',prairie:'cabin cottage',loire:'normand provence paris',alpine:'bavaria breton',alsace:'fachwerk loire',provence:'tuscan south',po:'tuscan alpine',baltic:'fachwerk flamand',bavaria:'fachwerk alpine',basque:'catalan castile',south:'castile catalan',breton:'normand loire',fachwerk:'bavaria baltic',tuscan:'po ligure',castile:'south catalan',creole:'cottage adobe',jp:'okinawa hokkaido',hokkaido:'jp cabin',okinawa:'jp hokkaido'}
// Decode only polygons intersecting the requested point. Older
// cached copies of the region file still contain coordinate arrays.
export function ring(encoded){
 if(typeof encoded!=='string')return encoded
 const p=[],axes=[0,0]
 let value=0,shift=0
 for(let i=0;i<encoded.length;i++){
  const v=encoded.charCodeAt(i)-63
  value|=(v&31)<<shift
  if(v>=32){shift+=5;continue}
  const k=p.length%2
  axes[k]+=(value>>>1)^-(value&1)
  p.push(axes[k]/1000)
  value=shift=0
 }
 return p
}
export function locate([x,y],regions){
 let nearest=.055**2,key=''
 for(const [id,l,b,r,t,encoded] of regions){
  if(x<l-.06||x>r+.06||y<b-.06||y>t+.06)continue
  const p=ring(encoded)
  let inside=false
  for(let i=2;i<p.length;i+=2){
   const a=p[i-2],v=p[i-1],dx=p[i]-a,dy=p[i+1]-v
   if((v>y)!==(p[i+1]>y)&&x<a+dx*(y-v)/dy)inside=!inside
   const u=Math.max(0,Math.min(1,((x-a)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)))
   const d=(x-a-u*dx)**2+(y-v-u*dy)**2
   if(d<nearest){nearest=d;key=id}
  }
  if(inside)return id
 }
 return key
}
export function options(code='',lat=0,lon){
 const [country,part]=code.split('-')
 const table=families[country]||countries
 let id=Object.keys(table).find(k=>!table[k]||table[k].split(' ').includes(families[country]?part:country))
 if(!id&&lon>=-18&&lon<=45){
  const biome=climate(lon,lat)
  // Include the northern coast if the regional outlines are offline.
  const coast=!country&&lat>=28&&lat<37.3&&lon>=-10&&lon<35&&(lat<35.8||lon>=-2&&lon<=11)
  if(coast||lat>=17&&lat<=34&&biome==='desert')id='maghreb'
  else if(biome==='savanna'||biome==='semiarid')id='savanna'
 }
 if(country==='GB'&&lat>55)id='breton'
 // Montréal and its suburbs keep their rows of plexes.
 if(id==='quebec'&&lon>-74.1&&lon<-73.3&&lat>45.35&&lat<45.76)id='montreal'
 // Japan: tin roofs in snowy Hokkaido, red tiles in the Ryukyu islands.
 if(country==='JP')id=lat>41.35?'hokkaido':lat<28.6?'okinawa':'jp'
 id??=Math.abs(lat)>50?'cabin':'local'
 const extras=variants[id]?.split(' ')||[...Object.keys(families[country]||{}),'local',Math.abs(lat)>45?'east':'provence']
 return [...new Set([id,...extras])].slice(0,['loire','quebec','montreal','plateau'].includes(id)?4:3)
}
// Saved custom palettes carry their own colours. Use the location for
// the architectural features that are not part of a workshop design.
export function arcadeFamily(c,style){
 const id=!style||style.custom||style.id==='local'?options(c.code,c.center?.[1],c.center?.[0])[0]:style.id
 if(id==='maghreb')return 'maghreb'
 if(['south','provence','romanTile','greek','tuscan','apulia','ligure','catalan'].includes(id))return 'med'
 return ''
}
let data
export async function region(center){
 try{
  data??=fetch(import.meta.env.BASE_URL+'regions.json').then(r=>r.json())
  return locate(center,await data)
 }catch{data=null;return ''}
}
