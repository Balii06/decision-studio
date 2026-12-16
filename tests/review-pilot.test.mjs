import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { buildInhouseUi } from '../scripts/build-inhouse-ui.mjs';

const base = await readFile(new URL('../ui.html', import.meta.url), 'utf8');
const pilot = await buildInhouseUi(base, { reviewPilot: true, iconCatalog: true });
const script = pilot.match(/<script>([\s\S]*?)<\/script>/)[1];
function part(start, end) {
  const i = script.indexOf(start);
  const j = script.indexOf(end, i + 1);
  assert.ok(i >= 0 && j > i, start);
  return script.slice(i, j);
}

test('only the pilot includes the export dialog and the assembled script parses', async () => {
  new vm.Script(script);
  assert.match(script, /pilot-export-title/);
  assert.match(script, /pilot-dashboard-launch/);
  assert.doesNotMatch(script, /DASHBOARD_STYLES/);
  assert.doesNotMatch(await buildInhouseUi(base), /pilot-export-title|pilot-dashboard-launch/);
});

test('Apply sends the reviewed snapshot even if setup changes', () => {
  const sent = [];
  const noop = () => {};
  const box = { classList: { add: noop, remove: noop } };
  const context = vm.createContext({
    parent: { postMessage: m => sent.push(m.pluginMessage) },
    previewRequestId: 0, currentGeneratorTier: 'pro', foundationMode: { value: 'reuse' },
    selectedModules: () => ({ componentLibrary: true }),
    selectedVisualStyle: () => ({ density: 'compact', corners: 'sharp' }),
    currentColors: { primary: '#112233' }, currentFonts: { body: 'Inter' },
    semanticOverrides: {}, currentIconPageId: 'p', ihIconOverrides: { home: 'house' },
    document: { getElementById: () => ({ value: 'outlined' }) },
    applyBtn: { addEventListener: (_, handler) => { context.apply = handler; } },
    updateWorkflow: noop, progress: box, result: box, errorBox: box, appShell: box,
    setCreationMode: noop, updateCreationProgress: noop, activateTab: noop,
    message: { preview: { foundationReuse: { revision: 'r1' } } }
  });
  vm.runInContext(part('let pendingSettings;', 'function renderComponentLibraryScope()') +
    part("applyBtn.addEventListener('click'", 'window.onmessage ='), context);
  context.requestPreview();
  context.apply();
  assert.equal(sent.length, 1);
  vm.runInContext(part('reviewedSettings = { ...pendingSettings', 'reviewTab.disabled = false;'), context);
  context.currentFonts.body = 'Other';
  context.ihIconOverrides.home = 'other';
  context.apply();
  const [preview, generated] = sent;
  assert.equal(generated.visualStyle.density, 'compact');
  assert.equal(generated.visualStyle.corners, 'sharp');
  assert.equal(generated.fonts.body, 'Inter');
  assert.equal(generated.iconOverrides.home, 'house');
  const { previewRequestId, ...settings } = preview;
  assert.equal(previewRequestId, 1);
  assert.deepEqual({ ...generated }, { ...settings, type: 'generate', foundationRevision: 'r1' });
});

