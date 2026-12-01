// Verify Mega, Primal and G-Max sprites through the shared engine loader.

import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEngine } from '../helpers/load-engine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..', '..');
const { window: w, teardown } = await loadEngine();
test.after(teardown);

test('every Mega form resolves to a local sprite path', () => {
  // Pull the canonical lists out of the game itself.
  const megaForms = w.eval('Object.values(MEGA_FORM_NAMES)');
  const expectedPlaceholder = new Set(['Crucibelle-Mega']);
  for (const form of megaForms) {
    const url = w.eval(`getSprite(${JSON.stringify(form)}, false, false)`);
    w.eval('for (let k in _spriteCache) delete _spriteCache[k];');
    if (expectedPlaceholder.has(form)) {
      assert.strictEqual(url, 'sprites/placeholder.svg', `expected local placeholder for CAP form ${form}`);
    } else {
      assert.ok(url.startsWith('sprites/gen5ani/'), `expected local path for ${form}, got ${url}`);
      const onDisk = path.join(ROOT, url);
      assert.ok(fs.existsSync(onDisk), `${url} not on disk (file: ${onDisk})`);
    }
  }
});

test('every Gmax form resolves to a local sprite path (front + shiny)', () => {
  const gmaxNames = w.eval('Array.from(GMAX_SPECIES)');
  for (const species of gmaxNames) {
    const form = `${species}-Gmax`;
    for (const shiny of [false, true]) {
      const url = w.eval(`getSprite(${JSON.stringify(form)}, ${shiny}, false)`);
      w.eval('for (let k in _spriteCache) delete _spriteCache[k];');
      const expectedDir = shiny ? 'gen5ani-shiny' : 'gen5ani';
      assert.ok(url.startsWith(`sprites/${expectedDir}/`), `expected ${expectedDir} path for ${form} shiny=${shiny}, got ${url}`);
      const onDisk = path.join(ROOT, url);
      assert.ok(fs.existsSync(onDisk), `${url} not on disk`);
    }
  }
});

test('manifest counts match disk for all four sprite directories', () => {
  for (const d of ['gen5ani', 'gen5ani-shiny', 'gen5ani-back', 'gen5ani-back-shiny']) {
    const manifestSize = w.eval(`LOCAL_SPRITE_MANIFEST[${JSON.stringify(d)}].size`);
    const diskSize = fs.readdirSync(path.join(ROOT, 'sprites', d)).filter((f) => f.endsWith('.gif')).length;
    assert.strictEqual(manifestSize, diskSize, `manifest/disk mismatch for ${d}`);
  }
});
