import assert from 'node:assert/strict';
import test from 'node:test';
import { repairComponentText, textRepairs, skeletonHeightRepair } from '../src/generators/component-repair';

test('skeleton height repair preserves bars and excludes fixed-shape skeletons', async () => {
  const parent: any = { type: 'COMPONENT', name: 'Type=Card, Size=Medium', layoutMode: 'VERTICAL',
    layoutSizingVertical: 'FIXED', getPluginData: () => 'decision-den-component-library',
    parent: { type: 'COMPONENT_SET', name: 'Skeleton' } };
  const bar: any = { type: 'RECTANGLE', parent, width: 248, height: 96 };
  assert.equal(skeletonHeightRepair(bar), true);
  assert.equal(await repairComponentText(bar, 'skeleton-height'), true);
  assert.equal(parent.layoutSizingVertical, 'HUG');
  assert.equal(bar.height, 96);
  assert.equal(await repairComponentText(bar, 'skeleton-height'), false);
  parent.layoutSizingVertical = 'FIXED'; parent.name = 'Type=Avatar, Size=Medium';
  assert.equal(skeletonHeightRepair(bar), false);
  parent.name = 'Type=Card, Size=Medium'; parent.getPluginData = () => '';
  assert.equal(skeletonHeightRepair(bar), false);
});

function text(): any {
  return { type: 'TEXT', textStyleId: '', textAutoResize: 'NONE', characters: 'A longer label',
    parent: { type: 'FRAME', layoutMode: 'VERTICAL', layoutSizingVertical: 'HUG', parent: null },
    getPluginData: () => 'style-id', getRangeAllFontNames: () => [{ family: 'Inter', style: 'Regular' }],
    async setTextStyleIdAsync(id: string) { this.textStyleId = id; },
  };
}

test('repairs only recorded styles and text height in suitable containers', () => {
  const node = text();
  assert.deepEqual(textRepairs(node), ['text-style', 'text-height']);
  node.getPluginData = () => '';
  node.parent.layoutSizingVertical = 'FIXED';
  assert.deepEqual(textRepairs(node), []);
  node.parent.layoutSizingVertical = 'HUG'; node.layoutPositioning = 'ABSOLUTE';
  assert.deepEqual(textRepairs(node), []);
  node.textStyleId = Symbol('mixed');
  assert.deepEqual(textRepairs(node), []);
});

test('instance contents and missing fonts require review', () => {
  const node = text(); node.parent.parent = { type: 'INSTANCE', parent: null };
  assert.deepEqual(textRepairs(node), []);
  node.parent.parent = null; node.hasMissingFont = true;
  assert.deepEqual(textRepairs(node), []);
});

test('repairs load fonts, preserve copy and width, and are idempotent', async () => {
  const previous = (globalThis as any).figma;
  (globalThis as any).figma = { getStyleByIdAsync: async () => ({ type: 'TEXT', id: 'style-id', fontName: { family: 'Inter', style: 'Regular' } }), loadFontAsync: async () => {} };
  try {
    const node = text(); node.width = 160;
    assert.equal(await repairComponentText(node, 'text-style'), true);
    assert.equal(await repairComponentText(node, 'text-height'), true);
    assert.equal(node.textStyleId, 'style-id'); assert.equal(node.textAutoResize, 'HEIGHT');
    assert.equal(node.width, 160); assert.equal(node.characters, 'A longer label');
    assert.equal(await repairComponentText(node, 'text-style'), false);
    assert.equal(await repairComponentText(node, 'text-height'), false);
    (globalThis as any).figma.getStyleByIdAsync = async () => null;
    assert.equal(await repairComponentText(text(), 'text-style'), false);
  } finally { (globalThis as any).figma = previous; }
});