test('export timeout, retry and close discard stale replies and release downloads', () => {
  const events = {};
  const links = { children: [], replaceChildren() { this.children = []; }, append(link) { this.children.push(link); } };
  const status = {};
  const refresh = { addEventListener() {} };
  const copy = { querySelector: () => ({ addEventListener() {}, value: 'css' }) };
  const sent = [];
  const revoked = [];
  let timeout;
  const context = vm.createContext({
    pilotExportSetup: {},
    pilotExportWarnings: { querySelector: () => ({ replaceChildren() {}, append() {} }) },
    pilotExportDialog: {
      querySelector: key => ({ '[data-refresh]': refresh, '[role="status"]': status, '.ih-page-actions': links, '[data-copy]': copy })[key],
      addEventListener: (k, f) => { events[k] = f; }
    },
    pilotExportTrigger: { addEventListener() {} },
    window: { addEventListener: (k, f) => { events[k] = f; } },
    setTimeout: f => { timeout = f; }, clearTimeout() {},
    document: { createElement: () => ({}) }, Blob,
    URL: { createObjectURL: blob => blob.type, revokeObjectURL: url => revoked.push(url) },
    parent: { postMessage: m => sent.push(m.pluginMessage) }
  });
  vm.runInContext(part('const pilotExportRefresh =', 'const studioPaletteInputs ='), context);
  const reply = i => events.message({ data: { pluginMessage: {
    ...sent[i], type: 'developer-tokens-result', files: { count: 1, warnings: ['lost'], css: 'a', json: '{}' }
  } } });
  context.refreshPilotTokens();
  timeout();
  assert.equal(refresh.disabled, false);
  assert.match(status.textContent, /retry/);
  context.refreshPilotTokens();
  reply(0);
  assert.equal(links.children.length, 0);
  reply(1);
  assert.match(status.textContent, /Partial export.*lost/);
  assert.equal(links.children.length, 2);
  assert.equal(context.pilotExportWarnings.hidden, false);
  assert.equal(context.pilotExportSetup.hidden, true);
  context.refreshPilotTokens();
  events.message({ data: { pluginMessage: {
    ...sent[2], type: 'developer-tokens-result', missingFoundations: true, error: 'Missing foundations'
  } } });
  assert.equal(context.pilotExportSetup.hidden, false);
  assert.equal(context.pilotExportWarnings.hidden, true);
  assert.equal(links.children.length, 0);
  events.close();
  reply(1);
  assert.equal(links.children.length, 0);
  assert.equal(revoked.length, 2);
});

test('generation serializes writes, releases on failure and survives storage rejection', async () => {
  const { transform } = await import('esbuild');
  const source = await readFile(new URL('../code.ts', import.meta.url), 'utf8');
  const usage = source.slice(source.indexOf('async function recordUsage'), source.indexOf('figma.ui.onmessage ='));
  const handler = source.slice(source.indexOf("if (message.type === 'generate')"), source.indexOf("if (message.type === 'close')"));
  const { code } = await transform('let generating = false;\n' + usage + '\nasync function send(message) {\n' + handler + '\n}', { loader: 'ts' });
  const messages = [], writes = [], notices = [];
  const rejectStorage = async () => { throw new Error('storage unavailable'); };
  const context = vm.createContext({
    __DD_DEVELOPMENT__: true, PRODUCT_STATE_KEY: 'test', DEFAULT_COLORS: { tertiary: '#000' },
    saveLastColors: rejectStorage, loadProductState: async () => ({ plan: 'free', usage: { generations: 0 } }),
    libraryTimingBucket: () => 'test',
    generateDesignSystem: async input => {
      writes.push(input.primary);
      if (input.primary === 'fail') throw new Error('write failed');
      return {};
    },
    figma: { ui: { postMessage: m => messages.push(m.type) }, clientStorage: { setAsync: rejectStorage }, notify: n => notices.push(n) }
  });
  vm.runInContext(code, context);
  const send = primary => context.send({ type: 'generate', primary });
  await Promise.all([send('first'), send('second')]);
  assert.match(notices[0], /already in progress/);
  assert.deepEqual(messages, ['complete']);
  await send('fail');
  await send('retry');
  assert.deepEqual(writes, ['first', 'fail', 'retry']);
  assert.deepEqual(messages, ['complete', 'error', 'complete']);
});

