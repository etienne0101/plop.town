"""Generate the architecture lookup from the bundled fine contours and Natural Earth 50m admin-0 map units.
Input: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_map_units.geojson
Public domain, Natural Earth 5.1.2. Requires Shapely 2.1.2.
Run from web: python scripts/architectureContours.py /path/to/ne_50m_admin_0_map_units.geojson
The original regions.json remains untouched for legacy readers.
"""
import json, hashlib, sys
from collections import defaultdict
from pathlib import Path
from shapely import make_valid, set_precision, union_all
from shapely.geometry import Polygon, shape
from shapely.geometry.polygon import orient

def decode(s):
    axes, p, v, shift = [0,0], [], 0, 0
    for c in s:
        n=ord(c)-63
        v|=(n&31)<<shift
        if n>=32: shift+=5; continue
        k=len(p)%2; axes[k]+=(v>>1)^-(v&1)
        p.append(axes[k]/1000); v=shift=0
    return list(zip(p[::2],p[1::2]))

def encode(ring):
    axes, out=[0,0], []
    for point in ring:
        for i,v in enumerate(point):
            x=round(v*1000); d=x-axes[i];axes[i]=x
            n=(d<<1)^(d>>31)
            while n>=32:
                out.append(chr(95+(n&31)));n>>=5
            out.append(chr(63+n))
    return ''.join(out)

def polygons(g):
    if g.geom_type=='Polygon':
        if not g.is_empty and g.area>0: yield g
    else:
        for part in getattr(g,'geoms',[]):yield from polygons(part)

def clean(parts):
    # Quantized source shells can self-intersect or overlap. Repair, union
    # and round before encoding. The game uses exterior shells, with smaller
    # enclaves first. Retain all nondegenerate pieces, including islands.
    fixed=[]
    for p in parts:
        for q in polygons(make_valid(p)):
            fixed.extend(polygons(set_precision(q,.001,mode='valid_output')))
    merged=union_all(fixed,grid_size=.001)
    # The compact location format stores exterior shells. Union them once
    # more to avoid nested shells where an interior lake contains an island.
    shells=union_all([Polygon(p.exterior) for p in polygons(merged)],grid_size=.001)
    return [orient(p,sign=1) for p in polygons(shells)]

def row(code,p):
    assert p.is_valid and p.exterior.is_ring
    pt=p.representative_point()
    return [code,*[round(x,3) for x in p.bounds],encode(p.exterior.coords),[round(pt.x,6),round(pt.y,6)]]

fine=defaultdict(list)
for code,*_,ring in json.loads(Path('public/regions.json').read_text()):
    fine[code].append(Polygon(decode(ring)))
countries=defaultdict(list);unsupported=[]
source=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(source).hexdigest()=='b8d421aca6e9e08e8cdf09cc26af111cc3e0deba4fe915611d58ade71e8a4db0', 'Expected Natural Earth 5.1.2 map units source'
for f in json.loads(source)['features']:
    prop=f['properties'];code=prop['ISO_A2']
    if len(code)!=2 or not code.isalpha():code=prop['ISO_A2_EH']
    if len(code)!=2 or not code.isalpha() or code=='AQ':
        unsupported.append(prop['ADMIN']);continue
    for p in polygons(shape(f['geometry']).simplify(.012,preserve_topology=True)):
        countries[code].append(p)
# Smallest shells first so that enclaves take precedence over surrounding
# exterior shells. Fine admin-1 is queried before the coarse admin-0 fallback.
def rows(groups):
    out=[(p.area,row(k,p)) for k,parts in groups.items() for p in clean(parts)]
    return [r for _,r in sorted(out,key=lambda x:(x[0],x[1][0],x[1][1:5],x[1][5]))]
result={'version':'Natural Earth 5.1.2 admin-0 map units 50m + bundled admin-1 10m', 'fine':rows(fine),'countries':rows(countries),'unassigned':sorted(unsupported)}
Path('public/architecture-regions.json').write_text(json.dumps({'version':result['version'],'fine':result['fine']},separators=(',',':'))+'\n')
Path('public/architecture-countries.json').write_text(json.dumps({'version':result['version'],'countries':result['countries'],'unassigned':result['unassigned']},separators=(',',':'))+'\n')
print('Fine',len(fine),len(result['fine']),'country',len(countries),len(result['countries']),'unassigned',unsupported)
