# Makes the feature-data test files in this folder with GDAL (through geopandas and pyogrio), so tests/features.test.mjs checks
# the planner's own readers against files from the library most GIS software uses. All made-up data. Run: python3 tests/fixtures/make_features.py
import os, glob, zipfile, geopandas as gpd
from shapely.geometry import Point, LineString, Polygon, MultiPolygon, MultiLineString
D = os.path.dirname(os.path.abspath(__file__))
masts = gpd.GeoDataFrame({'SITE_NAME': ['Alpha Hill', 'Bravo Down', 'Charlie TV', 'Café Mast'], 'TOWER_TYPE': ['Telecom', 'Telecom', 'TV broadcast', 'Radar'], 'HEIGHT_M': [30.5, 45, 210, 12]},
    geometry=[Point(-1.9, 51.2), Point(-1.85, 51.25), Point(-1.7, 51.15), Point(-2.0, 51.3)], crs=4326)
lines = gpd.GeoDataFrame({'NAME': ['ZA', 'ZB', 'local'], 'VOLTAGE': ['400kV', '132000', '33 kV']},
    geometry=[LineString([(-2.1, 51.2), (-1.6, 51.22)]), MultiLineString([[(-1.9, 51.1), (-1.9, 51.2)], [(-1.9, 51.25), (-1.9, 51.35)]]), LineString([(-1.8, 51.2), (-1.7, 51.2)])], crs=4326)
fields = gpd.GeoDataFrame({'name': ['Netheravon'], 'use': ['Military']}, geometry=[MultiPolygon([Polygon([(-1.78, 51.24), (-1.76, 51.24), (-1.76, 51.25), (-1.78, 51.25)], [[(-1.775, 51.243), (-1.77, 51.243), (-1.77, 51.247), (-1.775, 51.247)]])])], crs=4326)
n = 3000  # enough rows for several database pages, with one long text that spills into overflow pages
places = gpd.GeoDataFrame({'NAME1': ['Amesbury', 'Tidworth', 'Larkhill'] + [f'Place {i}' for i in range(n)], 'LOCAL_TYPE': ['Town', 'Town', 'Village'] + ['Hamlet'] * n, 'NOTES': ['x' * 20000, None, ''] + ['n'] * n},
    geometry=[Point(-1.78, 51.17), Point(-1.66, 51.24), Point(-1.81, 51.2)] + [Point(-3 + i * 1e-3, 52) for i in range(n)], crs=4326)
g = os.path.join(D, 'features.gpkg')
if os.path.exists(g): os.remove(g)
masts.to_file(g, layer='comms_masts', driver='GPKG'); lines.to_crs(27700).to_file(g, layer='transmission lines', driver='GPKG')
fields.to_crs(32630).to_file(g, layer='airfields', driver='GPKG'); places.to_file(g, layer='named_places', driver='GPKG')
masts.to_file(os.path.join(D, 'masts.geojson'), driver='GeoJSON')
for n_, d, e in [('masts_bng', masts, 27700), ('power_utm', lines, 32630), ('airfields', fields, 4326)]:
    d.to_crs(e).to_file(os.path.join(D, n_ + '.shp'), encoding='utf-8')
    with zipfile.ZipFile(os.path.join(D, n_ + '.shp.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(glob.glob(os.path.join(D, n_ + '.*'))):
            if not f.endswith('.zip'): z.write(f, os.path.basename(f)); os.remove(f)
print('ok')
