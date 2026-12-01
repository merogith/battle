// Ambient-particles settings toggle (visual-polish PR).
//
// settings.ambientParticles existed and persisted but had no settings-modal
// switch — it could only be turned off programmatically or via reduced motion.
// This adds the missing UI switch, wires it into the modal sync list, and gives
// applySettingSwitch a branch that applies the change live (tears down the
// active particle layer on disable, re-arms battle weather on enable).
//
// Source-level guard (reads battle.html as text).
//
// Run: node --test tests/suites/ambient-particles-toggle.test.js

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const HTML = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'battle.html'),
  'utf8'
);

test('the settings modal exposes an Ambient particles switch bound to the setting', () => {
  assert.ok(/id="sw-ambient-particles"/.test(HTML), 'the sw-ambient-particles switch must exist');
  assert.ok(/applySettingSwitch\('ambientParticles'/.test(HTML),
    'the switch must call applySettingSwitch with the ambientParticles key');
});

test('the switch is registered in the modal sync list so it reflects saved state', () => {
  assert.ok(/\['sw-ambient-particles',\s*'ambientParticles'\]/.test(HTML),
    'sync list must map sw-ambient-particles -> ambientParticles');
});

test('applySettingSwitch has an ambientParticles branch that persists + applies live', () => {
  const i = HTML.indexOf("if (key === 'ambientParticles')");
  assert.ok(i !== -1, 'applySettingSwitch must handle the ambientParticles key');
  const branch = HTML.slice(i, i + 500);
  assert.ok(/settings\.ambientParticles\s*=\s*on/.test(branch), 'branch must set the setting');
  assert.ok(/persistMiscSettings\('ambientParticles'\)/.test(branch), 'branch must persist its own preference');
  assert.ok(/FxParticles\.clearAll\(\)/.test(branch), 'branch must tear down the live layer on disable');
});

for (const listenerApi of ['modern', 'legacy']) {
  test(`a destroyed particle container detaches its ${listenerApi} theme listener`, async () => {
    const dom = new JSDOM('<div id="particles"></div>', {
      pretendToBeVisual: true,
      runScripts: 'outside-only',
    });
    const { window } = dom;
    const themeQueries = [];
    const host = window.document.getElementById('particles');
    const bundle = fs.readFileSync(new URL('../../vendor/tsparticles.slim.min.js', import.meta.url), 'utf8');
    window.HTMLCanvasElement.prototype.getContext = () => ({ clearRect() {}, fillRect() {} });
    window.matchMedia = query => {
      const listeners = new Set();
      const add = listener => listeners.add(listener);
      const remove = listener => listeners.delete(listener);
      const media = listenerApi === 'modern' ? {
        addEventListener: (_, listener) => add(listener),
        removeEventListener: (_, listener) => remove(listener),
      } : { addListener: add, removeListener: remove };
      if (query === '(prefers-color-scheme: dark)') themeQueries.push(listeners);
      return { matches: false, ...media };
    };

    try {
      window.eval(bundle);
      const container = await window.tsParticles.load({
        id: 'particles',
        element: host,
        options: {
          autoPlay: false,
          fullScreen: { enable: false },
          particles: { number: { value: 0 } },
        },
      });

      const subscribedCount = () => themeQueries.reduce((count, listeners) => count + listeners.size, 0);
      assert.ok(host.querySelector('canvas'), 'the real bundle mounted a canvas');
      assert.equal(subscribedCount(), 1);
      await container.refresh();
      assert.equal(subscribedCount(), 1, 'refresh unsubscribes before registering again');
      container.destroy();
      assert.equal(host.querySelector('canvas'), null);
      assert.equal(subscribedCount(), 0);
    } finally {
      window.close();
    }
  });
}
