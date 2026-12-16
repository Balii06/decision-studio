import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';
import { parse } from 'espree';
import { buildInhouseUi } from '../scripts/build-inhouse-ui.mjs';

const base = await readFile(new URL('../ui.html', import.meta.url), 'utf8');
const addon = await readFile(new URL('../inhouse/ui.js', import.meta.url), 'utf8');
const ast = parse(addon, { ecmaVersion: 'latest', range: true });
const functionSource = (name) => {
  const node = ast.body.find((item) => item.type === 'FunctionDeclaration' && item.id.name === name);
  assert.ok(node, `Missing ${name}`);
  return addon.slice(...node.range);
};

test('review initializes its mode picker before the preview is attached to the document', () => {
  const review = { appendChild() {}, classList: { add() {} } };
  const picker = { addEventListener: (event, callback) => {
    assert.equal(event, 'change');
    assert.equal(typeof callback, 'function');
    picker.ready = true;
  } };
  const context = vm.createContext({
    renderInhouseSample() {},
    document: {
      getElementById(id) {
        if (id === 'review-title') return { closest: () => review };
        return id === 'panel-review' ? review : null;
      },
      createElement: () => ({ setAttribute() {}, querySelector: () => picker }),
    },
  });
  vm.runInContext(addon.slice(0, addon.indexOf('// Keep important changes visible')), context);
  assert.equal(picker.ready, true);
});

test('style preview renders without depending on the project type handler scope', () => {
  const script = base.match(/<script>([\s\S]*?)<\/script>/)[1];
  const tree = parse(script, { ecmaVersion: 'latest', range: true });
  const preview = tree.body.find(node => node.type === 'FunctionDeclaration' && node.id.name === 'updateStylePreview');
  const nodes = new Map();
  const context = vm.createContext({
    selectedVisualStyle: () => ({ density: 'comfortable', corners: 'soft' }),
    visualCornerRadius: radius => radius,
    currentPreview: {},
    reviewTab: {},
    applyBtn: {},
    document: {
      querySelectorAll: () => [],
      getElementById(id) {
        if (!nodes.has(id)) nodes.set(id, { style: {} });
        return nodes.get(id);
      },
    },
  });
  vm.runInContext(script.slice(...preview.range) + '\nupdateStylePreview();', context);
  assert.equal(nodes.get('style-sample').style.padding, '16px');
  assert.equal(context.applyBtn.disabled, true);
});

test('icon picker exposes fallback choices, searches all candidates, and commits a selection', () => {
  const element = tag => ({ tag, children: [], value: '', attributes: {}, events: {},
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
    setAttribute(key, value) { this.attributes[key] = value; },
    addEventListener(key, action) { this.events[key] = action; }, focus() {},
  });
  const context = vm.createContext({ document: { createElement: element }, ihIconThumbnail: () => element('span'), ihUseIconCatalog: false });
  vm.runInContext(functionSource('ihCreateIconPicker'), context);
  let chosen;
  const candidates = Array.from({ length: 100 }, (_, id) => ({ id: String(id), name: `Icon ${id}` }));
  const picker = context.ihCreateIconPicker(candidates, undefined, 'info', value => { chosen = value; });
  const [summary, search, status, results] = picker.children;
  picker.open = true; picker.events.toggle();
  assert.equal(summary.children[1].textContent, 'Automatic');
  assert.equal(results.children[0].children[1].children[0].textContent, 'Automatic');
  assert.equal(results.children[1].children[1].children[0].textContent, 'Built-in outline');
  assert.equal(results.children.length, 52);
  search.value = 'Icon 99'; search.events.input();
  assert.equal(results.children.length, 3);
  results.children[2].events.click();
  assert.equal(chosen, '99');
  assert.equal(summary.children[1].textContent, 'Icon 99');
  assert.equal(picker.open, false);
  search.value = 'no such icon'; search.events.input();
  assert.equal(results.children.length, 2);
  assert.match(status.textContent, /No matching icons/);
  results.children[1].events.click();
  assert.equal(chosen, '__builtin__');
  const empty = context.ihCreateIconPicker([], undefined, 'info', () => {});
  empty.open = true; empty.events.toggle();
  assert.match(empty.children[2].textContent, /Automatic uses a built-in icon/);
  assert.equal(empty.children[3].children.length, 2);

  context.ihUseIconCatalog = true;
  const libraryPicker = context.ihCreateIconPicker(candidates, undefined, 'info', value => { chosen = value; });
  const [, librarySearch, , libraryResults] = libraryPicker.children;
  libraryPicker.open = true; libraryPicker.events.toggle();
  assert.equal(libraryResults.children.length, 51);
  assert.equal(libraryResults.children[1].children[1].children[0].textContent, 'Icon 0');
  librarySearch.value = 'Icon 99'; librarySearch.events.input();
  assert.equal(libraryResults.children.length, 2);
  libraryResults.children[1].events.click();
  assert.equal(chosen, '99');
});

