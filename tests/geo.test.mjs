// Grid references and coordinate conversions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlanner } from './load.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);
const dms = (d, m, s) => d + m / 60 + s / 3600;

test('WGS84 to OS National Grid matches the Ordnance Survey worked example', () => {
  const p = loadPlanner();
  // Caister water tower, from the OS "Guide to coordinate systems in Great Britain".
  // ETRS89 52°39'28.8282"N 1°42'57.8663"E is OSGB36 651409.903 E, 313177.270 N (OSTN15).
  // The planner uses a Helmert transform, which is good to about 5 m.
  const [E, N] = p.wgs2bng(dms(52, 39, 28.8282), dms(1, 42, 57.8663));
  near(E, 651409.903, 5, 'easting');
  near(N, 313177.270, 5, 'northing');
  assert.equal(p.bngRef(651409.903, 313177.270), 'TG 51409 13177');
});

test('OS grid references round-trip', () => {
  const p = loadPlanner();
  for (const [lat, lon] of [[51.22, -1.85], [57.15, -2.1], [50.07, -5.71], [55.95, -3.19], [52.66, 1.72]]) {
    const [E, N] = p.wgs2bng(lat, lon);
    const [la2, lo2] = p.bng2wgs(E, N);
    near(la2, lat, 1e-6, 'latitude'); near(lo2, lon, 1e-6, 'longitude');
  }
  const [lat, lon] = p.parseBNG('TG 51409 13177');
  const [E, N] = p.wgs2bng(lat, lon);
  near(E, 651409.5, 1, 'parsed easting'); near(N, 313177.5, 1, 'parsed northing');
  assert.equal(p.parseBNG('not a grid ref'), null);
});

test('UTM and MGRS match an independent calculation', () => {
  const p = loadPlanner();
  // Expected values from a separate Krüger-series UTM implementation; 100 km letters are well known.
  const cases = [
    [51.5, -0.1276, '30U XC 99362 09341'],      // London
    [-33.8568, 151.2153, '56H LH 34900 52288'], // Sydney
    [38.8895, -77.0353, '18S UJ 23478 06483'],  // Washington
    [64.1466, -21.9426, '27W VM 54138 13689'],  // Reykjavik
    [1.29, 103.85, '48N UG 72057 42612'],       // Singapore
    [0, 3, '31N EA 00000 00000'],               // equator on a central meridian
  ];
  for (const [lat, lon, want] of cases) assert.equal(p.mgrs(lat, lon), want, `${lat}, ${lon}`);
});

test('MGRS references round-trip to within a metre', () => {
  const p = loadPlanner();
  for (const [lat, lon] of [[51.5, -0.1276], [-33.8568, 151.2153], [38.8895, -77.0353], [64.1466, -21.9426], [-54.8, -68.3]]) {
    const [la2, lo2] = p.parseMGRS(p.mgrs(lat, lon));
    near(la2, lat, 2e-5, 'latitude'); near(lo2, lon, 3e-5, 'longitude');
  }
  assert.equal(p.parseMGRS('31N EA 123'), null, 'odd number of digits');
});

test('latitude/longitude parsing', () => {
  const p = loadPlanner();
  assert.deepEqual([...p.parseLL('51.5, -1.2')], [51.5, -1.2]);
  assert.deepEqual([...p.parseLL('51.5 -1.2')], [51.5, -1.2]);
  assert.equal(p.parseLL('95, 1'), null);
  assert.equal(p.parseLL('hello'), null);
});

test('area projection: centre maps to the middle and positions round-trip', () => {
  const p = loadPlanner();
  for (const km of [50, 100, 200, 300]) {
    p.setConsts(km);
    const [x, y] = p.ll2xy(p.AO.lat, p.AO.lon);
    near(x, km * 500, 1e-6); near(y, km * 500, 1e-6);
    for (const [x0, y0] of [[0, 0], [km * 1000, km * 1000], [km * 250, km * 800]]) {
      const [x1, y1] = p.ll2xy(...p.xy2ll(x0, y0));
      near(x1, x0, 0.5, `x at ${km} km`); near(y1, y0, 0.5, `y at ${km} km`);
    }
  }
});

test('area size sets the grid constants', () => {
  const p = loadPlanner();
  for (const km of [50, 100, 200, 300]) {
    p.setConsts(km);
    assert.equal(p.AREA, km * 1000);
    assert.equal(p.CS, p.AREA / p.T);
    assert.equal(p.RCS, p.AREA / p.R);
    assert.equal(p.STEP, Math.max(100, p.CS));
  }
});

test('grid reference shown on the map uses OS grid in Great Britain', () => {
  const p = loadPlanner();
  p.setConsts(50);
  p.set.grid = 'bng';
  assert.equal(p.gr(25000, 25000), 'SU 10572 46766');
});
