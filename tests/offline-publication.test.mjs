import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../frontend/sw.js', import.meta.url), 'utf8');
const compatible = {version: 5, themes: [{}], words: [{}], relations: []};

function simulateInstall(catalog, rules = {version: 1}) {
  const old = 'pequenas-girafas-static-previous';
  const cachesPresent = new Set([old]);
  const handlers = new Map();
  let activated = false;
  let assets;
  runInNewContext(source, {
    caches: {
      async open(name) {
        cachesPresent.add(name);
        return {
          async addAll(values) { assets = values; },
          async match(path) {
            assert.ok(assets.includes(path));
            return {async json() { return path.endsWith('catalog') ? catalog : rules; }};
          },
        };
      },
      async delete(name) { cachesPresent.delete(name); },
    },
    self: {
      addEventListener(name, handler) { handlers.set(name, handler); },
      async skipWaiting() { activated = true; },
    },
  });
  let pending;
  handlers.get('install')({waitUntil(promise) { pending = promise; }});
  return {pending, old, cachesPresent, activated: () => activated};
}

test('an incompatible publication cannot replace the previous offline cache', async () => {
  for (const catalog of [{...compatible, version: 6}, {...compatible, words: []}, null]) {
    const result = simulateInstall(catalog);
    await assert.rejects(result.pending, /Publicação incompatível/);
    assert.deepEqual([...result.cachesPresent], [result.old]);
    assert.equal(result.activated(), false);
  }
  const wrongRules = simulateInstall(compatible, {version: 2});
  await assert.rejects(wrongRules.pending, /Publicação incompatível/);
  assert.deepEqual([...wrongRules.cachesPresent], [wrongRules.old]);
});

test('a compatible publication may activate after its assets have downloaded', async () => {
  const result = simulateInstall(compatible);
  await result.pending;
  assert.equal(result.cachesPresent.size, 2);
  assert.equal(result.activated(), true);
});

test('PWA manifest declares valid PNG icons and includes them in the offline publication', () => {
  const manifest = JSON.parse(readFileSync(new URL('../frontend/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.ok(manifest.description.trim());
  assert.ok(manifest.icons.some(icon => icon.src === '/assets/girafa.svg'));
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(item => item.sizes === `${size}x${size}` && item.type === 'image/png');
    assert.ok(icon);
    assert.equal(icon.purpose, 'any');
    const png = readFileSync(new URL('../frontend' + icon.src, import.meta.url));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.subarray(12, 16).toString('ascii'), 'IHDR');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    assert.ok(source.includes(JSON.stringify(icon.src)));
  }
});
