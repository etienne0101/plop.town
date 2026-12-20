"""Build the optional Canal des Deux Mers corridor from IGN BD TOPO, Open Licence 2.0.
Run python3 scripts/deuxMers.py [local GeoJSON files] from web/.
"""
import json
import math
from pathlib import Path
import struct
import sys
from urllib.request import urlopen
from urllib.parse import urlencode

ids = ['COURDEAU0000002215481061', 'COURDEAU0000002000885909',
       'COURDEAU0000002000893499', 'COURDEAU0000002000894629']
if len(sys.argv)>1:
    collections = [json.loads(Path(file).read_text()) for file in sys.argv[1:]]
else:
    query = urlencode(dict(service='WFS', version='2.0.0', request='GetFeature',
        typeNames='BDTOPO_V3:cours_d_eau', outputFormat='application/json',
        srsName='EPSG:4326', CQL_FILTER='cleabs IN ('+','.join(map(repr,ids))+')'))
    collections = [json.load(urlopen('https://data.geopf.fr/wfs/ows?'+query))]
features = {f['properties']['cleabs']: f['geometry']['coordinates']
            for collection in collections for f in collection['features']}
[sete], [midi], [lateral], river = (features[k] for k in ids)
# Join the actual lock and downstream branches, stopping at the Gironde.
route = midi[::-1]
assert route[-1] == lateral[0]
route += lateral[1:]
reach = next(line for line in river if lateral[-1] in line)
route += reach[reach.index(lateral[-1])+1:]
while route[-1][1]<45:
    choices = [r for r in river if r[0]==route[-1]]
    leg = min(choices,key=len)
    route += leg[1:]
assert math.dist(route[-1],[-.614633,45.047347])<.00002

def simplify(line):
    if len(line)<3:
        return line
    (x,y),(u,v) = line[0],line[-1]
    dx,dz = (u-x)*80000,(v-y)*111300
    def distance(i):
        a,b = line[i]
        p,q = (a-x)*80000,(b-y)*111300
        t = min(1,max(0,(dx*p+dz*q)/max(.00001,dx*dx+dz*dz)))
        return math.hypot(p-dx*t,q-dz*t)
    k = max(range(1,len(line)-1),key=distance)
    if distance(k)<2.5 and max(abs(u-x),abs(v-y))<.032:
        return [line[0],line[-1]]
    return simplify(line[:k+1])[:-1]+simplify(line[k:])

# Quantise to a decimal microdegree before delta coding.
data = bytearray()
for line in [sete[::-1],route]:
    points = [(round(x*1e6),round(y*1e6)) for x,y in simplify(line)]
    data.extend(struct.pack('<Hii',len(points),*points[0]))
    for (x,y),(a,b) in zip(points,points[1:]):
        data.extend(struct.pack('<hh',a-x,b-y))
Path('src/deuxMers.bin').write_bytes(data)
