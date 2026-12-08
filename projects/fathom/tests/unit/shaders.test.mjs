// Static guard rails for the GPU code. There is no post-processing and no float render target in Fathom, so every
// pixel is written by a material; each one must be tone-shouldered and NaN-guarded by finish() / glowOut().
// (The e2e suite then checks real pixels: no NaN-magenta, no blown highlights, no black frames.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const mats = read('render/materials.js');

test('every fragment shader writes through finish() or glowOut()', () => {
  const writes = [...mats.matchAll(/gl_FragColor\s*=\s*([^;]+);/g)].map((m) => m[1]);
  assert.ok(writes.length >= 9, 'found the materials: ' + writes.length);
  for (const w of writes) assert.match(w, /finish\(|glowOut\(/, 'unguarded output: ' + w);
});

test('finish() and glowOut() guard NaN/Inf and clamp', () => {
  const common = mats.slice(mats.indexOf('export const COMMON'), mats.indexOf('const DEF'));
  assert.match(common, /vec3 finish[\s\S]*isnan[\s\S]*isinf[\s\S]*clamp/);
  assert.match(common, /vec3 glowOut[\s\S]*isnan[\s\S]*isinf[\s\S]*clamp/);
  assert.match(common, /pow\(clamp\(c, 0\.0, 1\.0\), vec3\(1\.0\/2\.2\)\)/, 'finish() ends clamped in [0,1] before the gamma encode');
});

test('no post-processing, float render targets, textures or Points in the render code', () => {
  const files = walk('render').concat(walk('game'), walk('ui'));
  for (const f of files.filter((x) => x.endsWith('.js'))) {
    const src = read(f).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(src, /EffectComposer|WebGLRenderTarget|HalfFloatType|FloatType|UnsignedByteType|sampler2D|texture2D|gl_PointSize|new THREE\.Points\b/, f);
  }
});

test('the renderer outputs plain sRGB with no tone mapping', () => {
  const r = read('render/renderer.js');
  assert.match(r, /outputColorSpace = THREE\.LinearSRGBColorSpace/);
  assert.match(r, /toneMapping = THREE\.NoToneMapping/);
});

test('all creatures share instanced meshes: one draw call per silhouette', () => {
  const r = read('render/renderer.js');
  assert.ok((r.match(/new THREE\.InstancedMesh/g) || []).length >= 3);
  assert.match(r, /class Layer/);
});
