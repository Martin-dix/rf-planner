# Makes the small GeoTIFF test files in this folder with tifffile (an independent writer), so tests/gtiff.test.mjs
# checks the planner's reader against real files. Run: python3 tests/fixtures/make.py
import numpy as np, tifffile, os
D = os.path.dirname(os.path.abspath(__file__))
def keys(model, code, point=False):
    k = [1, 1, 0, 3, 1024, 0, 1, model, 1025, 0, 1, 2 if point else 1, 3072 if model == 1 else 2048, 0, 1, code]
    return [(34735, 'H', len(k), k, True)]
def geo(x0, y0, sx, sy):
    return [(33550, 'd', 3, (sx, sy, 0.0), True), (33922, 'd', 6, (0.0, 0.0, 0.0, x0, y0, 0.0), True)]
# 1. Elevation, UTM zone 30N, int16, Deflate with predictor 2, tiled 64 x 64, plus a half-size overview. Height = 100 + 2*col + row.
w, h = 200, 150
z = (100 + 2 * np.arange(w)[None, :] + np.arange(h)[:, None]).astype(np.int16)
z[0, 0] = -9999
with tifffile.TiffWriter(os.path.join(D, 'dem_utm30n_deflate.tif')) as t:
    t.write(z, tile=(64, 64), compression='zlib', predictor=True, extratags=keys(1, 32630) + geo(580000, 5680000, 30, 30) + [(42113, 's', 6, '-9999', True)])
    t.write(z[::2, ::2].copy(), tile=(64, 64), compression='zlib', predictor=True, subfiletype=1)
# 2. Clutter, British National Grid, uint8 classes in 4 vertical bands, uncompressed, striped (16 rows per strip).
c = np.zeros((120, 160), np.uint8); c[:, 40:80] = 10; c[:, 80:120] = 50; c[:, 120:] = 80
tifffile.imwrite(os.path.join(D, 'clut_bng_strips.tif'), c, rowsperstrip=16, extratags=keys(1, 27700) + geo(400000, 150000, 25, 25))
# 3. Elevation, WGS84 lat/long, float32, BigTIFF, uncompressed, big-endian. Height = 50.5 + col.
f = (50.5 + np.arange(90)[None, :] + 0 * np.arange(60)[:, None]).astype('>f4')
tifffile.imwrite(os.path.join(D, 'dem_ll_float_bigtiff.tif'), f, bigtiff=True, byteorder='>', extratags=keys(2, 4326) + geo(-2.0, 51.5, 0.001, 0.001))
# 4. Map, WGS84 lat/long, RGB, Deflate, tiled: red left half, blue right half.
m = np.zeros((128, 128, 3), np.uint8); m[:, :64] = (200, 30, 30); m[:, 64:] = (30, 30, 200)
tifffile.imwrite(os.path.join(D, 'map_ll_rgb.tif'), m, photometric='rgb', tile=(64, 64), compression='zlib', extratags=keys(2, 4326) + geo(-1.9, 51.25, 0.0005, 0.0005))
print('ok')
# 5. LZW and PackBits strips made by libtiff (through Pillow) from the same 100 x 200 test pattern; tests decode them.
try:
    from PIL import Image
    i = np.arange(20000); a = (((i * 7 + (i >> 5)) % 251) & np.where(i % 300 < 150, 255, 3)).astype(np.uint8).reshape(100, 200)
    for comp, name in [('tiff_lzw', 'strip_lzw.bin'), ('packbits', 'strip_packbits.bin')]:
        tmp = os.path.join(D, 'tmp.tif'); Image.fromarray(a).save(tmp, compression=comp)
        p = tifffile.TiffFile(tmp).pages[0]; raw = open(tmp, 'rb').read()
        open(os.path.join(D, name), 'wb').write(b''.join(raw[o:o + n] for o, n in zip(p.dataoffsets, p.databytecounts))); os.remove(tmp)
except ImportError:
    pass