test('pilot failures focus the alert and invalidate the previous review', async () => {
  assert.match(script, /activateTab\('generate'\);\s+showPilotFailure\(message\);/);
  assert.doesNotMatch(await buildInhouseUi(base), /showPilotFailure/);
  const state = {
    previewRequestId: 7, pendingSettings: {}, reviewedSettings: {}, currentPreview: {},
    applyBtn: {}, reviewTab: {}, generateBtn: {}, pilotSetup: { scrollTop: 550 },
    updateWorkflow() {}, errorBox: {
      classList: { add(name) { assert.equal(name, 'visible'); } },
      focus() { this.focused = true; }
    }
  };
  vm.runInNewContext(part('function showPilotFailure(message)', "generateBtn.addEventListener('click'") +
    "showPilotFailure({ message: 'File changed' });", state);
  assert.equal(state.previewRequestId, 8);
  assert.equal(state.reviewedSettings, null);
  assert.equal(state.currentPreview, null);
  assert.equal(state.applyBtn.disabled, true);
  assert.equal(state.reviewTab.disabled, true);
  assert.equal(state.errorBox.focused, true);
  assert.equal(state.errorBox.textContent, 'File changed');
  assert.equal(state.pilotSetup.scrollTop, 0);
  assert.equal(state.generateBtn.textContent, 'Preview again');
});

test('progress follows the actual task during reuse and library generation', () => {
  const context = vm.createContext({});
  vm.runInContext(part('function pilotStageIndex(', 'const standardCreationProgress'), context);
  assert.equal(context.pilotStageIndex('library', true), 3);
  assert.equal(context.pilotStageIndex('components', true), 2);
  assert.equal(context.pilotStageIndex('foundations', true), 1);
  assert.equal(context.pilotStageIndex('color-styles', false), 1);
  assert.equal(context.pilotStageIndex('typography', false), 2);
  assert.equal(context.pilotStageIndex('accessibility', false), 3);
});

test('result metrics reflect only the generated outputs', () => {
  const context = vm.createContext({});
  vm.runInContext(part('function pilotResultStats(', 'function renderPilotResult('), context);
  const labels = output => Array.from(context.pilotResultStats(output), row => row[1]);
  const free = { primitiveCount: 90, semanticCount: 78, textStyleCount: 15, componentLibraryCount: 0 };
  assert.deepEqual(labels(free), ['primitive colors', 'semantic colors', 'text styles']);
  const reuse = { ...free, foundationsReused: true, componentCount: 454 };
  assert.deepEqual(labels(reuse), ['component tokens']);
  assert.deepEqual(labels({ ...reuse, componentLibraryCount: 256 }), ['component tokens', 'component variants']);
});

