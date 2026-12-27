"""Validate every generated architecture GeoJSON with Shapely 2.1.2."""
import json
from pathlib import Path
from shapely.geometry import shape
files=sorted((Path(__file__).resolve().parents[2]/'3d-models-registries/architecture/styles').glob('*/*.geojson'))
assert files
count=0
for file in files:
    collection=json.loads(file.read_text())
    assert collection['type']=='FeatureCollection' and collection['features'], file
    for feature in collection['features']:
        geometry=shape(feature['geometry'])
        assert geometry.is_valid and not geometry.is_empty, (file,feature['properties'])
        assert geometry.geom_type in ('Polygon','MultiPolygon'), file
        assert 1<=feature['properties']['rank']<=5, file
        count+=1
print(f'{len(files)} style collections, {count} valid features')
