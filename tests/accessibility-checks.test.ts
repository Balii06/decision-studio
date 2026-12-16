import assert from 'node:assert/strict';
import test from 'node:test';
import { contrastThreshold, renderedTextColors, effectivelyVisible, inactiveContent, targetSizeStatus } from '../src/generators/accessibility-checks';

const solid = (value: number, opacity = 1) => ({ type: 'SOLID', color: { r: value, g: value, b: value }, opacity });
test('target checks measure both dimensions and distinguish minimum from recommendation', () => {
  assert.equal(targetSizeStatus(16, 48), 'review-spacing');
  assert.equal(targetSizeStatus(48, 16), 'review-spacing');
  assert.equal(targetSizeStatus(24, 24), 'recommend-larger');
  assert.equal(targetSizeStatus(44, 44), 'sufficient');
});
function fixture() {
  const root: any = { type: 'COMPONENT', name: 'State=Default', visible: true, opacity: 1, fills: [solid(1)] };
  const parent: any = { type: 'FRAME', name: 'Content', parent: root, visible: true, opacity: 1, fills: [] };
  const text: any = { type: 'TEXT', parent, visible: true, opacity: 1, fills: [solid(0)] };
  return { root, parent, text };
}

test('large text thresholds account for pixel size and bold weight', () => {
  assert.equal(contrastThreshold(24, 400), 3);
  assert.equal(contrastThreshold(23, 400), 4.5);
  assert.equal(contrastThreshold(56 / 3, 700), 3);
  assert.equal(contrastThreshold(18.5, 700), 4.5);
  assert.equal(contrastThreshold(19, 600), 4.5);
  assert.equal(contrastThreshold(Symbol('mixed'), 700), 4.5);
});

test('visibility and disabled states include ancestors and nested instances', () => {
  const { root, parent, text } = fixture();
  assert.equal(effectivelyVisible(text, root), true);
  parent.visible = false;
  assert.equal(effectivelyVisible(text, root), false);
  parent.visible = true; parent.opacity = 0;
  assert.equal(effectivelyVisible(text, root), false);
  parent.type = 'INSTANCE'; parent.name = 'State=Disabled, Size=Small';
  assert.equal(inactiveContent(text, root), true);
});

test('text and solid-background transparency are composited correctly', () => {
  const { root, parent, text } = fixture();
  parent.fills = [solid(0, 0.5)];
  text.opacity = 0.5;
  const result = renderedTextColors(text, root, new Map(), new Map());
  assert.deepEqual(result?.background, { r: 0.5, g: 0.5, b: 0.5 });
  assert.deepEqual(result?.foreground, { r: 0.25, g: 0.25, b: 0.25 });
});

test('a component boundary uses the library surface instead of the showcase frame', () => {
  const { root } = fixture();
  root.parent = { type: 'FRAME', fills: [solid(0)], opacity: 1 };
  root.strokes = [solid(0)];
  const surface = { r: 1, g: 1, b: 1 };
  const result = renderedTextColors(root, root, new Map(), new Map(), 'strokes', surface);
  assert.deepEqual(result?.background, surface);
  assert.deepEqual(result?.foreground, solid(0).color);
});

test('unresolved surfaces, gradients, group opacity and aliases do not receive guessed ratios', () => {
  const { root, parent, text } = fixture();
  root.fills = [];
  assert.equal(renderedTextColors(text, root, new Map(), new Map()), undefined);
  root.fills = [solid(1)]; parent.opacity = 0.5;
  assert.equal(renderedTextColors(text, root, new Map(), new Map()), undefined);
  parent.opacity = 1; parent.fills = [{ type: 'GRADIENT_LINEAR' }];
  assert.equal(renderedTextColors(text, root, new Map(), new Map()), undefined);
  parent.fills = []; text.fills[0].boundVariables = { color: { id: 'unresolved' } };
  assert.equal(renderedTextColors(text, root, new Map(), new Map()), undefined);
});
