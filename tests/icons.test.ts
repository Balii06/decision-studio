import assert from 'node:assert/strict';
import test from 'node:test';
import { matchIcon, inspectLibraryIcons, createIconResolver, previewIconImages } from '../src/icons';
import { FALLBACK_PATHS, fallbackIcon } from '../src/fallback-icons';

test('thumbnail export only reads requested icon components on the selected page', async () => {
  const previous = (globalThis as any).figma;
  const exported: string[] = [];
  const entry = (id: string, width = 24) => ({ type: 'COMPONENT', id, name: id, width, height: width,
    async exportAsync() { exported.push(id); if (id === 'broken') throw new Error('Unavailable'); return new Uint8Array([1]); },
  });
  const entries = [entry('valid'), entry('other'), entry('large', 500), entry('broken')];
  (globalThis as any).figma = { getNodeByIdAsync: async () => ({ type: 'PAGE', async loadAsync() {}, findAll: () => entries }),
    base64Encode: () => 'AQ==' };
  try {
    const images = await previewIconImages('icons', ['valid', 'large', 'broken', 'outside-page']);
    assert.deepEqual(exported, ['valid', 'broken']);
    assert.deepEqual(images, [{ id: 'valid', url: 'data:image/png;base64,AQ==' }]);
  } finally { (globalThis as any).figma = previous; }
});

test('matching respects styles and preserves set names before variant properties', () => {
  const entries = [
    { id: 'filled', name: 'Search Style=Filled' },
    { id: 'outline', name: 'Search Style=Outline' },
  ];
  assert.equal(matchIcon(entries, 'search', 'outline')?.id, 'outline');
  assert.equal(matchIcon(entries, 'search', 'filled')?.id, 'filled');
  assert.equal(matchIcon([entries[0]], 'search', 'outline'), undefined);
  assert.equal(matchIcon([{ id: 'x', name: 'Minus / Regular' }], 'minus', 'outline')?.id, 'x');
  assert.equal(matchIcon([{ id: 'x', name: 'Credit card' }], 'edit', 'any'), undefined);
  assert.equal(matchIcon([{ id: 'info', name: 'Info / Outline' }], 'info', 'outline')?.id, 'info');
});

test('fallback preview covers every request without creating Figma nodes', async () => {
  const previous = (globalThis as any).figma;
  (globalThis as any).figma = { root: { getPluginData: () => '' } };
  try {
    const report = await inspectLibraryIcons(undefined, 'filled', { fallbacks: true });
    assert.equal(report.matches.length, 0);
    assert.equal(report.missing.length, 0);
    assert.equal(report.fallbacks?.length, 24);
    assert.ok(report.fallbacks?.every(request => FALLBACK_PATHS[request]));
  } finally { (globalThis as any).figma = previous; }
});

test('manual overrides win over style matching and deleted choices recover safely', async () => {
  const previous = (globalThis as any).figma;
  const candidates = [{ type: 'COMPONENT', id: 'custom', name: 'Help Filled', width: 24, height: 24 }];
  const page = { type: 'PAGE', async loadAsync() {}, findAll: () => candidates };
  (globalThis as any).figma = { getNodeByIdAsync: async () => page,
    root: { getPluginData: () => JSON.stringify({ info: 'custom' }) } };
  try {
    const saved = await inspectLibraryIcons('icons', 'outline', { fallbacks: true });
    assert.equal(saved.matches.find(match => match.request === 'info')?.id, 'custom');
    const forced = await inspectLibraryIcons('icons', 'outline', { fallbacks: true, overrides: { info: '__builtin__', search: 'deleted' } });
    assert.ok(forced.fallbacks?.includes('info'));
    assert.ok(forced.fallbacks?.includes('search'));
    assert.deepEqual(forced.invalidOverrides, ['search']);
    assert.equal(forced.missing.length, 0);
  } finally { (globalThis as any).figma = previous; }
});

test('built-in masters are reused and resolver creates correctly scaled instances', async () => {
  const previous = (globalThis as any).figma;
  let nextId = 0;
  const node = (type: string): any => ({ type, id: String(++nextId), children: [], width: 24, height: 24,
    data: new Map(), getPluginData(key: string) { return this.data.get(key) || ''; },
    setPluginData(key: string, value: string) { this.data.set(key, value); },
    appendChild(child: any) { this.children.push(child); }, remove() {}, async loadAsync() {},
    resize(width: number, height: number) { this.width = width; this.height = height; },
    createInstance() { const instance = node('INSTANCE'); instance.rescale = (scale: number) => { instance.width *= scale; instance.height *= scale; }; return instance; },
  });
  const root = node('ROOT');
  (globalThis as any).figma = { root,
    createPage() { const page = node('PAGE'); root.appendChild(page); return page; },
    createComponent: () => node('COMPONENT'),
    createNodeFromSvg() { const svg = node('FRAME'); svg.appendChild(node('VECTOR')); return svg; },
  };
  try {
    const resolve = await createIconResolver(undefined, 'outline', { fallbacks: true, overrides: {} });
    const first = resolve('info', 16)!;
    const second = resolve('info', 32)!;
    assert.equal(first.width, 16); assert.equal(second.width, 32);
    assert.equal(root.children.length, 1);
    assert.equal(root.children[0].children.length, 1);
    assert.equal(first.getPluginData('icon-source-component-id'), second.getPluginData('icon-source-component-id'));
    assert.equal(first.getPluginData('icon-fallback'), 'outline');
    assert.equal(fallbackIcon('unknown'), undefined);
    assert.equal(fallbackIcon('info'), root.children[0].children[0]);
  } finally { (globalThis as any).figma = previous; }
});

test('preflight is read-only, rejects non-icon components, and matches the resolver', async () => {
  const previous = (globalThis as any).figma;
  let created = 0;
  let writes = 0;
  const component = (id: string, name: string, width: number, height = width) => ({
    type: 'COMPONENT', id, name, width, height,
    createInstance() {
      created++;
      return { name: '', width, height, setPluginData() {}, rescale(scale: number) { this.width *= scale; this.height *= scale; } };
    },
  });
  const candidates = [component('valid', 'Search Outline', 24, 18), component('large', 'Plus Outline', 320)];
  const page = { type: 'PAGE', async loadAsync() {}, findAll: (predicate: any) => candidates.filter(predicate) };
  (globalThis as any).figma = { getNodeByIdAsync: async () => page, root: { setPluginData() { writes++; } } };
  try {
    const report = await inspectLibraryIcons('icons', 'outline');
    assert.equal(report.matches.find((item) => item.request === 'search')?.id, 'valid');
    assert.ok(report.missing.includes('plus'));
    assert.equal(created, 0);
    assert.equal(writes, 0);
    const resolve = await createIconResolver('icons', 'outline');
    const icon = resolve('search', 16);
    assert.equal(icon?.width, 16);
    assert.equal(icon?.height, 12);
    assert.equal(resolve('plus', 16), undefined);
    assert.equal(created, 1);
  } finally { (globalThis as any).figma = previous; }
});