test('sample account forms stay local and ship only in Review Pilot', async () => {
  const demo = await readFile(new URL('../inhouse/pilot-dashboard.js', import.meta.url), 'utf8');
  assert.match(script, /<form id="account-form" method="dialog" novalidate autocomplete="off">/);
  assert.match(script, /account\.onsubmit = event => \{\s*event\.preventDefault\(\);/);
  assert.doesNotMatch(demo, /\b(?:fetch|postMessage|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB)\b/);
  assert.doesNotMatch(await buildInhouseUi(base), /id="account-form"/);
});

test('mobile task filters preserve the full daily progress count', async () => {
  const context = vm.createContext({});
  vm.runInContext(part('function mobileSummary(', 'function renderPhone('), context);
  const tasks = [{done:true}, {done:false}, {done:false}];
  for (const [view, count] of [['all',3], ['open',2], ['done',1]]) {
    const summary = context.mobileSummary(tasks, view);
    assert.equal(summary.visible.length, count);
    assert.equal(summary.percent, 33);
  }
  tasks.forEach(task => { task.done = true; });
  assert.equal(context.mobileSummary(tasks, 'open').visible.length, 0);
  assert.equal(context.mobileSummary(tasks, 'open').percent, 100);
  assert.equal(context.mobileSummary([], 'all').percent, 0);
  assert.doesNotMatch(await buildInhouseUi(base), /function mobileSummary/);
});

test('component playground is bundled only for Pilot and has no external side effects', async () => {
  assert.match(script, /class="pg-state"/);
  assert.match(script, /class="pg-token"/);
  assert.doesNotMatch(script, /COMPONENT_PLAYGROUND/);
  assert.doesNotMatch(await buildInhouseUi(base, { iconCatalog: true }), /class="pg-state"/);
  assert.doesNotMatch(await buildInhouseUi(base), /class="pg-state"/);
  const source = await readFile(new URL('../inhouse/pilot-playground.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\b(?:fetch|postMessage|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|reviewedSettings|currentPreview)\b/);
});

test('theme comparison uses reviewed color pairs and stays in Pilot', async () => {
  assert.match(script, /class="comparison"/);
  assert.doesNotMatch(script, /THEME_COMPARISON/);
  assert.doesNotMatch(await buildInhouseUi(base), /class="comparison"/);
  const context = vm.createContext({});
  vm.runInContext(part('function contrastRatio(', 'function primitiveHexMap('), context);
  assert.ok(context.contrastRatio('#000000', '#6366F1') > 4.5);
  assert.ok(context.contrastRatio('#000000', '#423CBD') < 4.5);
  const source = await readFile(new URL('../inhouse/pilot-comparison.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\b(?:fetch|postMessage|localStorage|sessionStorage|reviewedSettings)\b/);
});

test('health uses measured categories only and respects preview mode and pending checks', () => {
  const context = vm.createContext({});
  vm.runInContext(part('function pilotHealthReport(', 'let pilotHealthFonts'),context);
  const preview = {contrast:[{lightPass:true,darkPass:false}],componentLibraryScope:'full',iconPreflightPending:true,iconPreflight:{missing:['x']}};
  assert.equal(context.pilotPreviewReport({},true).score,null);
  assert.equal(context.pilotPreviewReport(preview,false).score,100);
  assert.equal(context.pilotPreviewReport(preview,true).score,50);
  preview.iconPreflightPending = false;
  assert.equal(context.pilotPreviewReport(preview,true).score,25);
  assert.equal(context.pilotLibraryReport({}).score,null);
  assert.equal(context.pilotLibraryReport({textLayersChecked:10,detachedTextStyles:0,bindingCoverage:{spacing:2,spacingBound:1}}).score,75);
  assert.equal(context.pilotLibraryReport({accessibilityChecks:3,accessibilityWarnings:10,accessibilityBlockingIssues:0}).score,50);
});

test('single repair only changes the chosen live finding and skips stale requests', async () => {
  const ts = (await import('typescript')).default;
  const code = await readFile(new URL('../code.ts',import.meta.url),'utf8');
  const handler = code.slice(code.indexOf('  const singleRepair ='),code.indexOf("  if (message.type === 'inhouse-select-qa-finding')"));
  const component = {type:'COMPONENT'};
  const page = {name:'Library',loadAsync:async()=>{},findAll:()=>[component]};
  const findings = [{nodeId:'other',repair:'text-style'},{nodeId:'target',repair:'text-height'},{nodeId:'target',repair:'text-style'}];
  const changed = [], replies = [];
  const run = vm.runInNewContext(ts.transpile('(async (message) => {'+handler+'})',{target:ts.ScriptTarget.ES2020}),{
    __DD_REVIEW_PILOT__:true, repairingComponents:false, loadProductState:async()=>({plan:'pro'}),
    isGeneratedLibraryPage:()=>true, inspectComponentDetails:()=>({findings}),
    repairComponentText:async(node,kind)=>{changed.push([node.id,kind]);return true;},
    errorMessage:e=>e.message,figma:{root:{children:[page]},getNodeByIdAsync:async id=>({id,visible:true,parent:component}),
      commitUndo:()=>{},ui:{postMessage:m=>replies.push(m)}}
  });
  const request = {type:'pilot-repair-one',pageName:'Library',nodeIds:['target'],repairKind:'text-style'};
  await run(request);
  assert.equal(replies[0].fixed,1);
  await run({...request,nodeIds:['gone']});
  assert.equal(replies[1].skipped,1);
  await run({...request,nodeIds:[]});
  assert.ok(replies[2].error);
  assert.deepEqual(changed,[['target','text-style']]);
});
