import assert from 'node:assert/strict';
import test from 'node:test';
import { buildComponentLibrary, projectComponentFamilies } from '../src/generators/component-library';
import { SHOWCASE_VERSION } from '../src/generators/library-showcase';
import type { ComponentTokenResult } from '../src/generators/components';
import type { GenerateInput } from '../src/types';

// A small editable Figma tree exercises the public repeat-generation path.
function fixture() {
  const owner = 'decision-den-component-library';
  const node = (type: string, name: string) => ({
    type, name, parent: null as any, children: [] as any[], visible: true,
    layoutMode: 'NONE', fills: [] as any[], strokes: [], height: 32,
    data: new Map<string, string>([['owner', owner]]),
    getPluginData(key: string) { return this.data.get(key) || ''; },
    setPluginData(key: string, value: string) { this.data.set(key, value); },
    findAll(predicate: (child: any) => boolean): any[] {
      return this.children.flatMap((child) => [...(predicate(child) ? [child] : []), ...child.findAll(predicate)]);
    },
  });
  const append = (parent: any, child: any) => { child.parent = parent; parent.children.push(child); };
  const page = Object.assign(node('PAGE', 'Decision Studio — Component Library'), { async loadAsync() {} });
  page.data.set('library-version', '38');
  page.data.set('library-showcase-version', SHOWCASE_VERSION);
  page.data.set('includes-templates', 'false');
  page.data.set('component-library-qa', JSON.stringify({ passed: true }));
  page.data.set('component-count', '999');
  const root = node('FRAME', 'Library');
  const set = Object.assign(node('COMPONENT_SET', 'Badge'), { description: '' });
  const component = node('COMPONENT', 'Tone=Neutral');
  component.data.set('responsive-layout-version', '4');
  component.fills = [{ type: 'SOLID', boundVariables: { color: { id: 'bg' } } }];
  const text = Object.assign(node('TEXT', 'Label'), { characters: 'Badge', textStyleId: 'text-style' });
  text.fills = [{ type: 'SOLID', boundVariables: { color: { id: 'fg' } } }];
  append(page, root); append(root, set); append(set, component); append(component, text);
  const colors = new Map([['foreground', { r: 0, g: 0, b: 0 }], ['background', { r: 1, g: 1, b: 1 }]]);
  const tokens = {
    variables: new Map([['foreground', { id: 'fg' }], ['background', { id: 'bg' }]]),
    lightColors: new Map(colors), darkColors: new Map(colors),
  } as unknown as ComponentTokenResult;
  const api = {
    async loadAllPagesAsync() {}, async setCurrentPageAsync() {},
    root: { children: [page] }, viewport: { scrollAndZoomIntoView() {} },
  };
  const run = (generationModules?: GenerateInput['generationModules']) => buildComponentLibrary(tokens, {
    foundationMode: 'update', generationModules,
  } as GenerateInput, () => {
    throw new Error('Repeat validation must not rebuild components');
  });
  return { api, page, root, set, component, text, tokens, run, node, append };
}

async function withFixture(action: (value: ReturnType<typeof fixture>) => Promise<void>) {
  const value = fixture();
  const previous = (globalThis as any).figma;
  (globalThis as any).figma = value.api;
  try { await action(value); }
  finally { (globalThis as any).figma = previous; }
}

test('SaaS preset includes nested dependencies and excludes unrelated families', () => {
  const families = projectComponentFamilies('saas-admin');
  for (const required of ['Data Table', 'Table Cell', 'Skeleton', 'Tabs', 'Tab Item', 'Dropdown Menu', 'Menu Item', 'Form Field', 'Input', 'Select', 'Textarea']) {
    assert.ok(families.includes(required), required);
  }
  assert.ok(!families.includes('Bottom Sheet'));
  assert.ok(projectComponentFamilies('full').includes('Bottom Sheet'));
  assert.ok(!projectComponentFamilies('full').includes('Dashboard Template'));
});

test('Marketing Website includes lead form and navigation dependencies', () => {
  const families = projectComponentFamilies('marketing-website');
  assert.equal(families.length, 23);
  for (const family of ['Accordion', 'Form Field', 'Input', 'Select', 'Textarea', 'Tabs', 'Tab Item', 'Dropdown Menu', 'Menu Item']) {
    assert.ok(families.includes(family), family);
  }
  assert.ok(!families.includes('Data Table'));
  assert.ok(!families.includes('Bottom Sheet'));
});

test('Mobile App includes touch patterns and their component dependencies', () => {
  const families = projectComponentFamilies('mobile-app');
  assert.equal(families.length, 24);
  for (const family of ['Bottom Sheet', 'Button', 'List Item', 'Tabs', 'Tab Item', 'Form Field', 'Input', 'Select', 'Textarea']) {
    assert.ok(families.includes(family), family);
  }
  assert.ok(!families.includes('Data Table'));
  assert.ok(!families.includes('Sidebar Item'));
});

test('SaaS repeat QA reports missing preset families and keeps existing extras', async () => {
  await withFixture(async ({ api, page, root, node, append, run }) => {
    const fullPage = Object.assign(node('PAGE', 'Decision Studio — Component Library'), { async loadAsync() {} });
    fullPage.setPluginData('project-type', 'saas-admin');
    api.root.children.unshift(fullPage);
    page.name = 'Decision Studio — SaaS / Admin';
    page.setPluginData('library-scope', 'saas-admin');
    page.setPluginData('project-type', 'saas-admin');
    page.setPluginData('additional-slots-version', '1');
    const extra = Object.assign(node('COMPONENT_SET', 'Bottom Sheet'), { description: '' });
    append(root, extra);
    const result = await run({ componentLibrary: true, componentTokens: true, dashboardTemplates: false, projectType: 'saas-admin' });
    assert.ok(result.qa.missingComponentSets.includes('Data Table'));
    assert.ok(!result.qa.missingComponentSets.includes('Stepper'));
    assert.ok(root.children.includes(extra));
    assert.equal(result.qa.requestedComponentFamilies?.length, 31);
    assert.deepEqual(result.qa.retainedComponentFamilies, ['Bottom Sheet']);
    assert.equal(result.pageName, 'Decision Studio — SaaS / Admin');
    assert.equal(fullPage.name, 'Decision Studio — Component Library');
    assert.equal(fullPage.getPluginData('component-library-qa'), '');
  });
});