test('development UI integrates as valid JavaScript without modifying Community source', async () => {
  const output = await buildInhouseUi(base);
  const scripts = [...output.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new vm.Script(scripts[0][1]));
  assert.ok(output.indexOf('id="panel-complete"') < output.indexOf('const panels ='));
  assert.match(output, /renderPreview\(\);\s+renderInhouseReview\(\);/);
  assert.match(output, /showInhouseComplete\(message.result\)/);
  assert.equal(base.includes('id="panel-complete"'), false);
  assert.equal(await readFile(new URL('../ui.html', import.meta.url), 'utf8'), base);
  const ids = [...output.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]).filter((id) => !id.includes('${'));
  assert.equal(new Set(ids).size, ids.length, 'DOM IDs must stay unique');
});

test('integration fails explicitly when a base hook changes', async () => {
  await assert.rejects(buildInhouseUi(base.replace('renderPreview();', 'renderSomethingElse();')), /integration point missing/);
});

test('color input accepts shorthand and rejects malformed values', () => {
  const baseAst = parse([...base.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1], { ecmaVersion: 'latest', range: true });
  const source = [...base.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1];
  const normalize = baseAst.body.find((item) => item.type === 'FunctionDeclaration' && item.id.name === 'normalizeHex');
  const context = vm.createContext({});
  vm.runInContext(source.slice(...normalize.range) + '\n' + functionSource('ihNormalizeColor'), context);
  for (const [input, expected] of [['#fff', '#FFFFFF'], ['abc', '#AABBCC'], [' 123456 ', '#123456'], ['#12', null], ['#zzzzzz', null], ['', null]]) {
    assert.equal(context.ihNormalizeColor(input), expected);
  }
});

test('sample uses semantic colors and restricts dark preview to Pro', () => {
  const styles = new Map();
  const heading = { style: {} };
  const sample = { style: { setProperty: (key, value) => styles.set(key, value) }, querySelector: () => heading };
  const darkOption = {};
  const control = { value: 'dark', querySelector: () => darkOption };
  const context = vm.createContext({
    currentPreview: { mappings: [
      { name: 'background/default', lightHex: '#FAFAFA', darkHex: '#121212' },
      { name: 'action/primary/default', lightHex: '#112233', darkHex: '#AABBCC' },
    ] },
    currentGeneratorTier: 'free',
    currentFonts: { display: 'Inter', body: 'Inter' },
    ihById: () => control,
    ihPreview: { querySelector: () => sample },
  });
  vm.runInContext(functionSource('renderInhouseSample'), context);
  context.renderInhouseSample();
  assert.equal(control.value, 'light');
  assert.equal(darkOption.disabled, true);
  assert.equal(styles.get('--sample-page'), '#FAFAFA');
  assert.equal(styles.get('--sample-action'), '#112233');
  context.currentGeneratorTier = 'pro';
  control.value = 'dark';
  context.renderInhouseSample();
  assert.equal(darkOption.disabled, false);
  assert.equal(styles.get('--sample-page'), '#121212');
  assert.equal(styles.get('--sample-action'), '#AABBCC');
});
