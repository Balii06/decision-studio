import assert from 'node:assert/strict';
import test from 'node:test';
import { buttonShowcaseLayout, type ShowcaseVariant } from '../src/generators/button-showcase';

function verify(variants: ShowcaseVariant[]) {
  const layout = buttonShowcaseLayout(variants);
  assert.equal(layout.placements.length, variants.length);
  for (const placed of layout.placements) {
    const variant = variants[placed.index];
    assert.ok(placed.x + variant.width <= layout.width - 32, 'right padding must contain every state');
    assert.ok(placed.y + variant.height <= layout.height, 'bottom edge must contain every size');
    for (const other of layout.placements) {
      if (other.index <= placed.index) continue;
      const next = variants[other.index];
      assert.ok(placed.x + variant.width <= other.x || other.x + next.width <= placed.x || placed.y + variant.height <= other.y || other.y + next.height <= placed.y, 'variants must not overlap');
    }
  }
  return layout;
}

test('all 75 button variants fit with readable state and size labels', () => {
  const variants = ['Primary', 'Secondary', 'Outline', 'Tertiary', 'Destructive'].flatMap((type) =>
    ['Small', 'Medium', 'Large'].flatMap((size) =>
      ['Default', 'Hover', 'Focus', 'Pressed', 'Disabled'].map((state) => ({ name: `Type=${type}, Size=${size}, State=${state}`, width: 120, height: 44 }))));
  const layout = verify(variants);
  assert.deepEqual(layout.columns.map((column) => column.label), ['Default', 'Hover', 'Focus', 'Pressed', 'Disabled']);
  assert.equal(layout.rows.length, 15);
});

test('long labels, taller fonts, extra states and duplicate variants remain contained', () => {
  const variants = [
    { name: 'Type=Primary, Size=Large, State=Default', width: 480, height: 90 },
    { name: 'Type=Primary, Size=Large, State=Disabled', width: 360, height: 120 },
    { name: 'Type=Primary, Size=Large, State=Disabled', width: 500, height: 70 },
    { name: 'Type=Custom, Size=XL, State=Loading', width: 600, height: 80 },
  ];
  const layout = verify(variants);
  assert.ok(layout.columns.some((column) => column.label === 'Loading'));
  assert.deepEqual(buttonShowcaseLayout(variants), layout, 'repeat layout is deterministic');
});
test('showcase reads Figma-style prototype getters without spreading host nodes', () => {
  class FigmaVariant {
    get name() { return 'Type=Primary, Size=Medium, State=Default'; }
    get width() { return 180; }
    get height() { return 48; }
  }
  const variant = new FigmaVariant();
  assert.deepEqual(Object.keys(variant), []);
  const layout = buttonShowcaseLayout([variant]);
  assert.equal(layout.placements.length, 1);
  assert.equal(layout.rows[0].label, 'Primary / Medium');
  assert.ok(layout.width >= layout.placements[0].x + variant.width);
  assert.ok(layout.height >= layout.placements[0].y + variant.height);
});
