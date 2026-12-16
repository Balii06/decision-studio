import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

test('built Review Pilot opens its bundled UI and sends initial state', async () => {
  const dir = new URL('../dist/review-pilot/', import.meta.url);
  const read = file => readFile(new URL(file, dir), 'utf8');
  const manifest = JSON.parse(await read('manifest.json'));
  const html = await read(manifest.ui);
  assert.match(html, /pilot-export-title/);
  const shown = [], messages = [];
  const figma = {
    showUI: content => shown.push(content),
    ui: { postMessage: message => messages.push(message.type) },
    clientStorage: { getAsync: async () => undefined }
  };
  vm.runInNewContext(await read(manifest.main), { figma, __html__: html }, { timeout: 3000 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(shown.length, 1);
  assert.ok(shown[0] === html);
  assert.equal(typeof figma.ui.onmessage, 'function');
  assert.ok(messages.includes('last-colors'));
  assert.ok(messages.includes('product-state'));
});
