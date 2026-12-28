// Loads the planner's plain browser scripts into a sandbox so tests can call
// their functions without a browser. The scripts share one global scope, as
// they do in the page, and anything that touches the page gets a harmless stub.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// A stub that accepts any property access, call or assignment.
function stub() {
  const f = function () { return stub(); };
  return new Proxy(f, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : stub()),
    set: () => true,
    apply: () => stub(),
    construct: () => stub(),
  });
}

export function loadPlanner(files = ['core', 'engine', 'mydata', 'geo', 'terrain', 'state']) {
  const store = {};
  const ctx = {
    console, Math, JSON, Date, TextEncoder, TextDecoder, DecompressionStream, Response, btoa, atob, Float32Array, Float64Array, Uint8Array, Uint8ClampedArray,
    Int16Array, Int32Array, Array, Object, Map, Set, Promise, Number, String, Symbol, Error, WebAssembly, DataView, BigInt,
    document: stub(), navigator: stub(), Image: stub(), Worker: stub(), ResizeObserver: stub(), MutationObserver: stub(),
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), Blob: stub(), URL: stub(),
    fetch: () => Promise.reject(new Error('no network in tests')),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {}, requestAnimationFrame: () => 0, addEventListener: () => {},
    devicePixelRatio: 1, innerWidth: 400, innerHeight: 800,
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  let src = files.map(f => fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8')).join('\n;\n');
  // let/const at the top level are not properties of the sandbox, so expose the ones tests need.
  // Getters are lazy, so a name picked up by mistake here only matters if a test reads it.
  const names = new Set();
  for (const m of src.matchAll(/^(?:async\s+)?function\*?\s*([A-Za-z_$][\w$]*)/gm)) names.add(m[1]);
  for (const m of src.matchAll(/(?:^|;)\s*(?:const|let)\s+([^;\n]*)/gm))
    for (const n of m[1].matchAll(/(?:^|,)\s*([A-Za-z_$][\w$]*)\s*=/g)) names.add(n[1]);
  src += '\n;globalThis.__api={' + [...names].map(n => `get ${n}(){return ${n}},set ${n}(v){${n}=v}`).join(',') + '};';
  vm.runInContext(src, ctx, { filename: 'planner.js' });
  Object.defineProperty(ctx.__api, 'sandbox', { value: ctx }); // the page's globals (localStorage and so on)
  return ctx.__api;
}

export const exampleFiles = () => fs.readdirSync(path.join(root, 'examples')).filter(f => f.endsWith('.json')).map(f => path.join(root, 'examples', f));
export { root };