test('repeat generation replaces stale QA and counts after manual deletion', async () => {
  await withFixture(async ({ page, root, set, run, node, append }) => {
    const unrelated = node('COMPONENT', 'User component');
    unrelated.data.delete('owner');
    append(root, unrelated);
    const before = await run();
    assert.equal(before.componentCount, 1);
    assert.equal(before.qa.missingComponentSets.includes('Badge'), false);
    set.children = [];
    root.children = [unrelated];
    const after = await run();
    assert.equal(after.componentCount, 0);
    assert.equal(after.qa.passed, false);
    assert.ok(after.qa.missingComponentSets.includes('Badge'));
    assert.equal(page.getPluginData('component-count'), '0');
    assert.deepEqual(JSON.parse(page.getPluginData('component-library-qa')), after.qa);
  });
});

test('repeat validation flags flattened step markers and off-center connectors', async () => {
  await withFixture(async ({ set, component, node, append, run }) => {
    set.name = 'Stepper';
    component.name = 'Orientation=Vertical, Current=2, Status=Error';
    component.children = [];
    const positioned = (type: string, name: string, width: number, height: number, x: number) =>
      Object.assign(node(type, name), { width, height, absoluteTransform: [[1, 0, x], [0, 1, 0]] });
    const marker = positioned('FRAME', 'Step marker', 28, 28, 0);
    const line = positioned('RECTANGLE', 'Connector', 2, 16, 13);
    append(component, marker);
    append(component, positioned('FRAME', 'Step marker', 28, 28, 0));
    append(component, positioned('FRAME', 'Step marker', 28, 28, 0));
    append(component, line);
    append(component, positioned('RECTANGLE', 'Connector', 2, 16, 13));
    const hasLayoutFinding = async () => (await run()).qa.accessibilityIssues.some(issue => issue.includes('off-center connectors'));
    assert.equal(await hasLayoutFinding(), false);
    marker.height = 12;
    assert.equal(await hasLayoutFinding(), true);
    marker.height = 28;
    line.absoluteTransform[0][2] = 0;
    assert.equal(await hasLayoutFinding(), true);
  });
});

test('repeat validation detects newly detached styles and changed contrast', async () => {
  await withFixture(async ({ text, tokens, run, page }) => {
    const before = await run();
    assert.equal(before.qa.detachedTextStyles, 0);
    assert.equal(before.qa.accessibilityBlockingIssues, 0);
    text.textStyleId = '';
    tokens.darkColors.set('foreground', { r: 1, g: 1, b: 1 });
    page.setPluginData('component-library-qa', '{invalid cached JSON');
    const after = await run();
    assert.equal(after.qa.detachedTextStyles, 1);
    assert.equal(after.qa.accessibilityBlockingIssues, 1);
    assert.ok(after.qa.accessibilityIssues.some((issue) => issue.includes('Dark mode')));
    // Validation leaves the user's edited layer intact.
    assert.equal(text.textStyleId, '');
  });
});

test('validation errors propagate without rebuilding or reporting cached success', async () => {
  await withFixture(async ({ component, run }) => {
    component.findAll = () => { throw new Error('Node unavailable'); };
    await assert.rejects(run(), /Node unavailable/);
  });
});

 test('rebrand reuses the legacy owned library page and preserves components', async () => {
  await withFixture(async ({page, component, run}) => {
    page.name = 'Decision Den — Component Library';
    await run();
    assert.equal(page.name, 'Decision Studio — Component Library');
    assert.ok(page.findAll(node => node === component).includes(component));
  });
});

test('QA distinguishes fixed icon squares from content slots and catches incorrect dimensions', async () => {
  await withFixture(async ({component, node, append, run}) => {
    const square = Object.assign(node('FRAME','Icon'),{layoutMode:'HORIZONTAL',layoutSizingVertical:'FIXED',width:20,height:20});
    square.data.set('aligned-icon-slot','1');
    const icon = node('INSTANCE','Icon');
    icon.data.set('icon-slot-size','20');
    append(square,icon);
    append(component,square);
    const content = Object.assign(node('SLOT','Content slot'),{layoutMode:'VERTICAL',layoutSizingVertical:'HUG'});
    append(component,content);
    assert.equal((await run()).qa.verticalHugIssues,0);
    content.layoutSizingVertical = 'FIXED';
    assert.equal((await run()).qa.verticalHugIssues,1);
    square.height = 10;
    assert.equal((await run()).qa.verticalHugIssues,2);
  });
});

test('QA detects width and auto layout problems on generated slots even when their height hugs', async () => {
  await withFixture(async ({component,node,append,run}) => {
    const content = Object.assign(node('SLOT','Content slot'),{layoutMode:'VERTICAL',layoutSizingHorizontal:'FIXED',layoutSizingVertical:'HUG'});
    content.data.set('decision-den-slot','Content');
    append(component,content);
    assert.equal((await run()).qa.verticalHugIssues,1);
    content.layoutSizingHorizontal = 'FILL';
    assert.equal((await run()).qa.verticalHugIssues,0);
    content.layoutMode = 'NONE';
    assert.equal((await run()).qa.verticalHugIssues,1);
  });
});
